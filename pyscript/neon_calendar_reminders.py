"""
Neon Calendar Card: reminders for calendar events, settable per event from the card (pyscript).

Every minute: reads upcoming events of the covered calendars, with their uid, reads the per-event settings
that the card writes in a to-do list, and sends what is due. A pyscript rather than a blueprint: calendar
triggers have fixed offsets, so neither any number of minutes nor 18:00 the day before of a timed event
could be honoured, and the card would show reminders that never come.

Requirements: pyscript with `allow_all_imports: true` and `hass_is_global: true`; a Local To-do list
for the settings (`store`). Settings: `pyscript: apps: neon_calendar_reminders:` in configuration.yaml
(see SETTINGS below for keys and defaults), then pyscript.reload.

CONTRACT WITH THE CARD (option reminder_entity = `sensor`):
    attributes: calendars (covered), defaults (calendar -> choices without setting), default,
    tag (the « tag:N » in descriptions), store (to-do list of settings), verifie (proof of life,
    10-min steps; older than 30 min = the card hides the reminder line).
    One setting = one item of `store`, description lines « uid: … », « rappels: 30,v », « debut: … ».
    Choices: minutes before the start, « v » = the day before at 18:00, « 0 » = none, « t » = time to leave.
    A series shares one uid. Priority: setting, then tag (0 = none; all-day = day before), then default.
    travel (None without the Waze service): margin, notice, service. The card offers « t » only with it, and
    asks `service` (url -> name, lat, lon, minutes, km, or error) what a Google Maps link in the location is.

TIME TO LEAVE: needs the « Waze Travel Time » integration (its action, any entry loads it) and a Google Maps
link in the location. Leave at = start - travel_margin - drive time; sent travel_notice minutes before that.
"""
import asyncio
import json
import math
import os
import re
from datetime import datetime, timedelta
from urllib.parse import parse_qs, quote, unquote_plus, urljoin, urlsplit

from homeassistant.components.calendar.const import DATA_COMPONENT as CAL_DATA
from homeassistant.components.todo.const import DATA_COMPONENT as TODO_DATA
from homeassistant.helpers.aiohttp_client import async_get_clientsession
from homeassistant.util import dt as dt_util
from homeassistant.util import slugify

NAME = "neon_calendar_reminders"
SETTINGS = {
    "calendars": [],          # covered calendars; empty = every calendar.*
    "exclude": [],            # never covered (e.g. a holidays calendar)
    "defaults": {},           # calendar -> choices without setting, e.g. {"calendar.work": [30, "v"]}
    "default": [0],           # choices for calendars not in defaults; 0 = none
    "tag": "remind",          # the card's reminder_tag; "" = descriptions are not read
    "store": "todo.calendar_reminders",
    "sensor": "sensor.calendar_reminders",
    "notify": [],             # "notify.mobile_app_x", or {action: telegram_bot.send_message, data: {...}}
    "persistent": True,       # also a persistent notification, dismissed when the event ends
    "language": "en",         # en, fr
    "state_file": "/config/neon_calendar_reminders.json",
    "refresh_minutes": 15,    # how often non-local calendars are read (CalDAV queries its server on every read)
    "travel": True,           # time to leave, when the Waze action exists
    "travel_margin": 15,      # minutes to be there before the start
    "travel_notice": 15,      # minutes between the message and the time to leave
    "travel_origin": "zone.home",
    "travel_region": "eu",    # Waze region: eu, us, na, il, au
    "dry_run": False,         # log only; the card then shows no reminder line
}
TEXTS = {
    "en": {"in": "📅 Event in {}", "tomorrow": "📅 Tomorrow", "all_day": "All day", "name": "Calendar reminders",
           "line": "{}: {}", "hm": "{} h {} min", "clock": "%H:%M",
           "leave": "🚗 Leave at {}", "leave_now": "🚗 Leave now", "blind": "🚗 Remember to leave",
           "road": "{} drive ({} km), to be there {} min early", "late": "{} drive ({} km), arrival around {}",
           "old": "Waze not answering: drive time known at {}", "usual": "Waze not answering: drive time read earlier",
           "guess": "Waze not answering: rough estimate from the distance",
           "nolink": "Drive time unknown: the map link could not be read",
           "noroad": "Drive time unknown: Waze is not answering"},
    "fr": {"in": "📅 Rendez-vous dans {}", "tomorrow": "📅 Demain", "all_day": "Toute la journée",
           "name": "Rappels d'agenda", "line": "{} : {}", "hm": "{} h {:02d}", "clock": "%H h %M",
           "leave": "🚗 Pars à {}", "leave_now": "🚗 Pars maintenant", "blind": "🚗 Pense à partir",
           "road": "{} de route ({} km), pour arriver {} min en avance", "late": "{} de route ({} km), arrivée vers {}",
           "old": "Waze ne répond pas : durée connue à {}", "usual": "Waze ne répond pas : durée lue précédemment",
           "guess": "Waze ne répond pas : estimation d'après la distance",
           "nolink": "Durée de route inconnue : lien de carte illisible",
           "noroad": "Durée de route inconnue : Waze ne répond pas"},
}
# the card computes and labels « v » as 18:00 the day before: not a setting, or the card would be wrong
EVENING_HOUR = 18
LATE_MAX = timedelta(minutes=10)
# stored inside Home Assistant: read every minute, so a change made in the card counts at once
LOCAL_PLATFORMS = ("local_calendar",)
LOG = f"[{NAME}]"
WAZE = ("waze_travel_time", "get_travel_times")
TRAVEL_SERVICE = "pyscript.neon_calendar_travel"
MAPS_LINK = re.compile(r"https://[^\s<>\"']+")
# the location can come from anyone's invitation: only these hosts are ever fetched, at every redirect
MAPS_SHORT = ("maps.app.goo.gl", "goo.gl")
MAPS_GOOGLE = re.compile(r"(www\.|maps\.)?google\.(com|[a-z]{2}|com?\.[a-z]{2})")
NUM = r"(-?\d{1,3}(?:\.\d+)?)"
TRAVEL_BLIND = timedelta(hours=2)     # link never read: when to say it
TRAVEL_WAIT = timedelta(minutes=3)    # event just added: time left to Waze before an estimate is sent


def _choices(c):
    return [str(x).strip() for x in (c if isinstance(c, list) else [c]) if str(x).strip()]


def _settings():
    raw = (pyscript.config.get("apps") or {}).get(NAME) or {}
    cfg = dict(SETTINGS)
    for k, v in raw.items():
        if k in SETTINGS:
            cfg[k] = v
        else:
            log.warning(f"{LOG} unknown setting ignored: {k}")
    cfg["defaults"] = {cal: _choices(c) for cal, c in (cfg["defaults"] or {}).items()}
    cfg["default"] = _choices(cfg["default"]) or ["0"]
    targets = []
    for t in cfg["notify"] or []:
        if isinstance(t, str):
            t = {"action": t}
        if not isinstance(t, dict) or "." not in str(t.get("action", "")):
            log.error(f"{LOG} notify target ignored, needs an action such as notify.mobile_app_x: {t}")
            continue
        data = {k: v for k, v in (t.get("data") or {}).items() if k not in ("title", "message")}
        targets.append({"action": t["action"], "data": data})
    cfg["notify"] = targets
    if cfg["language"] not in TEXTS:
        log.warning(f"{LOG} language {cfg['language']} unknown, English used")
        cfg["language"] = "en"
    cfg["texts"] = TEXTS[cfg["language"]]
    if not targets and not cfg["persistent"]:
        log.error(f"{LOG} no notify target and persistent off: nothing would be sent, no calendar covered")
    return cfg


CFG = _settings()
_etat = {"charge": False, "envoyes": {}, "fins": {}, "sans_store": False, "lus": {}, "ecrit": "",
         # lieux: link -> place; routes: link|start -> last drive time; refus: link or route -> next try
         "lieux": {}, "routes": {}, "refus": {}, "attente": {}}


@pyscript_executor
def _lire(path):
    try:
        with open(path, encoding="utf-8") as f:
            return json.load(f)
    except (FileNotFoundError, ValueError):  # missing or damaged: a duplicate reminder rather than none
        return {}


@pyscript_executor
def _ecrire(path, texte):
    tmp = path + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        f.write(texte)
    os.replace(tmp, path)


def _champs(description):
    d = {}
    for ligne in (description or "").splitlines():
        cle, sep, val = ligne.partition(":")
        if sep:
            d[cle.strip()] = val.strip()
    return d


def _reglages():
    """uid -> choices. Unreadable list = defaults: one reminder too many rather than a missed one."""
    out = {}
    ent = hass.data[TODO_DATA].get_entity(CFG["store"])
    if ent is None:
        if not _etat["sans_store"]:
            log.warning(f"{LOG} {CFG['store']} not found: create a Local To-do list with this entity id, "
                        "or the card shows no reminder line")
            _etat["sans_store"] = True
        return out
    _etat["sans_store"] = False
    for item in ent.todo_items or []:
        c = _champs(item.description)
        choix = [x.strip() for x in c.get("rappels", "").split(",") if x.strip()]
        if c.get("uid") and choix:
            out[c["uid"]] = choix
    return out


def _defaut(agenda):
    return CFG["defaults"].get(agenda, CFG["default"])


def _choix(agenda, ev, reglages):
    if ev.uid in reglages:
        return reglages[ev.uid]
    if CFG["tag"]:
        m = re.search(re.escape(CFG["tag"]) + r"\s*:\s*(\d+)", ev.description or "", re.IGNORECASE)
        if m:
            n = int(m.group(1))
            if n == 0:
                return ["0"]
            return [str(n)] if isinstance(ev.start, datetime) else ["v"]
    return _defaut(agenda)


def _local(d):
    if isinstance(d, datetime):
        return dt_util.as_local(d)
    return dt_util.start_of_local_day(d)


def _lien(location):
    """Google Maps link of a location, or None."""
    for m in MAPS_LINK.findall(location or ""):
        url = m.rstrip(").,;")
        if _hote_ok(url):
            return url
    return None


def _hote_ok(url):
    try:
        u = urlsplit(url)
        port = u.port
    except ValueError:
        return False
    h = (u.hostname or "").lower()
    if u.scheme != "https" or u.username or u.password or port not in (None, 443):
        return False
    if h in MAPS_SHORT:
        return h != "goo.gl" or u.path.startswith("/maps/")
    if not MAPS_GOOGLE.fullmatch(h):
        return False
    return u.path == "/maps" or u.path.startswith("/maps/") or (h.startswith("maps.") and u.path in ("", "/"))


def _coord(lat, lon):
    lat, lon = float(lat), float(lon)
    return (lat, lon) if abs(lat) <= 90 and abs(lon) <= 180 and (lat or lon) else None


def _position(url):
    """(name, (lat, lon) or None) written in a full Google Maps address."""
    u = urlsplit(url)
    chemin = unquote_plus(u.path)
    params = parse_qs(u.query)
    nom, pos = "", None
    m = re.search(r"/maps/(?:place|search)/([^/]+)", u.path)
    if m:
        nom = unquote_plus(m.group(1)).strip()
    # !3d!4d is the place itself, @ only the centre of the map: it comes last. Several = a route, the last is its end
    m = re.findall(rf"!3d{NUM}!4d{NUM}", chemin)
    if m:
        pos = _coord(m[-1][0], m[-1][1])
    for cle in ("destination", "query", "q", "ll"):
        if cle not in params:
            continue
        val = params[cle][0].strip()
        m = re.fullmatch(rf"(?:loc:)?{NUM},\s*{NUM}", val)
        if m:
            pos = pos or _coord(m.group(1), m.group(2))
        elif cle != "ll":
            nom = nom or val.split(",")[0].strip()
    m = re.fullmatch(rf"{NUM},\s*{NUM}", nom)
    if m:
        pos = pos or _coord(m.group(1), m.group(2))
    if pos is None and "/maps/place/" in u.path:
        m = re.search(rf"/@{NUM},{NUM}", chemin)
        if m:
            pos = _coord(m.group(1), m.group(2))
    return nom[:120], pos


async def _suivant(url):
    """Address a link redirects to, or None. Never the page itself: its coordinates are the visitor's."""
    async with asyncio.timeout(10):
        async with async_get_clientsession(hass).get(url, allow_redirects=False) as rep:
            if rep.status >= 500 or rep.status == 429:
                raise RuntimeError(f"HTTP {rep.status}")
            loc = rep.headers.get("Location")
            return urljoin(url, loc) if loc else None


async def _resoudre(url):
    """Place of a link, kept. lat is None when Google gives no position for it; raises when it does not answer."""
    lieu = _etat["lieux"].get(url)
    if lieu:
        return lieu
    nom, pos, ici = "", None, url
    for saut in range(4):
        n, pos = _position(ici)
        nom = n or nom
        if pos or saut == 3:
            break
        ici = await _suivant(ici)
        if not ici or not _hote_ok(ici):
            break
    lieu = {"name": nom, "lat": pos[0] if pos else None, "lon": pos[1] if pos else None,
            "le": dt_util.now().isoformat()}
    _etat["lieux"][url] = lieu
    return lieu


async def _waze(lieu, dans):
    """(minutes, km) to a place, leaving in `dans` minutes."""
    data = {"origin": CFG["travel_origin"], "destination": f"{lieu['lat']},{lieu['lon']}",
            "region": CFG["travel_region"], "units": "metric", "realtime": True}
    if dans >= 10:
        data["time_delta"] = {"minutes": int(dans)}
    async with asyncio.timeout(30):
        rep = await hass.services.async_call(WAZE[0], WAZE[1], data, blocking=True, return_response=True)
    routes = [x for x in (rep.get("service_response") or rep).get("routes") or [] if x.get("duration")]
    if not routes:
        raise RuntimeError("no route")
    r = routes[0]
    return max(1, round(r["duration"])), round(r["distance"])


def _trajet_actif():
    return bool(CFG["travel"]) and hass.services.has_service(WAZE[0], WAZE[1])


def _estimation(lieu):
    """Rough (minutes, km) from the straight line, on the slow side: only when Waze never answered for this place."""
    z = hass.states.get(CFG["travel_origin"])
    if z is None or z.attributes.get("latitude") is None:
        return None
    a, b = math.radians(z.attributes["latitude"]), math.radians(lieu["lat"])
    dl = math.radians(lieu["lon"] - z.attributes["longitude"])
    c = math.sin((b - a) / 2) ** 2 + math.cos(a) * math.cos(b) * math.sin(dl / 2) ** 2
    km = 6371 * 2 * math.asin(min(1, math.sqrt(c))) * 1.4
    return max(5, round(km / 65 * 60)), round(km)


def _duree(n):
    T = CFG["texts"]
    return f"{n} min" if n < 60 else T["hm"].format(n // 60, n % 60) if n % 60 else f"{n // 60} h"


def _lieu(ev):
    if not ev.location:
        return ""
    lien = _lien(ev.location)
    nom = _etat["lieux"].get(lien, {}).get("name") if lien else ""
    return "\n📍 " + (f"{nom} · {lien}" if nom and ev.location.strip() == lien else ev.location)


def _nom(ev, lien):
    """Text typed around the link first, then the name Google gives."""
    texte = " ".join(ev.location.replace(lien, " ").split()).strip(" -–·:,()")
    return texte or _etat["lieux"].get(lien, {}).get("name") or lien


def _trajet(ev, debut, lien):
    """(minutes, km, warning, when to send) of a drive; minutes is None while the place is unknown."""
    T = CFG["texts"]
    lieu = _etat["lieux"].get(lien) or {}
    route = _etat["routes"].get(f"{lien}|{debut.isoformat()}")
    if route:
        lu = datetime.fromisoformat(route["le"])
        n, km = route["min"], route["km"]
        # an hour between two reads far from the start is the normal pace, not an outage
        frais = dt_util.now() - lu <= timedelta(minutes=30)
        note = "" if frais else T["old"].format(dt_util.as_local(lu).strftime(T["clock"]))
    elif lieu.get("min"):
        n, km, note = lieu["min"], lieu["km"], T["usual"]
    else:
        est = _estimation(lieu) if lieu.get("lat") is not None else None
        if est is None:
            return None, None, T["nolink" if lieu.get("lat") is None else "noroad"], debut - TRAVEL_BLIND
        n, km, note = est[0], est[1], T["guess"]
    return n, km, note, debut - timedelta(minutes=n + CFG["travel_margin"] + CFG["travel_notice"])


async def _depart(ev, debut, bases, lien, now, actif):
    """Sends the time to leave when due; returns when it is planned, None once sent."""
    if [b for b in bases if b + "t" in _etat["envoyes"]]:
        return None
    T = CFG["texts"]
    n, km, note, quand = _trajet(ev, debut, lien)
    if quand > now:
        return quand
    cle = f"{lien}|{debut.isoformat()}"
    if cle not in _etat["routes"]:
        vu = _etat["attente"].setdefault(cle, now)
        if now - vu < TRAVEL_WAIT:
            return now
    lignes = [T["line"].format(debut.strftime("%H:%M"), ev.summary), "📍 " + _nom(ev, lien)]
    lieu = _etat["lieux"].get(lien) or {}
    if n is None:
        titre = T["blind"]
        lignes += [note, lien]
    else:
        partir = debut - timedelta(minutes=n + CFG["travel_margin"])
        if partir > now:
            titre = T["leave"].format(partir.strftime(T["clock"]))
            lignes.append(T["road"].format(_duree(n), km, CFG["travel_margin"]))
        else:
            titre = T["leave_now"]
            lignes.append(T["late"].format(_duree(n), km, (now + timedelta(minutes=n)).strftime(T["clock"])))
        if note:
            lignes.append("⚠️ " + note)
        lignes.append(f"https://waze.com/ul?ll={quote(str(lieu['lat']) + ',' + str(lieu['lon']))}&navigate=yes")
    if actif:
        try:
            # its own id: the reminder in minutes of the same event must not replace it
            await _envoyer("ncc_go_" + slugify(f"{ev.uid}"), titre, "\n".join(lignes), _local(ev.end))
        except Exception as err:
            log.error(f"{LOG} time to leave not sent, retry in 1 min: {err}")
            return now
    log.info(f"{LOG} {'sent' if actif else 'dry run'}: {titre}, start {debut.isoformat()}")
    for b in bases:
        _etat["envoyes"][b + "t"] = debut.isoformat()
    return None


async def _envoyer(nid, titre, texte, fin):
    """Raises when every notify target failed, so the next minute tries again."""
    if CFG["persistent"]:
        service.call("persistent_notification", "create", blocking=True, notification_id=nid, title=titre,
                     message=texte)
        _etat["fins"][nid] = fin.isoformat()
    rates = []
    for t in CFG["notify"]:
        domaine, _, nom = t["action"].partition(".")
        try:
            service.call(domaine, nom, blocking=True, **t["data"], title=titre, message=texte)
        except Exception as err:
            rates.append(f"{t['action']}: {err}")
    if rates and len(rates) == len(CFG["notify"]):
        raise RuntimeError("; ".join(rates))
    for r in rates:  # partial failure: no retry, it would repeat the reminder on the targets that worked
        log.error(f"{LOG} send failed: {r}")


async def _evenements(ent, now, jours):
    """Raises after 20 s: a calendar that never answers would stop every reminder, runs do not overlap."""
    async with asyncio.timeout(20):
        return await ent.async_get_events(hass, now, now + timedelta(days=jours))


async def _traiter(agenda, reglages, now):
    """Sends what is due for one calendar; returns the next reminder time, None without one, False if missing."""
    ent = hass.data[CAL_DATA].get_entity(agenda)
    if ent is None:
        log.warning(f"{LOG} {agenda} not found")
        return False
    lu = _etat["lus"].get(agenda)
    plateforme = getattr(getattr(ent, "platform", None), "platform_name", "")
    if lu is None or plateforme in LOCAL_PLATFORMS or now - lu[0] >= timedelta(minutes=CFG["refresh_minutes"]):
        try:
            lu = (now, await _evenements(ent, now, 60))
        except Exception as err:
            if lu is None:
                raise
            # reminders keep going on the last known list; the new date spaces out the next read as well
            log.error(f"{LOG} {agenda} unreadable, last known events used: {type(err).__name__} {err}")
            lu = (now, lu[1])
        _etat["lus"][agenda] = lu
    evs = lu[1]
    envoyes = _etat["envoyes"]
    actif = not CFG["dry_run"]
    pre = "" if actif else "dry|"
    demain = now.date() + timedelta(days=1)
    veille, a_venir = [], []
    for ev in evs:
        debut = _local(ev.start)
        if debut <= now:
            continue
        jour = not isinstance(ev.start, datetime)
        choix = _choix(agenda, ev, reglages)
        lien = _lien(ev.location) if "t" in choix and not jour and CFG["travel"] else None
        if "t" in choix and not lien:
            # location removed or event made all-day since: never leave it without any reminder
            choix = [c for c in choix if c != "t"] or _defaut(agenda)
        # two keys: some calendars give an event a new uid at each sync, others let its title be edited
        bases = (f"{pre}{ev.uid}|{debut.isoformat()}|", f"{pre}{agenda}|{debut.isoformat()}|{ev.summary}|")
        if "v" in choix:
            h = dt_util.start_of_local_day(debut.date() - timedelta(days=1)).replace(hour=EVENING_HOUR)
            if h > now:
                a_venir.append(h)
            elif debut.date() == demain and not [b for b in bases if b + "v" in envoyes]:
                veille.append((debut, jour, ev, bases))
        if jour:
            continue
        if lien:
            p = await _depart(ev, debut, bases, lien, now, actif)
            if p:
                a_venir.append(p)
        minutes = [int(c) for c in choix if c.isdigit() and int(c) > 0]
        dus = [m for m in minutes if debut - timedelta(minutes=m) <= now]
        a_venir += [debut - timedelta(minutes=m) for m in minutes if m not in dus]
        neufs = [m for m in dus if not [b for b in bases if b + str(m) in envoyes]]
        if not neufs:
            continue
        frais = now - (debut - timedelta(minutes=min(neufs))) <= LATE_MAX
        # late by more than 10 min (event added late, HA stopped): only if no other reminder would come
        # and the one closest to the start was not sent
        seul = len(dus) == len(minutes) and min(neufs) == min(dus)
        if frais or seul:
            reste = round((debut - now).total_seconds() / 60)
            T = CFG["texts"]
            titre = T["in"].format(_duree(reste))
            texte = T["line"].format(debut.strftime("%H:%M"), ev.summary) + _lieu(ev)
            if actif:
                try:
                    await _envoyer("ncc_" + slugify(f"{ev.uid}"), titre, texte, _local(ev.end))
                except Exception as err:
                    log.error(f"{LOG} send failed, retry in 1 min: {err}")
                    continue
            log.info(f"{LOG} {'sent' if actif else 'dry run'}: {titre}, start {debut.isoformat()}")
        for m in neufs:
            for b in bases:
                envoyes[b + str(m)] = debut.isoformat()
    if veille:
        T = CFG["texts"]
        lignes = [T["line"].format(T["all_day"] if j else d.strftime("%H:%M"), ev.summary) + _lieu(ev)
                  for d, j, ev, k in veille]
        try:
            if actif:
                # one id per batch: an event added after 18:00 must not replace the first notification.
                # Built from the first event, so a retry keeps the same id.
                await _envoyer("ncc_tomorrow_" + slugify(veille[0][3][1]), T["tomorrow"], "\n".join(lignes),
                               dt_util.start_of_local_day(demain + timedelta(days=1)))
            log.info(f"{LOG} {'sent' if actif else 'dry run'}: day before, {len(veille)} event(s)")
            for d, j, ev, k in veille:
                for b in k:
                    envoyes[b + "v"] = d.isoformat()
        except Exception as err:
            log.error(f"{LOG} day-before send failed, retry in 1 min: {err}")
    return min(a_venir) if a_venir else None


def _agendas():
    tous = sorted([e.entity_id for e in hass.data[CAL_DATA].entities])
    voulus = CFG["calendars"] or tous
    return [a for a in voulus if a not in (CFG["exclude"] or [])]


def _a_garder():
    return json.dumps({k: _etat[k] for k in ("envoyes", "fins", "lieux", "routes")}, ensure_ascii=False,
                      sort_keys=True)


@time_trigger("startup", "cron(* * * * *)")
async def neon_calendar_reminders_minute():
    task.unique("neon_calendar_reminders_minute", kill_me=True)
    if not _etat["charge"]:
        d = await _lire(CFG["state_file"])
        for k in ("envoyes", "fins", "lieux", "routes"):
            _etat[k] = {**d.get(k, {}), **_etat[k]}  # the travel service may have filled some already
        _etat["ecrit"] = _a_garder()
        _etat["charge"] = True
    now = dt_util.now()
    reglages = _reglages()
    envoie = (CFG["notify"] or CFG["persistent"]) and not CFG["dry_run"]
    couverts, prochains = [], []
    for agenda in _agendas():
        try:
            p = await _traiter(agenda, reglages, now)
        except Exception as err:
            log.error(f"{LOG} {agenda} unreadable: {type(err).__name__} {err}")
            continue
        if p is False:
            continue
        if envoie:
            couverts.append(agenda)
        if p:
            prochains.append(p)
    for nid, fin in list(_etat["fins"].items()):
        if now >= datetime.fromisoformat(fin):
            service.call("persistent_notification", "dismiss", notification_id=nid)
            del _etat["fins"][nid]
    for k, d in list(_etat["envoyes"].items()):
        if now - datetime.fromisoformat(d) > timedelta(days=2):
            del _etat["envoyes"][k]
    for k in [k for k in _etat["routes"] if datetime.fromisoformat(k.rpartition("|")[2]) < now]:
        del _etat["routes"][k]
    for k, l in list(_etat["lieux"].items()):
        # a link without position is asked again the next day
        if now - datetime.fromisoformat(l["le"]) > timedelta(days=1 if l["lat"] is None else 90):
            del _etat["lieux"][k]
    for table in (_etat["refus"], _etat["attente"]):
        for k in [k for k, d in table.items() if now - d > timedelta(days=1)]:
            del table[k]
    # compared with the file, not with the start of this minute: the travel functions fill it in between
    texte = _a_garder()
    if texte != _etat["ecrit"]:
        await _ecrire(CFG["state_file"], texte)
        _etat["ecrit"] = texte
    state.set(CFG["sensor"], "actif", {
        "friendly_name": CFG["texts"]["name"], "icon": "mdi:bell-clock", "calendars": couverts,
        # every covered calendar listed: the card reads a calendar missing from a non-empty map as « none »
        "defaults": {a: _defaut(a) for a in couverts}, "default": CFG["default"],
        "tag": CFG["tag"], "store": CFG["store"],
        "travel": {"margin": CFG["travel_margin"], "notice": CFG["travel_notice"], "service": TRAVEL_SERVICE}
        if _trajet_actif() else None,
        "verifie": now.replace(minute=now.minute // 10 * 10, second=0, microsecond=0).isoformat(),
        "prochain": min(prochains).isoformat() if prochains else None})


@time_trigger("cron(* * * * *)")
async def neon_calendar_reminders_travel():
    """Reads links and drive times. Apart from the reminders, which a slow Google or Waze must never delay."""
    task.unique("neon_calendar_reminders_travel", kill_me=True)
    if not _etat["charge"] or not _trajet_actif():
        return
    reglages = _reglages()
    vus = []
    for agenda, lu in list(_etat["lus"].items()):
        for ev in lu[1]:
            lien = _lien(ev.location) if isinstance(ev.start, datetime) else None
            if lien and _local(ev.start) > dt_util.now():
                vus.append((_local(ev.start), lien, "t" in _choix(agenda, ev, reglages), agenda, ev))
    vus.sort(key=lambda x: x[0])
    for debut, lien, voulu, agenda, ev in vus:
        now = dt_util.now()
        cle = f"{lien}|{debut.isoformat()}"
        pre = "dry|" if CFG["dry_run"] else ""
        bases = (f"{pre}{ev.uid}|{debut.isoformat()}|t", f"{pre}{agenda}|{debut.isoformat()}|{ev.summary}|t")
        if _etat["refus"].get(lien, now) > now or _etat["refus"].get(cle, now) > now:
            continue
        try:
            lieu = await _resoudre(lien)
        except Exception as err:
            log.warning(f"{LOG} map link not read, retry in 5 min: {type(err).__name__} {err}")
            _etat["refus"][lien] = now + timedelta(minutes=5)
            continue
        if (not voulu or lieu["lat"] is None or debut - now > timedelta(hours=24)
                or [b for b in bases if b in _etat["envoyes"]]):
            continue
        n, km, note, quand = _trajet(ev, debut, lien)
        route = _etat["routes"].get(cle)
        reste = quand - now
        pas = 60 if reste > timedelta(hours=6) else 15 if reste > timedelta(hours=1) else 5
        if route and now - datetime.fromisoformat(route["le"]) < timedelta(minutes=pas, seconds=-20):
            continue
        # travel_origin may have no coordinates (an address, a tracker without GPS): no estimate before Waze answers
        partir = quand if n is None else debut - timedelta(minutes=n + CFG["travel_margin"])
        try:
            n, km = await _waze(lieu, (partir - now).total_seconds() / 60)
        except Exception as err:
            log.warning(f"{LOG} Waze not answering, retry in 5 min: {type(err).__name__} {err}")
            _etat["refus"][cle] = now + timedelta(minutes=5)
            continue
        _etat["routes"][cle] = {"min": n, "km": km, "le": now.isoformat()}


@service(supports_response="only")
async def neon_calendar_travel(url: str, drive: bool = True):
    """Place of a Google Maps link and, unless drive is false, its drive time now. For the calendar card."""
    lien = _lien(str(url)[:2000])
    if not lien:
        return {"error": "link"}
    try:
        lieu = await _resoudre(lien)
    except Exception as err:
        log.warning(f"{LOG} map link not read: {type(err).__name__} {err}")
        return {"error": "network"}
    out = {"name": lieu["name"], "lat": lieu["lat"], "lon": lieu["lon"], "minutes": None, "km": None}
    if lieu["lat"] is None:
        out["error"] = "position"
        return out
    now = dt_util.now()
    lu = lieu.get("lu")
    if drive and (lu is None or now - datetime.fromisoformat(lu) > timedelta(minutes=15)):
        try:
            n, km = await _waze(lieu, 0)
            lieu["min"], lieu["km"], lieu["lu"] = n, km, now.isoformat()
        except Exception as err:
            log.warning(f"{LOG} Waze not answering: {type(err).__name__} {err}")
    out["minutes"], out["km"] = lieu.get("min"), lieu.get("km")
    return out


@time_trigger("cron(17 3 * * *)")
async def neon_calendar_reminders_cleanup():
    """Removes settings of events past for 40 days with no upcoming occurrence."""
    now = dt_util.now()
    vivants = set()
    for ent in list(hass.data[CAL_DATA].entities):
        try:
            evs = await _evenements(ent, now, 400)
        except Exception as err:
            # its living events are unknown: removing anything could delete a setting still in use
            log.warning(f"{LOG} cleanup skipped, {ent.entity_id} unreadable: {type(err).__name__} {err}")
            return
        for ev in evs:
            vivants.add(ev.uid)
    ent = hass.data[TODO_DATA].get_entity(CFG["store"])
    if ent is None:
        return
    limite = (now - timedelta(days=40)).date().isoformat()
    vieux = []
    for item in ent.todo_items or []:
        c = _champs(item.description)
        if c.get("uid") and c["uid"] not in vivants and c.get("debut") and c["debut"][:10] < limite:
            vieux.append(item.uid)
    if vieux:
        service.call("todo", "remove_item", blocking=True, entity_id=CFG["store"], item=vieux)
        log.info(f"{LOG} {len(vieux)} outdated setting(s) removed")
