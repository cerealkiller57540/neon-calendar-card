/* neon-calendar-card — agenda néon pour Home Assistant (calendar.* + todo.*)
 * Compact dépliable (Semaine / Mois, dans la card ou en fenêtre), données par abonnements WebSocket.
 */
const NCC_VERSION = '0.10.5';

const NCC_IS_IPAD = /iPad/.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const NCC_IS_LOW_POWER = NCC_IS_IPAD || /iPhone|iPod|Android|Mobile|HomeAssistant/i.test(navigator.userAgent);

const NCC_D = 864e5, NCC_MIN = 6e4;
// défauts validés au banc (29/11) : les mêmes valeurs servent de défauts aux champs de l'éditeur
const NCC_DEF = { compact_days:3, compact_max:3, hour_h:40, radius:7, fill:0.13, glow:14, edge:3,
  now_glow:13, density:1.10, progress_h:9, expand:'inline', pulse:0.5, scan:0.6, default_view:'week', reminder_default:15,
  ambient:0.6, chameleon:0.5, weather_tint:0.5, grain:0.08, blur:0, power_low:1500, power_high:4500, ghost:0.75,
  // ligne de rappel : valeurs réglées à l'œil au banc (20/12/2026), ne pas les rechoisir au jugé
  reminder_glow:7, reminder_fill:0.16, reminder_radius:7, reminder_size:13 };
// choix de rappel : minutes avant le début, « v » = la veille au soir, « 0 » = aucun
const NCC_REM = ['0', '15', '30', '60', '120', 'v'];
// « t » = heure de départ calculée depuis le lien Google Maps du lieu ; proposé seulement si ce lien existe
// clé des réglages de rappel d'un événement pas encore créé (HA ne lui a pas donné d'uid)
const NCC_NEW = '§new';
const NCC_PAL = ['var(--ncc-cy)', 'var(--ncc-uv)', 'var(--ncc-grn)', 'var(--ncc-amb)', 'var(--ncc-red)'];
const NCC_WX = { sunny:['☀','--ncc-amb'], 'clear-night':['☾','--ncc-uv'], partlycloudy:['⛅','--ncc-amb'],
  cloudy:['☁','--ncc-uv'], fog:['≋','--ncc-uv'], rainy:['☂','--ncc-cy'], pouring:['☔','--ncc-cy'],
  snowy:['❄','--ncc-cy'], 'snowy-rainy':['❄','--ncc-cy'], hail:['❄','--ncc-cy'], lightning:['⚡','--ncc-amb'],
  'lightning-rainy':['⚡','--ncc-amb'], windy:['≈','--ncc-cy'], 'windy-variant':['≈','--ncc-cy'], exceptional:['!','--ncc-red'] };
// variables du thème recopiées sur l'hôte de la fenêtre (posé dans <body>, hors de la cascade de la vue)
const NCC_THEME_VARS = ['--rgb-primary-color', '--rgb-accent-color', '--rgb-success-color', '--rgb-warning-color',
  '--rgb-error-color', '--rgb-disabled-color', '--primary-text-color', '--secondary-text-color',
  '--card-background-color', '--ha-card-background', '--primary-background-color', '--ncc-font-display', '--ncc-font-mono'];

const NCC_L10N = {
  fr:{ title:'AGENDA', tw:'4.2em', none:'Rien de prévu', more:n => '+' + n + ' autre' + (n>1?'s':''),
    late:n => n + ' tâche' + (n>1?'s':'') + ' en retard', expand:'AGENDA · JOUR · SEMAINE · MOIS', collapse:'RÉDUIRE',
    week:'SEMAINE', month:'MOIS', allday:'journée', allDayL:'toute la journée', close:'Fermer', navP:'Précédent', navN:'Suivant', remNew:'Événement créé, mais rappel non enregistré : rouvre l’événement pour le régler', open:'Déplier l’agenda',
    map:{ go:'Itinéraire', wait:'Lecture du lien…', position:'Ce lien ne donne pas la position du lieu : pas de temps de trajet', network:'Lien pas encore lu, nouvel essai plus tard', about:'environ ' },
    rem:{ lab:'Rappels', t:'Trajet', goAt:(a, l) => 'Trajet : alerte vers ' + a + ', départ vers ' + l, goDay:'Trajet : heure de départ calculée le jour même', goNow:'Trajet : c’est l’heure de partir', goBlind:'Trajet : lien sans position, simple alerte 2 h avant le début', goSave:'Enregistre l’événement pour activer le trajet', '0':'Aucun', '15':'15 min', '30':'30 min', '60':'1 h', '120':'2 h', v:'Veille 18 h', one:'Rappel : ', many:'Rappels : ', and:' et ', off:'Pas de rappel', past:'Heures de rappel déjà passées', auto:'Réglage automatique', back:'Revenir à l’automatique', serie:'Vaut pour toute la série', fail:'Réglage non enregistré : ' },
    mk:{ open:'BOURSE OUVERTE', pre:'PRÉ-OUVERTURE', shut:'BOURSE FERMÉE' }, mst:{ open:'marché ouvert', pre:'pré-ouverture', shut:'marché fermé' },
    since:'vs clôture', div:'Dividende', yr:' /an', pw:'Conso maison',
    lbAll:'JOURNÉE', lbNow:'EN COURS', lbNext:'ENSUITE', next:'Ensuite ', inW:'dans ', left:n => ' · encore ' + n + ' min',
    task:'Tâche', doneL:'✓ faite', dueDay:'à faire ce jour-là', holiday:'férié', dU:' j', loading:'Chargement…',
    views:['AGENDA','JOUR','SEMAINE','MOIS'], overdue:'En retard', pastDue:n => 'échéance dépassée de ' + n + ' j', todo:'à faire',
    noDate:'Sans date', todayL:'Aujourd’hui', tomorrow:'Demain',
    evdA:'Détails de l’événement', titleL:'Titre', date:'Date', start:'Début', end:'Fin', locL:'Lieu', locPh:'Ajouter un lieu',
    descL:'Description', descPh:'Ajouter une description', save:'Enregistrer', del:'Supprimer', delSure:'Supprimer vraiment ?',
    scThis:'Cet événement', scFut:'Celui-ci et les suivants', roNote:'Calendrier en lecture seule : à modifier à la source',
    noUpd:'Ce calendrier permet la suppression, pas la modification', saving:'Envoi…',
    rrW:(n, d) => (n > 1 ? 'Toutes les ' + n + ' semaines' : 'Chaque semaine') + ' : ' + d, newEv:'Nouvel événement', create:'Créer', needT:'Donne un titre', event:'Événement', addAria:'Ajouter un événement ou une tâche', ph:'Ajouter un événement ou une tâche…', exH:'Écrire en langage courant, par exemple :',
    ex:r => ['réunion vendredi 10h' + (r ? ' rappel 30 min' : ''), 'tâche : arroser les plantes samedi', 'jeudi 14h-16h toute l’équipe'], due:'échéance ', nodate:'sans date', remind:m => '🔔 rappel ' + m + ' avant', noRemind:'🔕 sans rappel', overlaps:t => 'chevauche « ' + t + ' »', add:'Ajouter', noTarget:'Aucun calendrier ni liste où écrire', rrY:'Chaque année', rrM:'Chaque mois', rrD:'Chaque jour',
    sugg:'Suggestion', clickAdd:'✦ clic pour l’ajouter', gToday:'aujourd\'hui', gTomorrow:'demain', gTask:'tâche :',
    gWd:['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'],
    g:{ rain:'☂ pluie prévue', sun:'☀ fenêtre de soleil', frost:'❄ gel au matin', habit:t => '↻ habituellement : ' + t, seen:n => n + ' semaines sur 4' },
    gq:{ sun:'lessive', frost:'dégivrer la voiture' },
    yrs:(n, k) => n + ' ans', srcs:'Sources', recv:'reçu ', recvTip:'dernières données reçues de Home Assistant', resync:'Relire ', syncing:'relecture demandée…',
    syncFail:' · lecture en échec', unav:'source indisponible dans Home Assistant', fetchFail:'Home Assistant n’a pas pu lire les événements', retry:'⟳ pour réessayer', local:'stocké dans Home Assistant, rien à synchroniser' },
  en:{ title:'AGENDA', tw:'4.6em', none:'Nothing planned', more:n => '+' + n + ' more',
    late:n => n + ' overdue task' + (n>1?'s':''), expand:'AGENDA · DAY · WEEK · MONTH', collapse:'COLLAPSE',
    week:'WEEK', month:'MONTH', allday:'all day', allDayL:'all day', close:'Close', navP:'Previous', navN:'Next', remNew:'Event created, but the reminder was not saved: open the event to set it', open:'Expand the calendar',
    map:{ go:'Directions', wait:'Reading the link…', position:'This link does not give the position of the place: no travel time', network:'Link not read yet, will try again later', about:'about ' },
    rem:{ lab:'Reminders', t:'Travel', goAt:(a, l) => 'Travel: alert around ' + a + ', leave around ' + l, goDay:'Travel: departure time worked out on the day', goNow:'Travel: time to leave now', goBlind:'Travel: no position in this link, plain alert 2 h before the start', goSave:'Save the event to turn travel on', '0':'None', '15':'15 min', '30':'30 min', '60':'1 h', '120':'2 h', v:'Day before 18:00', one:'Reminder: ', many:'Reminders: ', and:' and ', off:'No reminder', past:'Reminder times already passed', auto:'Automatic setting', back:'Back to automatic', serie:'Applies to the whole series', fail:'Setting not saved: ' },
    mk:{ open:'MARKET OPEN', pre:'PRE-MARKET', shut:'MARKET CLOSED' }, mst:{ open:'market open', pre:'pre-market', shut:'market closed' },
    since:'vs close', div:'Dividend', yr:' /yr', pw:'Home power',
    lbAll:'ALL DAY', lbNow:'NOW', lbNext:'NEXT', next:'Next ', inW:'in ', left:n => ' · ' + n + ' min left',
    task:'Task', doneL:'✓ done', dueDay:'due that day', holiday:'holiday', dU:' d', loading:'Loading…',
    views:['AGENDA','DAY','WEEK','MONTH'], overdue:'Overdue', pastDue:n => n + ' d past due', todo:'to do',
    noDate:'No date', todayL:'Today', tomorrow:'Tomorrow',
    evdA:'Event details', titleL:'Title', date:'Date', start:'Start', end:'End', locL:'Location', locPh:'Add a location',
    descL:'Description', descPh:'Add a description', save:'Save', del:'Delete', delSure:'Really delete?',
    scThis:'This event', scFut:'This and following', roNote:'Read-only calendar: edit it at the source',
    noUpd:'This calendar allows deleting, not editing', saving:'Sending…',
    rrW:(n, d) => (n > 1 ? 'Every ' + n + ' weeks' : 'Weekly') + ': ' + d, newEv:'New event', create:'Create', needT:'Enter a title', event:'Event', addAria:'Add an event or a task', ph:'Add an event or a task…', exH:'Type it in plain words, for example:',
    ex:r => ['meeting friday 10am' + (r ? ' remind 30 min' : ''), 'task: water the plants saturday', 'thursday 2pm-4pm team sync'], due:'due ', nodate:'no date', remind:m => '🔔 remind ' + m + ' before', noRemind:'🔕 no reminder', overlaps:t => 'overlaps “' + t + '”', add:'Add', noTarget:'No calendar or list to write to', rrY:'Yearly', rrM:'Monthly', rrD:'Daily',
    sugg:'Suggestion', clickAdd:'✦ click to add it', gToday:'today', gTomorrow:'tomorrow', gTask:'task:',
    gWd:['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'],
    g:{ rain:'☂ rain expected', sun:'☀ sunny window', frost:'❄ morning frost', habit:t => '↻ usually: ' + t, seen:n => n + ' of the last 4 weeks' },
    gq:{ sun:'laundry', frost:'defrost the car' },
    yrs:(n, k) => k === 'b' ? 'turns ' + n : n + ' years', srcs:'Sources', recv:'received ', recvTip:'latest data received from Home Assistant', resync:'Reload ', syncing:'reload requested…',
    syncFail:' · read failed', unav:'source unavailable in Home Assistant', fetchFail:'Home Assistant could not read the events', retry:'⟳ to retry', local:'stored in Home Assistant, nothing to sync' },
  sv:{ title:'KALENDER', tw:'4.2em', none:'Inga händelser', more:n => '+' + n + ' till',
    late:n => n + (n>1 ? ' försenade uppgifter' : ' försenad uppgift'), expand:'AGENDA · DAG · VECKA · MÅNAD', collapse:'FÄLL IHOP',
    week:'VECKA', month:'MÅNAD', allday:'heldag', allDayL:'hela dagen', close:'Stäng', navP:'Föregående', navN:'Nästa', remNew:'Händelsen skapades, men påminnelsen sparades inte: öppna händelsen för att ställa in den', open:'Visa kalendern',
    map:{ go:'Vägbeskrivning', wait:'Läser länken…', position:'Länken anger inte platsens position: ingen restid', network:'Länken är inte läst än, nytt försök senare', about:'cirka ' },
    rem:{ lab:'Påminnelser', t:'Resa', goAt:(a, l) => 'Resa: avisering runt ' + a + ', avfärd runt ' + l, goDay:'Resa: avfärdstiden räknas ut samma dag', goNow:'Resa: dags att åka', goBlind:'Resa: länken saknar position, vanlig avisering 2 h före start', goSave:'Spara händelsen för att aktivera resan', '0':'Ingen', '15':'15 min', '30':'30 min', '60':'1 h', '120':'2 h', v:'Dagen före 18:00', one:'Påminnelse: ', many:'Påminnelser: ', and:' och ', off:'Ingen påminnelse', past:'Påminnelsetiderna har passerat', auto:'Automatisk inställning', back:'Tillbaka till automatisk', serie:'Gäller hela serien', fail:'Inställningen sparades inte: ' },
    mk:{ open:'BÖRSEN ÖPPEN', pre:'FÖRHANDEL', shut:'BÖRSEN STÄNGD' }, mst:{ open:'börsen öppen', pre:'förhandel', shut:'börsen stängd' },
    since:'mot stängning', div:'Utdelning', yr:' /år', pw:'Husets effekt',
    lbAll:'HELDAG', lbNow:'PÅGÅR', lbNext:'NÄSTA', next:'Nästa ', inW:'om ', left:n => ' · ' + n + ' min kvar',
    task:'Uppgift', doneL:'✓ klar', dueDay:'ska göras den dagen', holiday:'helgdag', dU:' d', loading:'Laddar…',
    views:['AGENDA','DAG','VECKA','MÅNAD'], overdue:'Försenade', pastDue:n => n + ' d efter förfallodag', todo:'att göra',
    noDate:'Utan datum', todayL:'Idag', tomorrow:'I morgon',
    evdA:'Händelsedetaljer', titleL:'Titel', date:'Datum', start:'Start', end:'Slut', locL:'Plats', locPh:'Lägg till plats',
    descL:'Beskrivning', descPh:'Lägg till beskrivning', save:'Spara', del:'Ta bort', delSure:'Ta bort på riktigt?',
    scThis:'Denna händelse', scFut:'Denna och följande', roNote:'Skrivskyddad kalender: ändra den vid källan',
    noUpd:'Kalendern tillåter borttagning, inte ändring', saving:'Skickar…',
    rrW:(n, d) => (n > 1 ? 'Var ' + n + ':e vecka' : 'Varje vecka') + ': ' + d, newEv:'Ny händelse', create:'Skapa', needT:'Ange en titel', event:'Händelse', addAria:'Lägg till en händelse eller uppgift', ph:'Lägg till en händelse eller uppgift…', exH:'Skriv med vanliga ord, till exempel:',
    ex:r => ['möte fredag kl 10' + (r ? ' påminn 30 min' : ''), 'uppgift: vattna blommorna lördag', 'torsdag kl 14-16 teammöte'], due:'senast ', nodate:'utan datum', remind:m => '🔔 påminnelse ' + m + ' före', noRemind:'🔕 utan påminnelse', overlaps:t => 'krockar med ”' + t + '”', add:'Lägg till', noTarget:'Ingen kalender eller lista att skriva till', rrY:'Varje år', rrM:'Varje månad', rrD:'Varje dag',
    sugg:'Förslag', clickAdd:'✦ klicka för att lägga till', gToday:'idag', gTomorrow:'i morgon', gTask:'uppgift:',
    gWd:['söndag', 'måndag', 'tisdag', 'onsdag', 'torsdag', 'fredag', 'lördag'],
    g:{ rain:'☂ regn väntas', sun:'☀ soligt fönster', frost:'❄ frost på morgonen', habit:t => '↻ brukar: ' + t, seen:n => n + ' av de senaste 4 veckorna' },
    gq:{ sun:'tvätt', frost:'skrapa bilen' },
    yrs:(n, k) => k === 'b' ? 'fyller ' + n : n + ' år', srcs:'Källor', recv:'mottaget ', recvTip:'senaste data från Home Assistant', resync:'Läs om ', syncing:'omläsning begärd…',
    syncFail:' · läsning misslyckades', unav:'källan är otillgänglig i Home Assistant', fetchFail:'Home Assistant kunde inte läsa händelserna', retry:'⟳ för att försöka igen', local:'lagrad i Home Assistant, inget att synka' },
};

// clé de comparaison : minuscules, sans accents ni ponctuation
const nccNorm = s => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '');
// mots EN/SV ramenés au français avant l'analyse du champ d'ajout
const NCC_TR = Object.assign(Object.create(null), { monday:'lundi', tuesday:'mardi', wednesday:'mercredi', thursday:'jeudi', friday:'vendredi', saturday:'samedi', sunday:'dimanche',
  måndag:'lundi', tisdag:'mardi', onsdag:'mercredi', torsdag:'jeudi', fredag:'vendredi', lördag:'samedi', söndag:'dimanche',
  tomorrow:'demain', imorgon:'demain', today:'aujourd\'hui', idag:'aujourd\'hui', remind:'rappel', påminn:'rappel', task:'tâche', uppgift:'tâche' });
/* Lien Google Maps d'un lieu, ou ''. Mêmes hôtes que le script de rappels : l'adresse finit dans un href et dans un
   appel de service, un domaine qui ne fait que ressembler à Google doit être refusé des deux côtés. */
const NCC_MAPS_SHORT = ['maps.app.goo.gl', 'goo.gl'];
const nccMaps = loc => {
  for (const m of String(loc || '').match(/https:\/\/[^\s<>"']+/g) || []) {
    const url = m.replace(/[).,;]+$/, '');
    let u; try { u = new URL(url); } catch (e) { continue; }
    const h = u.hostname, p = u.pathname;
    if (u.username || u.password || u.port) continue;
    if (NCC_MAPS_SHORT.includes(h) ? h !== 'goo.gl' || p.startsWith('/maps/')
      : /^(www\.|maps\.)?google\.(com|[a-z]{2}|com?\.[a-z]{2})$/.test(h) && (p === '/maps' || p.startsWith('/maps/') || (h.startsWith('maps.') && p === '/'))) return url;
  }
  return '';
};
const nccEsc = s => String(s == null ? '' : s).replace(/[&<>"']/g, ch => ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' })[ch]);
const nccSameDay = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
const nccDay = d => new Date(d.getFullYear(), d.getMonth(), d.getDate());
const nccAdd = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
const nccYmd = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
// HA : chaîne en abonnement, {date}/{dateTime} en REST ; une date seule = journée entière (fin exclusive)
function nccParse(v){
  if (!v) return null;
  if (typeof v === 'object') v = v.dateTime || v.date;
  if (/^\d{4}-\d{2}-\d{2}$/.test(v)) { const [y, m, d] = v.split('-').map(Number); return { d:new Date(y, m - 1, d), date:true }; }
  const d = new Date(v); return isNaN(d) ? null : { d, date:false };
}
function nccColor(c){
  if (!c) return null;
  c = String(c).trim();
  const m = /^#?([0-9a-f]{6})$/i.exec(c);
  if (m) { const n = parseInt(m[1], 16); return ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255); }
  if (/^\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}$/.test(c)) return c;
  if (/^--[\w-]+$/.test(c)) return 'var(' + c + ')';
  return null;
}
// couleur et nature d'un calendrier : une seule règle pour la card et les pastilles de l'éditeur
function nccIsHol(hass, x){
  if (x.holiday != null) return !!x.holiday;
  const e = hass && hass.entities && hass.entities[x.entity];
  return !!(e && e.platform === 'holiday');
}
function nccCalColor(x, i, hol, reg){ return nccColor(x.color) || (hol ? 'var(--ncc-dis)' : reg || NCC_PAL[i % NCC_PAL.length]); }

const NCC_VARS = '--ncc-cy: var(--rgb-primary-color, 0,229,255); --ncc-uv: var(--rgb-accent-color, 124,77,255); --ncc-grn: var(--rgb-success-color, 74,242,161); --ncc-amb: var(--rgb-warning-color, 255,173,51); --ncc-red: var(--rgb-error-color, 255,61,80); --ncc-dis: var(--rgb-primary-text-color, 140,135,160);';
const NCC_CSS_VARS = `
:host{
  ${NCC_VARS}
  --page-fg: var(--primary-text-color, #cfc4e8);
  /* un texte se dérive de la couleur de texte du thème : ses couleurs primaire, secondaire et désactivée sont trop sombres pour écrire */
  --note: color-mix(in srgb, var(--page-fg) 74%, transparent); --cy-t: color-mix(in srgb, rgb(var(--ncc-cy)) 40%, var(--page-fg));
  --hair: rgba(var(--ncc-uv),.2); --page-bg: var(--card-background-color, var(--ha-card-background, #0a0810));
  --f-disp: var(--ncc-font-display, 'Orbitron','Eurostile','Bahnschrift','DIN Alternate',system-ui,sans-serif);
  --f-mono: var(--ncc-font-mono, 'JetBrains Mono','Cascadia Mono','Consolas','SF Mono',ui-monospace,monospace);
}
/* sur chaque élément et pas sur :host : --c est posé par les descendants */
*{ --ct:color-mix(in srgb, rgb(var(--c)) 65%, var(--page-fg)); }
/* thème sombre : on monte la seule luminosité, le mélange avec un texte cyan ternit la teinte */
@supports (color:oklch(from red max(l, .76) c h)){
  :host([data-dark]) *{ --ct:oklch(from rgb(var(--c)) max(l, .76) c h); }
  :host([data-dark]) .tk .st em{ color:oklch(from rgb(var(--d)) max(l, .77) c h); }
  :host([data-dark]) .evd-f .dl{ color:oklch(from rgb(var(--ncc-red)) max(l, .77) c h); }
  :host([data-dark]) .cd{ color:oklch(from rgb(var(--ncc-amb)) max(l, .78) c h); }
}`;

const NCC_CSS_CARD = `
:host{ display:block; contain:layout style; }
ha-card{ contain:layout style paint; box-sizing:border-box; width:100%; overflow:hidden; }
.wrap{ container-type:inline-size; }
`;

const NCC_CSS_COMP = `
.nc{ --r:7px; --fill:.13; --glow:14px; --edge:3px; --dens:1.1;
  padding:12px 12px 8px; display:flex; flex-direction:column; gap:8px; min-width:0;
  font:12px/1.5 var(--f-mono); color:var(--page-fg); position:relative; box-sizing:border-box; }
.nc-title{ font-family:var(--f-disp); font-weight:700; font-size:13px; letter-spacing:.18em;
  color:var(--cy-t); text-shadow:0 0 8px rgba(var(--ncc-cy),.9); white-space:nowrap;
  animation:flick 11s linear infinite; animation-delay:var(--ph0); }
@keyframes flick{ 0%,91%,93.5%,95%,100%{ opacity:1; } 92%,94.5%{ opacity:.35; text-shadow:none; } }
.nc-views{ display:flex; gap:2px; padding:2px; border-radius:8px; border:1px solid var(--hair); flex:none; }
.nc-nav{ display:flex; align-items:center; justify-content:center; gap:8px; margin:6px 0; }
.nc-nav > span{ min-width:10em; text-align:center; font:500 11px var(--f-disp); letter-spacing:.06em; color:var(--page-fg); }
.nc-nav > span::first-letter{ text-transform:uppercase; }
.nc-nav button{ flex:none; min-width:32px; height:28px; padding:0 8px; border-radius:7px; cursor:pointer; font:500 11px/1 var(--f-disp);
  border:1px solid rgba(var(--ncc-cy),.35); background:rgba(var(--ncc-cy),.06); color:var(--cy-t); }
.nc-nav button:hover{ background:rgba(var(--ncc-cy),.18); }
.nc-nav button:focus-visible{ outline:2px solid rgb(var(--ncc-cy)); outline-offset:1px; }
.nc-nav .ko{ font-size:10.5px; color:rgb(var(--ncc-red)); }
.nc-views b{ font:700 10px var(--f-disp); letter-spacing:.08em; padding:4px 7px; border-radius:6px; color:var(--note); cursor:pointer; }
.nc-add{ display:flex; flex-direction:column; gap:6px; margin:8px 0 4px; }
.nc-in{ display:flex; gap:6px; align-items:stretch; }
.nc-plus{ flex:none; width:32px; border-radius:8px; border:1px solid rgba(var(--ncc-cy),.95); background:rgba(var(--ncc-cy),.28);
  color:var(--cy-t); font:600 18px/1 var(--f-mono); cursor:pointer; padding:0; }
.nc-plus:hover, .nc-plus:focus-visible{ outline:none; background:rgba(var(--ncc-cy),.16); box-shadow:0 0 10px rgba(var(--ncc-cy),.4); }
.nc-add input{ flex:1; min-width:0; width:100%; box-sizing:border-box; padding:7px 10px; border-radius:8px; border:1px solid rgba(var(--ncc-cy),.85);
  background:rgba(var(--ncc-cy),.1); color:var(--page-fg); font:12px var(--f-mono); }
.nc-add input::placeholder{ color:var(--note); opacity:1; font-style:italic; }
.nc-add input:focus-visible{ outline:none; box-shadow:0 0 0 1px rgb(var(--ncc-cy)),0 0 10px rgba(var(--ncc-cy),.4); }
.nc-prev{ display:flex; align-items:center; gap:8px; flex-wrap:wrap; font-size:11px; padding:6px 9px; border-radius:8px;
  border:1px dashed rgba(var(--c),.6); background:rgba(var(--c),.07); color:var(--page-fg); }
.nc-prev .k{ color:var(--note); }
.nc-prev .warn{ color:rgb(var(--ncc-amb)); }
.nc-prev button{ margin-left:auto; font:500 10px var(--f-disp); letter-spacing:.08em; cursor:pointer; padding:4px 10px; border-radius:6px;
  border:1px solid rgb(var(--c)); background:rgba(var(--c),.15); color:var(--ct); }
.nc-prev button:disabled{ opacity:.5; cursor:default; }
.nc-views b.on{ color:var(--page-fg); background:rgba(var(--ncc-cy),.2); box-shadow:inset 0 -2px 0 currentColor, 0 0 8px rgba(var(--ncc-cy),.6); }

.now{ display:grid; grid-template-columns:auto minmax(0,1fr) auto; gap:3px 10px; align-items:baseline;
  padding:8px 10px; border-radius:var(--r); background:rgba(var(--c),var(--fill));
  border-left:var(--edge) solid rgb(var(--c)); box-shadow:0 0 var(--glow) rgba(var(--c),.35); }
.now .lb{ font:700 10px var(--f-disp); letter-spacing:.14em; color:var(--ct); }
.now .tt{ font-weight:700; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.now .tm{ font-variant-numeric:tabular-nums; color:var(--note); font-size:11px; white-space:nowrap; }
.nc{ background-image:radial-gradient(120% 90% at 0% 0%, rgba(var(--acc,0,0,0),calc(.16*var(--cham,0))), transparent 62%),
  radial-gradient(90% 70% at 100% 100%, rgba(var(--wx,0,0,0),calc(.12*var(--wxa,0))), transparent 65%);
  box-shadow:inset 0 0 var(--amb-r,0px) var(--amb-g,transparent); border-radius:var(--ha-card-border-radius,12px); }
.nc.fx-g{ isolation:isolate; }
.nc.fx-g::before{ content:""; position:absolute; inset:0; border-radius:inherit; pointer-events:none; z-index:5;
  opacity:var(--grain,0); mix-blend-mode:overlay;
  background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 .9 0'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E"); }
.nc.fx-b .ev{ backdrop-filter:blur(var(--evb,0px)); -webkit-backdrop-filter:blur(var(--evb,0px)); }
:host(.low) .nc.fx-b .ev{ backdrop-filter:none; -webkit-backdrop-filter:none; }
.now .hx .pw{ color:var(--amb-t, var(--page-fg)); font-weight:500; }
.now.tko{ grid-template-columns:minmax(0,1fr); }
.now .tk{ grid-column:1/-1; display:flex; align-items:center; gap:4px 14px; font-size:10.5px; min-width:0;
  color:var(--note); font-variant-numeric:tabular-nums; padding-top:3px; border-top:1px dashed var(--hair); }
.now.tko .tk{ border-top:0; padding-top:0; }
.tk .mk{ display:inline-flex; align-items:center; gap:5px; font-family:var(--f-disp); font-size:10px; font-weight:700; letter-spacing:.12em; white-space:nowrap; }
.tk .mk i{ width:6px; height:6px; border-radius:50%; background:var(--note); opacity:.5; }
.tk.open .mk i{ background:rgb(var(--ncc-grn)); opacity:1; box-shadow:0 0 6px rgb(var(--ncc-grn)); animation:blip 2.2s ease-in-out infinite; animation-delay:var(--ph0); }
.tk.pre .mk i{ background:rgb(var(--ncc-amb)); opacity:.9; box-shadow:0 0 5px rgb(var(--ncc-amb)); }
.tk.open .mk{ color:rgb(var(--ncc-grn)); }
.tk.pre .mk{ color:rgb(var(--ncc-amb)); }
.tk .ss{ display:flex; gap:14px; min-width:0; flex:1; overflow:hidden; }
.tk .st{ display:inline-flex; align-items:baseline; gap:5px; cursor:default; white-space:nowrap; min-width:0; }
.tk .st .nm{ overflow:hidden; text-overflow:ellipsis; min-width:2.5em; }
.tk .st b, .tk .st em{ flex:none; }
.tk .st b{ color:var(--page-fg); font-weight:500; }
.tk .st em{ font-style:normal; font-weight:700; color:rgb(var(--d)); }
.tk .st.tick em{ animation:tkf 1.2s ease-out; }
@keyframes tkf{ 0%{ background:rgba(var(--d),.35); } 100%{ background:transparent; } }
.tk.in .ss{ animation:tkin .7s ease-out both; animation-delay:var(--age); }
@keyframes tkin{ 0%{ opacity:0; transform:translateY(4px); filter:brightness(2); } 15%{ opacity:1; } 25%{ opacity:.35; }
  40%{ opacity:1; transform:none; } 100%{ filter:none; } }
.tk .pg{ display:inline-flex; gap:3px; margin-left:auto; }
.tk .pg i{ width:4px; height:4px; border-radius:50%; background:var(--note); opacity:.4; }
.tk .pg i.on{ background:rgb(var(--ncc-cy)); opacity:1; box-shadow:0 0 4px rgb(var(--ncc-cy)); }
.now .hx{ grid-column:1/-1; justify-self:end; display:inline-flex; align-items:center; gap:6px; font-size:10.5px; color:var(--note);
  padding-left:10px; border-left:1px solid var(--hair); font-variant-numeric:tabular-nums; }
@container (min-width:560px){ .now{ grid-template-columns:auto minmax(0,1fr) auto auto; } .now .hx{ grid-column:auto; } }
.bar{ grid-column:1/-1; height:var(--ph); border-radius:var(--ph); background:rgba(var(--c),.15); overflow:hidden; }
.bar b{ display:block; height:100%; background:rgb(var(--c)); box-shadow:0 0 8px rgb(var(--c)); position:relative; overflow:hidden; }
.bar b::after{ content:""; position:absolute; inset:0; width:40%;
  background:linear-gradient(90deg, transparent, rgba(255,255,255,.55), transparent);
  animation:shine 3.2s ease-in-out infinite; animation-delay:var(--ph0); }
@keyframes shine{ from{ transform:translateX(-100%); } 60%,to{ transform:translateX(260%); } }
.next{ grid-column:1/-1; font-size:11px; color:var(--note); }
.next b{ color:var(--page-fg); font-weight:500; }
.cd{ color:rgb(var(--ncc-amb)); font-variant-numeric:tabular-nums; }
.cd.soon{ animation:blip 1s steps(2) infinite; animation-delay:var(--ph0); }
@keyframes blip{ 50%{ opacity:.25; } }

/* ── semaine ── */
.wk{ display:grid; grid-template-columns:30px repeat(7,minmax(0,1fr)); font-size:10px; border-radius:var(--r);
  background:radial-gradient(circle at 50% 18%, rgba(var(--ncc-uv),.09), transparent 62%); }
.wk .dh{ text-align:center; font:700 10px var(--f-disp); letter-spacing:.06em; color:var(--note); padding:2px 0 4px; }
.wk .dh.today{ color:var(--cy-t); text-shadow:0 0 6px rgba(var(--ncc-cy),.6); }
.wk .dh big{ display:block; font-size:13px; font-weight:700; }
.wk .dh.today big{ animation:dayglow 4s ease-in-out infinite; animation-delay:var(--ph0); }
@keyframes dayglow{ 50%{ text-shadow:0 0 calc(6px + 10px*var(--pulse)) rgba(var(--ncc-cy),.9); } }
.wk .dh.hol{ color:var(--page-fg); }
.wk .ad{ min-height:18px; padding:2px 1px; display:flex; flex-direction:column; gap:2px; border-bottom:1px solid var(--hair); min-width:0; }
.chip{ font-size:9.5px; line-height:1.3; padding:1px 4px; border-radius:calc(var(--r)*.6);
  background:rgba(var(--c),calc(var(--fill) + .08)); border-left:2px solid rgb(var(--c));
  white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
.chip.task::before{ content:"☐ "; } .chip.task.done{ text-decoration:line-through; opacity:.55; }
.chip.task.done::before{ content:"☑ "; }
.hrs{ position:relative; }
.hrs .hl{ position:absolute; left:0; right:0; border-top:1px solid var(--hair); }
.hrs .hn{ position:absolute; right:4px; transform:translateY(-50%); color:var(--note); font-variant-numeric:tabular-nums; font-size:10px; white-space:nowrap; }
.col{ position:relative; border-left:1px solid var(--hair); }
.col .hl{ position:absolute; left:0; right:0; border-top:1px solid var(--hair); }
.col.today{ background:rgba(var(--ncc-cy),.035); overflow:hidden; }
.col.today::after{ content:""; position:absolute; left:0; right:0; top:0; height:38px; pointer-events:none;
  background:linear-gradient(180deg, transparent, rgba(var(--ncc-cy),calc(.10*var(--scan))), transparent);
  animation:scan 9s linear infinite; animation-delay:var(--ph0); }
@keyframes scan{ from{ transform:translateY(-40px); } to{ transform:translateY(var(--colh)); } }
.col.hol{ background:repeating-linear-gradient(135deg, rgba(var(--ncc-dis),.07) 0 6px, transparent 6px 12px); }
.ev{ position:absolute; box-sizing:border-box; padding:2px 4px; overflow:hidden; font-size:9.5px; z-index:1;
  line-height:1.25; border-radius:var(--r); background:rgba(var(--c),var(--fill));
  border-left:var(--edge) solid rgb(var(--c)); box-shadow:0 0 var(--glow) rgba(var(--c),.4);
  transition:filter .2s ease, transform .2s ease; }
.ev:hover{ filter:brightness(1.35); transform:scale(1.03); z-index:2; }
.ev b{ display:block; font-weight:700; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
.ev span{ color:var(--note); font-variant-numeric:tabular-nums; }
.ev.ghost{ background:repeating-linear-gradient(135deg, rgba(var(--c),.10) 0 6px, transparent 6px 12px);
  border:1px dashed rgba(var(--c),.7); border-left:var(--edge) dashed rgba(var(--c),.8); box-shadow:none;
  opacity:var(--ghost); font-style:italic; z-index:0; cursor:default; transition:opacity .2s ease; }
.ev.ghost[data-ghost], .row.ghost[data-ghost]{ cursor:pointer; }
.ev.ghost:hover, .row.ghost:hover, .ev.ghost:focus-visible, .row.ghost:focus-visible{ opacity:1; }
.ev.ghost b i{ font-style:normal; }
@container (max-width:520px){ .wk:not(.d1) .ev.ghost b span{ display:none; } .wk:not(.d1) .ev.ghost b{ text-align:center; font-size:13px; text-overflow:clip; } }
.ev.ghost:hover{ filter:none; transform:none; z-index:0; }
.row.ghost{ background:repeating-linear-gradient(135deg, rgba(var(--c),.08) 0 6px, transparent 6px 12px); border-left-style:dashed;
  opacity:var(--ghost); font-style:italic; transition:opacity .2s ease; }
.row.ghost[data-ghost] .k::before{ content:"✦ "; }
.ev.cur{ outline:1px solid rgba(var(--c),.8); animation:beat 2.6s ease-in-out infinite; animation-delay:var(--ph0); }
@keyframes beat{ 50%{ box-shadow:0 0 calc(var(--glow)*(1 + 1.2*var(--pulse))) rgba(var(--c),.75); } }
.nl{ position:absolute; left:-1px; right:0; height:2px; background:rgb(var(--ncc-red)); z-index:3;
  box-shadow:0 0 var(--ng) rgb(var(--ncc-red)), 0 0 calc(var(--ng)/2) rgb(var(--ncc-red));
  animation:nlp 2.6s ease-in-out infinite; animation-delay:var(--ph0); }
@keyframes nlp{ 50%{ opacity:calc(1 - .35*var(--pulse));
  box-shadow:0 0 calc(var(--ng)*(1 + 1.5*var(--pulse))) rgb(var(--ncc-red)), 0 0 var(--ng) rgb(var(--ncc-red)); } }
.nl::before, .nl::after{ content:""; position:absolute; left:-4px; top:-3px; width:8px; height:8px; border-radius:50%; }
.nl::before{ background:rgb(var(--ncc-red)); box-shadow:0 0 var(--ng) rgb(var(--ncc-red)); }
.nl::after{ border:1px solid rgb(var(--ncc-red)); animation:ping 2.6s ease-out infinite; animation-delay:var(--ph0); }
@keyframes ping{ from{ transform:scale(1); opacity:.9; } 70%,to{ transform:scale(3.2); opacity:0; } }

/* ── jour : la grille de la semaine sur une seule colonne ── */
.wk.d1{ grid-template-columns:38px minmax(0,1fr); font-size:11px; }
.wk.d1 .dh{ text-align:left; padding-left:8px; }
.wk.d1 .ev{ font-size:11px; padding:3px 8px; }
.wk.d1 .ev span{ margin-right:10px; }
.wk.d1 .chip{ font-size:10.5px; }

/* ── agenda : 7 jours glissants, tâches mêlées aux événements ── */
.ag{ display:flex; flex-direction:column; gap:calc(10px*var(--dens)); }
.ag h4{ margin:0 0 calc(4px*var(--dens)); font:700 10px var(--f-disp); letter-spacing:.14em; color:var(--note); text-transform:uppercase; }
.ag h4.today{ color:var(--cy-t); }
.ag h4.late{ color:rgb(var(--ncc-amb)); }
.row{ display:grid; grid-template-columns:var(--rt,76px) minmax(0,1fr) auto; gap:8px; align-items:center;
  padding:calc(5px*var(--dens)) 8px; border-radius:var(--r); font-size:calc(12px*var(--dens));
  border-left:var(--edge) solid rgb(var(--c)); background:rgba(var(--c),calc(var(--fill)*.55));
  transition:background .2s ease, transform .2s ease; }
.row + .row{ margin-top:calc(3px*var(--dens)); }
.row:hover{ transform:translateX(2px); background:rgba(var(--c),var(--fill)); }
.row.cur{ background:rgba(var(--c),var(--fill)); box-shadow:0 0 var(--glow) rgba(var(--c),.4); }
.row.hol{ font-style:italic; }
.row .t{ font-variant-numeric:tabular-nums; color:var(--note); font-size:10.5px; white-space:nowrap; }
.row .s{ min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.row .k{ font-size:9.5px; color:var(--note); white-space:nowrap; overflow:hidden; text-overflow:ellipsis; max-width:140px; }
.row.task .s{ display:flex; align-items:center; gap:7px; cursor:pointer; }
.row.task input{ accent-color:rgb(var(--c)); margin:0; flex:none; }
.row.task.done .s{ text-decoration:line-through; opacity:.5; }
.row.task.hot{ border-left-color:color-mix(in oklab, rgb(var(--ncc-red)) calc(var(--h)*100%), rgb(var(--ncc-amb)));
  animation:heat 2.4s ease-in-out infinite; animation-delay:var(--ph0); }
@keyframes heat{ 50%{ box-shadow:0 0 calc(var(--glow)*var(--h)*(1 + var(--pulse))) rgba(var(--ncc-red),calc(.25 + .45*var(--h))); } }
.row .heat{ display:inline-block; width:34px; height:4px; border-radius:4px; margin-right:6px; vertical-align:middle;
  background:rgba(var(--ncc-red),.15); overflow:hidden; }
.row .heat i{ display:block; height:100%; width:calc(var(--h)*100%);
  background:linear-gradient(90deg, rgb(var(--ncc-amb)), rgb(var(--ncc-red))); box-shadow:0 0 6px rgb(var(--ncc-red)); }
.row.task:not(.done):not(.hot){ animation:todo 5s ease-in-out infinite; animation-delay:calc(var(--ph0) - var(--i)*1.3s); }
@keyframes todo{ 50%{ border-left-color:rgba(var(--c),calc(1 - .55*var(--pulse))); } }
.row.task.justdone .s, .cd-ev.task.justdone .s{ background:linear-gradient(rgb(var(--c)),rgb(var(--c))) no-repeat 0 55% / 0 1px;
  animation:strike .5s ease-out forwards; animation-delay:var(--age); text-decoration:none; }
@keyframes strike{ to{ background-size:100% 1px; } }
.row.task.justdone input, .cd-ev.task.justdone input{ animation:tick .6s ease-out; animation-delay:var(--age); }
@keyframes tick{ 40%{ transform:scale(1.5); filter:drop-shadow(0 0 6px rgb(var(--c))); } }
.empty{ font-size:11px; color:var(--note); padding:2px 8px; font-style:italic; }
@container (max-width:420px){ .row{ grid-template-columns:var(--rt2,72px) minmax(0,1fr); } .row .k{ display:none; } }

/* ── compact ── */
.nc.cpt[data-cp]{ cursor:pointer; }
.nc.cpt:focus-visible{ outline:2px solid rgb(var(--ncc-cy)); outline-offset:-2px; border-radius:inherit; }
.cp-head{ display:flex; align-items:center; gap:8px; min-width:0; }
.cp-head .d{ font-size:10.5px; font-weight:700; color:var(--note); margin-right:auto; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; min-width:0; }
.cp-head .d::first-letter{ text-transform:uppercase; }
.cp-x{ flex:none; width:26px; height:24px; border-radius:7px; cursor:pointer; font-size:13px; line-height:1; padding:0;
  border:1px solid rgba(var(--ncc-cy),.95); background:rgba(var(--ncc-cy),.28); color:var(--cy-t); }
/* colonne étroite : les onglets passent sur leur propre ligne, la date reste lisible */
@container (max-width:460px){
  .cp-head:has(.nc-views){ flex-wrap:wrap; }
  .cp-head:has(.nc-views) .d{ flex:1 1 0; }
  .cp-head .nc-views{ order:1; flex:1 0 100%; }
  .cp-head .nc-views b{ flex:1; text-align:center; padding:6px 2px; }
}
.cp-x:hover{ background:rgba(var(--ncc-cy),.18); box-shadow:0 0 8px rgba(var(--ncc-cy),.35); }
.cp-late{ display:flex; align-items:center; gap:7px; font-size:11px; color:rgb(var(--ncc-amb)); padding:0 2px; }
.cp-late i{ width:6px; height:6px; border-radius:50%; background:rgb(var(--ncc-amb)); box-shadow:0 0 6px rgb(var(--ncc-amb));
  animation:blip 2.2s ease-in-out infinite; animation-delay:var(--ph0); }
.cp-err{ font-size:10.5px; color:rgb(var(--ncc-red)); padding:0 2px; }
.nc-srcs{ display:flex; gap:6px; flex-wrap:wrap; margin:2px 0 6px; }
.src{ display:inline-flex; align-items:center; gap:6px; font-size:10.5px; padding:3px 8px; max-width:100%; box-sizing:border-box;
  border-radius:999px; border:1px solid rgba(var(--c),.45); background:rgba(var(--c),.08); color:var(--page-fg); user-select:none; }
.src i{ flex:none; width:7px; height:7px; border-radius:50%; background:rgb(var(--c)); box-shadow:0 0 6px rgb(var(--c)); }
.src .sn{ overflow:hidden; text-overflow:ellipsis; white-space:nowrap; min-width:0; }
.src em{ font-style:normal; font-size:9px; color:var(--note); white-space:nowrap; }
.src .ro{ font:700 10px var(--f-disp); letter-spacing:.06em; padding:1px 4px; border-radius:4px; border:1px solid var(--hair); color:var(--note); }
.src .rf{ border:0; background:none; color:rgb(var(--ncc-amb)); cursor:pointer; padding:0 0 0 2px; font-size:12px; line-height:1; }
.src .rf:disabled{ cursor:default; }
.src.syncing .rf{ animation:sp .8s linear infinite; }
.src.syncing i{ animation:blip .5s steps(2) infinite; }
.src.syncing em{ display:inline-block; animation:wake .9s ease-in-out; }
.src.err{ border-color:rgba(var(--ncc-red),.7); }
.src.err::after{ content:""; flex:none; width:0; height:0; margin-left:2px;
  border-left:5px solid transparent; border-right:5px solid transparent; border-bottom:8px solid rgb(var(--ncc-red));
  filter:drop-shadow(0 0 3px rgb(var(--ncc-red))); animation:blip 1.8s ease-in-out infinite; animation-delay:var(--ph0); }
@keyframes sp{ to{ transform:rotate(360deg); } }
@keyframes wake{ 40%{ transform:translateX(-5px); opacity:.3; } }
.cdays{ display:flex; flex-direction:column; }
.cd-day{ display:grid; grid-template-columns:42px minmax(0,1fr) auto; gap:10px; align-items:start; padding:7px 2px; }
.cd-day + .cd-day{ border-top:1px solid var(--hair); }
.cd-dt{ display:flex; flex-direction:column; align-items:center; line-height:1.08; font-family:var(--f-disp); color:var(--note);
  padding-right:9px; border-right:2px solid var(--hair); }
.cd-dt small{ font-size:10px; font-weight:700; letter-spacing:.1em; text-transform:uppercase; }
.cd-dt b{ font-size:17px; font-weight:700; color:var(--page-fg); }
.cd-day.today .cd-dt{ color:var(--cy-t); border-right-color:rgb(var(--ncc-cy)); }
.cd-day.today .cd-dt b{ color:var(--cy-t); text-shadow:0 0 8px rgba(var(--ncc-cy),.65); }
.cd-day.hol:not(.today) .cd-dt b{ color:var(--page-fg); }
.cd-evs{ display:flex; flex-direction:column; gap:3px; min-width:0; }
.cd-ev{ display:grid; grid-template-columns:var(--tw,4.2em) minmax(0,1fr); gap:1px 8px; align-items:baseline; min-width:0;
  font-size:12px; line-height:1.35; padding:2px 6px 2px 7px; border-left:2px solid rgb(var(--c)); border-radius:0 var(--r) var(--r) 0; }
.cd-ev .t{ font-size:10.5px; color:var(--note); font-variant-numeric:tabular-nums; white-space:nowrap; }
.cd-ev .s{ min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.cd-ev.ad{ background:rgba(var(--c),calc(var(--fill)*.7)); }
.cd-ev.ad .t{ font:700 10px var(--f-disp); letter-spacing:.08em; text-transform:uppercase; color:var(--ct); }
.cd-ev.cur{ background:rgba(var(--c),var(--fill)); box-shadow:0 0 var(--glow) rgba(var(--c),.35); }
.cd-ev.cur .s{ color:var(--ct); text-shadow:0 0 6px rgba(var(--c),.45); font-weight:700; }
.cd-ev .cbar{ grid-column:2; height:3px; border-radius:3px; background:rgba(var(--c),.18); overflow:hidden; margin-top:2px; }
.cd-ev .cbar b{ display:block; height:100%; background:rgb(var(--c)); box-shadow:0 0 6px rgb(var(--c)); }
.cd-ev.task label{ display:flex; align-items:center; gap:6px; cursor:pointer; }
.cd-ev.task input{ accent-color:rgb(var(--c)); margin:0; }
.cd-ev.task.done .s{ text-decoration:line-through; opacity:.5; }
.cd-ev.hol, .chip.hol, .me.hol{ font-style:italic; }
.cd-more{ font-size:10.5px; color:var(--note); padding-left:9px; }
.cd-none{ font-size:11.5px; color:var(--note); font-style:italic; padding:2px 0 0 2px; }
.cd-wx{ text-align:center; font-size:10.5px; color:var(--note); white-space:nowrap; font-variant-numeric:tabular-nums; line-height:1.2; min-width:40px; }
.cd-wx i{ display:block; font-style:normal; font-size:15px; color:color-mix(in srgb, rgb(var(--w)) 50%, var(--page-fg)); text-shadow:0 0 6px rgba(var(--w),.6); }
.cd-wx b{ color:var(--page-fg); font-weight:500; }
.cp-more{ display:flex; justify-content:center; align-items:center; gap:8px; padding:6px 0 2px; border-top:1px dashed var(--hair);
  font:700 10px var(--f-disp); letter-spacing:.16em; color:var(--note); cursor:pointer; }
.nc.cpt[data-cp]:hover .cp-more, .cp-more:hover{ color:var(--cy-t); text-shadow:0 0 6px rgba(var(--ncc-cy),.5); }
.xp-in{ animation:xpin .5s ease-out both; animation-delay:var(--age); }
@keyframes xpin{ 0%{ opacity:0; transform:translateY(-6px); filter:brightness(1.8); } 18%{ opacity:1; } 28%{ opacity:.4; }
  45%{ opacity:1; transform:none; } 100%{ filter:none; } }
.pop{ animation:pop 1.4s ease-out both; animation-delay:var(--age); }
@keyframes pop{ 0%{ opacity:0; transform:scale(.94); filter:brightness(2.4); } 8%{ opacity:1; } 12%{ opacity:.2; } 18%{ opacity:1; }
  24%{ opacity:.5; } 32%{ opacity:1; transform:scale(1.02); filter:brightness(1.8); } 100%{ transform:scale(1); filter:none; } }

/* ── mois glissant ── */
.mo{ display:grid; grid-template-columns:repeat(7,minmax(0,1fr)); gap:2px; }
.mo .mh{ text-align:center; font:700 10px var(--f-disp); letter-spacing:.08em; text-transform:uppercase; color:var(--note); padding-bottom:3px; }
.mo .mc{ min-height:60px; min-width:0; padding:2px 3px 3px; border-radius:calc(var(--r)*.7); border:1px solid var(--hair);
  display:flex; flex-direction:column; gap:1px; background:rgba(var(--ncc-uv),.025); }
.mo .mc.out{ opacity:.65; }
.mo .mc.we{ background:rgba(var(--ncc-uv),.06); }
.mo .mc.hol{ background:repeating-linear-gradient(135deg, rgba(var(--ncc-dis),.12) 0 5px, transparent 5px 10px); }
.mo .mc.hol .mn{ color:var(--page-fg); }
.mo .mc.today{ border-color:rgb(var(--ncc-cy)); box-shadow:inset 0 0 10px rgba(var(--ncc-cy),.3), 0 0 6px rgba(var(--ncc-cy),.35); }
.mo .mn{ font:700 10px var(--f-disp); color:var(--note); }
.mo .mc.today .mn{ color:var(--cy-t); text-shadow:0 0 6px rgba(var(--ncc-cy),.6); }
.mo .me{ display:flex; align-items:center; gap:3px; min-width:0; font-size:9px; line-height:1.35; white-space:nowrap; overflow:hidden; }
.mo .me span{ overflow:hidden; text-overflow:ellipsis; }
.mo .me i{ flex:none; width:5px; height:5px; border-radius:50%; background:rgb(var(--c)); box-shadow:0 0 4px rgb(var(--c)); }
.mo .me.ad{ background:rgba(var(--c),calc(var(--fill) + .07)); border-left:2px solid rgb(var(--c)); border-radius:2px; padding:0 3px; }
.mo .me.ad i{ display:none; }
.mo .me.task span::before{ content:"☐ "; }
.mo .mm{ font-size:8.5px; color:var(--note); }

[data-ev]{ cursor:pointer; }
[data-ev]:focus-visible{ outline:2px solid rgb(var(--c)); outline-offset:1px; }
@media (prefers-reduced-motion: reduce){ *, *::before, *::after{ animation:none !important; transition:none !important; } }
:host(.low) *, :host(.low) *::before, :host(.low) *::after{ animation:none !important; }
`;

const NCC_CSS_OV = `
.cp-pop{ position:fixed; inset:0; z-index:100; display:grid; place-items:center; padding:24px; box-sizing:border-box;
  background:rgba(4,2,10,.66); backdrop-filter:blur(3px); -webkit-backdrop-filter:blur(3px); }
:host(.low) .cp-pop{ backdrop-filter:none; -webkit-backdrop-filter:none; background:rgba(4,2,10,.8); }
.cp-pop > .nc{ width:min(920px,100%); max-height:calc(100vh - 48px); overflow:auto; border-radius:14px;
  border:1px solid rgba(var(--ncc-cy),.35); background:linear-gradient(rgba(var(--ncc-uv),.07),rgba(var(--ncc-uv),.07)), var(--page-bg);
  box-shadow:0 0 28px rgba(var(--ncc-cy),.2), 0 18px 48px rgba(0,0,0,.55); container-type:inline-size; }
/* fenêtre d'événement */
.evd-bg{ position:fixed; inset:0; z-index:102; background:rgba(4,2,10,.38); }
.evd{ position:fixed; left:0; top:0; z-index:103; width:min(340px, calc(100vw - 16px)); box-sizing:border-box;
  max-height:calc(100vh - 16px); overflow:auto; padding:12px 14px 12px 20px; border-radius:12px;
  font:12px/1.5 var(--f-mono); color:var(--page-fg); color-scheme:light dark;
  background:linear-gradient(160deg, rgba(var(--c),.18), rgba(var(--c),.03) 60%), color-mix(in oklab, var(--page-bg) 92%, transparent);
  border:1px solid rgba(var(--c),.55);
  box-shadow:inset 0 1px 0 rgba(255,255,255,.08), 0 0 22px rgba(var(--c),.3), 0 14px 36px rgba(0,0,0,.5);
  -webkit-backdrop-filter:blur(12px); backdrop-filter:blur(12px); animation:evdon .32s linear; }
:host(.low) .evd{ -webkit-backdrop-filter:none; backdrop-filter:none; background:linear-gradient(160deg, rgba(var(--c),.18), rgba(var(--c),.03) 60%), var(--page-bg); }
@keyframes evdon{ 0%{ opacity:0; transform:scale(.97); } 10%{ opacity:.8; } 16%{ opacity:.3; } 30%,100%{ opacity:1; transform:none; } }
.evd::before{ content:""; position:absolute; left:7px; top:12px; bottom:12px; width:3px; border-radius:3px;
  background:rgb(var(--c)); box-shadow:0 0 8px rgb(var(--c)), 0 0 16px rgba(var(--c),.6); }
.evd input, .evd textarea{ font:inherit; color:inherit; -webkit-text-fill-color:currentColor; min-width:0; box-sizing:border-box;
  background:rgba(var(--c),.06); border:1px solid transparent; border-radius:6px; padding:3px 6px; }
.evd :is(input,textarea):hover:not(:disabled){ border-color:rgba(var(--c),.35); }
.evd :is(input,textarea):focus-visible{ outline:none; border-color:rgb(var(--c)); box-shadow:0 0 8px rgba(var(--c),.45); }
.evd :is(input,textarea):disabled{ background:transparent; opacity:1; padding-left:0; padding-right:0; }
.evd-h{ display:flex; align-items:center; gap:8px; margin-bottom:6px; }
.evd input.evd-t{ flex:1; font:700 14px var(--f-disp); letter-spacing:.04em; color:var(--ct); text-shadow:0 0 6px rgba(var(--c),.45); }
.evd .cp-x{ flex:none; width:26px; height:26px; border-radius:7px; cursor:pointer; font:12px var(--f-mono);
  border:1px solid rgba(var(--c),.4); background:rgba(var(--c),.07); color:var(--ct); }
.evd-r{ display:grid; grid-template-columns:18px minmax(0,1fr); gap:8px; align-items:center; padding:3px 0; }
.evd-r > i{ font-style:normal; text-align:center; color:var(--ct); opacity:.85; }
.evd-when{ display:flex; flex-wrap:wrap; gap:4px 6px; align-items:center; }
.evd-when .tm{ display:inline-flex; align-items:center; gap:4px; }
.evd-when.ad .tm{ display:none; }
.evd-when .tm em{ font-style:normal; font-size:10.5px; color:var(--note); }
.evd-when input[type=time]{ width:7.6em; } .evd-when input[type=date]{ width:10.4em; }
.evd-ad{ display:inline-flex; align-items:center; gap:5px; font-size:11px; color:var(--note); }
.evd-ad input{ accent-color:rgb(var(--c)); margin:0; }
.evd-cal{ display:flex; align-items:center; gap:7px; min-width:0; }
.evd-cal b{ flex:none; width:9px; height:9px; border-radius:50%; background:rgb(var(--c)); box-shadow:0 0 6px rgb(var(--c)); }
.evd input.evd-loc, .evd textarea{ width:100%; }
.evd select{ flex:1; min-width:0; font:inherit; color:inherit; background:rgba(var(--c),.06); border:1px solid rgba(var(--c),.35); border-radius:6px; padding:2px 4px; }
.evd textarea{ resize:vertical; min-height:3em; }
.evd-sc{ display:flex; gap:3px; margin:8px 0 2px; padding:2px; border:1px solid var(--hair); border-radius:8px; }
.evd-sc label{ position:relative; flex:1; text-align:center; font-size:10.5px; padding:3px 4px; border-radius:6px; cursor:pointer; color:var(--note); }
.evd-sc input{ position:absolute; opacity:0; pointer-events:none; }
.evd-sc label:has(input:checked){ color:var(--ct); background:rgba(var(--c),.14); box-shadow:inset 0 0 6px rgba(var(--c),.35); }
.evd-sc label:has(input:focus-visible){ outline:1px solid rgb(var(--c)); }
.evd-r.evd-m{ align-items:start; } .evd-r.evd-m > i{ padding-top:7px; }
.evd-m > div{ display:flex; flex-wrap:wrap; align-items:center; gap:0 12px; min-height:32px; font-size:11px; color:var(--note); }
.evd-m a{ display:inline-flex; align-items:center; min-height:32px; font-size:12.5px; color:var(--ct); text-decoration:underline; text-underline-offset:3px; overflow-wrap:anywhere; }
.evd-m a:focus-visible{ outline:2px solid rgb(var(--c)); outline-offset:1px; }
.evd-r.rm{ align-items:start; } .evd-r.rm > i{ padding-top:5px; }
.rm-c{ display:flex; flex-wrap:wrap; gap:5px; }
.evd .rm-c button{ font:500 var(--rm-s)/1 var(--f-mono); min-height:30px; padding:0 9px; border-radius:var(--rm-r); cursor:pointer;
  color:var(--note); background:transparent; border:1px solid var(--hair); }
.evd .rm-c button:hover{ border-color:rgba(var(--c),.5); }
.evd .rm-c button[aria-pressed=true]{ color:var(--page-fg); border-color:rgb(var(--c)); background:rgba(var(--c),var(--rm-f)); box-shadow:0 0 var(--rm-g) rgba(var(--c),.45); }
.evd .rm-c.auto button[aria-pressed=true]{ border-style:dashed; box-shadow:none; }
.evd .rm button:focus-visible{ outline:2px solid rgb(var(--c)); outline-offset:1px; }
.rm-n{ margin-top:6px; font-size:11px; color:var(--note); } .rm-n .ko{ color:rgb(var(--ncc-red)); }
.evd .rm-n button{ font:inherit; color:var(--ct); background:none; border:0; padding:4px 0; cursor:pointer; text-decoration:underline; text-underline-offset:3px; }
.evd-ro{ margin-top:8px; font-size:10.5px; color:var(--note); }
.evd-err{ margin-top:8px; font-size:10.5px; color:rgb(var(--ncc-red)); }
.evd-f{ display:flex; gap:8px; margin-top:10px; }
.evd-f button{ font:500 10px var(--f-disp); letter-spacing:.1em; text-transform:uppercase; padding:6px 12px; border-radius:7px; cursor:pointer; }
.evd-f button:disabled{ opacity:.5; cursor:wait; }
.evd-f .sv{ margin-left:auto; border:1px solid rgb(var(--c)); background:rgba(var(--c),.16); color:var(--ct); }
.evd-f .sv:hover{ box-shadow:0 0 10px rgba(var(--c),.5); }
.evd-f .dl{ border:1px solid rgba(var(--ncc-red),.5); background:transparent; color:rgb(var(--ncc-red)); }
.evd-f .dl.armed{ background:rgba(var(--ncc-red),.18); box-shadow:0 0 10px rgba(var(--ncc-red),.5); }
/* téléphone : feuille en bas d'écran plutôt qu'ancrée */
@media (max-width:520px){ .evd{ left:8px !important; right:8px; top:auto !important; bottom:8px; width:auto; } }
@media (prefers-reduced-motion: reduce){ .evd{ animation:none; } }
#ntip{ position:fixed; left:0; top:0; z-index:101; pointer-events:none; max-width:250px;
  padding:8px 12px 8px 14px; border-radius:9px; font:11px/1.5 var(--f-mono); color:var(--page-fg);
  background:linear-gradient(160deg, rgba(var(--tc),.20), rgba(var(--tc),.04) 60%), color-mix(in oklab, var(--page-bg) 86%, transparent);
  border:1px solid rgba(var(--tc),.55);
  box-shadow:inset 0 1px 0 rgba(255,255,255,.10), 0 0 16px rgba(var(--tc),.35), 0 10px 28px rgba(0,0,0,.45);
  -webkit-backdrop-filter:blur(10px); backdrop-filter:blur(10px);
  opacity:0; transform:translateY(5px) scale(.96); transform-origin:var(--ax,50%) 100%;
  transition:opacity .14s ease, transform .18s cubic-bezier(.2,.9,.3,1.3); }
#ntip.below{ transform-origin:var(--ax,50%) 0; transform:translateY(-5px) scale(.96); }
#ntip.on{ opacity:1; transform:none; }
#ntip::before{ content:""; position:absolute; left:5px; top:8px; bottom:8px; width:2px; border-radius:2px;
  background:rgb(var(--tc)); box-shadow:0 0 6px rgb(var(--tc)); }
#ntip .h{ font:700 9.5px var(--f-disp); letter-spacing:.14em; text-transform:uppercase; color:color-mix(in srgb, rgb(var(--tc)) 65%, var(--page-fg));
  text-shadow:0 0 6px rgba(var(--tc),.7); margin-bottom:3px; }
#ntip .l{ color:var(--note); font-variant-numeric:tabular-nums; }
#ntip .h + .l{ color:var(--page-fg); font-weight:500; }
`;

// Waste Collection Schedule ne met que le type de collecte dans le titre (langue de la source, ou alias) :
// icône et couleur se devinent par mots-clés, l'ordre compte (« Altglas » avant « Alt- »)
const NCC_WASTE = [
  [/glas|verre|vidrio|vetro/i, '🍾', 'var(--ncc-grn)'],
  [/papier|paper|papper|carton|cardboard|kartong|karton|journa|zeitung|tidning/i, '📰', 'var(--ncc-cy)'],
  [/bio|organ|compost|garden|jardin|vert|grün|grön|gft|food|matavfall|garten|végét|leaf|feuill/i, '🍂', 'var(--ncc-grn)'],
  [/recycl|emballage|packag|plast|gelb|jaune|yellow|wertstoff|verpack|förpack|pmd|recyc|tri\b|sélect/i, '♻', 'var(--ncc-amb)'],
  [/bulky|encombr|sperr|grovavfall|grof/i, '🛋', 'var(--ncc-uv)'],
  [/hazard|toxi|schadstoff|farlig|chemi|dangereu/i, '☣', 'var(--ncc-red)'],
  [/rest|residu|general|household|ménag|menag|ordure|hushåll|hushall|trash|garbage|refuse|landfill|müll|mull|grijs|black/i, '🗑', 'var(--ncc-uv)'],
];
// titre qui commence déjà par un pictogramme : on n'en ajoute pas.
// Construite à l'exécution : une syntaxe \p{} inconnue du navigateur ferait échouer le chargement de toute la card
const NCC_PICTO = (() => {
  try { return new RegExp('^\\p{Extended_Pictographic}', 'u'); }
  catch (e) { return /^(?:[\uD83C-\uD83E][\uDC00-\uDFFF]|[☀-➿])/; }
})();
function nccWaste(t){
  const m = NCC_WASTE.find(w => w[0].test(t));
  if (m) return { i:m[1], c:m[2] };
  let h = 0; for (const ch of t) h = (h * 31 + ch.codePointAt(0)) >>> 0;
  return { i:'🗑', c:NCC_PAL[h % NCC_PAL.length] };
}
// concert reconnu au titre (fr/en, de, sv) ; bornes écrites à la main : \b coupe avant une lettre accentuée (« concertée »)
const NCC_GIG = /(?:^|[^a-zà-öø-ÿ0-9_])(concerts?|konzerte?|konsert(?:en|er|erna|ene)?|festivals?)(?![a-zà-öø-ÿ0-9_])/i;
// Life Events écrit « Sarah's Birthday (40) » / « Sarah's Anniversary (12) » / « Sarah's <libellé> » (en anglais, en dur)
function nccLife(t){
  const m = /^(.+?)['’]s (.+?)(?: \((\d+)\))?$/.exec(t);
  if (!m) return null;
  const k = /^birthday$/i.test(m[2]) ? 'b' : /^anniversary$/i.test(m[2]) ? 'a' : 'c';
  return { name:m[1], label:m[2], n:m[3] ? Number(m[3]) : null, k };
}

class NeonCalendarCard extends HTMLElement {
  constructor(){
    super();
    this.attachShadow({ mode:'open' });
    this._t0 = performance.now();
    this._ev = {}; this._todo = {}; this._err = {}; this._fc = null; this._rx = {}; this._sync = {};
    this._subs = {}; this._colors = {};
    this._cp = { open:false, view:'week', born:-1e9 };
    this._at = null; this._nav = null;
    this._jd = null; this._fmt = new Map();
    this._lastHTML = ''; this._lastPop = '';
    this._tkPage = 0; this._tkBorn = -1e9; this._tkPx = {};
    const bind = root => {
      root.addEventListener('click', e => this._onClick(e));
      root.addEventListener('change', e => this._onChange(e));
      root.addEventListener('input', e => this._onInput(e));
      root.addEventListener('focusout', e => this._onOut(e));
      root.addEventListener('dblclick', e => this._onDbl(e));
      root.addEventListener('keydown', e => this._onKey(e));
      root.addEventListener('pointerover', e => this._onOver(e));
    };
    this._bind = bind;
    bind(this.shadowRoot);
    this.addEventListener('pointerleave', () => this._hideTip());
  }

  static getConfigElement(){ return document.createElement('neon-calendar-card-editor'); }
  static getStubConfig(hass){
    const ids = Object.keys((hass && hass.states) || {}).filter(i => /^(calendar|todo)\./.test(i)).slice(0, 4);
    return { entities: ids.length ? ids : ['calendar.example'] };
  }

  setConfig(cfg){
    if (!cfg || !Array.isArray(cfg.entities) || !cfg.entities.length)
      throw new Error('neon-calendar-card: "entities" (calendar.* and todo.*) is required');
    const ents = cfg.entities.map(x => typeof x === 'string' ? { entity:x } : Object.assign({}, x))
      .filter(x => x.entity && /^(calendar|todo)\./.test(x.entity));
    if (!ents.length) throw new Error('neon-calendar-card: no calendar.* or todo.* entity');
    // un curseur de l'éditeur rappelle setConfig à chaque cran : mêmes sources = abonnements et données gardés,
    // sinon l'aperçu se viderait et tout serait relu à chaque cran
    const dk = JSON.stringify([ents.map(x => x.entity), cfg.weather_entity || '', Number(cfg.ghost == null ? NCC_DEF.ghost : cfg.ghost) > 0, cfg.ghost_types || null, cfg.reminder_entity || '']);
    const keep = this._config && this._started && this._dk === dk ? this._subs : null;
    if (keep) this._subs = {};
    this._cleanup();
    this._dk = dk;
    const c = Object.assign({}, NCC_DEF, cfg, { entities:ents });
    const num = (k, lo, hi) => { const v = Number(c[k]); c[k] = isFinite(v) ? Math.min(hi, Math.max(lo, v)) : NCC_DEF[k]; };
    num('compact_days', 1, 7); num('compact_max', 1, 10); num('hour_h', 20, 120); num('radius', 0, 20);
    num('fill', 0, 1); num('glow', 0, 40); num('edge', 0, 8); num('now_glow', 0, 40); num('density', .6, 1.6);
    num('progress_h', 2, 20); num('pulse', 0, 1); num('scan', 0, 1); num('reminder_default', 0, 10080);
    num('ambient', 0, 1); num('chameleon', 0, 1); num('weather_tint', 0, 1); num('grain', 0, .4); num('blur', 0, 20); num('ghost', 0, 1);
    num('reminder_glow', 0, 24); num('reminder_fill', 0, 1); num('reminder_radius', 0, 20); num('reminder_size', 10, 18);
    c.reminder_entity = typeof c.reminder_entity === 'string' ? c.reminder_entity.trim() : '';
    num('power_low', 0, 1e6); num('power_high', 0, 1e6);
    if (!(c.power_high > c.power_low)) c.power_high = c.power_low + 1;
    c.power_entity = typeof c.power_entity === 'string' ? c.power_entity.trim() : '';
    c.stock_entities = (Array.isArray(c.stock_entities) ? c.stock_entities : [])
      .map(x => typeof x === 'string' ? { entity:x.trim() } : x && typeof x === 'object' ? { entity:String(x.entity || '').trim(), name:x.name ? String(x.name) : '' } : null)
      .filter(x => x && /^sensor\./.test(x.entity));
    c.compact_days = Math.round(c.compact_days); c.compact_max = Math.round(c.compact_max);
    if (c.expand !== 'popup') c.expand = 'inline';
    this._config = c;
    if (keep) this._subs = keep;
    else { this._ev = {}; this._todo = {}; this._err = {}; this._rx = {}; this._fc = null; this._fch = null; this._hab = null; this._habKey = ''; this._colors = {}; this._colorsAsked = false; this._rem = null; }
    this._cp.open = false;
    const VW = ['agenda', 'day', 'week', 'month'];
    let sv = null;
    // la vue retenue est liée au default_view du moment : changer ce réglage dans l'éditeur reprend la main
    if (c.remember_view !== false) try { const o = JSON.parse(localStorage.getItem(this._viewKey()) || 'null'); if (o && o.d === (c.default_view || 'week')) { sv = o.v; this._cp.open = !!o.o && c.expand === 'inline'; } } catch (e) {}
    this._cp.view = VW.includes(sv) ? sv : VW.includes(c.default_view) ? c.default_view : 'week';
    this.classList.toggle('low', NCC_IS_LOW_POWER);
    this._rendered = false;
    this._build();
    if (this._hass && this.isConnected) this._start();
  }

  set hass(h){
    const prev = this._hass;
    this._hass = h;
    if (!this._config) return;
    if (!this._rendered) this._build();
    // le thème est appliqué après la livraison de hass : lire ses couleurs à l'image suivante
    if (prev && (prev.themes !== h.themes || prev.selectedTheme !== h.selectedTheme)) requestAnimationFrame(() => this._tone());
    if (!this._started) { if (this.isConnected) this._start(); return; }
    const lang = l => l && l.locale ? l.locale.language + '|' + l.locale.time_format + '|' + l.locale.first_weekday : '';
    if (!prev || lang(prev) !== lang(h) || this._watch().some(id => prev.states[id] !== h.states[id])
      // source qui tombe ou revient : la pastille doit le montrer sans attendre le tic de 30 s
      || this._config.entities.some(x => { const a = prev.states[x.entity], b = h.states[x.entity]; return (a && a.state === 'unavailable') !== (b && b.state === 'unavailable'); })) this._schedule();
  }

  connectedCallback(){
    if (this._config && this._hass) {
      if (!this._rendered || !this.shadowRoot.querySelector('ha-card')) this._build();
      this._start();
    }
  }
  disconnectedCallback(){ this._cleanup(); }

  getGridOptions(){ return { columns:12, min_columns:6 }; }
  getCardSize(){ return 3 + Math.ceil((this._config ? this._config.compact_days : 3) * 1.5); }

  /* ── cycle de vie ── */
  _tone(){
    if (!this.isConnected) return;   // hors page, les variables du thème sont vides
    const fg = getComputedStyle(this).getPropertyValue('--primary-text-color').trim() || '#cfc4e8';
    const x = document.createElement('canvas').getContext('2d', { willReadFrequently:true });
    x.fillStyle = fg; x.fillRect(0, 0, 1, 1);
    const [r, g, b] = x.getImageData(0, 0, 1, 1).data;
    const dark = .2126 * r + .7152 * g + .0722 * b > 80;
    this.toggleAttribute('data-dark', dark);
    if (this._ov) this._ov.toggleAttribute('data-dark', dark);
  }
  _cleanup(){
    Object.values(this._subs).forEach(s => this._unsub(s));
    this._subs = {};
    this._navDrop(); this._at = null;
    this._started = false;
    if (this._tick) { clearInterval(this._tick); this._tick = null; }
    if (this._tkT) { clearInterval(this._tkT); this._tkT = null; }
    Object.values(this._sync || {}).forEach(clearTimeout); this._sync = {};
    if (this._ro) { this._ro.disconnect(); this._ro = null; }
    if (this._raf) { cancelAnimationFrame(this._raf); this._raf = 0; }
    if (this._escH) { document.removeEventListener('keydown', this._escH); this._escH = null; }
    if (this._ov) { this._ov.remove(); this._ov = null; this._ovRoot = null; this._tip = null; this._popEl = null; this._evdEl = null; }
    this._evd = null;
    if (this._cp.open && this._config && this._config.expand === 'popup') this._cp.open = false;
    this._lastPop = ''; this._tipEl = null;
  }
  // vide le shadowRoot SAUF <card-mod> (posé par le thème, jamais remis s'il disparaît)
  _build(){
    const sr = this.shadowRoot;
    [...sr.childNodes].forEach(n => { if (!(n.nodeType === 1 && n.localName === 'card-mod')) sr.removeChild(n); });
    const anchor = sr.querySelector('card-mod');
    const st = document.createElement('style');
    st.textContent = NCC_CSS_VARS + NCC_CSS_CARD + NCC_CSS_COMP;
    const card = document.createElement('ha-card');
    const wrap = document.createElement('div'); wrap.className = 'wrap';
    card.appendChild(wrap);
    sr.insertBefore(st, anchor); sr.insertBefore(card, anchor);
    this._root = wrap; this._lastHTML = '';
    this._rendered = true;
  }
  _start(){
    if (!this._config || !this._hass || !this.isConnected) return;
    this._started = true;
    requestAnimationFrame(() => this._tone());
    this._subscribeAll();
    this._askColors();
    if (!this._tick) this._tick = setInterval(() => { this._subscribeAll(); this._schedule(); }, 30000);
    if (this._config.stock_entities.length) {
      if (!this._tkT) this._tkT = setInterval(() => this._tkRotate(), 6000);
      // largeur réelle de la card : nombre de valeurs boursières par page
      if (!this._ro && window.ResizeObserver && this._root) {
        this._ro = new ResizeObserver(en => { const w = en[0].contentRect.width; if (w && Math.abs(w - (this._w || 0)) > 1) { this._w = w; this._schedule(); } });
        this._ro.observe(this._root);
      }
    }
    this._schedule();
  }
  // n > 1 : le premier message d'un abonnement n'est que la lecture initiale, pas une relecture de la source
  _got(id, s){
    s.n++;
    if (s.n > 1) this._rx[id] = Date.now();
    if (this._sync[id]) { clearTimeout(this._sync[id]); delete this._sync[id]; }
    this._schedule();
  }
  // source qui se relit depuis l'extérieur (ICS, Google, CalDAV…) ; les stockages locaux de HA n'ont rien à relire
  _isNet(id){
    const e = this._hass && this._hass.entities && this._hass.entities[id];
    return !!(e && e.platform) && !['local_calendar', 'local_todo', 'holiday', 'shopping_list'].includes(e.platform);
  }
  // update_entity relance le coordinateur de l'intégration ; la fin de la relecture se voit au message suivant de l'abonnement
  _resync(id){
    if (this._sync[id] || !this._hass) return;
    this._sync[id] = setTimeout(() => { delete this._sync[id]; this._schedule(); }, 20000);
    this._hass.callService('homeassistant', 'update_entity', { entity_id:id })
      .catch(err => { clearTimeout(this._sync[id]); delete this._sync[id]; this._err[id] = (err && err.message) || 'erreur'; this._schedule(); });
    this._schedule();
  }
  _srcsHTML(M){
    const L = M.L, h = this._hass;
    return '<div class="nc-srcs" aria-label="' + nccEsc(L.srcs) + '">' + this._config.entities.map(x => {
      const id = x.entity, cal = M.cals[id], st = h.states[id], net = this._isNet(id), sy = !!this._sync[id];
      const raw = this._err[id], err = raw ? (raw === '§fetch' ? L.fetchFail : raw) : st && st.state === 'unavailable' ? L.unav : '';
      const rx = this._rx[id] ? L.recv + this._fIT(new Date(this._rx[id])) : '';
      const tip = err ? cal.name + L.syncFail + '|' + err + (rx ? '|' + rx : '') + (net ? '|' + L.retry : '')
        : sy ? cal.name + '|' + L.syncing : rx ? cal.name + '|' + L.recvTip + ' : ' + this._fIT(new Date(this._rx[id])) : net ? '' : cal.name + '|' + L.local;
      const plat = h.entities && h.entities[id] && h.entities[id].platform;
      return '<span class="src' + (err ? ' err' : '') + (sy ? ' syncing' : '') + '" style="--c:' + cal.c + '"' +
        (tip ? ' data-tipc="' + (err ? '--ncc-red' : '--ncc-cy') + '" data-tip="' + nccEsc(tip) + '"' : '') + '>' +
        '<i></i><span class="sn">' + nccEsc(cal.name) + '</span>' + (plat === 'remote_calendar' ? '<span class="ro">ICS</span>' : '') +
        (rx ? '<em>' + nccEsc(rx) + '</em>' : '') +
        (net ? '<button type="button" class="rf" data-rf="' + nccEsc(id) + '"' + (sy ? ' disabled' : '') + ' aria-label="' + nccEsc(L.resync + cal.name) + '">⟳</button>' : '') +
        '</span>';
    }).join('') + '</div>';
  }
  _unsub(s){ if (s && s.p) s.p.then(u => { try { if (typeof u === 'function') u(); } catch (e) {} }).catch(() => {}); }

  /* ── données : un abonnement par calendrier et par fenêtre affichée ── */
  _weekStart(d){
    const fw = this._hass && this._hass.locale ? this._hass.locale.first_weekday : 'language';
    const map = { sunday:0, monday:1, tuesday:2, wednesday:3, thursday:4, friday:5, saturday:6 };
    let f = map[fw];
    if (f == null) {
      try { const L = new Intl.Locale(this._lang()); const wi = L.getWeekInfo ? L.getWeekInfo() : L.weekInfo; f = wi ? wi.firstDay % 7 : 1; }
      catch (e) { f = 1; }
    }
    return nccAdd(nccDay(d), -((d.getDay() - f + 7) % 7));
  }
  _window(){
    const st = nccAdd(this._weekStart(new Date()), -7);
    return [st, nccAdd(st, 42)];
  }
  _subscribeAll(){
    const h = this._hass, conn = h && h.connection;
    if (!conn) return;
    const [ws, we] = this._window(), key = nccYmd(ws);
    this._config.entities.forEach(x => {
      const id = x.entity, cur = this._subs[id];
      if (id.startsWith('calendar.')) {
        if (cur && cur.key === key) return;
        if (cur) this._unsub(cur);
        const s = { key, n:0 };
        s.p = conn.subscribeMessage(m => {
          if (!m || !('events' in m)) return;
          // events:null = HA n'a pas pu relire le calendrier (entity.py _async_update_listeners) : on garde les
          // dernières données mais la source passe en erreur, sinon elle paraîtrait à jour
          if (Array.isArray(m.events)) { this._ev[id] = m.events.map(ev => this._norm(ev, id)).filter(Boolean); delete this._err[id]; }
          else this._err[id] = '§fetch';
          this._got(id, s);
        }, { type:'calendar/event/subscribe', entity_id:id, start:ws.toISOString(), end:we.toISOString() });
        s.p.catch(err => { this._err[id] = (err && (err.message || err.code)) || 'erreur'; this._schedule(); });
        this._subs[id] = s;
      } else if (!cur) {
        const s = { n:0 };
        s.p = conn.subscribeMessage(m => { if (m && Array.isArray(m.items)) { this._todo[id] = m.items; delete this._err[id]; this._got(id, s); } },
          { type:'todo/item/subscribe', entity_id:id });
        s.p.catch(err => { this._err[id] = (err && (err.message || err.code)) || 'erreur'; this._schedule(); });
        this._subs[id] = s;
      }
    });
    const wx = this._config.weather_entity;
    if (wx && !this._subs.__wx) {
      const s = {};
      s.p = conn.subscribeMessage(m => { if (m && Array.isArray(m.forecast)) { this._fc = m.forecast; this._schedule(); } },
        { type:'weather/subscribe_forecast', entity_id:wx, forecast_type:'daily' });
      s.p.catch(() => {});
      this._subs.__wx = s;
    }
    const wst = wx && h.states[wx];
    if (wst && !this._subs.__wxh && this._config.ghost > 0 && (wst.attributes.supported_features & 2)) {
      const s = {};
      s.p = conn.subscribeMessage(m => { if (m && Array.isArray(m.forecast)) { this._fch = m.forecast; this._schedule(); } },
        { type:'weather/subscribe_forecast', entity_id:wx, forecast_type:'hourly' });
      s.p.catch(() => {});
      this._subs.__wxh = s;
    }
    const rs = this._remSrc(), rc = this._subs.__rem;
    if (rc && (!rs || rc.key !== rs.store)) { this._unsub(rc); delete this._subs.__rem; this._rem = null; }
    if (rs && !this._subs.__rem) {
      const s = { key:rs.store };
      s.p = conn.subscribeMessage(m => { if (m && Array.isArray(m.items)) { this._rem = m.items; this._remRefresh(); } },
        { type:'todo/item/subscribe', entity_id:rs.store });
      s.p.catch(() => { if (this._subs.__rem === s) delete this._subs.__rem; });
      this._subs.__rem = s;
    }
    this._habits();
    this._navSub();
  }
  // période affichée hors d'aujourd'hui : abonnements à part, la fenêtre courante continue d'alimenter compact, « ensuite » et bandeau
  _navDrop(){ if (this._nav) Object.values(this._nav.subs).forEach(s => this._unsub(s)); this._nav = null; }
  _navSub(){
    if (!this._at) { this._navDrop(); return; }
    // une fenêtre par mois : changer de vue ou de jour dans le mois ne relit rien
    const m1 = new Date(this._at.getFullYear(), this._at.getMonth(), 1), st = nccAdd(this._weekStart(m1), -7), en = nccAdd(st, 56), key = nccYmd(st);
    if (this._nav && this._nav.key === key) return;
    this._navDrop();
    const conn = this._hass && this._hass.connection; if (!conn) return;
    const nav = this._nav = { key, ev:{}, err:{}, subs:{} };
    this._config.entities.forEach(x => {
      const id = x.entity; if (!id.startsWith('calendar.')) return;
      const s = nav.subs[id] = {};
      const bad = msg => { nav.err[id] = msg; if (this._nav === nav) this._schedule(); };
      s.p = conn.subscribeMessage(m => {
        // réponse d'une période déjà quittée
        if (this._nav !== nav || !m || !('events' in m)) return;
        if (!Array.isArray(m.events)) { bad('§fetch'); return; }
        nav.ev[id] = m.events.map(ev => this._norm(ev, id)).filter(Boolean); delete nav.err[id];
        this._schedule();
      }, { type:'calendar/event/subscribe', entity_id:id, start:st.toISOString(), end:en.toISOString() });
      s.p.catch(err => bad((err && (err.message || err.code)) || 'erreur'));
    });
  }
  // mois affiché : glissant tant qu'on est à aujourd'hui, calendaire dès qu'on navigue
  _navGo(dir){
    const day0 = nccDay(new Date()), v = this._cp.view, a = this._at || day0;
    let n = null;
    if (dir) {
      if (v === 'month') {
        const ref = this._at ? new Date(a.getFullYear(), a.getMonth() + dir, 1) : dir > 0 ? new Date(a.getFullYear(), a.getMonth() + 1, 1) : nccAdd(this._weekStart(day0), -7);
        n = new Date(ref.getFullYear(), ref.getMonth(), 1);
      } else n = nccAdd(a, dir * (v === 'day' ? 1 : 7));
      if (v === 'week' ? nccSameDay(this._weekStart(n), this._weekStart(day0)) : v !== 'month' && nccSameDay(n, day0)) n = null;
    }
    this._at = n;
    this._navSub(); this._hideTip(); this._render();
  }
  _navHTML(M){
    const L = M.L, v = this._cp.view, a = M.at || M.day0, f = { day:'numeric', month:'short' }, fy = { day:'numeric', month:'short', year:'numeric' };
    const span = (s, e) => this._fI(s, s.getFullYear() === e.getFullYear() ? f : fy) + ' → ' + this._fI(e, fy);
    const st = v === 'week' ? this._weekStart(a) : a, r0 = nccAdd(M.ws, -7);
    const txt = v === 'month' ? (M.at ? this._fI(a, { month:'long', year:'numeric' }) : span(r0, nccAdd(r0, 34)))
      : v === 'day' ? this._fI(a, { weekday:'short', day:'numeric', month:'long', year:'numeric' }) : span(st, nccAdd(st, 6));
    const bad = M.at && this._nav ? Object.keys(this._nav.err) : [];
    return '<div class="nc-nav"><button type="button" data-nav="-1" aria-label="' + nccEsc(L.navP) + '">‹</button><span aria-live="polite">' + nccEsc(txt) + '</span>' +
      '<button type="button" data-nav="1" aria-label="' + nccEsc(L.navN) + '">›</button>' +
      (M.at ? '<button type="button" data-nav="0">' + nccEsc(L.todayL) + '</button>' : '') +
      (bad.length ? '<span class="ko">⚠ ' + nccEsc(bad.map(id => M.cals[id].name + ' : ' + (this._nav.err[id] === '§fetch' ? L.fetchFail : this._nav.err[id])).join(' · ')) + '</span>' : '') + '</div>';
  }
  // couleur du calendrier choisie dans HA (registre d'entités) ; lecture refusée = palette par défaut
  _askColors(){
    if (this._colorsAsked || !this._hass.callWS) return;
    this._colorsAsked = true;
    this._config.entities.forEach(x => {
      if (!x.entity.startsWith('calendar.') || x.color) return;
      this._hass.callWS({ type:'config/entity_registry/get', entity_id:x.entity }).then(r => {
        const c = r && r.options && r.options.calendar && nccColor(r.options.calendar.color);
        if (c) { this._colors[x.entity] = c; this._schedule(); }
      }).catch(() => {});
    });
  }
  _norm(ev, cal){
    const s = nccParse(ev.start), e = nccParse(ev.end);
    if (!s) return null;
    const allDay = s.date;
    let end = e ? e.d : (allDay ? nccAdd(s.d, 1) : new Date(s.d.getTime() + 60 * NCC_MIN));
    if (end <= s.d) end = allDay ? nccAdd(s.d, 1) : new Date(s.d.getTime() + 60 * NCC_MIN);
    return { cal, s:s.d, e:end, t:ev.summary || '—', allDay, rrule:ev.rrule || null, loc:ev.location || '',
      desc:ev.description || '', uid:ev.uid || null, rid:ev.recurrence_id || null };
  }

  /* ── modèle ── */
  _lang(){ return (this._hass && this._hass.locale && this._hass.locale.language) || (this._hass && this._hass.language) || 'en'; }
  _L(){ const l = this._lang().slice(0, 2); return NCC_L10N[l] || NCC_L10N.en; }
  _fI(d, o){
    // langue et format horaire dans la clé : le profil HA les change sans recharger la page
    const tf = this._hass && this._hass.locale ? this._hass.locale.time_format : 'language';
    const key = this._lang() + '|' + tf + '|' + JSON.stringify(o);
    let f = this._fmt.get(key);
    if (!f) {
      const oo = Object.assign({}, o);
      if (o.hour) { if (tf === '24') oo.hourCycle = 'h23'; else if (tf === '12') oo.hour12 = true; }
      try { f = new Intl.DateTimeFormat(this._lang(), oo); } catch (e) { f = new Intl.DateTimeFormat('en', oo); }
      this._fmt.set(key, f);
    }
    return f.format(d).replace(/\.$/, '');
  }
  _num(v){ const n = Number(v); return isFinite(n) ? new Intl.NumberFormat(this._lang(), { maximumFractionDigits:1 }).format(n) : v; }
  _fIT(d){ return this._fI(d, { hour:'numeric', minute:'2-digit' }); }
  // rendu spécial selon l'intégration source ; `kind` par entité pour une autre intégration
  _kind(x){
    if (x.kind === 'life' || x.kind === 'waste') return x.kind;
    const e = this._hass && this._hass.entities && this._hass.entities[x.entity], p = e && e.platform;
    return p === 'life_events' ? 'life' : p === 'waste_collection_schedule' ? 'waste' : '';
  }
  // t = titre affiché, t0 = titre réel (fenêtre d'événement, écriture)
  _dress(e, kind, fixed, L){
    e.t0 = e.t;
    if (kind === 'waste') {
      const w = nccWaste(e.t);
      if (!NCC_PICTO.test(e.t)) e.t = w.i + ' ' + e.t;
      if (!fixed) e.c = w.c;
      e.kind = 'waste';
    } else if (kind === 'life') {
      const l = nccLife(e.t);
      if (l) {
        e.t = (l.k === 'b' ? '🎂 ' : l.k === 'a' ? '💍 ' : '✦ ') + l.name + (l.k === 'c' ? ' · ' + l.label : '') + (l.n ? ' · ' + L.yrs(l.n, l.k) : '');
        e.kind = 'life';
      }
    } else if (NCC_GIG.test(e.t) && !NCC_PICTO.test(e.t)) {
      e.t = '🎸 ' + e.t;
    }
    return e;
  }
  _isHol(x){ return nccIsHol(this._hass, x); }
  _model(){
    const h = this._hass, now = new Date(), day0 = nccDay(now), L = this._L();
    const cals = {}, events = [], tasks = [], nav = this._at && this._nav, [w0, w1] = this._window();
    this._config.entities.forEach((x, i) => {
      const st = h.states[x.entity];
      const hol = x.entity.startsWith('calendar.') && this._isHol(x);
      const c = nccCalColor(x, i, hol, this._colors[x.entity]);
      cals[x.entity] = { name:x.name || (st && st.attributes.friendly_name) || x.entity, c, hol };
      if (x.entity.startsWith('calendar.')) {
        const kind = this._kind(x);
        (this._ev[x.entity] || []).forEach(e => events.push(this._dress(Object.assign({ c, hol }, e), kind, !!x.color, L)));
        // l'abonnement courant rend déjà tout ce qui touche sa fenêtre : le reste seulement, sans doublon
        if (nav) (nav.ev[x.entity] || []).filter(e => e.e <= w0 || e.s >= w1).forEach(e => events.push(this._dress(Object.assign({ c, hol, far:true }, e), kind, !!x.color, L)));
      }
      else (this._todo[x.entity] || []).forEach(t => {
        const due = t.due ? nccParse(t.due) : null;
        tasks.push({ ent:x.entity, uid:t.uid, t:t.summary || '—', due:due ? nccDay(due.d) : null, done:t.status === 'completed', c });
      });
    });
    events.forEach((e, i) => { e.k = i; });
    const loaded = this._config.entities.every(x => this._err[x.entity] || (x.entity.startsWith('calendar.') ? this._ev[x.entity] : this._todo[x.entity]));
    return { now, day0, L, cals, events, tasks, ws:this._weekStart(now), P:this._config, loaded,
      at:this._at, navOk:!nav || Object.keys(nav.subs).every(id => nav.ev[id] || nav.err[id]) };
  }
  _evA(e){ return ' data-ev="' + e.k + '" tabindex="0"'; }
  _holDay(M, d){ return M.events.some(e => e.hol && e.s <= d && e.e > d); }
  _age(o){ return o && o.born ? performance.now() - o.born : 1e9; }
  _dayItems(M, d, k){
    const evs = M.events.filter(e => e.allDay ? (e.s <= d && e.e > d) : nccSameDay(e.s, d) && (k > 0 || e.e > M.now))
      .sort((a, b) => (b.allDay | 0) - (a.allDay | 0) || (b.hol | 0) - (a.hol | 0) || a.s - b.s).map(e => ({ e }));
    const jd = this._jd && this._age(this._jd) < 1500 ? this._jd.key : null;
    const tks = M.tasks.filter(t => t.due && nccSameDay(t.due, d) && (!t.done || jd === t.ent + '|' + t.uid)).map(t => ({ t }));
    return evs.concat(tks);
  }
  _cdTxt(m, L){ return m >= 1440 ? Math.round(m / 1440) + L.dU : m >= 60 ? Math.floor(m / 60) + ' h ' + String(m % 60).padStart(2, '0') : m + ' min'; }

  /* ── rendu ── */
  _nowHTML(M, w){
    const { now, L } = M;
    const vis = M.events.filter(e => !e.allDay);
    const cur = vis.filter(e => e.s <= now && e.e > now).sort((a, b) => b.s - a.s)[0];
    // pendant un événement en cours, « ensuite » ferait doublon : masqué ; show_next:false le coupe partout
    const nxt = cur || M.P.show_next === false ? null : vis.filter(e => e.s > now && !e.far).sort((a, b) => a.s - b.s)[0];
    const days = M.events.filter(e => e.allDay && e.s <= now && e.e > now);
    const tk = this._tkHTML(M, w);
    let hx = '', wxv = '';
    const wxId = M.P.weather_entity, ws = wxId && this._hass.states[wxId], pw = this._pow();
    if (ws && ws.attributes.temperature != null) {
      const wi = NCC_WX[ws.state] || ['·', '--ncc-cy'];
      wxv = '--w:var(' + wi[1] + ')';
      hx = wi[0] + ' ' + nccEsc(this._num(ws.attributes.temperature)) + ' ' + nccEsc(ws.attributes.temperature_unit || '°');
    }
    if (pw != null) hx += '<b class="pw" data-tip="' + nccEsc(L.pw + '|' + this._fW(pw)) + '">⚡ ' + nccEsc(this._fW(pw)) + '</b>';
    if (hx) hx = '<span class="hx" style="' + wxv + '">' + hx + '</span>';
    if (!cur && !nxt && !days.length) return tk ? '<div class="now tko" style="--c:var(--ncc-cy)">' + tk + '</div>' : '';
    const lead = cur || (days.length ? days[0] : nxt);
    const nextLine = (m, sc) => '<div class="next">' + L.next + '<b>' + nccEsc(nxt.t) + '</b> · ' + this._fIT(nxt.s) + ' · ' + L.inW +
      '<span class="cd' + sc + '">' + this._cdTxt(m, L) + '</span></div>';
    let h = '<div class="now' + (!cur && days.length ? ' day' : '') + '" style="--c:' + lead.c + '">';
    if (!cur && days.length) {
      h += '<span class="lb">' + L.lbAll + '</span><span class="tt">' + days.map(e => nccEsc(e.t)).join(' · ') + '</span>' +
        '<span class="tm">' + nccEsc(M.cals[days[0].cal].name) + '</span>' + hx;
      if (nxt) { const m = Math.round((nxt.s - now) / NCC_MIN); h += nextLine(m, m <= 15 ? ' soon' : ''); }
      return h + tk + '</div>';
    }
    if (cur) {
      const pct = Math.round(100 * (now - cur.s) / (cur.e - cur.s)), left = Math.round((cur.e - now) / NCC_MIN);
      h += '<span class="lb">' + L.lbNow + '</span><span class="tt">' + nccEsc(cur.t) + '</span>' +
        '<span class="tm">' + this._fIT(cur.s) + '–' + this._fIT(cur.e) + L.left(left) + '</span>' + hx +
        '<div class="bar"><b style="width:' + pct + '%"></b></div>';
    }
    if (nxt) {
      const m = Math.round((nxt.s - now) / NCC_MIN), sc = m <= 15 ? ' soon' : '';
      h += cur ? nextLine(m, sc)
        : '<span class="lb">' + L.lbNext + '</span><span class="tt">' + nccEsc(nxt.t) + '</span><span class="tm">' + L.inW +
          '<span class="cd' + sc + '">' + this._cdTxt(m, L) + '</span></span>' + hx;
    }
    return h + tk + '</div>';
  }
  // entités dont un changement d'état doit relancer le rendu
  _watch(){
    const c = this._config;
    return [c.weather_entity, c.power_entity].concat(c.stock_entities.map(x => x.entity)).filter(Boolean);
  }
  // puissance de la maison en W (capteur en W, kW ou MW) ; null sans capteur ou valeur illisible
  _pow(){
    const id = this._config.power_entity, s = id && this._hass.states[id];
    if (!s) return null;
    const v = parseFloat(s.state);
    if (!isFinite(v)) return null;
    const u = String(s.attributes.unit_of_measurement || 'W');
    return u === 'kW' ? v * 1e3 : u === 'MW' ? v * 1e6 : v;
  }
  _fW(w){
    return Math.abs(w) >= 1000 ? new Intl.NumberFormat(this._lang(), { maximumFractionDigits:1 }).format(w / 1000) + ' kW' : Math.round(w) + ' W';
  }
  // montant dans la devise du capteur (code ISO 4217) ; sinon nombre + symbole tel quel
  _money(v, cur, sign){
    const o = { minimumFractionDigits:2, maximumFractionDigits:2 };
    if (sign) o.signDisplay = 'exceptZero';
    if (/^[A-Z]{3}$/.test(cur || '')) try { return new Intl.NumberFormat(this._lang(), Object.assign({ style:'currency', currency:cur }, o)).format(v); } catch (e) {}
    return new Intl.NumberFormat(this._lang(), o).format(v) + (cur ? ' ' + cur : '');
  }
  _pct(v, sign){
    return new Intl.NumberFormat(this._lang(), { style:'percent', minimumFractionDigits:2, maximumFractionDigits:2, signDisplay:sign ? 'exceptZero' : 'auto' }).format(v / 100);
  }
  // attributs yahoofinance si présents ; un autre capteur retombe sur son état, sans variation
  _stocks(){
    const n = v => { const x = parseFloat(v); return isFinite(x) ? x : null; };
    return this._config.stock_entities.map(x => {
      const s = this._hass.states[x.entity];
      if (!s) return null;
      const a = s.attributes, px = n(a.regularMarketPrice) ?? n(s.state);
      if (px == null) return null;
      const prev = n(a.regularMarketPreviousClose);
      const d = n(a.regularMarketChange) ?? (prev != null ? px - prev : null);
      const pc = n(a.regularMarketChangePercent) ?? (prev ? (px - prev) / prev * 100 : null);
      return { id:x.entity, name:String(x.name || a.friendly_name || a.symbol || x.entity), sym:String(a.symbol || ''), px, prev, d, pc,
        cur:String(a.currency || a.unit_of_measurement || a.currencySymbol || ''), div:n(a.dividendRate), yld:n(a.dividendYield),
        ms:typeof a.marketState === 'string' ? a.marketState.toUpperCase() : '' };
    }).filter(Boolean);
  }
  // valeurs par page selon la largeur réelle (198 px = pastille marché + points de page)
  _tkPer(w){ return Math.max(1, Math.floor(((w || 500) - 198) / 150)); }
  // ligne bourse : pastille marché (marketState) + cours et variation depuis la clôture veille ; pages tournantes si ça déborde
  _tkHTML(M, w){
    const list = this._stocks();
    if (!list.length) return '';
    const L = M.L, ms = list.map(k => k.ms);
    const st = ms.includes('REGULAR') ? 'open' : ms.some(m => m === 'PRE' || m === 'PREPRE') ? 'pre' : ms.some(Boolean) ? 'shut' : '';
    const per = this._tkPer(w), pages = Math.ceil(list.length / per), pg = this._tkPage % pages;
    const a = performance.now() - this._tkBorn, anim = pages > 1 && a < 700;
    // cours mémorisés des seules valeurs encore configurées
    for (const id in this._tkPx) if (!list.some(k => k.id === id)) delete this._tkPx[id];
    const items = list.slice(pg * per, pg * per + per).map(k => {
      const up = k.d != null && k.d > 0.004, dn = k.d != null && k.d < -0.004, col = up ? '--ncc-grn' : dn ? '--ncc-red' : '--ncc-cy';
      const old = this._tkPx[k.id];
      if (!old || old.px !== k.px) this._tkPx[k.id] = { px:k.px, born:old ? performance.now() : -1e9 };
      const tick = performance.now() - this._tkPx[k.id].born < 1400;
      const tip = k.name + (k.sym ? ' · ' + k.sym : '') + '|' + this._money(k.px, k.cur) +
        (k.d != null ? '|' + this._money(k.d, k.cur, 1) + (k.pc != null ? ' (' + this._pct(k.pc, 1) + ')' : '') +
          (k.prev != null ? ' ' + L.since + ' ' + this._money(k.prev, k.cur) : '') : '') +
        (k.div ? '|' + L.div + ' ' + this._money(k.div, k.cur) + L.yr + (k.yld != null ? ' · ' + this._pct(k.yld) : '') : '') +
        (k.ms ? '|' + L.mst[st] + ' (' + k.ms + ')' : '') + '|' + k.id;
      return '<span class="st' + (tick ? ' tick' : '') + '" style="--d:var(' + col + ');--c:var(' + col + ')" data-tip="' + nccEsc(tip) + '">' +
        '<span class="nm">' + nccEsc(k.name) + '</span><b>' + nccEsc(this._money(k.px, k.cur)) + '</b>' +
        (k.pc != null ? '<em>' + (up ? '▲' : dn ? '▼' : '■') + ' ' + nccEsc(this._pct(k.pc, 1)) + '</em>' : '') + '</span>';
    }).join('');
    const dots = pages > 1 ? '<span class="pg">' + Array.from({ length:pages }, (_, i) => '<i' + (i === pg ? ' class="on"' : '') + '></i>').join('') + '</span>' : '';
    return '<div class="tk' + (st ? ' ' + st : '') + (anim ? ' in' : '') + '" data-w="' + Math.round(w || 0) + '"' +
      (anim ? ' style="--age:-' + Math.round(a) + 'ms"' : '') + '>' +
      (st ? '<span class="mk"><i></i>' + nccEsc(L.mk[st]) + '</span>' : '') + '<span class="ss">' + items + '</span>' + dots + '</div>';
  }
  // rotation : seules les lignes .tk sont remplacées ; figée pendant une infobulle du ticker ou onglet caché
  _tkRotate(){
    const M = this._M;
    if (!M || document.hidden || !this._config || !this._config.stock_entities.length) return;
    if (this._tipEl && this._tipEl.closest && this._tipEl.closest('.tk')) return;
    const roots = [this._root, this._popEl].filter(Boolean);
    const tks = roots.flatMap(r => [...r.querySelectorAll('.tk')]);
    const n = this._stocks().length;
    if (!tks.length || n <= Math.min(...tks.map(el => this._tkPer(+el.dataset.w)))) return;
    this._tkPage++; this._tkBorn = performance.now();
    // une chaîne par largeur, partagée entre le DOM et le HTML mémorisé (mêmes octets des deux côtés)
    const by = {}, tk = w => by[w] !== undefined ? by[w] : (by[w] = this._tkHTML(M, w));
    tks.forEach(el => {
      const t = document.createElement('template');
      t.innerHTML = tk(+el.dataset.w);
      if (t.content.firstElementChild) el.replaceWith(t.content.firstElementChild);
    });
    // le HTML mémorisé suit le DOM, sinon le prochain rendu croirait à un changement ;
    // seul le bloc .tk est remplacé (il ne contient aucun <div> imbriqué), pas toute la card
    const re = /<div class="tk[ "][^>]*?data-w="(\d+)"[^>]*>[\s\S]*?<\/div>/g;
    this._lastHTML = this._lastHTML.replace(re, (m, w) => tk(+w));
    if (this._lastPop) this._lastPop = this._lastPop.replace(re, (m, w) => tk(+w));
  }
  // classes d'effets : grain et flou n'existent que s'ils sont réglés (pas de calque inutile)
  _fx(M, pop){ return (M.P.grain ? ' fx-g' : '') + (M.P.blur && !pop ? ' fx-b' : ''); }
  _fxVars(M, pop){
    const P = M.P;
    let v = '';
    const cur = M.events.find(e => !e.allDay && e.s <= M.now && e.e > M.now);
    if (cur && P.chameleon) v += ';--acc:' + cur.c + ';--cham:' + P.chameleon;
    const ws = P.weather_entity && this._hass.states[P.weather_entity];
    if (ws && P.weather_tint) v += ';--wx:var(' + (NCC_WX[ws.state] || ['', '--ncc-cy'])[1] + ');--wxa:' + P.weather_tint;
    const pw = this._pow();
    if (pw != null && P.ambient) {
      // 0 = calme (cyan), 1 = conso au seuil haut (rouge)
      const k = Math.max(0, Math.min(1, (pw - P.power_low) / (P.power_high - P.power_low)));
      const tint = 'color-mix(in oklab, rgb(var(--ncc-red)) ' + Math.round(k * 100) + '%, var(--cy-t))';
      v += ';--amb-t:' + tint + ';--amb-g:color-mix(in oklab, ' + tint + ' ' + Math.round(P.ambient * 55) + '%, transparent);--amb-r:' + (P.ambient * 26).toFixed(1) + 'px';
    }
    if (P.grain) v += ';--grain:' + P.grain;
    // px écrits en dur : certaines versions de Safari ignorent var() dans -webkit-backdrop-filter
    if (P.blur && !pop) v += ';--evb:' + (P.blur / 2) + 'px;backdrop-filter:blur(' + P.blur + 'px) saturate(1.2);-webkit-backdrop-filter:blur(' + P.blur + 'px) saturate(1.2)';
    return v;
  }
  _lanes(evs){
    evs.sort((a, b) => a.s - b.s || b.e - a.e);
    let grp = [], end = 0;
    const flush = () => { const n = Math.max(...grp.map(x => x.lane)) + 1; grp.forEach(x => x.n = n); grp = []; };
    evs.forEach(ev => {
      if (grp.length && ev.s >= end) flush();
      const used = new Set(grp.filter(x => x.e > ev.s).map(x => x.lane));
      let l = 0; while (used.has(l)) l++;
      ev.lane = l; grp.push(ev); end = Math.max(end, +ev.e);
    });
    if (grp.length) flush();
    return evs;
  }
  // n = 7 → semaine ; n = 1 → vue Jour (aujourd'hui, pleine largeur, lieu affiché)
  _weekHTML(M, n = 7){
    const { now, L } = M, H = M.P.hour_h, st = n === 7 ? (M.at ? this._weekStart(M.at) : M.ws) : M.at || M.day0;
    const days = Array.from({ length:n }, (_, i) => nccAdd(st, i));
    const timed = M.events.filter(e => !e.allDay && e.s < nccAdd(st, n) && e.e > st);
    let h0 = Math.min(7, now.getHours()), h1 = Math.max(22, Math.min(24, now.getHours() + 2));
    timed.forEach(e => {
      if (nccSameDay(e.s, e.e) || e.e - nccDay(e.s) <= NCC_D) {
        h0 = Math.min(h0, e.s.getHours());
        h1 = Math.max(h1, nccSameDay(e.s, e.e) ? Math.ceil(e.e.getHours() + e.e.getMinutes() / 60) : 24);
      }
    });
    // les fantômes cliquables comptent aussi : un gel de 6 h à 8 h n'est plus rogné par une grille qui démarre à 7 h
    this._ghosts(M).filter(x => x.q && x.s < nccAdd(st, n) && x.e > st && nccSameDay(x.s, x.e)).forEach(x => {
      h0 = Math.min(h0, x.s.getHours()); h1 = Math.max(h1, Math.ceil(x.e.getHours() + x.e.getMinutes() / 60));
    });
    h1 = Math.min(24, h1);
    const tot = (h1 - h0) * H;
    let g = '<div class="wk' + (n === 1 ? ' d1' : '') + '"><div></div>';
    days.forEach(d => {
      g += '<div class="dh' + (nccSameDay(d, now) ? ' today' : '') + (this._holDay(M, d) ? ' hol' : '') + '">' +
        nccEsc(this._fI(d, { weekday:n === 1 ? 'long' : 'short' }).toUpperCase()) +
        '<big>' + (n === 1 ? nccEsc(this._fI(d, { day:'numeric', month:'long' })) : d.getDate()) + '</big></div>';
    });
    g += '<div class="ad"></div>';
    days.forEach(d => {
      const ad = M.events.filter(e => e.allDay && e.s <= d && e.e > d).sort((a, b) => (b.hol | 0) - (a.hol | 0))
        .map(e => '<div class="chip' + (e.hol ? ' hol' : '') + '"' + this._evA(e) + ' style="--c:' + e.c + '" data-tip="' + nccEsc(e.t + '|' + L.allDayL + '|' + M.cals[e.cal].name) + '">' + nccEsc(e.t) + '</div>');
      const tk = M.tasks.filter(t => t.due && nccSameDay(t.due, d))
        .map(t => '<div class="chip task' + (t.done ? ' done' : '') + '" style="--c:' + t.c + '" data-tip="' + nccEsc(L.task + '|' + t.t + '|' + (t.done ? L.doneL : L.dueDay)) + '">' + nccEsc(t.t) + '</div>');
      g += '<div class="ad" data-day="' + nccYmd(d) + '">' + ad.join('') + tk.join('') + '</div>';
    });
    g += '<div class="hrs" style="height:' + tot + 'px">';
    for (let hh = h0; hh < h1; hh++) g += '<div class="hl" style="top:' + (hh - h0) * H + 'px"></div>' +
      (hh > h0 ? '<div class="hn" style="top:' + (hh - h0) * H + 'px">' + nccEsc(this._fI(new Date(2000, 0, 1, hh), { hour:'numeric' })) + '</div>' : '');
    g += '</div>';
    days.forEach(d => {
      const today = nccSameDay(d, now), d1 = nccAdd(d, 1);
      g += '<div class="col' + (today ? ' today' : '') + (this._holDay(M, d) ? ' hol' : '') + '" data-day="' + nccYmd(d) + '" data-h0="' + h0 + '" data-h1="' + h1 + '" style="height:' + tot + 'px;--colh:' + tot + 'px">';
      for (let hh = h0 + 1; hh < h1; hh++) g += '<div class="hl" style="top:' + (hh - h0) * H + 'px"></div>';
      this._ghosts(M).filter(x => x.s < d1 && x.e > d).forEach(x => {
        const a = Math.max(+x.s, +d + h0 * 36e5), b = Math.min(+x.e, +d + h1 * 36e5);
        if (b - a < 20 * NCC_MIN) return;
        const top = ((a - d) / 36e5 - h0) * H, ht = Math.max(14, (b - a) / 36e5 * H - 2);
        g += '<div class="ev ghost g-' + x.kind + '"' + this._gAttr(x) + ' style="--c:' + x.c + ';top:' + top.toFixed(1) + 'px;height:' + ht.toFixed(1) +
          'px;left:1px;right:1px" data-tip="' + this._gTip(M, x) + '"><b><i>' + nccEsc(x.t.split(' ')[0]) + '</i><span> ' + nccEsc(x.t.split(' ').slice(1).join(' ')) + '</span></b></div>';
      });
      // un événement qui déborde sur la journée est coupé aux bords de la colonne
      this._lanes(timed.filter(e => e.s < d1 && e.e > d).map(e => Object.assign({}, e, { s:e.s < d ? d : e.s, e:e.e > d1 ? d1 : e.e, s0:e.s, e0:e.e }))).forEach(e => {
        const top = Math.max(0, ((e.s - d) / 36e5 - h0) * H);
        const ht = Math.max(14, Math.min(tot - top, (e.e - e.s) / 36e5 * H - 2));
        const w = 100 / e.n, cur = e.s0 <= now && e.e0 > now;
        g += '<div class="ev' + (cur ? ' cur' : '') + '"' + this._evA(e) + ' style="--c:' + e.c + ';top:' + top.toFixed(1) + 'px;height:' + ht.toFixed(1) +
          'px;left:calc(' + (e.lane * w) + '% + 1px);width:calc(' + w + '% - 2px)" data-tip="' +
          nccEsc(e.t + '|' + this._fIT(e.s0) + '–' + this._fIT(e.e0) + '|' + M.cals[e.cal].name) + '">' +
          '<b>' + nccEsc(e.t) + '</b>' + (ht > 24 ? '<span>' + this._fIT(e.s0) + (n === 1 ? '–' + this._fIT(e.e0) : '') + '</span>' : '') +
          (n === 1 && e.loc && ht > 24 ? '<span>⌖ ' + nccEsc(this._locTxt(e.loc)) + '</span>' : '') + '</div>';
      });
      if (today) g += '<div class="nl" style="top:' + (((now - d) / 36e5 - h0) * H).toFixed(1) + 'px"></div>';
      g += '</div>';
    });
    return g + '</div>';
  }
  // mois glissant : la semaine passée + 4 à venir (un mois calendaire est presque vide en fin de mois)
  _monthHTML(M){
    const { now, L, at } = M, st = at ? this._weekStart(at) : nccAdd(M.ws, -7), dm = { day:'numeric', month:'short' };
    const n = at ? Math.ceil(Math.round((new Date(at.getFullYear(), at.getMonth() + 1, 1) - st) / NCC_D) / 7) * 7 : 35;
    const dl = { weekday:'long', day:'numeric', month:'long' };
    let h = '<div class="mo">';
    for (let i = 0; i < 7; i++) h += '<div class="mh">' + nccEsc(this._fI(nccAdd(st, i), { weekday:'short' })) + '</div>';
    for (let i = 0; i < n; i++) {
      const d = nccAdd(st, i), items = this._dayItems(M, d, 1), rest = items.length - 3, wd = d.getDay();
      h += '<div class="mc' + ((at ? d.getMonth() !== at.getMonth() : d < M.day0) ? ' out' : '') + (wd === 0 || wd === 6 ? ' we' : '') + (this._holDay(M, d) ? ' hol' : '') +
        (nccSameDay(d, now) ? ' today' : '') + '" data-day="' + nccYmd(d) + '"><span class="mn">' + (d.getDate() === 1 || i === 0 ? nccEsc(this._fI(d, dm)) : d.getDate()) + '</span>' +
        items.slice(0, 3).map(x => x.t
          ? '<div class="me task" style="--c:' + x.t.c + '" data-tip="' + nccEsc(x.t.t + '|' + this._fI(d, dl)) + '"><span>' + nccEsc(x.t.t) + '</span></div>'
          : '<div class="me' + (x.e.allDay ? ' ad' : '') + (x.e.hol ? ' hol' : '') + '"' + this._evA(x.e) + ' style="--c:' + x.e.c + '" data-tip="' +
            nccEsc(x.e.t + '|' + (x.e.allDay ? this._fI(d, dl) : this._fIT(x.e.s) + '–' + this._fIT(x.e.e)) + '|' + M.cals[x.e.cal].name) +
            '"><i></i><span>' + nccEsc(x.e.t) + '</span></div>').join('') +
        (rest > 0 ? '<span class="mm" data-tip="' + nccEsc(L.more(rest) + '|' + items.slice(3).map(x => x.e ? x.e.t : x.t.t).join('|')) + '">+' + rest + '</span>' : '') + '</div>';
    }
    return h + '</div>';
  }
  _rowTask(M, t, i){
    const L = M.L, key = t.ent + '|' + t.uid;
    // retard : 0 j → ambre, 7 j et plus → rouge, plancher 0,2 pour qu'un jour de retard se voie
    const lateD = !t.done && t.due && t.due < M.day0 ? Math.round((M.day0 - t.due) / NCC_D) : 0;
    const hv = lateD ? Math.min(1, Math.max(.2, lateD / 7)) : 0;
    const jd = this._jd && this._jd.key === key && this._age(this._jd) < 1500;
    return '<div class="row task' + (t.done ? ' done' : '') + (hv ? ' hot' : '') + (jd ? ' justdone' : '') + '" style="--c:' + t.c + ';--i:' + i +
      (hv ? ';--h:' + hv.toFixed(2) : '') + (jd ? ';--age:-' + Math.round(this._age(this._jd)) + 'ms' : '') + '">' +
      '<span class="t">' + (hv ? '<span class="heat" data-tipc="--ncc-red" data-tip="' + nccEsc(L.overdue + '|' + t.t + '|' + L.pastDue(lateD)) + '"><i></i></span>+' + lateD + L.dU
        : t.due ? L.todo : '—') + '</span>' +
      '<label class="s"><input type="checkbox" data-tk="' + nccEsc(key) + '"' + (t.done ? ' checked' : '') + '>' + nccEsc(t.t) + '</label>' +
      '<span class="k">' + nccEsc(M.cals[t.ent].name) + '</span></div>';
  }
  _agendaHTML(M){
    const { now, L } = M;
    const jdKey = this._jd && this._age(this._jd) < 1500 ? this._jd.key : null;
    const open = t => !t.done || jdKey === t.ent + '|' + t.uid;
    let h = '<div class="ag">', i = 0, shown = 0;
    const late = M.tasks.filter(t => open(t) && t.due && t.due < M.day0).sort((a, b) => a.due - b.due);
    const nod = M.tasks.filter(t => open(t) && !t.due);
    if (late.length && !M.at) h += '<div><h4 class="late">' + L.overdue + ' · ' + late.length + '</h4>' + late.map(t => this._rowTask(M, t, i++)).join('') + '</div>';
    if (nod.length && !M.at) h += '<div><h4>' + L.noDate + ' · ' + nod.length + '</h4>' + nod.map(t => this._rowTask(M, t, i++)).join('') + '</div>';
    const dl = { weekday:'long', day:'numeric', month:'long' };
    for (let k = 0; k < 7; k++) {
      const d = nccAdd(M.at || M.day0, k), off = Math.round((d - M.day0) / NCC_D);
      const items = this._dayItems(M, d, off ? 1 : 0).map(x => {
        if (x.t) return { sort:+nccAdd(d, 1) - 1, html:this._rowTask(M, x.t, i++) };
        const e = x.e, cur = !e.allDay && e.s <= now && e.e > now;
        const span = e.allDay ? (e.hol ? L.holiday : L.allday) : (nccSameDay(e.s, d) ? this._fIT(e.s) : '…') + '–' + (nccSameDay(e.e, d) ? this._fIT(e.e) : '…');
        return { sort:e.allDay ? -1 : +e.s, html:'<div class="row' + (cur ? ' cur' : '') + (e.hol ? ' hol' : '') + '"' + this._evA(e) + ' style="--c:' + e.c + '"' +
          (e.loc || e.desc ? ' data-tip="' + nccEsc(e.t + '|' + span + (e.loc ? '|⌖ ' + this._locTxt(e.loc).replace(/\|/g, '/') : '') + (e.desc ? '|' + e.desc.slice(0, 120) : '')) + '"' : '') + '>' +
          '<span class="t">' + span + '</span><span class="s">' + nccEsc(e.t) + '</span><span class="k">' + nccEsc(M.cals[e.cal].name) + '</span></div>' };
      }).concat(this._ghosts(M).filter(x => nccSameDay(x.s, d)).map(x => ({ sort:+x.s + 1, html:'<div class="row ghost"' + this._gAttr(x) + ' style="--c:' + x.c +
        '" data-tip="' + this._gTip(M, x) + '"><span class="t">' + this._fIT(x.s) + '–' + this._fIT(x.e) + '</span><span class="s">' + nccEsc(x.t) +
        '</span><span class="k">' + nccEsc(L.sugg) + '</span></div>' })));
      if (!items.length && (M.at || k > 1)) continue;
      shown++;
      items.sort((a, b) => a.sort - b.sort);
      h += '<div><h4' + (off === 0 ? ' class="today"' : '') + '>' + (off === 0 ? L.todayL + ' · ' : off === 1 ? L.tomorrow + ' · ' : '') + nccEsc(this._fI(d, dl)) + '</h4>' +
        (items.length ? items.map(x => x.html).join('') : '<div class="empty">' + L.none + '</div>') + '</div>';
    }
    return h + (shown ? '' : '<div class="empty">' + L.none + '</div>') + '</div>';
  }
  _cdItem(M, x){
    const { now, L } = M;
    if (x.t) { const t = x.t, jd = this._jd && this._jd.key === t.ent + '|' + t.uid && this._age(this._jd) < 1500;
      return '<div class="cd-ev task' + (t.done ? ' done' : '') + (jd ? ' justdone' : '') + '" style="--c:' + t.c + (jd ? ';--age:-' + Math.round(this._age(this._jd)) + 'ms' : '') + '"><span class="t"></span>' +
        '<label class="s"><input type="checkbox" data-tk="' + nccEsc(t.ent + '|' + t.uid) + '"' + (t.done ? ' checked' : '') + '>' + nccEsc(t.t) + '</label></div>'; }
    const e = x.e, cur = !e.allDay && e.s <= now && e.e > now;
    return '<div class="cd-ev' + (e.allDay ? ' ad' : '') + (e.hol ? ' hol' : '') + (cur ? ' cur' : '') + '"' + this._evA(e) + ' style="--c:' + e.c + '" data-tip="' +
      nccEsc(e.t + '|' + (e.allDay ? L.allDayL : this._fIT(e.s) + '–' + this._fIT(e.e)) + '|' + M.cals[e.cal].name) + '">' +
      '<span class="t">' + (e.hol ? L.holiday : e.allDay ? L.allday : this._fIT(e.s)) + '</span><span class="s">' + nccEsc(e.t) + '</span>' +
      (cur ? '<span class="cbar"><b style="width:' + Math.round(100 * (now - e.s) / (e.e - e.s)) + '%"></b></span>' : '') + '</div>';
  }
  _wxDay(d){
    if (!this._fc) return '';
    const f = this._fc.find(x => { const p = nccParse(x.datetime); return p && nccSameDay(p.d, d); });
    if (!f) return '<span class="cd-wx"></span>';
    const w = NCC_WX[f.condition] || ['·', '--ncc-cy'];
    const r = v => v == null ? '' : Math.round(v) + '°';
    return '<span class="cd-wx" style="--w:var(' + w[1] + ')"><i>' + w[0] + '</i><b>' + r(f.temperature) + '</b> ' + r(f.templow) + '</span>';
  }
  /* ── créneaux fantômes : suggestions tirées de la météo et des habitudes, jamais écrites sans clic + validation ── */
  // clé de la vue retenue : entités + dépliage + titre, sinon deux cards sur les mêmes calendriers s'écrasent l'une l'autre
  // vue + dépliage (dans la card seulement : une fenêtre qui se rouvre seule au chargement gênerait)
  _saveView(){
    const c = this._config; if (c.remember_view === false) return;
    try { localStorage.setItem(this._viewKey(), JSON.stringify({ v:this._cp.view, d:c.default_view || 'week', o:c.expand === 'inline' && this._cp.open })); } catch (e) {}
  }
  _viewKey(){ const c = this._config; return 'ncc-view:' + c.expand + ':' + (c.title || '') + ':' + c.entities.map(x => x.entity).join(','); }
  _gOn(k){
    const P = this._config, t = P.ghost_types;
    return P.ghost > 0 && (!Array.isArray(t) || t.includes(k));
  }
  // habitudes : 4 semaines passées relues une fois par jour (REST, la fenêtre des abonnements ne remonte qu'une semaine)
  _habits(){
    const h = this._hass;
    if (!this._gOn('habit') || !h || !h.callApi) return;
    const day0 = nccDay(new Date()), key = nccYmd(day0);
    if (this._habKey === key) return;
    this._habKey = key;
    const st = nccAdd(day0, -28), q = '?start=' + encodeURIComponent(st.toISOString()) + '&end=' + encodeURIComponent(day0.toISOString());
    const ids = this._config.entities.filter(x => x.entity.startsWith('calendar.') && !this._isHol(x)).map(x => x.entity).slice(0, 8);
    Promise.all(ids.map(id => h.callApi('GET', 'calendars/' + id + q).then(r => (Array.isArray(r) ? r : []).map(ev => Object.assign({ cal:id }, ev)), () => [])))
      .then(all => {
        if (this._habKey !== key) return;
        const grp = {};
        all.flat().forEach(ev => {
          if (ev.rrule || ev.recurrence_id) return;
          const s = nccParse(ev.start && (ev.start.dateTime || ev.start.date) || ev.start), e = nccParse(ev.end && (ev.end.dateTime || ev.end.date) || ev.end);
          if (!s || s.date || !e || !ev.summary) return;
          const mi = s.d.getHours() * 60 + s.d.getMinutes(), dur = Math.max(15, Math.round((e.d - s.d) / NCC_MIN));
          if (dur > 720) return;
          const k = ev.cal + '|' + nccNorm(ev.summary) + '|' + s.d.getDay() + '|' + Math.round(mi / 30);
          const g = grp[k] || (grp[k] = { cal:ev.cal, wd:s.d.getDay(), weeks:new Set(), last:null });
          g.weeks.add(Math.floor((day0 - nccDay(s.d)) / (7 * NCC_D)));
          if (!g.last || s.d > g.last.s) g.last = { s:s.d, t:ev.summary, mi, dur };
        });
        this._hab = Object.values(grp).filter(g => g.weeks.size >= 3)
          .map(g => ({ cal:g.cal, wd:g.wd, t:g.last.t, mi:g.last.mi, dur:g.last.dur, n:g.weeks.size }));
        this._schedule();
      }).catch(() => {});
  }
  // heure au format que le parseur relit dans la langue de la card
  _gHr(d){
    const l = this._lang().slice(0, 2), h = d.getHours(), m = d.getMinutes(), mm = m ? String(m).padStart(2, '0') : '';
    if (l === 'en') return (h % 12 || 12) + (m ? ':' + mm : '') + (h < 12 ? 'am' : 'pm');
    if (l === 'sv') return h + (m ? ':' + mm : '');
    return h + 'h' + mm;
  }
  _gSpan(s, e){ const l = this._lang().slice(0, 2); return (l === 'sv' ? 'kl ' : '') + this._gHr(s) + '-' + this._gHr(e); }
  _gDay(M, d){
    const k = Math.round((nccDay(d) - M.day0) / NCC_D), L = M.L;
    return k === 0 ? L.gToday : k === 1 ? L.gTomorrow : L.gWd[d.getDay()];
  }
  // [{ kind, s, e, t, c, tip[], q }] ; q = texte posé dans le champ d'ajout au clic ('' = information seule)
  _ghosts(M){
    if (M._g) return M._g;
    const out = [], L = M.L, now = M.now, fc = this._fch;
    const canAdd = this._config.quick_add !== false && (this._creatable().length || this._todoAddable().length);
    const add = g => { if (g.e > now) out.push(Object.assign(g, { q:canAdd ? g.q || '' : '' })); };
    const at = (d, h, m) => new Date(d.getFullYear(), d.getMonth(), d.getDate(), h, m || 0);
    const wet = { rainy:1, pouring:1, 'lightning-rainy':1, 'snowy-rainy':1, hail:1 };
    const hours = Array.isArray(fc) ? fc.map(f => ({ d:new Date(f.datetime), c:f.condition, t:f.temperature, p:+f.precipitation || 0 })).filter(f => !isNaN(f.d)) : [];
    // séquences d'heures contiguës du même jour qui vérifient ok(f)
    const runs = ok => {
      const r = []; let cur = null;
      hours.forEach(f => {
        if (ok(f) && cur && Math.abs(f.d - cur.e) < 6e4 && nccSameDay(f.d, cur.s)) { cur.e = new Date(+f.d + 36e5); cur.f.push(f); }
        else if (ok(f)) r.push(cur = { s:f.d, e:new Date(+f.d + 36e5), f:[f] });
        else cur = null;
      });
      return r;
    };
    if (this._gOn('rain')) runs(f => wet[f.c] || f.p >= 0.3).forEach(r => {
      const mm = r.f.reduce((a, f) => a + f.p, 0);
      add({ kind:'rain', s:r.s, e:r.e, t:L.g.rain, c:'var(--ncc-cy)', tip:[L.g.rain + (mm >= 0.1 ? ' · ' + this._num(mm) + ' mm' : '')] });
    });
    if (this._gOn('sun')) {
      const seen = {};
      runs(f => f.c === 'sunny' && f.d.getHours() >= 9 && f.d.getHours() < 18).forEach(r => {
        const k = nccYmd(r.s);
        if (r.f.length < 2 || seen[k]) return;
        seen[k] = 1;
        add({ kind:'sun', s:r.s, e:r.e, t:L.g.sun, c:'var(--ncc-amb)', tip:[L.g.sun], q:this._gDay(M, r.s) + ' ' + this._gSpan(r.s, r.e) + ' ' + L.gq.sun });
      });
    }
    if (this._gOn('frost')) for (let k = 0; k < 3; k++) {
      const d = nccAdd(M.day0, k), dawn = hours.filter(f => nccSameDay(f.d, d) && f.d.getHours() <= 9);
      let tmin = dawn.length ? Math.min(...dawn.map(f => f.t).filter(isFinite)) : null;
      if (tmin == null && !hours.length && this._fc) {
        const f = this._fc.find(x => { const p = nccParse(x.datetime); return p && nccSameDay(p.d, d); });
        if (f && isFinite(f.templow)) tmin = f.templow;
      }
      if (tmin == null || !(tmin <= 0)) continue;
      const s = at(d, 6), e = at(d, 8);
      add({ kind:'frost', s, e, t:L.g.frost, c:'var(--ncc-cy)', tip:[L.g.frost + ' · ' + this._num(tmin) + '°'],
        q:this._gFrostQ(M, d, s, e) });
    }
    if (this._gOn('habit') && this._hab) this._hab.forEach(h => {
      const cal = M.cals[h.cal];
      if (!cal) return;
      for (let k = 0; k < 7; k++) {
        const d = nccAdd(M.day0, k);
        if (d.getDay() !== h.wd) continue;
        const s = at(d, Math.floor(h.mi / 60), h.mi % 60), e = new Date(+s + h.dur * NCC_MIN), n = nccNorm(h.t);
        if (M.events.some(x => x.cal === h.cal && nccSameDay(x.s, d) && nccNorm(x.t) === n)) return;
        const tg = h.cal !== this._defCal(this._creatable()) && this._creatable().includes(h.cal) ? ' @' + nccNorm(cal.name).slice(0, 12) : '';
        add({ kind:'habit', s, e, t:L.g.habit(h.t), c:cal.c, tip:[L.g.habit(h.t), L.g.seen(h.n) + ' · ' + cal.name],
          q:this._gDay(M, d) + ' ' + this._gSpan(s, e) + ' ' + h.t + tg });
        return;
      }
    });
    return (M._g = out);
  }
  // une liste de courses n'accueille pas « dégivrer la voiture » : tâche dans une autre liste, sinon événement, sinon rien
  _isShop(id){
    const e = this._hass.entities && this._hass.entities[id], st = this._hass.states[id];
    if (e && e.platform === 'shopping_list') return true;
    return /courses|achat|shopping|grocer|inkop|handla/.test(nccNorm(id + ' ' + (st && st.attributes.friendly_name || '')));
  }
  _gFrostQ(M, d, s, e){
    const L = M.L, tds = this._todoAddable().filter(id => !this._isShop(id)), def = this._defTodo(this._todoAddable());
    if (tds.length) {
      const nm = M.cals[tds[0]] && M.cals[tds[0]].name;
      const tg = tds.includes(def) ? '' : ' @' + nccNorm(nm || tds[0].split('.')[1]).slice(0, 12);
      return L.gTask + ' ' + L.gq.frost + ' ' + this._gDay(M, d) + tg;
    }
    return this._creatable().length ? this._gDay(M, d) + ' ' + this._gSpan(s, e) + ' ' + L.gq.frost : '';
  }
  _gTip(M, g){ return nccEsc([M.L.sugg].concat(g.tip, [this._fIT(g.s) + '–' + this._fIT(g.e)], g.q ? [M.L.clickAdd] : []).join('|')); }
  _gAttr(g){ return g.q ? ' data-ghost="' + nccEsc(g.q) + '" tabindex="0" role="button"' : ''; }
  // un clic ne fait que remplir le champ d'ajout : l'aperçu montre le résultat, l'écriture reste sur Entrée / Ajouter
  _ghostFill(q){
    this._draft = q; this._addErr = '';
    this._render();
    const i = [this._popEl, this._root].map(r => r && r.querySelector('#ncc-add')).find(Boolean);
    if (i) { i.focus({ preventScroll:true }); try { i.setSelectionRange(q.length, q.length); } catch (e) {} }
  }
  _title(M){ return nccEsc(M.P.title != null ? M.P.title : M.L.title); }
  _xpHead(M, pop){
    const L = M.L;
    return '<div class="cp-head"><span class="nc-title">' + this._title(M) + '</span><span class="d">' + nccEsc(this._fI(M.now, { weekday:'long', day:'numeric', month:'long' })) + '</span>' +
      '<span class="nc-views">' + [['agenda', L.views[0]], ['day', L.views[1]], ['week', L.views[2]], ['month', L.views[3]]].map(([v, n]) => '<b data-cpv="' + v + '"' + (this._cp.view === v ? ' class="on"' : '') + '>' + n + '</b>').join('') + '</span>' +
      '<button type="button" class="cp-x" data-cp="close" aria-label="' + nccEsc(L.close) + '">' + (pop ? '✕' : '▴') + '</button></div>' + this._addHTML() + this._srcsHTML(M);
  }
  _xpBody(M){
    const a = performance.now() - this._cp.born;
    return this._navHTML(M) + '<div class="xp' + (a < 500 ? ' xp-in' : '') + '" style="--age:-' + Math.round(Math.min(a, 1e4)) + 'ms">' +
      (!M.navOk ? '<div class="cd-none">' + M.L.loading + '</div>' : this._cp.view === 'month' ? this._monthHTML(M) : this._cp.view === 'agenda' ? this._agendaHTML(M) : this._cp.view === 'day' ? this._weekHTML(M, 1) : this._weekHTML(M)) + '</div>';
  }
  _vars(M, pop){
    const P = M.P;
    // colonne d'heure de l'agenda : « 10:00 AM–11:00 AM » ne tient pas dans la largeur prévue pour « 10:00–11:00 »
    const h12 = !this._fIT(new Date(2000, 0, 1, 22)).includes('22');
    return (h12 ? '--rt:112px;--rt2:92px;' : '') + '--r:' + P.radius + 'px;--fill:' + P.fill + ';--glow:' + P.glow + 'px;--edge:' + P.edge + 'px;--ng:' + P.now_glow +
      'px;--dens:' + P.density + ';--ph:' + P.progress_h + 'px;--pulse:' + P.pulse + ';--scan:' + P.scan + ';--tw:' + M.L.tw + ';--ghost:' + P.ghost + this._fxVars(M, pop);
  }
  _errHTML(M){
    const bad = Object.keys(this._err);
    return bad.length ? '<div class="cp-err">⚠ ' + bad.map(id => nccEsc((M.cals[id] ? M.cals[id].name : id) + ' : ' + (this._err[id] === '§fetch' ? M.L.fetchFail : this._err[id]))).join(' · ') + '</div>' : '';
  }
  _cardHTML(M){
    const L = M.L, open = this._cp.open && M.P.expand === 'inline', vars = this._vars(M);
    if (open) return '<div class="nc cpt open' + this._fx(M) + '" style="' + vars + '">' + this._xpHead(M, false) + this._nowHTML(M, this._w) +
      this._xpBody(M) + '<div class="cp-more" data-cp="close">▴ ' + L.collapse + '</div></div>';
    let h = '<div class="nc cpt' + this._fx(M) + '" style="' + vars + '" data-cp="open" role="button" tabindex="0" aria-expanded="false" aria-label="' + nccEsc(L.open) + '">' +
      '<div class="cp-head"><span class="nc-title">' + this._title(M) + '</span><span class="d">' + nccEsc(this._fI(M.now, { weekday:'long', day:'numeric', month:'long' })) + '</span>' +
      '<button type="button" class="cp-x" data-cp="open" aria-label="' + nccEsc(L.open) + '">⤢</button></div>' + this._nowHTML(M, this._w) + this._errHTML(M);
    const late = M.tasks.filter(t => !t.done && t.due && t.due < M.day0);
    if (late.length) h += '<div class="cp-late" data-tipc="--ncc-amb" data-tip="' + nccEsc(L.late(late.length) + '|' +
      late.map(t => t.t + ' · ' + this._fI(t.due, { day:'numeric', month:'short' })).join('|')) + '"><i></i>' + L.late(late.length) + '</div>';
    h += '<div class="cdays">';
    if (!M.loaded) h += '<div class="cd-none">' + L.loading + '</div>';
    else for (let k = 0; k < M.P.compact_days; k++) {
      const d = nccAdd(M.day0, k), items = this._dayItems(M, d, k), mx = M.P.compact_max, rest = items.slice(mx);
      h += '<div class="cd-day' + (k === 0 ? ' today' : '') + (this._holDay(M, d) ? ' hol' : '') + '"><div class="cd-dt"><small>' + nccEsc(this._fI(d, { weekday:'short' })) +
        '</small><b>' + d.getDate() + '</b><small>' + nccEsc(this._fI(d, { month:'short' })) + '</small></div>' +
        '<div class="cd-evs">' + (items.length ? items.slice(0, mx).map(x => this._cdItem(M, x)).join('') +
          (rest.length ? '<div class="cd-more" data-tip="' + nccEsc(L.more(rest.length) + '|' + rest.map(x => x.e ? x.e.t : '☐ ' + x.t.t).join('|')) + '">' + L.more(rest.length) + '</div>' : '')
          : '<div class="cd-none">✓ ' + L.none + '</div>') + '</div>' + this._wxDay(d) + '</div>';
    }
    return h + '</div><div class="cp-more">▾ ' + L.expand + '</div></div>';
  }
  _popHTML(M){
    return '<div class="cp-pop" data-cp="close-bg"><div class="nc cpt open' + this._fx(M, 1) + '" style="' + this._vars(M, 1) + '" role="dialog" aria-modal="true" aria-label="' + nccEsc(M.L.title) + '">' +
      this._xpHead(M, true) + this._nowHTML(M, Math.min(920, innerWidth - 48) - 24) + this._xpBody(M) + '</div></div>';
  }

  _schedule(){
    if (this._raf || !this._root) return;
    this._raf = requestAnimationFrame(() => { this._raf = 0; this._render(); });
  }
  _render(){
    if (!this._root || !this._hass || !this._config) return;
    const M = this._model();
    this._M = M;
    // --ph0 = temps écoulé (négatif) : les animations infinies gardent leur phase quand un bloc est reconstruit
    const ph0 = '-' + ((performance.now() - this._t0) / 1000).toFixed(2) + 's';
    this._root.style.setProperty('--ph0', ph0);
    const html = this._cardHTML(M);
    if (html !== this._lastHTML) { this._swap(this._root, html); this._lastHTML = html; }
    const pop = this._cp.open && M.P.expand === 'popup';
    if (pop) {
      this._ensureOv();
      const ph = this._popHTML(M);
      this._popEl.style.setProperty('--ph0', ph0);
      if (ph !== this._lastPop) {
        const sc = this._popEl.querySelector('.nc'), top = sc ? sc.scrollTop : 0;
        this._swap(this._popEl, ph); this._lastPop = ph;
        const sc2 = this._popEl.querySelector('.nc'); if (sc2) sc2.scrollTop = top;
      }
    } else if (this._popEl && this._lastPop) { this._popEl.innerHTML = ''; this._lastPop = ''; }
    if (this._tipEl && !this._tipEl.isConnected) this._hideTip();
    // une animation one-shot en cours (dépliage, case cochée) : un rendu de plus pour retirer sa classe
    if (this._age(this._cp) < 520 || (this._jd && this._age(this._jd) < 1600))
      setTimeout(() => this._schedule(), 520);
  }

  /* ── fenêtre + infobulle : hôte séparé dans <body> (le contain:layout de la card piégerait position:fixed) ── */
  _ensureOv(){
    if (this._ov) return;
    const ov = document.createElement('div');
    ov.className = 'ncc-overlay' + (NCC_IS_LOW_POWER ? ' low' : '');
    const cs = getComputedStyle(this);
    NCC_THEME_VARS.forEach(v => { const val = cs.getPropertyValue(v); if (val && val.trim()) ov.style.setProperty(v, val.trim()); });
    const sr = ov.attachShadow({ mode:'open' });
    const st = document.createElement('style'); st.textContent = NCC_CSS_VARS + NCC_CSS_COMP + NCC_CSS_OV;
    const pop = document.createElement('div'), tip = document.createElement('div'), evd = document.createElement('div');
    tip.id = 'ntip'; tip.setAttribute('role', 'tooltip');
    sr.append(st, pop, evd, tip);
    this._bind(sr);
    ov.toggleAttribute('data-dark', this.hasAttribute('data-dark'));
    document.body.appendChild(ov);
    this._ov = ov; this._ovRoot = sr; this._popEl = pop; this._tip = tip; this._evdEl = evd;
  }
  _onOver(e){
    if (NCC_IS_LOW_POWER && !matchMedia('(hover:hover)').matches) return;
    const el = e.target.closest && e.target.closest('[data-tip]');
    if (el && el !== this._tipEl) this._showTip(el); else if (!el && this._tipEl) this._hideTip();
  }
  _showTip(el){
    this._ensureOv();
    const tip = this._tip;
    this._tipEl = el;
    const [h, ...ls] = el.dataset.tip.split('|');
    tip.innerHTML = '<div class="h">' + nccEsc(h) + '</div>' + ls.map(l => '<div class="l">' + nccEsc(l) + '</div>').join('');
    let c = el.dataset.tipc ? getComputedStyle(this).getPropertyValue(el.dataset.tipc) : getComputedStyle(el).getPropertyValue('--c');
    tip.style.setProperty('--tc', (c || '').trim() || '0,229,255');
    tip.classList.remove('on');
    const r = el.getBoundingClientRect(), tw = tip.offsetWidth, th = tip.offsetHeight, cx = r.left + r.width / 2;
    const x = Math.max(8, Math.min(innerWidth - tw - 8, cx - tw / 2));
    let y = r.top - th - 10; const below = y < 8; if (below) y = r.bottom + 10;
    tip.style.left = Math.round(x) + 'px'; tip.style.top = Math.round(y) + 'px';
    tip.style.setProperty('--ax', Math.round(Math.max(12, Math.min(tw - 12, cx - x))) + 'px');
    tip.classList.toggle('below', below);
    void tip.offsetWidth; tip.classList.add('on');
  }
  _hideTip(){ this._tipEl = null; if (this._tip) this._tip.classList.remove('on'); }

  /* ── fenêtre d'événement : édition par WS calendar/event/update|delete (HA n'a pas de service équivalent) ── */
  _rrText(e, L){
    const o = {}; e.rrule.split(';').forEach(p => { const [k, v] = p.split('='); o[k] = v; });
    if (o.FREQ === 'YEARLY') return L.rrY;
    if (o.FREQ === 'MONTHLY') return L.rrM;
    if (o.FREQ === 'DAILY') return L.rrD;
    if (o.FREQ !== 'WEEKLY') return e.rrule;
    const K = ['SU','MO','TU','WE','TH','FR','SA'], ref = nccAdd(nccDay(e.s), -e.s.getDay());
    const days = (o.BYDAY ? o.BYDAY.split(',') : [K[e.s.getDay()]]).map(k => this._fI(nccAdd(ref, K.indexOf(k.slice(-2))), { weekday:'long' }));
    return L.rrW(+(o.INTERVAL || 1), days.join(', '));
  }
  _caps(e){
    const st = this._hass.states[e.cal], f = st ? (st.attributes.supported_features | 0) : 0;
    return { upd:!!(f & 4) && !!e.uid, del:!!(f & 2) && !!e.uid };
  }
  _evdHTML(){
    const { e, err, busy, create } = this._evd, L = this._L(), cal = this._M.cals[e.cal], cp = create ? { upd:true, del:false } : this._caps(e), dis = cp.upd ? '' : ' disabled';
    const p2 = n => String(n).padStart(2, '0'), hm = d => e.allDay ? (d === e.s ? '09:00' : '10:00') : p2(d.getHours()) + ':' + p2(d.getMinutes());
    const when = '<div class="evd-when' + (e.allDay ? ' ad' : '') + '"><input type="date" id="evd-d" value="' + nccYmd(e.s) + '"' + dis + ' aria-label="' + nccEsc(L.date) + '">' +
      '<span class="tm"><input type="time" id="evd-s" value="' + hm(e.s) + '"' + dis + ' aria-label="' + nccEsc(L.start) + '">–' +
      '<input type="time" id="evd-e" value="' + hm(e.e) + '"' + dis + ' aria-label="' + nccEsc(L.end) + '"><em>' + this._evdPlus() + '</em></span>' +
      (cp.upd ? '<label class="evd-ad"><input type="checkbox" id="evd-ad"' + (e.allDay ? ' checked' : '') + '>' + nccEsc(L.allDayL) + '</label>'
        : e.allDay ? '<span class="evd-ad">' + nccEsc(L.allDayL) + '</span>' : '') + '</div>';
    const sc = (cp.upd || cp.del) && e.rid, b = busy ? ' disabled' : '';
    return '<div class="evd-bg" data-evd="bg"></div><div class="evd" role="dialog" aria-modal="true" aria-label="' + nccEsc(create ? L.newEv : L.evdA) + '" style="--c:' + e.c + '">' +
      '<div class="evd-h"><input class="evd-t" id="evd-t" value="' + nccEsc(e.t0 != null ? e.t0 : e.t) + '"' + dis + (create ? ' placeholder="' + nccEsc(L.newEv) + '"' : '') + ' aria-label="' + nccEsc(L.titleL) + '">' +
      '<button type="button" class="cp-x" data-evd="close" aria-label="' + nccEsc(L.close) + '">✕</button></div>' +
      '<div class="evd-r"><i>◷</i>' + when + '</div>' +
      (e.rrule ? '<div class="evd-r"><i>↻</i><span>' + nccEsc(this._rrText(e, L)) + '</span></div>' : '') +
      (cp.upd || (e.loc && !nccMaps(e.loc)) ? '<div class="evd-r"><i>⌖</i><input class="evd-loc" id="evd-l" value="' + nccEsc(e.loc) + '" placeholder="' + nccEsc(L.locPh) + '"' + dis + ' aria-label="' + nccEsc(L.locL) + '"></div>' : '') + this._mapHTML() +
      '<div class="evd-r"><i>▤</i><div class="evd-cal"><b></b>' + (create
        ? '<select id="evd-c" aria-label="' + nccEsc(cal.name) + '">' + this._creatable().map(c => '<option value="' + nccEsc(c) + '"' + (c === e.cal ? ' selected' : '') + '>' + nccEsc(this._M.cals[c].name) + '</option>').join('') + '</select>'
        : '<span>' + nccEsc(cal.name) + '</span>') + '</div></div>' +
      (cp.upd || e.desc ? '<div class="evd-r"><i>≡</i><textarea id="evd-x" rows="2" placeholder="' + nccEsc(L.descPh) + '"' + dis + ' aria-label="' + nccEsc(L.descL) + '">' + nccEsc(e.desc) + '</textarea></div>' : '') +
      this._remHTML(e) +
      (sc ? '<div class="evd-sc" role="radiogroup"><label><input type="radio" name="evd-sc" value="this" checked>' + nccEsc(L.scThis) + '</label>' +
        '<label><input type="radio" name="evd-sc" value="future">' + nccEsc(L.scFut) + '</label></div>' : '') +
      (err ? '<div class="evd-err">⚠ ' + nccEsc(err) + '</div>' : '') +
      (this._evd.done ? '' : cp.upd ? '<div class="evd-f">' + (cp.del ? '<button type="button" class="dl" data-evd="del"' + b + '>' + nccEsc(L.del) + '</button>' : '') +
          '<button type="button" class="sv" data-evd="save"' + b + '>' + nccEsc(busy ? L.saving : create ? L.create : L.save) + '</button></div>'
        : cp.del ? '<div class="evd-ro">' + nccEsc(L.noUpd) + '</div><div class="evd-f"><button type="button" class="dl" data-evd="del"' + b + '>' + nccEsc(L.del) + '</button></div>'
        : '<div class="evd-ro">' + nccEsc(L.roNote) + '</div>') + '</div>';
  }

  /* ── lieu donné par un lien Google Maps : nom, itinéraire et durée, lus par le service du script de rappels
     (le navigateur ne peut pas suivre lui-même un lien court : Google refuse la lecture depuis une autre origine) ── */
  _evdLoc(e){ const ev = this._evd; return ev && ev.e === e && ev.loc != null ? ev.loc : e.loc; }
  _locWords(loc, url){ return String(loc).replace(url, ' ').replace(/\s+/g, ' ').replace(/^[\s\-–·:,()]+|[\s\-–·:,()]+$/g, ''); }
  // texte d'un lieu dans les vues : ce qui est écrit autour du lien, sinon le nom lu par Google
  _locTxt(loc){
    const url = nccMaps(loc); if (!url) return String(loc || '');
    const p = this._place(url, false);
    return this._locWords(loc, url) || (p && p.name) || 'Google Maps';
  }
  // rend ce qui est connu tout de suite et va chercher le reste ; drive = demander aussi la durée de route
  _place(url, drive){
    const all = this._plc = this._plc || new Map(), p = all.get(url), now = Date.now(), src = this._remSrc();
    const old = p && (p.error === 'network' ? 5 : drive && p.lat != null ? (p.drive ? 15 : 0) : 1e9);
    if (!src || !src.travel || (p && (p.wait >= (drive ? 2 : 1) || now - p.at < old * NCC_MIN))) return p;
    const n = Object.assign({}, p, { wait:drive ? 2 : 1 }), [domain, service] = src.travel.service.split('.');
    all.set(url, n);
    this._hass.callWS({ type:'call_service', domain, service, service_data:{ url, drive }, return_response:true })
      .then(r => r && r.response || { error:'network' }, () => ({ error:'network' })).then(r => {
        if (all.get(url) !== n) return;
        const num = v => typeof v === 'number' && isFinite(v) ? v : null, keep = r.error === 'network' && p ? p : r;
        all.set(url, { name:String(keep.name || '').slice(0, 200), lat:num(keep.lat), lon:num(keep.lon), min:num('min' in keep ? keep.min : keep.minutes), km:num(keep.km),
          error:r.error ? String(r.error) : '', drive, at:Date.now(), wait:0 });
        this._schedule();
        if (this._evd && nccMaps(this._evdLoc(this._evd.e)) === url) { this._mapRefresh(); this._remRefresh(); }
      });
    return n;
  }
  _mapHTML(){
    const loc = this._evdLoc(this._evd.e), url = nccMaps(loc); if (!url) return '';
    const p = this._place(url, true) || {}, L = this._L().map, ll = p.lat != null && p.lon != null ? p.lat + ',' + p.lon : '';
    const a = (href, txt, tip) => '<a target="_blank" rel="noopener noreferrer" href="' + nccEsc(href) + '"' + (tip ? ' aria-label="' + nccEsc(tip) + '"' : '') + '>' + nccEsc(txt) + '</a>';
    const name = this._locWords(loc, url) || p.name || 'Google Maps';
    const h = Math.floor(p.min / 60), m = p.min % 60;
    const note = p.min != null ? L.about + (h ? h + ' h' + (m ? ' ' + String(m).padStart(2, '0') : '') : m + ' min') + (p.km != null ? ' (' + Math.round(p.km) + ' km)' : '')
      : p.wait ? L.wait : p.error === 'position' || p.error === 'network' ? L[p.error] : '';
    return '<div class="evd-r evd-m"><i>➤</i><div>' + a(ll ? 'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(ll) : url, name, L.go + ' : ' + name) +
      (ll ? a('https://waze.com/ul?ll=' + encodeURIComponent(ll) + '&navigate=yes', 'Waze', L.go + ' Waze') : '') + (note ? '<span>' + nccEsc(note) + '</span>' : '') + '</div></div>';
  }
  _mapRefresh(){
    const box = this._evd && this._evdEl && this._evdEl.querySelector('.evd'); if (!box) return;
    const old = box.querySelector('.evd-m'), html = this._mapHTML(), t = document.createElement('template'); t.innerHTML = html;
    if (old && html) {
      // les liens restent en place si rien n'a changé : le focus et un clic en cours ne sont pas perdus
      if (old.outerHTML !== t.innerHTML) {
        const as = [...old.querySelectorAll('a')], i = as.indexOf(box.getRootNode().activeElement);
        old.replaceWith(t.content);
        const n = i >= 0 && box.querySelectorAll('.evd-m a')[i]; if (n) n.focus({ preventScroll:true });
      }
    } else if (old) old.remove();
    else if (html) { const i = box.querySelector('#evd-l'); if (i) i.closest('.evd-r').after(t.content); }
  }
  // le lieu tapé vit dans _evd.loc : e.loc reste la valeur enregistrée, _saveEvd s'en sert pour savoir effacer un lieu
  _locInput(e){
    const ev = this._evd, was = nccMaps(ev.loc); ev.loc = e.target.value;
    if (nccMaps(ev.loc) === was && !was) return;
    clearTimeout(this._locT);
    // un lien tapé à la main est valable dès sa première lettre : attendre la fin de la frappe avant d'appeler
    this._locT = setTimeout(() => { if (this._evd === ev && !ev.busy) { this._mapRefresh(); this._remRefresh(); this._evdFit(); } }, e.inputType === 'insertFromPaste' ? 0 : 350);
  }
  // la fenêtre grandit quand la ligne d'itinéraire apparaît : la remonter si elle sort de l'écran
  _evdFit(){
    const b = this._evdEl && this._evdEl.querySelector('.evd'); if (!b) return;
    const over = b.offsetTop + b.offsetHeight - (innerHeight - 8); if (over > 0) b.style.top = Math.max(8, b.offsetTop - over) + 'px';
  }

  /* ── rappels par événement : réglages gardés hors du calendrier, dans une liste todo de HA ──
     reminder_entity = capteur publié par ce qui envoie les rappels : calendars (agendas couverts), default, store.
     Capteur absent ou agenda non couvert = pas de ligne : elle ne doit jamais promettre un rappel que rien n'enverra. */
  _remSrc(){
    const st = this._config.reminder_entity && this._hass && this._hass.states[this._config.reminder_entity];
    const a = st && st.state !== 'unavailable' && st.state !== 'unknown' ? st.attributes : null;
    // verifie (facultatif) = dernière preuve de vie de ce qui envoie ; trop vieille, il est arrêté
    if (a && a.verifie && !(Date.now() - Date.parse(a.verifie) < 30 * NCC_MIN)) return null;
    const t = a && a.travel, n = (v, d) => typeof v === 'number' && v >= 0 ? v : d;
    return a && Array.isArray(a.calendars) && /^todo\./.test(a.store || '') && this._hass.states[a.store]
      ? { cals:a.calendars, store:a.store, tag:typeof a.tag === 'string' ? a.tag : '',
          travel:t && /^[a-z0-9_]+\.[a-z0-9_]+$/.test(t.service || '') ? { service:t.service, margin:n(t.margin, 15), notice:n(t.notice, 15) } : null,
          defs:a.defaults && typeof a.defaults === 'object' ? a.defaults : {}, def:(Array.isArray(a.default) ? a.default : ['0']).map(String) } : null;
  }
  _remFor(cal){ const s = this._remSrc(); return s && s.cals.includes(cal) ? s : null; }
  _remUid(it){ const m = /^uid: *(.*)$/m.exec(it.description || ''); return m ? m[1].trim() : ''; }
  // choix posés pour l'événement, ou null = automatique ; un clic pas encore enregistré passe devant la liste
  _remOwn(uid){
    const p = this._remP && this._remP[uid];
    if (p) return p.v;
    const it = (this._rem || []).find(i => this._remUid(i) === uid), m = it && /^rappels: *(.*)$/m.exec(it.description || '');
    const v = m ? m[1].split(',').map(x => x.trim()).filter(Boolean) : [];
    return v.length ? v : null;
  }
  _remAt(e, v){
    if (v !== 'v') return new Date(e.s.getTime() - v * NCC_MIN);
    const d = nccAdd(nccDay(e.s), -1); d.setHours(18, 0, 0, 0); return d;
  }
  // « t » ne vaut que pour un événement à heure fixe dont le lieu contient un lien : le script applique la même règle
  _goUrl(e, src){ return src.travel && !e.allDay ? nccMaps(this._evdLoc(e)) : ''; }
  // même priorité que l'envoi : réglage, puis balise « rappel:N » de la description, puis défaut de l'agenda
  _remCur(e, src){
    const go = !!this._goUrl(e, src), ok = v => v === 'v' || (v === 't' && go) || (/^\d+$/.test(v) && (!e.allDay || v === '0'));
    const own = this._remOwn(e.uid);
    // trajet seul mais sans lien = comme sans réglage : l'envoi retombe sur le défaut de l'agenda, sans lire la balise
    const lost = own && !go && own.every(v => v === 't');
    if (own && !lost) return own.filter(ok);
    const m = !lost && src.tag && new RegExp(src.tag.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s*:\\s*(\\d+)', 'i').exec(e.desc || '');
    if (m) return +m[1] === 0 ? ['0'] : e.allDay ? ['v'] : [String(+m[1])];
    const d = e.cal in src.defs ? src.defs[e.cal] : 'defs' in src && Object.keys(src.defs).length ? ['0'] : src.def;
    return (Array.isArray(d) ? d.map(String) : ['0']).filter(ok);
  }
  // choix proposés : la liste fixe, plus une durée posée par balise ou à la main qui n'y est pas
  _remOpts(e, cur, src){
    const o = NCC_REM.filter(v => !e.allDay || v === '0' || v === 'v'), url = this._goUrl(e, src), p = url && this._plc && this._plc.get(url);
    if (url && !(p && p.error === 'position')) o.push('t');
    return e.allDay ? o : this._remSort(o.concat(cur.filter(v => !o.includes(v))));
  }
  _remSort(a){ const n = v => v === 't' ? 2e9 : v === 'v' ? 1e9 : +v; return a.slice().sort((x, y) => n(x) - n(y)); }
  _remHTML(e){
    const src = this._remSrc(), now = new Date();
    if (!src || !this._rem || !e.uid || !src.cals.includes(e.cal) || e.s <= now || (this._evd && this._evd.done)) return '';
    const R = this._L().rem, c = this._config, own = this._remOwn(e.uid), cur = this._remCur(e, src), on = cur.filter(v => v !== '0');
    const std = on.filter(v => v !== 't'), say = d => this._fI(d, d - now < 6 * NCC_D ? { weekday:'short' } : Object.assign({ weekday:'short', day:'numeric', month:'short' }, d.getFullYear() === now.getFullYear() ? {} : { year:'numeric' })) + ' ' + this._fIT(d);
    const at = std.map(v => this._remAt(e, v)).filter(d => d > now).sort((a, b) => a - b).map(say);
    const line = !on.length ? R.off : !std.length ? '' : !at.length ? R.past : (at.length > 1 ? R.many : R.one) + at.slice(0, -1).join(', ') + (at.length > 1 ? R.and : '') + at[at.length - 1];
    const go = on.includes('t') ? this._goTxt(e, src, R, say, now) : '';
    const err = this._remE && this._remE.uid === e.uid ? this._remE.msg : '';
    return '<div class="evd-r rm" style="--rm-g:' + c.reminder_glow + 'px;--rm-f:' + c.reminder_fill + ';--rm-r:' + c.reminder_radius + 'px;--rm-s:' + c.reminder_size + 'px"><i>🔔</i><div>' +
      '<div class="rm-c' + (own ? '' : ' auto') + '" role="group" aria-label="' + nccEsc(R.lab) + '">' +
      this._remOpts(e, cur, src).map(v => '<button type="button" data-evd="rem" data-o="' + v + '" aria-pressed="' +
        (v === '0' ? !on.length : cur.includes(v)) + '">' + nccEsc(R[v] || (+v >= 60 && +v % 60 === 0 ? +v / 60 + ' h' : v + ' min')) + '</button>').join('') + '</div>' +
      '<div class="rm-n">' + nccEsc(line) + (line && go ? '<br>' : '') + nccEsc(go) +
      (e.rrule || e.rid ? '<br>' + nccEsc(R.serie) : '') + '<br>' +
      (own ? '<button type="button" data-evd="remauto">' + nccEsc(R.back) + '</button>' : nccEsc(R.auto)) +
      (err ? '<div class="ko">⚠ ' + nccEsc(R.fail + err) + '</div>' : '') + '</div></div></div>';
  }
  _goTxt(e, src, R, say, now){
    const url = this._goUrl(e, src), p = this._plc && this._plc.get(url) || {}, T = src.travel;
    if (this._evd && !this._evd.create && url !== nccMaps(e.loc)) return R.goSave;
    if (p.error === 'position') return R.goBlind;
    if (p.min == null) return R.goDay;
    const leave = new Date(e.s - (p.min + T.margin) * NCC_MIN), alert = new Date(leave - T.notice * NCC_MIN);
    return alert <= now ? R.goNow : R.goAt(say(alert), nccSameDay(alert, leave) ? this._fIT(leave) : say(leave));
  }
  _remRefresh(){
    const box = this._evd && this._evdEl && this._evdEl.querySelector('.evd'); if (!box) return;
    const old = box.querySelector('.rm'), a = box.getRootNode().activeElement, o = old && a && old.contains(a) ? a.dataset.o || 'auto' : '';
    const html = this._remHTML(this._evd.e);
    if (old && html) {
      // quitter un champ passe ici entre l'appui et le relâchement de la souris : une puce remplacée à ce moment perdrait le clic
      const t = document.createElement('template'); t.innerHTML = html;
      const c0 = old.querySelector('.rm-c'), c1 = t.content.querySelector('.rm-c'), n0 = old.querySelector('.rm-n'), n1 = t.content.querySelector('.rm-n');
      if (c0.outerHTML !== c1.outerHTML) old.replaceWith(t.content);
      else if (n0.innerHTML !== n1.innerHTML) n0.innerHTML = n1.innerHTML;
    }
    else if (old) old.remove();
    else if (html) { const n = box.querySelector('.evd-sc,.evd-err,.evd-ro,.evd-f'); if (n) n.insertAdjacentHTML('beforebegin', html); }
    if (o) { const b = box.querySelector(o === 'auto' ? '[data-evd=remauto]' : '.rm [data-o="' + o + '"]') || box.querySelector('.rm button'); if (b) b.focus({ preventScroll:true }); }
  }
  _remClick(o){
    const ev = this._evd, src = this._remSrc(); if (!ev || !src || ev.busy) return;
    const e = ev.e; let v = null;
    if (o) {
      v = this._remCur(e, src).filter(x => x !== '0');
      v = o === '0' ? [] : v.includes(o) ? v.filter(x => x !== o) : v.concat(o);
      // trajet réglé mais sans effet pour l'instant (lieu effacé) : cliquer une autre puce ne doit pas l'oublier
      if (v.length && o !== 't' && (this._remOwn(e.uid) || []).includes('t') && !v.includes('t')) v.push('t');
      v = v.length ? this._remSort(v) : ['0'];
    }
    const p = { v };
    this._remP = this._remP || {}; this._remP[e.uid] = p; this._remE = null;
    this._remRefresh();
    // pas encore créé : le choix attend l'uid (_createEvd)
    if (ev.create) return;
    // écritures en file : deux clics rapides créeraient sinon deux éléments pour le même événement
    this._remQ = (this._remQ || Promise.resolve()).then(() => this._remPush(e, p, src.store));
  }
  async _remPush(e, p, store){
    if (this._remP[e.uid] !== p) return;
    const h = this._hass, list = () => h.callWS({ type:'todo/item/list', entity_id:store }).then(r => r.items || []);
    try {
      const own = (await list()).filter(i => this._remUid(i) === e.uid), drop = own.slice(p.v ? 1 : 0).map(i => i.uid);
      if (p.v) {
        const name = String(e.t0 != null ? e.t0 : e.t).replace(/\s+/g, ' ').trim().slice(0, 200) || '—';
        const description = 'uid: ' + e.uid + '\nrappels: ' + p.v.join(',') + '\ndebut: ' + nccYmd(e.s);
        if (own.length) await h.callService('todo', 'update_item', { entity_id:store, item:own[0].uid, rename:name, description });
        else await h.callService('todo', 'add_item', { entity_id:store, item:name, description });
      }
      if (drop.length) await h.callService('todo', 'remove_item', { entity_id:store, item:drop });
      this._rem = await list();
    } catch (err) {
      if (this._remP[e.uid] === p) this._remE = { uid:e.uid, msg:(err && (err.message || err.code)) || 'erreur' };
    }
    if (this._remP[e.uid] === p) delete this._remP[e.uid];
    this._remRefresh();
  }
  _openEvd(el){
    const e = this._M && this._M.events[+el.dataset.ev];
    if (!e) return;
    this._showEvd({ e, el, armed:false, busy:false, err:'' }, el.getBoundingClientRect());
  }
  // calendriers où HA accepte la création (CREATE_EVENT = 1), jours fériés exclus
  _creatable(){
    return this._config.entities.map(x => x.entity).filter(id => {
      const st = id.startsWith('calendar.') && this._hass.states[id];
      return st && (st.attributes.supported_features & 1) && this._M.cals[id] && !this._M.cals[id].hol;
    });
  }
  // double-clic sur une zone vide : brouillon à la date (et à l'heure, dans la grille horaire) du point cliqué
  _onDbl(e){
    if (e.target.closest('[data-ev],[data-evd],[data-ghost],.task,input,label,button,select')) return;
    const z = e.target.closest('[data-day]'); if (!z || !this._M) return;
    const cals = this._creatable(); if (!cals.length) return;
    const [y, mo, d] = z.dataset.day.split('-').map(Number);
    let s, en, ad = true;
    if (z.dataset.h0 != null) {
      const r = z.getBoundingClientRect(), h0 = +z.dataset.h0, span = (+z.dataset.h1 - h0) * 60;
      const m = Math.min(span - 15, Math.max(0, Math.floor((e.clientY - r.top) / r.height * span / 15) * 15));
      s = new Date(y, mo - 1, d, h0, m); en = new Date(s.getTime() + 60 * NCC_MIN); ad = false;
    } else { s = new Date(y, mo - 1, d); en = new Date(y, mo - 1, d + 1); }
    const cal = this._defCal(cals);
    const ev = { cal, s, e:en, t:'', allDay:ad, c:this._M.cals[cal].c, loc:'', desc:'', uid:NCC_NEW, rid:'', rrule:'' };
    const x = e.clientX, yy = e.clientY;
    this._showEvd({ e:ev, el:null, create:true, armed:false, busy:false, err:'' }, { left:x, right:x, top:yy, bottom:yy, width:0 });
  }
  // bouton + : la fenêtre de création ; un texte déjà tapé dans le champ la pré-remplit (titre, jour, heures, calendrier)
  _newEvd(btn){
    const cals = this._creatable(); if (!cals.length || !this._M) return;
    const p = this._draft ? this._parse(this._draft) : null, now = new Date();
    let s, en, ad = false;
    if (p && p.h1 && p.day) [s, en] = this._span(p);
    else if (p && p.day) { s = p.day; en = nccAdd(p.day, 1); ad = true; }
    else { s = new Date(now.getFullYear(), now.getMonth(), now.getDate(), now.getHours() + 1); en = new Date(+s + 60 * NCC_MIN); }
    const cal = p && p.target && cals.includes(p.target) ? p.target : this._defCal(cals);
    const ev = { cal, s, e:en, t:p ? p.title || '' : '', allDay:ad, c:this._M.cals[cal].c, loc:'', desc:'', uid:NCC_NEW, rid:'', rrule:'' };
    if (p) { this._draft = ''; [this._root, this._popEl].forEach(r => { const i = r && r.querySelector('#ncc-add'); if (i) i.value = ''; }); this._pvRefresh(); }
    this._showEvd({ e:ev, el:null, create:true, armed:false, busy:false, err:'' }, btn.getBoundingClientRect());
  }
  _showEvd(state, r){
    this._hideTip(); this._ensureOv();
    clearTimeout(this._locT);
    this._evd = state;
    const se = state.e;
    state.loc = se.loc || '';
    state.sm = se.allDay ? 540 : se.s.getHours() * 60 + se.s.getMinutes();
    state.dur = state.dur0 = this._evdDur(se);
    if (state.create && this._remP) delete this._remP[NCC_NEW];
    this._evdEl.innerHTML = this._evdHTML();
    const box = this._evdEl.querySelector('.evd'), w = box.offsetWidth, h = box.offsetHeight;
    // à droite de l'événement, sinon à gauche, sinon dessous / dessus
    let x = r.right + 10, y = r.top;
    if (x + w > innerWidth - 8) x = r.left - 10 - w;
    if (x < 8) { x = Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2)); y = r.bottom + 8 + h > innerHeight - 8 ? r.top - 8 - h : r.bottom + 8; }
    box.style.left = Math.round(x) + 'px'; box.style.top = Math.round(Math.max(8, Math.min(innerHeight - h - 8, y))) + 'px';
    (box.querySelector('#evd-t:not(:disabled)') || box.querySelector('.cp-x')).focus();
  }
  _closeEvd(){
    const el = this._evd && this._evd.el;
    this._evd = null;
    if (this._evdEl) this._evdEl.innerHTML = '';
    if (el && el.isConnected) el.focus({ preventScroll:true });
  }
  // ré-rendu de la fenêtre (erreur, envoi en cours) en gardant la saisie et la position
  _evdRefresh(){
    const box = this._evdEl && this._evdEl.querySelector('.evd'); if (!box) return;
    const vals = {};
    box.querySelectorAll('input,textarea').forEach(i => { vals[i.id || 'sc-' + i.value] = i.type === 'checkbox' || i.type === 'radio' ? i.checked : i.value; });
    const pos = [box.style.left, box.style.top];
    this._evdEl.innerHTML = this._evdHTML();
    const nb = this._evdEl.querySelector('.evd');
    nb.style.left = pos[0]; nb.style.top = pos[1]; nb.style.animation = 'none';
    nb.querySelectorAll('input,textarea').forEach(i => { const v = vals[i.id || 'sc-' + i.value]; if (v == null) return; if (i.type === 'checkbox' || i.type === 'radio') i.checked = v; else i.value = v; });
    const w = nb.querySelector('.evd-when'), ad = nb.querySelector('#evd-ad'); if (w && ad) w.classList.toggle('ad', ad.checked);
  }
  // minutes murales entre début et fin : un changement d'heure (été/hiver) ne décale pas la fin affichée
  _evdDur(e){
    return e.allDay ? 60 : Math.round((Date.UTC(e.e.getFullYear(), e.e.getMonth(), e.e.getDate(), e.e.getHours(), e.e.getMinutes()) -
      Date.UTC(e.s.getFullYear(), e.s.getMonth(), e.s.getDate(), e.s.getHours(), e.s.getMinutes())) / NCC_MIN);
  }
  _evdPlus(){
    const ev = this._evd, n = Math.floor((ev.sm + ev.dur) / 1440);
    return n > 0 ? '+' + n + nccEsc(this._L().dU) : '';
  }
  // une année tapée sur 1 ou 2 chiffres (« 27 ») donne 0027 dans le champ date
  _evdYear(v){ const m = /^00(\d\d)-/.exec(v || ''); return m ? '20' + m[1] + v.slice(4) : v || ''; }
  /* Saisie → état de la fenêtre. Le navigateur émet « change » à chaque chiffre tapé : un champ en cours de frappe
     n'est corrigé qu'une fois quitté (done = son id) ou à l'enregistrement (done = 'all'). */
  _evdSync(id, done){
    const ev = this._evd, q = i => this._evdEl && this._evdEl.querySelector('#' + i), D = q('evd-d'), S = q('evd-s'), E = q('evd-e');
    if (!ev || !D || D.disabled || ev.busy) return;
    const min = v => { const m = /^(\d\d):(\d\d)/.exec(v || ''); return m ? +m[1] * 60 + +m[2] : null; };
    const p2 = n => String(n).padStart(2, '0'), all = done === 'all';
    if (all || done === 'evd-d') { const y = this._evdYear(D.value); if (y !== D.value) D.value = y; }
    const s = min(S.value), en = min(E.value);
    if (s != null) ev.sm = s;
    if (en != null && id !== 'evd-s' && (id === 'evd-e' || all) && en !== (ev.sm + ev.dur) % 1440) {
      // un événement déjà étalé sur plusieurs jours les garde ; une fin avant le début passe au lendemain (concert
      // 21 h → 0 h 30) tant que la durée reste plausible, sinon c'est une erreur : une heure après le début
      const days = ev.dur0 < 1440 ? 0 : Math.floor((ev.sm + ev.dur0) / 1440);
      let d = en - ev.sm + days * 1440;
      if (d <= 0) d += 1440;
      ev.dur = days || d <= 720 || en > ev.sm || d === ev.dur0 ? d : 60;
    }
    // durée de référence = la dernière validée, pas celle d'une fin à moitié tapée
    if (all || done === 'evd-e') ev.dur0 = ev.dur;
    if (id === 'evd-s' ? s != null : all || done === 'evd-e') {
      const t = (ev.sm + ev.dur) % 1440, v = p2(Math.floor(t / 60)) + ':' + p2(t % 60);
      if (E.value !== v) E.value = v;
    }
    const em = this._evdEl.querySelector('.evd-when em'); if (em) em.textContent = this._evdPlus();
    if (!ev.create) return;
    // création : la ligne de rappel suit la date, l'heure et la case « journée » en cours de saisie
    const [y, mo, d] = D.value.split('-').map(Number), x = q('evd-x'), e = ev.e;
    if (y >= 1900) {
      e.allDay = q('evd-ad').checked;
      e.s = e.allDay ? new Date(y, mo - 1, d) : new Date(y, mo - 1, d, 0, ev.sm);
      e.e = e.allDay ? new Date(y, mo - 1, d + 1) : new Date(y, mo - 1, d, 0, ev.sm + ev.dur);
    }
    if (x) e.desc = x.value.trim();
    this._remRefresh();
  }
  _onOut(e){ const id = e.target.id; if (this._evd && /^evd-[dse]$/.test(id || '')) this._evdSync(id, id); }
  _evdScope(){ const r = this._evdEl.querySelector('input[name=evd-sc]:checked'); return r && r.value === 'future' ? 'THISANDFUTURE' : ''; }
  _evdSend(msg){
    const ev = this._evd;
    ev.busy = true; ev.err = ''; this._evdRefresh();
    this._hass.callWS(msg).then(() => { this._rearm(); if (this._evd === ev) this._closeEvd(); })
      .catch(err => { if (this._evd !== ev) return; ev.busy = false; ev.armed = false; ev.err = (err && (err.message || err.code)) || 'erreur'; this._evdRefresh(); });
  }
  // HA ne rend pas l'uid de l'événement créé : il est relu dans l'agenda (jour, titre, heure de début)
  async _createEvd(ev, data){
    const e = ev.e, h = this._hass, src = this._remFor(e.cal), own = src && e.s > new Date() ? this._remOwn(NCC_NEW) : null;
    const v = own && this._remCur(e, src), q = '?start=' + encodeURIComponent(nccAdd(nccDay(e.s), -1).toISOString()) + '&end=' + encodeURIComponent(nccAdd(nccDay(e.s), 2).toISOString());
    const same = o => { const d = o.start && (o.start.dateTime || o.start.date) || ''; return o.uid && o.summary === data.summary && d.slice(0, 16) === data.dtstart.slice(0, 16); };
    const find = () => h.callApi('GET', 'calendars/' + e.cal + q).then(r => (Array.isArray(r) ? r : []).filter(same).map(o => o.uid));
    ev.busy = true; ev.err = ''; this._evdRefresh();
    let old = [], uid = '';
    if (own) try { old = await find(); } catch (err) {}
    try { await h.callWS({ type:'calendar/event/create', entity_id:e.cal, event:data }); }
    catch (err) { ev.busy = false; ev.err = (err && (err.message || err.code)) || 'erreur'; if (this._evd === ev) this._evdRefresh(); return; }
    this._rearm();
    if (own) {
      // un agenda en ligne peut mettre quelques secondes à montrer le nouvel événement
      for (const wait of [0, 1000, 2000, 4000, 8000]) {
        if (wait) await new Promise(ok => setTimeout(ok, wait));
        try { uid = (await find()).find(u => !old.includes(u)) || ''; } catch (err) {}
        if (uid) break;
      }
      if (uid) {
        const p = { v:v.length ? v : ['0'] };
        this._remP = this._remP || {}; this._remP[uid] = p; this._remE = null;
        await (this._remQ = (this._remQ || Promise.resolve()).then(() => this._remPush(Object.assign({}, e, { uid, t:data.summary }), p, src.store)));
      }
      if (!uid || (this._remE && this._remE.uid === uid)) {
        // l'événement existe : la fenêtre n'offre plus « Créer », un second clic le doublerait
        const msg = this._L().remNew;
        ev.busy = false; ev.done = true; ev.err = msg;
        if (this._evd === ev) this._evdRefresh(); else { this._addErr = msg; this._pvRefresh(); }
        return;
      }
    }
    if (this._evd === ev) this._closeEvd();
  }
  _saveEvd(){
    const ev = this._evd; if (!ev || ev.busy || ev.done) return;
    // Entrée enregistre sans quitter le champ : les corrections de sortie de champ se font ici aussi
    this._evdSync('', 'all');
    const e = ev.e, q = id => this._evdEl.querySelector('#' + id);
    const [y, mo, d] = (q('evd-d').value || '').split('-').map(Number); if (!y) return;
    const ad = q('evd-ad').checked, hm = v => (v || '00:00').split(':').map(Number);
    const [sh, sm] = hm(q('evd-s').value);
    const p2 = n => String(n).padStart(2, '0');
    // heure murale sans décalage, comme l'éditeur natif : HA l'interprète dans son fuseau
    const loc = dt => nccYmd(dt) + 'T' + p2(dt.getHours()) + ':' + p2(dt.getMinutes()) + ':00';
    let data;
    if (ad) {
      // un événement sur plusieurs jours garde sa durée
      const days = e.allDay ? Math.max(1, Math.round((nccDay(e.e) - nccDay(e.s)) / NCC_D)) : 1;
      data = { dtstart:nccYmd(new Date(y, mo - 1, d)), dtend:nccYmd(new Date(y, mo - 1, d + days)) };
    } else {
      const s = new Date(y, mo - 1, d, sh, sm), en = new Date(y, mo - 1, d, sh, sm + ev.dur);
      data = { dtstart:loc(s), dtend:loc(en) };
    }
    data.summary = q('evd-t').value.trim() || (e.t0 != null ? e.t0 : e.t);
    if (!data.summary) { ev.err = this._L().needT; this._evdRefresh(); q('evd-t').focus(); return; }
    const l = q('evd-l'), x = q('evd-x');
    if (l && (l.value.trim() || e.loc)) data.location = l.value.trim();
    if (x && (x.value.trim() || e.desc)) data.description = x.value.trim();
    if (ev.create) { this._lastCal = e.cal; this._createEvd(ev, data); return; }
    const range = this._evdScope();
    // une occurrence seule ne peut pas changer la règle de répétition (même choix que l'éditeur natif)
    if (e.rrule && (!e.rid || range)) data.rrule = e.rrule;
    this._evdSend({ type:'calendar/event/update', entity_id:e.cal, uid:e.uid, recurrence_id:e.rid || '', recurrence_range:range, event:data });
  }
  _delEvd(){
    const ev = this._evd; if (!ev || ev.busy) return;
    if (!ev.armed) { ev.armed = true; const b = this._evdEl.querySelector('.dl'); if (b) { b.classList.add('armed'); b.textContent = this._L().delSure; } return; }
    this._evdSend({ type:'calendar/event/delete', entity_id:ev.e.cal, uid:ev.e.uid, recurrence_id:ev.e.rid || '', recurrence_range:this._evdScope() });
  }

  /* ── interactions ── */
  _setOpen(open){
    this._at = null; this._navDrop();
    this._cp.open = open; this._cp.born = performance.now(); this._hideTip();
    if (this._config.expand === 'popup') {
      if (open && !this._escH) { this._escH = e => { if (e.key === 'Escape') this._setOpen(false); }; document.addEventListener('keydown', this._escH); }
      if (!open && this._escH) { document.removeEventListener('keydown', this._escH); this._escH = null; }
    }
    this._saveView();
    this._render();
    if (open && this._config.expand === 'popup' && this._popEl) { const x = this._popEl.querySelector('.cp-x'); if (x) x.focus(); }
  }
  _onClick(e){
    const rf = e.target.closest('[data-rf]');
    if (rf) { e.stopPropagation(); this._resync(rf.dataset.rf); return; }
    if (e.target.closest('[data-add]')) { e.stopPropagation(); this._commitAdd(); return; }
    const nv = e.target.closest('[data-nav]');
    if (nv) { e.stopPropagation(); this._navGo(+nv.dataset.nav); return; }
    const nb = e.target.closest('[data-new]');
    if (nb) { e.stopPropagation(); this._newEvd(nb); return; }
    const gh = e.target.closest('[data-ghost]');
    if (gh) { e.stopPropagation(); this._ghostFill(gh.dataset.ghost); return; }
    const ed = e.target.closest('[data-evd]');
    if (ed) { e.stopPropagation(); const a = ed.dataset.evd;
      if (a === 'close' || a === 'bg') this._closeEvd(); else if (a === 'save') this._saveEvd(); else if (a === 'del') this._delEvd();
      else if (a === 'rem') this._remClick(ed.dataset.o); else if (a === 'remauto') this._remClick('');
      return; }
    const evEl = e.target.closest('[data-ev]');
    if (evEl && !e.target.closest('input,label')) { e.stopPropagation(); this._openEvd(evEl); return; }
    const tab = e.target.closest('[data-cpv]');
    if (tab) {
      e.stopPropagation();
      // quitter le mois en cours pour une vue plus fine ramène à aujourd'hui, pas au 1er
      if (this._cp.view === 'month' && this._at && nccYmd(this._at).slice(0, 7) === nccYmd(new Date()).slice(0, 7)) this._at = null;
      // la vue Mois compte de mois en mois : son repère est le 1er
      else if (tab.dataset.cpv === 'month' && this._cp.view !== 'month' && this._at) this._at = new Date(this._at.getFullYear(), this._at.getMonth(), 1);
      this._navSub();
      this._cp.view = tab.dataset.cpv; this._cp.born = performance.now();
      this._saveView();
      this._render(); return;
    }
    const cpb = e.target.closest('[data-cp]');
    if (!cpb) return;
    const a = cpb.dataset.cp;
    if (a === 'close-bg' && e.target !== cpb) return;
    if (a === 'open' && e.target.closest('input,label')) return;
    e.stopPropagation();
    this._setOpen(a === 'open');
  }
  _onKey(e){
    if (e.target.id === 'ncc-add' && !this._evd) {
      if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); e.stopPropagation(); this._commitAdd(); return; }
      if (e.key === 'Escape' && e.target.value) { e.stopPropagation(); e.target.value = ''; this._draft = ''; this._addErr = ''; this._pvRefresh(); return; }
    }
    if (this._evd && e.key === 'Escape') { e.stopPropagation(); this._closeEvd(); return; }
    // Entrée dans un champ texte de la fenêtre = Enregistrer / Créer (la description garde ses retours à la ligne)
    if (this._evd && e.key === 'Enter' && !e.isComposing && e.target.matches && e.target.matches('.evd input:not([type=checkbox]):not([type=radio])')) {
      e.preventDefault(); e.stopPropagation(); if (this._caps(this._evd.e).upd || this._evd.create) this._saveEvd(); return; }
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('[data-ghost]')) { e.preventDefault(); e.stopPropagation(); this._ghostFill(e.target.dataset.ghost); return; }
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('[data-ev]')) { e.preventDefault(); e.stopPropagation(); this._openEvd(e.target); return; }
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('.nc.cpt[data-cp]')) { e.preventDefault(); this._setOpen(true); return; }
    if (e.key === 'Escape' && this._cp.open) { e.stopPropagation(); this._setOpen(false); }
  }
  /* ── ajout en langage naturel : parseur local (mots en/sv ramenés au français), sans IA ── */
  _todoAddable(){
    return this._config.entities.map(x => x.entity).filter(id => {
      const st = id.startsWith('todo.') && this._hass.states[id];
      return st && (st.attributes.supported_features & 1);
    });
  }
  _defCal(cals){ return [this._config.default_calendar, this._lastCal].find(c => c && cals.includes(c)) || cals[0]; }
  _defTodo(tds){ return tds.includes(this._config.default_todo) ? this._config.default_todo : tds[0]; }
  // « @mot » : calendrier ou liste dont le nom (ou l'identifiant) commence par ce mot, accents et espaces ignorés
  _findTarget(w){
    const n = s => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]/g, '');
    const k = n(w); if (!k) return null;
    const all = this._creatable().concat(this._todoAddable());
    return all.find(id => n(this._M.cals[id].name).startsWith(k)) || all.find(id => n(id.split('.')[1]).includes(k)) || null;
  }
  _parse(txt){
    const day0 = this._M.day0, P = this._config;
    const JW = { dimanche:0, lundi:1, mardi:2, mercredi:3, jeudi:4, vendredi:5, samedi:6 };
    let s = ' ' + txt.toLowerCase().normalize('NFC') + ' ';
    s = s.replace(/(\d{1,2})(?::(\d{2}))?\s*pm\b/g, (m, h, mi) => (+h % 12 + 12) + 'h' + (mi || '')).replace(/(\d{1,2})(?::(\d{2}))?\s*am\b/g, (m, h, mi) => (+h % 12) + 'h' + (mi || ''))
      .replace(/\s(?:all day|hela dagen|heldag)\s/g, ' toute la journée ').replace(/\s(?:no reminder|utan påminnelse|ingen påminnelse)\s/g, ' sans rappel ')
      .replace(/\s(?:in (\d+) days?|om (\d+) dagar?)\s/g, (m, a, b) => ' dans ' + (a || b) + ' jours ').replace(/\s(?:i övermorgon|day after tomorrow)\s/g, ' après-demain ')
      .replace(/\s(?:i morgon)\s/g, ' demain ').replace(/\s(?:i dag)\s/g, ' aujourd\'hui ').replace(/\snästa (\S+)/g, ' $1 prochain').replace(/\snext (\S+)/g, ' $1 prochain')
      .replace(/\s(?:by|before|innan|senast)\s/g, ' avant ')
      .replace(/\s(?:at|kl\.?)\s*(\d{1,2})(?![\d:h])/g, ' à $1h').replace(/\s(?:at|kl\.?)\s(?=\d)/g, ' à ').replace(/\s(?:for|i)\s(?=\d+\s*(?:h|min))/g, ' pendant ')
      .replace(/(\d{1,2}h(?:\d{2})?)\s*[-–]\s*(\d{1,2})(?![\d:h])/g, '$1-$2h')
      .replace(/[\p{L}']+/gu, w => NCC_TR[w] || w);
    const out = { todo:false, day:null, h1:null, h2:null, allDay:false, target:null, remind:null };
    const eat = re => { const m = s.match(re); if (m) s = s.replace(m[0], ' '); return m; };
    let m;
    if (eat(/\s(tâche|tache|todo)\s*:?\s/)) out.todo = true;
    if ((m = eat(/\s@(\S+)\s/))) { out.target = this._findTarget(m[1]); if (out.target && out.target.startsWith('todo.')) out.todo = true; }
    if (eat(/\stoute la journée\s|\stoute la journee\s/)) out.allDay = true;
    // les mots de rappel ne sont lus que si la card écrit une balise de rappel (sinon ils restent dans le titre)
    if (P.reminder_tag) {
      out.remind = P.reminder_default;
      if (eat(/\ssans rappel\s/)) { out.remind = 0; out.remTyped = true; }
      else if ((m = eat(/\srappel (\d+)\s*(h|min)\s/))) { out.remind = (+m[1]) * (m[2] === 'h' ? 60 : 1); out.remTyped = true; }
    }
    if (eat(/\saujourd'hui\s/)) out.day = day0;
    else if (eat(/\saprès-demain\s|\sapres-demain\s/)) out.day = nccAdd(day0, 2);
    else if (eat(/\s(?:avant |pour |d'ici )?demain\s/)) out.day = nccAdd(day0, 1);
    else if ((m = eat(/\sdans (\d+) jours?\s/))) out.day = nccAdd(day0, +m[1]);
    else if ((m = eat(/\s(?:avant |pour |d'ici )?(lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)( prochain)?\s/))) {
      let k = (JW[m[1]] - day0.getDay() + 7) % 7; if (k === 0) k = 7;
      out.day = nccAdd(day0, k);
    } else if ((m = eat(/\s(?:le )?(\d{1,2})[\/.](\d{1,2})(?:[\/.](\d{4}|\d{2}))?\s/))) {
      const y = m[3] ? +m[3] + (m[3].length === 2 ? 2000 : 0) : 0;
      let d = new Date(y || day0.getFullYear(), +m[2] - 1, +m[1]); if (!y && d < day0) d.setFullYear(d.getFullYear() + 1);
      out.day = d;
    }
    const hh = '(\\d{1,2})\\s*(?:h|:)\\s*(\\d{2})?';
    if ((m = eat(new RegExp('\\s(?:de\\s|à\\s|a\\s)?' + hh + '\\s*(?:-|à|a|–)\\s*' + hh + '\\s')))) {
      out.h1 = [+m[1], +(m[2] || 0)]; out.h2 = [+m[3], +(m[4] || 0)];
    } else if ((m = eat(new RegExp('\\s(?:à\\s|a\\s)?' + hh + '\\s')))) {
      out.h1 = [+m[1], +(m[2] || 0)];
      const dm = eat(/\s(?:pendant\s)?(\d+)\s*(h|min)\s/);
      const dur = dm ? (+dm[1]) * (dm[2] === 'h' ? 60 : 1) : 60;
      const e = out.h1[0] * 60 + out.h1[1] + dur; out.h2 = [Math.floor(e / 60) % 24, e % 60];
    }
    if (out.h1 && (out.h1[0] > 23 || out.h1[1] > 59 || out.h2[0] > 23 || out.h2[1] > 59)) { out.h1 = out.h2 = null; out.bad = true; }
    out.title = s.replace(/\s+/g, ' ').trim().replace(/^(le|la|un|une|the|a|an|en|ett)\s/, '');
    // l'analyse se fait en minuscules : chaque mot du titre reprend sa casse tapée (mots retrouvés dans l'ordre)
    const orig = txt.normalize('NFC').split(/\s+/); let k = 0;
    out.title = out.title.split(' ').map(w => {
      // un mot traduit pour l'analyse (remind → rappel) mais resté dans le titre reprend sa forme tapée
      for (let j = k; j < orig.length; j++) { const o = orig[j].toLowerCase(); if (o === w || NCC_TR[o] === w) { k = j + 1; return orig[j]; } }
      return w; }).join(' ');
    if (!/\p{Lu}/u.test(out.title.split(' ')[0])) out.title = out.title.charAt(0).toUpperCase() + out.title.slice(1);
    if (!out.day && (out.h1 || out.allDay)) out.day = day0;
    if (!out.todo && !out.h1) { out.allDay = true; if (!out.day) out.day = day0; }
    if (out.todo) out.h1 = out.h2 = null;
    return out;
  }
  // créneau réel de l'événement analysé : une fin avant le début passe au lendemain
  _span(p){
    const d = p.day, s = new Date(d.getFullYear(), d.getMonth(), d.getDate(), p.h1[0], p.h1[1]);
    let e = new Date(d.getFullYear(), d.getMonth(), d.getDate(), p.h2[0], p.h2[1]);
    if (e <= s) e = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1, p.h2[0], p.h2[1]);
    return [s, e];
  }
  _addTarget(p){
    if (p.todo) { const t = this._todoAddable(); return p.target && t.includes(p.target) ? p.target : this._defTodo(t); }
    const c = this._creatable(); return p.target && c.includes(p.target) ? p.target : this._defCal(c);
  }
  _prevHTML(){
    const txt = (this._draft || '').trim(), L = this._L(), M = this._M;
    const err = this._addErr ? '<span class="warn">⚠ ' + nccEsc(this._addErr) + '</span>' : '';
    if (!txt || !M) return err ? '<div class="nc-prev">' + err + '</div>' : '';
    const p = this._parse(txt);
    if (!p.title) return '';
    const ent = this._addTarget(p);
    if (!ent) return '<div class="nc-prev"><span class="warn">' + nccEsc(L.noTarget) + '</span></div>';
    const fd = d => this._fI(d, { weekday:'short', day:'numeric', month:'short' });
    let when, cf = null;
    if (p.todo) when = p.day ? L.due + fd(p.day) : L.nodate;
    else if (p.allDay) when = fd(p.day) + ' · ' + L.allDayL;
    else {
      const [s, e] = this._span(p);
      when = fd(s) + ' · ' + this._fIT(s) + '–' + this._fIT(e);
      cf = M.events.find(x => !x.allDay && !x.hol && x.s < e && x.e > s);
    }
    const rs = p.todo ? null : this._remFor(ent), R = this._L().rem;
    let r = p.remind, rt = r == null || p.todo ? '' : r ? L.remind(r >= 60 && r % 60 === 0 ? r / 60 + ' h' : r + ' min') : L.noRemind;
    if (rs && p.remTyped && r && p.allDay) rt = '🔔 ' + R.one + R.v;
    else if (rs && !p.remTyped) {
      // sans délai tapé, c'est le défaut de l'agenda (capteur) qui partira, pas reminder_default
      const on = this._remCur({ cal:ent, allDay:p.allDay, desc:'' }, rs).filter(v => v !== '0')
        .map(v => R[v] || (+v >= 60 && +v % 60 === 0 ? +v / 60 + ' h' : v + ' min'));
      rt = !on.length ? L.noRemind : '🔔 ' + (on.length > 1 ? R.many : R.one) + on.slice(0, -1).join(', ') + (on.length > 1 ? R.and : '') + on[on.length - 1];
    }
    const rm = rt ? '<span class="k">' + nccEsc(rt) + '</span>' : '';
    return '<div class="nc-prev" style="--c:' + M.cals[ent].c + '"><span>' + nccEsc(p.todo ? L.task : L.event) + ' · <b>' + nccEsc(p.title) + '</b> · ' + nccEsc(when) +
      ' · ' + nccEsc(M.cals[ent].name) + '</span>' + rm + (cf ? '<span class="warn">' + nccEsc(L.overlaps(cf.t)) + '</span>' : '') + err +
      '<button type="button" data-add="1"' + (this._addBusy ? ' disabled' : '') + '>' + nccEsc(this._addBusy ? L.saving : L.add) + '</button></div>';
  }
  _addHTML(){
    if (this._config.quick_add === false || !this._M) return '';
    if (!this._creatable().length && !this._todoAddable().length) return '';
    const L = this._L();
    return '<div class="nc-add"><div class="nc-in">' + (this._creatable().length ? '<button type="button" class="nc-plus" data-new aria-label="' + nccEsc(L.newEv) +
      '" data-tip="' + nccEsc(L.newEv) + '">+</button>' : '') + '<input id="ncc-add" type="text" enterkeyhint="done" autocomplete="off" spellcheck="false" aria-label="' + nccEsc(L.addAria) +
      '" placeholder="' + nccEsc(L.ph) + '" data-tip="' + nccEsc([L.exH].concat(L.ex(!!this._config.reminder_tag)).join('|')) + '" value="' + nccEsc(this._draft || '') + '"></div><div class="nc-pv">' + this._prevHTML() + '</div></div>';
  }
  _pvRefresh(){
    [this._root, this._popEl].forEach(r => { const pv = r && r.querySelector('.nc-pv'); if (pv) pv.innerHTML = this._prevHTML(); });
  }
  _commitAdd(){
    if (this._addBusy || !this._M) return;
    const p = this._parse(this._draft || ''); if (!p.title) return;
    const ent = this._addTarget(p), L = this._L();
    const fail = err => { this._addBusy = false; this._addErr = (err && (err.message || err.code)) || 'erreur'; this._pvRefresh(); };
    if (!ent) return fail({ message:L.noTarget });
    const ok = () => { this._addBusy = false; this._addErr = ''; this._draft = '';
      [this._root, this._popEl].forEach(r => { const i = r && r.querySelector('#ncc-add'); if (i) i.value = ''; });
      this._pvRefresh(); this._schedule(); };
    this._addBusy = true; this._addErr = ''; this._pvRefresh();
    if (p.todo) {
      const d = { entity_id:ent, item:p.title };
      if (p.day && (this._hass.states[ent].attributes.supported_features & 8)) d.due_date = nccYmd(p.day);
      this._hass.callService('todo', 'add_item', d).then(ok, fail);
      return;
    }
    const p2 = n => String(n).padStart(2, '0'), loc = dt => nccYmd(dt) + 'T' + p2(dt.getHours()) + ':' + p2(dt.getMinutes()) + ':00';
    let ev;
    if (p.allDay) ev = { dtstart:nccYmd(p.day), dtend:nccYmd(nccAdd(p.day, 1)) };
    else { const [s, e] = this._span(p); ev = { dtstart:loc(s), dtend:loc(e) }; }
    ev.summary = p.title;
    const P = this._config;
    // agenda couvert par le capteur : son défaut n'est pas reminder_default, un délai tapé est donc toujours écrit
    const rs = this._remFor(ent);
    if (P.reminder_tag && p.remind != null && (rs ? p.remTyped : p.remind !== P.reminder_default)) ev.description = P.reminder_tag + ':' + p.remind;
    this._lastCal = ent;
    this._hass.callWS({ type:'calendar/event/create', entity_id:ent, event:ev }).then(() => { this._rearm(); ok(); }, fail);
  }
  // une écriture WS ne passe par aucun service : l'automatisation de rappel (déclencheur calendar) ne relirait
  // le calendrier qu'à son prochain cycle ; la relancer lui fait relire la liste tout de suite
  _rearm(){
    const a = this._config.reminder_automation;
    if (!a || !this._hass || !/^automation\./.test(a)) return;
    this._hass.callService('automation', 'turn_off', { entity_id:a, stop_actions:false })
      .then(() => this._hass.callService('automation', 'turn_on', { entity_id:a })).catch(() => {});
  }
  // remplace un bloc rendu en gardant le focus et le curseur du champ d'ajout
  _swap(el, html){
    const r = el.getRootNode(), a = r && r.activeElement;
    const keep = a && a.id === 'ncc-add' && el.contains(a) ? [a.selectionStart, a.selectionEnd] : null;
    const nav = a && a.dataset && a.dataset.nav && el.contains(a) ? a.dataset.nav : null;
    el.innerHTML = html;
    if (nav) { const b = el.querySelector('[data-nav="' + nav + '"]') || el.querySelector('[data-nav="1"]'); if (b) b.focus({ preventScroll:true }); }
    if (!keep) return;
    const n = el.querySelector('#ncc-add');
    if (n) { n.focus({ preventScroll:true }); try { n.setSelectionRange(keep[0], keep[1]); } catch (e) {} }
  }
  _onInput(e){
    if (e.target.id === 'evd-l' && this._evd) { this._locInput(e); return; }
    if (e.target.id !== 'ncc-add') return;
    this._draft = e.target.value; this._addErr = '';
    const pv = e.target.closest('.nc-add').querySelector('.nc-pv'); if (pv) pv.innerHTML = this._prevHTML();
  }
  _onChange(e){
    if (e.target.id === 'evd-c' && this._evd) { const ev = this._evd.e; ev.cal = e.target.value; ev.c = this._M.cals[ev.cal].c;
      const b = this._evdEl.querySelector('.evd'); if (b) b.style.setProperty('--c', ev.c); this._remRefresh(); return; }
    if (e.target.id === 'evd-ad') { const w = this._evdEl && this._evdEl.querySelector('.evd-when'); if (w) w.classList.toggle('ad', e.target.checked); this._evdSync('evd-ad'); return; }
    if (this._evd && /^evd-[dsex]$/.test(e.target.id || '')) { this._evdSync(e.target.id); return; }
    // cible capturée tout de suite : après le dispatch, e.target est remis à null (retargeting shadow DOM)
    const el = e.target, k = el.dataset && el.dataset.tk;
    if (!k || !this._hass) return;
    const i = k.indexOf('|'), ent = k.slice(0, i), uid = k.slice(i + 1);
    const done = el.checked;
    this._jd = done ? { key:k, born:performance.now() } : null;
    this._hass.callService('todo', 'update_item', { entity_id:ent, item:uid, status:done ? 'completed' : 'needs_action' })
      .catch(err => { el.checked = !done; this._jd = null; this._err[ent] = (err && err.message) || 'erreur'; this._schedule(); });
  }
}

/* ── éditeur visuel ── */
const NCC_ED_TXT = {
  fr: { ents:'Calendriers et listes', add:'+ Ajouter une entité', ent:'Entité', name:'Nom', color:'Couleur', auto:'auto (couleur HA)',
    hol:'Jours fériés', holA:'auto', holY:'oui', holN:'non', up:'Monter', down:'Descendre', edit:'Modifier', del:'Retirer',
    title:'Titre', gDisp:'Affichage', expand:'Dépliage', inline:'dans la card', popup:'fenêtre', view:'Vue au dépliage', rview:'Retenir la dernière vue et le dépliage', snext:'Afficher le prochain événement (masqué pendant un événement en cours)',
    views:['Agenda', 'Jour', 'Semaine', 'Mois'], cdays:'Jours en compact', cmax:'Lignes max par jour', wx:'Météo (weather.*)',
    qa:'Champ d’ajout rapide', gAdd:'Ajout rapide et rappels', dcal:'Calendrier par défaut', dtodo:'Liste par défaut',
    rtag:'Balise de rappel (ex. rappel)', rdef:'Rappel par défaut (min)', raut:'Automatisation de rappel à relancer', rent:'Capteur des rappels par événement',
    reminder_glow:'Rappels : halo', reminder_fill:'Rappels : teinte', reminder_radius:'Rappels : arrondi', reminder_size:'Rappels : taille du texte',
    gLook:'Apparence', hour_h:'Hauteur d’une heure', radius:'Arrondi', fill:'Remplissage', glow:'Halo', edge:'Liseré',
    now_glow:'Halo de « maintenant »', density:'Densité', progress_h:'Barre de progression', pulse:'Pulsation', scan:'Balayage',
    empty:'Aucune entité : ajoute un calendrier ou une liste.',
    gFx:'Effets', ambient:'Halo de conso', chameleon:'Caméléon', weather_tint:'Teinte météo', grain:'Grain', blur:'Flou (px)', ghost:'Créneaux suggérés (0 = coupé)',
    pwe:'Conso maison (capteur W/kW)', pwl:'Calme sous (W)', pwh:'Rouge dès (W)',
    gStk:'Bandeau bourse', stk:'Capteurs boursiers (Yahoo Finance ou tout sensor.*)', stkAdd:'+ capteur' },
  en: { ents:'Calendars and lists', add:'+ Add entity', ent:'Entity', name:'Name', color:'Color', auto:'auto (HA color)',
    hol:'Holidays', holA:'auto', holY:'yes', holN:'no', up:'Move up', down:'Move down', edit:'Edit', del:'Remove',
    title:'Title', gDisp:'Display', expand:'Expand', inline:'in card', popup:'popup', view:'View when expanded', rview:'Remember the last view and whether it was unfolded', snext:'Show the next event (hidden while an event is ongoing)',
    views:['Agenda', 'Day', 'Week', 'Month'], cdays:'Days in compact', cmax:'Max rows per day', wx:'Weather (weather.*)',
    qa:'Quick add field', gAdd:'Quick add and reminders', dcal:'Default calendar', dtodo:'Default list',
    rtag:'Reminder tag (e.g. remind)', rdef:'Default reminder (min)', raut:'Reminder automation to restart', rent:'Per-event reminder sensor',
    reminder_glow:'Reminders: glow', reminder_fill:'Reminders: fill', reminder_radius:'Reminders: radius', reminder_size:'Reminders: text size',
    gLook:'Appearance', hour_h:'Hour height', radius:'Radius', fill:'Fill', glow:'Glow', edge:'Edge', now_glow:'“Now” glow',
    density:'Density', progress_h:'Progress bar', pulse:'Pulse', scan:'Scan', empty:'No entity: add a calendar or a list.',
    gFx:'Effects', ambient:'Power halo', chameleon:'Chameleon', weather_tint:'Weather tint', grain:'Grain', blur:'Blur (px)', ghost:'Suggested slots (0 = off)',
    pwe:'Home power (sensor W/kW)', pwl:'Calm below (W)', pwh:'Red from (W)',
    gStk:'Stock ticker', stk:'Stock sensors (Yahoo Finance or any sensor.*)', stkAdd:'+ sensor' },
};
const NCC_ED_RANGES = [['hour_h', 20, 120, 1], ['radius', 0, 20, 1], ['fill', 0, 1, .01], ['glow', 0, 40, 1], ['edge', 0, 8, .5],
  ['now_glow', 0, 40, 1], ['density', .6, 1.6, .05], ['progress_h', 2, 20, 1], ['pulse', 0, 1, .05], ['scan', 0, 1, .05]];
const NCC_ED_REM = [['reminder_glow', 0, 24, 1], ['reminder_fill', 0, 1, .01], ['reminder_radius', 0, 20, 1], ['reminder_size', 10, 18, .5]];
const NCC_ED_FX = [['ambient', 0, 1, .05], ['chameleon', 0, 1, .05], ['weather_tint', 0, 1, .05], ['grain', 0, .4, .01], ['blur', 0, 20, 1], ['ghost', 0, .9, .05]];

class NeonCalendarCardEditor extends HTMLElement {
  set hass(h){
    this._hass = h;
    if (this._built) { this._fillLists(); this._refreshRows(); }
  }
  // couleur choisie dans HA (registre d'entités), pour les calendriers sans couleur dans la card
  _askColors(){
    if (!this._hass || !this._hass.callWS) return;
    this._reg = this._reg || {};
    this._config.entities.forEach((_, i) => {
      const x = this._ent(i), id = String(x.entity || '');
      if (!id.startsWith('calendar.') || x.color || id in this._reg) return;
      this._reg[id] = null;
      this._hass.callWS({ type:'config/entity_registry/get', entity_id:id }).then(r => {
        const c = r && r.options && r.options.calendar && nccColor(r.options.calendar.color);
        if (c) { this._reg[id] = c; this._refreshRows(); }
      }).catch(() => {});
    });
  }
  _swatch(x, i){
    const id = String(x.entity || '');
    if (!id) return 'none';
    return 'rgb(' + nccCalColor(x, i, id.startsWith('calendar.') && nccIsHol(this._hass, x), this._reg && this._reg[id]) + ')';
  }
  // le sélecteur de la ligne ouverte part de la couleur réellement affichée
  _paintPick(){
    const p = this.querySelector('.det input[data-e=pick]');
    if (!p || p === this.getRootNode().activeElement) return;
    const sw = this.querySelector('.row[data-i="' + p.closest('.det').dataset.i + '"] .sw');
    const m = sw && /^rgb\((\d+), (\d+), (\d+)\)/.exec(getComputedStyle(sw).backgroundColor);
    if (m) p.value = '#' + m.slice(1).map(v => (+v).toString(16).padStart(2, '0')).join('');
  }
  setConfig(c){
    const cfg = Object.assign({}, c || {});
    cfg.entities = Array.isArray(cfg.entities) ? cfg.entities.slice() : [];
    this._config = cfg;
    if (!this._built) { this._build(); return; }
    // une config renvoyée par HA après notre propre envoi ne reconstruit pas la liste (focus et ligne ouverte gardés)
    if (JSON.stringify(cfg.entities) !== this._entsSent) { this._openIdx = -1; this._renderList(); }
    if (JSON.stringify(this._stkList()) !== this._stkSent && !this.querySelector('.stk').contains(this.getRootNode().activeElement)) this._renderStk();
    this._syncValues();
  }
  _t(){
    const l = ((this._hass && this._hass.language) || document.documentElement.lang || 'en').slice(0, 2);
    return NCC_ED_TXT[l] || NCC_ED_TXT.en;
  }
  _emit(){
    const c = Object.assign({}, this._config);
    this._entsSent = JSON.stringify(c.entities);
    this.dispatchEvent(new CustomEvent('config-changed', { detail:{ config:c }, bubbles:true, composed:true }));
  }
  _set(k, v){
    if (v === '' || v == null || (k in NCC_DEF && v === NCC_DEF[k]) || ((k === 'quick_add' || k === 'remember_view' || k === 'show_next') && v === true)) delete this._config[k];
    else this._config[k] = v;
    this._emit();
  }
  _build(){
    const T = this._t(), tag = 'neon-calendar-card-editor';
    const fld = (k, lab, inner) => '<label class="f"><span>' + nccEsc(lab) + '</span>' + inner + '</label>';
    const txt = (k, lab, list, ph) => fld(k, lab, '<input type="text" data-k="' + k + '"' + (list ? ' list="ncce-' + list + '"' : '') + (ph ? ' placeholder="' + nccEsc(ph) + '"' : '') + '>');
    const num = (k, lab, lo, hi, ph) => fld(k, lab, '<input type="number" data-k="' + k + '" min="' + lo + '" max="' + hi + '" placeholder="' + ph + '">');
    const sel = (k, lab, opts) => fld(k, lab, '<select data-k="' + k + '">' + opts.map(([v, n]) => '<option value="' + v + '">' + nccEsc(n) + '</option>').join('') + '</select>');
    const grp = (h, body) => '<ha-expansion-panel outlined header="' + nccEsc(h) + '"><div class="g">' + body + '</div></ha-expansion-panel>';
    const rng = A => A.map(([k, lo, hi, st]) => '<label class="f r"><span>' + nccEsc(T[k]) + '</span><input type="range" data-k="' + k + '" min="' + lo + '" max="' + hi + '" step="' + st + '">' +
      '<input type="number" data-k="' + k + '" min="' + lo + '" max="' + hi + '" step="' + st + '"></label>').join('');
    this.innerHTML = '<style>' +
      tag + '{ display:block; ' + NCC_VARS + ' }' +
      tag + ' .w{ display:flex; flex-direction:column; gap:10px; }' +
      tag + ' .f{ display:flex; align-items:center; gap:8px; font-size:13px; }' +
      tag + ' .f > span{ flex:0 0 42%; color:var(--secondary-text-color); }' +
      tag + ' .f input[type=number]::-webkit-inner-spin-button{ opacity:1; }' +
      tag + ' .f input, ' + tag + ' .f select{ flex:1; min-width:0; box-sizing:border-box; padding:6px 8px; border-radius:6px; font:inherit;' +
        ' color:var(--primary-text-color); background:var(--card-background-color); border:1px solid var(--divider-color); }' +
      tag + ' .f input[type=checkbox]{ flex:none; }' +
      tag + ' .f.r input[type=range]{ padding:0; border:0; background:none; }' +
      tag + ' .f.r input[type=number]{ flex:0 0 72px; }' +
      tag + ' .g{ display:flex; flex-direction:column; gap:8px; padding:8px 4px; }' +
      tag + ' .h{ font-weight:500; font-size:14px; }' +
      tag + ' .row{ display:flex; align-items:center; gap:6px; padding:5px 8px; border:1px solid var(--divider-color); border-radius:8px; }' +
      tag + ' .row .sw{ width:12px; height:12px; border-radius:50%; flex:none; border:1px solid var(--divider-color); }' +
      tag + ' .row .nm{ flex:1; min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; font-size:13px; }' +
      tag + ' .row .nm small{ color:var(--secondary-text-color); margin-left:6px; }' +
      tag + ' .row button, ' + tag + ' .addb{ font:inherit; cursor:pointer; border-radius:6px; border:1px solid var(--divider-color);' +
        ' background:none; color:var(--primary-text-color); padding:3px 7px; }' +
      tag + ' .row button:disabled{ opacity:.35; cursor:default; }' +
      tag + ' .det{ display:flex; flex-direction:column; gap:6px; padding:8px 8px 10px 26px; }' +
      tag + ' .det input[type=color]{ flex:0 0 38px; padding:0; height:30px; }' +
      tag + ' .muted{ color:var(--secondary-text-color); font-size:13px; }' +
      '</style><div class="w">' +
      txt('title', T.title) +
      '<div class="h">' + nccEsc(T.ents) + '</div><div class="list"></div>' +
      '<button type="button" class="addb" data-a="add">' + nccEsc(T.add) + '</button>' +
      grp(T.gDisp, sel('expand', T.expand, [['inline', T.inline], ['popup', T.popup]]) +
        sel('default_view', T.view, ['agenda', 'day', 'week', 'month'].map((v, i) => [v, T.views[i]])) +
        fld('remember_view', T.rview, '<input type="checkbox" data-k="remember_view">') +
        num('compact_days', T.cdays, 1, 7, NCC_DEF.compact_days) + num('compact_max', T.cmax, 1, 10, NCC_DEF.compact_max) +
        fld('show_next', T.snext, '<input type="checkbox" data-k="show_next">') +
        txt('weather_entity', T.wx, 'wx') +
        fld('quick_add', T.qa, '<input type="checkbox" data-k="quick_add">')) +
      grp(T.gAdd, txt('default_calendar', T.dcal, 'cal') + txt('default_todo', T.dtodo, 'todo') +
        txt('reminder_tag', T.rtag) + num('reminder_default', T.rdef, 0, 10080, 15) + txt('reminder_automation', T.raut, 'aut') + txt('reminder_entity', T.rent, 'rem') + rng(NCC_ED_REM)) +
      grp(T.gLook, rng(NCC_ED_RANGES)) +
      grp(T.gFx, rng(NCC_ED_FX) + txt('power_entity', T.pwe, 'pw') + num('power_low', T.pwl, 0, 1e6, NCC_DEF.power_low) + num('power_high', T.pwh, 0, 1e6, NCC_DEF.power_high)) +
      grp(T.gStk, '<div class="muted">' + nccEsc(T.stk) + '</div><div class="stk g"></div>') +
      '</div>' + ['wx', 'cal', 'todo', 'aut', 'ent', 'pw', 'stk', 'rem'].map(i => '<datalist id="ncce-' + i + '"></datalist>').join('');
    this._built = true; this._openIdx = -1;
    this.addEventListener('click', e => this._onClick(e));
    this.addEventListener('change', e => this._onField(e, true));
    this.addEventListener('input', e => this._onField(e, false));
    this._renderList(); this._renderStk(); this._fillLists(); this._syncValues();
  }
  _stkList(){ return Array.isArray(this._config.stock_entities) ? this._config.stock_entities : []; }
  // un champ par capteur + un champ vide en bas pour en ajouter un
  _renderStk(){
    const box = this.querySelector('.stk'); if (!box) return;
    const ids = this._stkList().map(x => typeof x === 'string' ? x : (x && x.entity) || '').concat(['']);
    box.innerHTML = ids.map((id, i) => '<input type="text" data-s="' + i + '" list="ncce-stk" value="' + nccEsc(id) + '"' +
      (id ? '' : ' placeholder="' + nccEsc(this._t().stkAdd) + '"') + '>').join('');
    this._stkSent = JSON.stringify(this._stkList());
  }
  // un nom personnalisé ({entity, name}) survit tant que l'entité reste dans la liste
  _onStk(){
    const old = this._stkList();
    const arr = [...this.querySelectorAll('.stk input')].map(i => i.value.trim()).filter(Boolean)
      .map(id => old.find(x => x && typeof x === 'object' && x.entity === id) || id);
    this._set('stock_entities', arr.length ? arr : null);
    this._renderStk();
  }
  _fillLists(){
    const ids = Object.keys((this._hass && this._hass.states) || {}).sort();
    const S = (this._hass && this._hass.states) || {};
    const put = (id, re) => { const d = this.querySelector('#ncce-' + id); if (!d) return;
      const f = typeof re === 'function' ? re : i => re.test(i);
      const h = ids.filter(f).map(i => '<option value="' + nccEsc(i) + '">').join(''); if (d._h !== h) { d.innerHTML = h; d._h = h; } };
    put('wx', /^weather\./); put('cal', /^calendar\./); put('todo', /^todo\./); put('aut', /^automation\./); put('ent', /^(calendar|todo)\./);
    put('pw', i => i.startsWith('sensor.') && ['W', 'kW'].includes(S[i].attributes.unit_of_measurement));
    put('rem', i => i.startsWith('sensor.') && Array.isArray(S[i].attributes.calendars) && S[i].attributes.store != null);
    put('stk', i => i.startsWith('sensor.') && S[i].attributes.regularMarketPrice != null);
  }
  _ent(i){ const x = this._config.entities[i]; return typeof x === 'string' ? { entity:x } : Object.assign({}, x || {}); }
  _label(x){
    const st = this._hass && this._hass.states[x.entity];
    return x.name || (st && st.attributes.friendly_name) || x.entity || '—';
  }
  _rowHTML(i){
    const T = this._t(), x = this._ent(i), n = this._config.entities.length;
    let h = '<div class="row" data-i="' + i + '"><span class="sw" style="background:' + nccEsc(this._swatch(x, i)) + '"></span>' +
      '<span class="nm">' + nccEsc(this._label(x)) + '<small>' + nccEsc(x.entity || '') + '</small></span>' +
      '<button type="button" data-a="up" title="' + nccEsc(T.up) + '"' + (i ? '' : ' disabled') + '>↑</button>' +
      '<button type="button" data-a="down" title="' + nccEsc(T.down) + '"' + (i < n - 1 ? '' : ' disabled') + '>↓</button>' +
      '<button type="button" data-a="edit" title="' + nccEsc(T.edit) + '">✎</button>' +
      '<button type="button" data-a="del" title="' + nccEsc(T.del) + '">✕</button></div>';
    if (this._openIdx === i) {
      const hv = x.holiday == null ? '' : String(!!x.holiday), hex = /^#[0-9a-f]{6}$/i.test(x.color || '') ? x.color : '#00e5ff';
      h += '<div class="det" data-i="' + i + '">' +
        '<label class="f"><span>' + nccEsc(T.ent) + '</span><input type="text" data-e="entity" list="ncce-ent" value="' + nccEsc(x.entity || '') + '"></label>' +
        '<label class="f"><span>' + nccEsc(T.name) + '</span><input type="text" data-e="name" value="' + nccEsc(x.name || '') + '"></label>' +
        '<label class="f"><span>' + nccEsc(T.color) + '</span><input type="text" data-e="color" placeholder="' + nccEsc(T.auto) + '" value="' + nccEsc(x.color || '') + '">' +
          '<input type="color" data-e="pick" value="' + hex + '"></label>' +
        (String(x.entity || '').startsWith('todo.') ? '' : '<label class="f"><span>' + nccEsc(T.hol) + '</span><select data-e="holiday">' +
          [['', T.holA], ['true', T.holY], ['false', T.holN]].map(([v, l]) => '<option value="' + v + '"' + (v === hv ? ' selected' : '') + '>' + nccEsc(l) + '</option>').join('') + '</select></label>') +
        '</div>';
    }
    return h;
  }
  _renderList(){
    const box = this.querySelector('.list'); if (!box) return;
    const n = this._config.entities.length;
    box.innerHTML = n ? this._config.entities.map((x, i) => this._rowHTML(i)).join('') : '<div class="muted">' + nccEsc(this._t().empty) + '</div>';
    this._askColors(); this._paintPick();
  }
  // noms et pastilles des lignes fermées mis à jour sans toucher aux champs ouverts
  _refreshRows(){
    this.querySelectorAll('.row').forEach(r => {
      const x = this._ent(+r.dataset.i), nm = r.querySelector('.nm');
      if (nm) { const h = nccEsc(this._label(x)) + '<small>' + nccEsc(x.entity || '') + '</small>'; if (nm.innerHTML !== h) nm.innerHTML = h; }
      const sw = r.querySelector('.sw'); if (sw) sw.style.background = this._swatch(x, +r.dataset.i);
    });
    this._askColors(); this._paintPick();
  }
  _syncValues(){
    const act = this.getRootNode().activeElement, c = this._config;
    this.querySelectorAll('[data-k]').forEach(el => {
      if (el === act) return;
      const k = el.dataset.k, v = c[k];
      if (el.type === 'checkbox') el.checked = v !== false;
      else if (el.tagName === 'SELECT') el.value = v != null ? v : (k === 'expand' ? 'inline' : 'week');
      else if (el.type === 'range') el.value = v != null ? v : NCC_DEF[k];
      else if (el.type === 'number' && el.closest('.r')) el.value = v != null ? v : NCC_DEF[k];
      else el.value = v != null ? v : '';
    });
  }
  _onClick(e){
    const b = e.target.closest('button[data-a]'); if (!b) return;
    const a = b.dataset.a, r = b.closest('.row'), i = r ? +r.dataset.i : -1, L = this._config.entities.slice();
    if (a === 'add') { L.push(''); this._openIdx = L.length - 1; }
    else if (a === 'edit') { this._openIdx = this._openIdx === i ? -1 : i; this._renderList(); return; }
    else if (a === 'del') { L.splice(i, 1); this._openIdx = -1; }
    else if (a === 'up' && i > 0) { [L[i - 1], L[i]] = [L[i], L[i - 1]]; if (this._openIdx === i) this._openIdx--; else if (this._openIdx === i - 1) this._openIdx++; }
    else if (a === 'down' && i < L.length - 1) { [L[i + 1], L[i]] = [L[i], L[i + 1]]; if (this._openIdx === i) this._openIdx++; else if (this._openIdx === i + 1) this._openIdx--; }
    else return;
    this._config.entities = L; this._renderList(); this._emit();
    if (a === 'add') { const f = this.querySelector('.det input[data-e=entity]'); if (f) f.focus(); }
  }
  _onField(e, commit){
    const el = e.target;
    if (el.dataset.s != null) { if (commit) this._onStk(); return; }
    if (el.dataset.e) {
      const d = el.closest('.det'); if (!d) return;
      if (el.dataset.e === 'pick') {
        const t = d.querySelector('input[data-e=color]'); if (t) t.value = el.value;
        // le sélecteur natif n'émet pas toujours change : input suffit, regroupé pendant le glissement
        clearTimeout(this._pickT);
        if (!commit) { this._pickT = setTimeout(() => this._onField({ target:t }, true), 150); return; }
      }
      else if (!commit) return;
      const i = +d.dataset.i, x = this._ent(i), k = el.dataset.e === 'pick' ? 'color' : el.dataset.e;
      let v = k === 'color' ? d.querySelector('input[data-e=color]').value.trim() : el.value.trim();
      if (k === 'holiday') v = v === '' ? null : v === 'true';
      if (v === '' || v == null) delete x[k]; else x[k] = v;
      const keys = Object.keys(x), L = this._config.entities.slice();
      L[i] = keys.length === 1 && keys[0] === 'entity' ? x.entity : (keys.length ? x : '');
      this._config.entities = L;
      // le champ « jours fériés » n'existe que pour un calendrier : la ligne se reconstruit quand le type change
      if (k === 'entity') { this._renderList(); const f = this.querySelector('.det input[data-e=entity]'); if (f) f.focus(); }
      else this._refreshRows();
      this._emit(); return;
    }
    const k = el.dataset.k; if (!k) return;
    const live = el.type === 'range' || (el.type === 'number' && el.closest('.r'));
    if (!commit && !live) return;
    let v;
    if (el.type === 'checkbox') v = el.checked;
    else if (el.type === 'range' || el.type === 'number') { v = el.value === '' ? null : Number(el.value); if (v != null && !isFinite(v)) return; }
    else v = el.value.trim();
    if (live) this.querySelectorAll('[data-k="' + k + '"]').forEach(o => { if (o !== el) o.value = el.value; });
    this._set(k, v);
  }
}
// Champs numériques à flèches : clé → { base, pas, min, max, px }.
// base = valeur réelle quand le champ est vide (nombre, ou fonction de n(clé) pour un défaut qui dépend d'un autre champ).
// px = CSS posé tel quel par la card : un nombre nu reçoit l'unité.
// Une valeur en em, rem ou clamp() garde un champ texte : un type=number l'afficherait vide.
((Editor, table) => {
  const P = Editor.prototype, NB = /^\s*(-?(?:\d+\.?\d*|\.\d+))\s*(?:px)?\s*$/;
  const nb = v => { const m = NB.exec(v ?? ''); return m ? +m[1] : null; };
  const cle = el => (el.dataset.section ? el.dataset.section + '.' : '') + (el.dataset.key || el.dataset.k || '');
  const def = k => table[k] || table[k.replace(/\.\d+\./, '.*.')];
  const champs = ed => [...(ed.shadowRoot || ed).querySelectorAll('input')].filter(el => /^(text|number)$/.test(el.type) && def(cle(el)));
  const libre = el => el.getRootNode().activeElement !== el;
  const base = (ed, k) => {
    const b = def(k)?.base;
    return typeof b === 'function' ? b(q => nb(champs(ed).find(el => cle(el) === q)?.value) ?? base(ed, q), ed) : b;
  };
  const montre = ed => champs(ed).filter(libre).forEach(el => {
    const k = cle(el), d = def(k), v = String(el.value).trim(), n = nb(v);
    el.type = v && n === null ? 'text' : 'number';
    if (d.pas != null) el.step = d.pas;
    if (d.min != null) el.min = d.min;
    if (d.max != null) el.max = d.max;
    el.value = n ?? v;
    if (d.base != null) el.placeholder = base(ed, k);
  });
  // champ vide : les flèches partent du défaut affiché, pas de zéro
  const amorce = (ed, el) => {
    if (el?.type !== 'number' || el.value !== '' || el.validity.badInput) return;
    const b = base(ed, cle(el)) ?? nb(el.placeholder);
    if (b != null) { el.value = b; el._amorce = true; }
  };
  const branche = ed => {
    if (ed._fleches) return;
    ed._fleches = true;
    const r = ed.shadowRoot || ed;
    r.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' && e.offsetX > e.target.offsetWidth - 28) amorce(ed, e.target); }, true);
    r.addEventListener('keydown', e => { if (e.key === 'ArrowUp' || e.key === 'ArrowDown') amorce(ed, e.target); }, true);
    r.addEventListener('input', e => { e.target._amorce = false; }, true);
    const annule = e => { if (e.target._amorce) { e.target.value = ''; e.target._amorce = false; } };
    r.addEventListener('pointerup', annule, true);
    r.addEventListener('focusout', e => { annule(e); setTimeout(() => montre(ed)); });
  };
  for (const m of ['_render', '_renderEditor', '_build', '_syncValues', '_sync', '_buildEditor', '_syncEditor']) {
    const f = P[m];
    if (f) P[m] = function (...a) {
      champs(this).filter(libre).forEach(el => { el.type = 'text'; });
      const r = f.apply(this, a);
      branche(this); montre(this);
      return r;
    };
  }
  if (Object.values(table).some(d => d.px)) {
    const f = P._set;
    P._set = function (k, v, ...a) { return f.call(this, k, def(k)?.px && v !== '' && nb(v) !== null ? nb(v) + 'px' : v, ...a); };
  }
})(NeonCalendarCardEditor, {
  reminder_default: { pas: 5 },
  power_low: { pas: 10 },
  power_high: { pas: 10 },
});
if (!customElements.get('neon-calendar-card-editor')) customElements.define('neon-calendar-card-editor', NeonCalendarCardEditor);

if (!customElements.get('neon-calendar-card')) customElements.define('neon-calendar-card', NeonCalendarCard);
window.customCards = window.customCards || [];
if (!window.customCards.some(c => c.type === 'neon-calendar-card'))
  window.customCards.push({ type:'neon-calendar-card', name:'Neon Calendar Card',
    description:'Neon agenda: calendars and to-do lists, a compact view that unfolds into Agenda / Day / Week / Month.', preview:true });
console.info('%c NEON-CALENDAR-CARD %c v' + NCC_VERSION + ' ', 'color:#00e5ff;background:#0a0810;font-weight:700', 'color:#0a0810;background:#00e5ff');
