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
    Choices: minutes before the start, « v » = the day before at 18:00, « 0 » = none.
    A series shares one uid. Priority: setting, then tag (0 = none; all-day = day before), then default.
"""
import json
import os
import re
from datetime import datetime, timedelta

from homeassistant.components.calendar.const import DATA_COMPONENT as CAL_DATA
from homeassistant.components.todo.const import DATA_COMPONENT as TODO_DATA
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
    "dry_run": False,         # log only; the card then shows no reminder line
}
TEXTS = {
    "en": {"in": "📅 Event in {}", "tomorrow": "📅 Tomorrow", "all_day": "All day", "name": "Calendar reminders",
           "line": "{}: {}", "hm": "{} h {} min"},
    "fr": {"in": "📅 Rendez-vous dans {}", "tomorrow": "📅 Demain", "all_day": "Toute la journée",
           "name": "Rappels d'agenda", "line": "{} : {}", "hm": "{} h {:02d}"},
}
# the card computes and labels « v » as 18:00 the day before: not a setting, or the card would be wrong
EVENING_HOUR = 18
LATE_MAX = timedelta(minutes=10)
# stored inside Home Assistant: read every minute, so a change made in the card counts at once
LOCAL_PLATFORMS = ("local_calendar",)
LOG = f"[{NAME}]"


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
_etat = {"charge": False, "envoyes": {}, "fins": {}, "sans_store": False, "lus": {}}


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


def _lieu(ev):
    return "\n📍 " + ev.location if ev.location else ""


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


async def _traiter(agenda, reglages, now):
    """Sends what is due for one calendar; returns the next reminder time, None without one, False if missing."""
    ent = hass.data[CAL_DATA].get_entity(agenda)
    if ent is None:
        log.warning(f"{LOG} {agenda} not found")
        return False
    lu = _etat["lus"].get(agenda)
    plateforme = getattr(getattr(ent, "platform", None), "platform_name", "")
    if lu is None or plateforme in LOCAL_PLATFORMS or now - lu[0] >= timedelta(minutes=CFG["refresh_minutes"]):
        lu = (now, await ent.async_get_events(hass, now, now + timedelta(days=60)))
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
        minutes = [int(c) for c in choix if c.isdigit() and int(c) > 0]
        dus = [m for m in minutes if debut - timedelta(minutes=m) <= now]
        a_venir += [debut - timedelta(minutes=m) for m in minutes if m not in dus]
        neufs = [m for m in dus if not [b for b in bases if b + str(m) in envoyes]]
        if not neufs:
            continue
        frais = now - (debut - timedelta(minutes=min(neufs))) <= LATE_MAX
        # late by more than 10 min (event added late, HA stopped): only if no other reminder would come
        seul = len(dus) == len(minutes) and len(neufs) == len(dus)
        if frais or seul:
            reste = round((debut - now).total_seconds() / 60)
            T = CFG["texts"]
            duree = (f"{reste} min" if reste < 60 else T["hm"].format(reste // 60, reste % 60) if reste % 60
                     else f"{reste // 60} h")
            titre = T["in"].format(duree)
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


@time_trigger("startup", "cron(* * * * *)")
async def neon_calendar_reminders_minute():
    task.unique("neon_calendar_reminders_minute", kill_me=True)
    if not _etat["charge"]:
        d = await _lire(CFG["state_file"])
        _etat["envoyes"] = d.get("envoyes", {})
        _etat["fins"] = d.get("fins", {})
        _etat["charge"] = True
    now = dt_util.now()
    avant = json.dumps([_etat["envoyes"], _etat["fins"]], sort_keys=True)
    reglages = _reglages()
    envoie = (CFG["notify"] or CFG["persistent"]) and not CFG["dry_run"]
    couverts, prochains = [], []
    for agenda in _agendas():
        try:
            p = await _traiter(agenda, reglages, now)
        except Exception as err:
            log.error(f"{LOG} {agenda} unreadable: {err}")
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
    if json.dumps([_etat["envoyes"], _etat["fins"]], sort_keys=True) != avant:
        await _ecrire(CFG["state_file"], json.dumps({"envoyes": _etat["envoyes"], "fins": _etat["fins"]},
                                                    ensure_ascii=False))
    state.set(CFG["sensor"], "actif", {
        "friendly_name": CFG["texts"]["name"], "icon": "mdi:bell-clock", "calendars": couverts,
        # every covered calendar listed: the card reads a calendar missing from a non-empty map as « none »
        "defaults": {a: _defaut(a) for a in couverts}, "default": CFG["default"],
        "tag": CFG["tag"], "store": CFG["store"],
        "verifie": now.replace(minute=now.minute // 10 * 10, second=0, microsecond=0).isoformat(),
        "prochain": min(prochains).isoformat() if prochains else None})


@time_trigger("cron(17 3 * * *)")
async def neon_calendar_reminders_cleanup():
    """Removes settings of events past for 40 days with no upcoming occurrence."""
    now = dt_util.now()
    vivants = set()
    for ent in list(hass.data[CAL_DATA].entities):
        try:
            evs = await ent.async_get_events(hass, now, now + timedelta(days=400))
        except Exception as err:
            # its living events are unknown: removing anything could delete a setting still in use
            log.warning(f"{LOG} cleanup skipped, {ent.entity_id} unreadable: {err}")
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
