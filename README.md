<div align="center">

# Neon Calendar Card

**A neon agenda card for Home Assistant: your calendars and to-do lists in one compact card that unfolds into Agenda, Day, Week and Month views, with event creation in plain words.**

[![HACS Custom][hacs-badge]][hacs-url]
[![Release][release-badge]][release-url]
[![Validate][validate-badge]][validate-url]
[![License: MIT][license-badge]][license-url]

[![Open your Home Assistant instance and open this repository in HACS.](https://my.home-assistant.io/badges/hacs_repository.svg)](https://my.home-assistant.io/redirect/hacs_repository/?owner=cerealkiller57540&repository=neon-calendar-card&category=plugin)

<img src="https://raw.githubusercontent.com/cerealkiller57540/neon-calendar-card/main/images/week.png" alt="Neon Calendar Card, week view: events as glowing blocks, a now line, suggested slots from the weather forecast" width="720">

</div>

Folded, the card shows what comes next and the next few days. A tap unfolds it in place (or in a popup) into four views. Events and tasks update live, without polling: the card subscribes to each calendar and each list through Home Assistant.

<p>
  <img src="https://raw.githubusercontent.com/cerealkiller57540/neon-calendar-card/main/images/compact.png" alt="Compact view: now and next, then the next three days" width="400">
  <img src="https://raw.githubusercontent.com/cerealkiller57540/neon-calendar-card/main/images/agenda.png" alt="Agenda view: one row per event, tasks with their due date" width="400">
</p>
<p>
  <img src="https://raw.githubusercontent.com/cerealkiller57540/neon-calendar-card/main/images/month.png" alt="Month view" width="400">
  <img src="https://raw.githubusercontent.com/cerealkiller57540/neon-calendar-card/main/images/add.png" alt="Adding an event in plain words, with a live preview of what will be created" width="400">
</p>
<p>
  <img src="https://raw.githubusercontent.com/cerealkiller57540/neon-calendar-card/main/images/sources.png" alt="Unfolded agenda: a row of sources with the time fresh data was received and a reload button, birthdays from Life Events, bin days with an icon and a colour per bin type" width="720">
</p>

*The screenshots use demo calendars. The card follows your Home Assistant language: English, French or Swedish.*

## ✨ Features

- **Calendars and to-do lists together**: any `calendar.*` and `todo.*` entity (Local Calendar, CalDAV, Google Calendar, Local To-do, Shopping List…), each in its own colour.
- **Compact view** that unfolds into **Agenda**, **Day**, **Week** and **Month**, inline or in a popup. The last view used is remembered per device, across reloads.
- **Live**: a now line, the current event with its progress bar and time left, a countdown to the next one, overdue tasks.
- **Add in plain words**: type `meeting friday 10am`, `thursday 2pm-4pm team sync` or `task: water the plants saturday`; a preview shows the date, time and target before anything is written. English, French and Swedish words are understood, whatever the card language. `@name` picks another calendar or list.
- **The `+` button** opens the full creation dialog (title, date, start, end, location, description), prefilled with what you typed.
- **Event details**: tap an event to read it, edit it or delete it, including "this event" or "this and following" for recurring events, when the calendar allows it. Read-only calendars stay read-only.
- **Tasks**: tick them off from the card; tasks with a due date appear on their day.
- **Reminders** (optional): open an event and pick its reminders (15 min, 30 min, 1 h, 2 h, the day before at 6 PM, or none), with the [reminder script](#-per-event-reminders); the card shows when they will come. When adding, type `remind 30 min` or `no reminder`. The simpler [reminder blueprint](#-reminder-blueprint-tags-only) reads only that tag.
- **Google Maps links and time to leave**: paste a Google Maps link in the location and the event window gives a link to the directions. With the [reminder script](#-time-to-leave), it also shows the name of the place, the drive time and a Waze link, and offers a *Travel* reminder that tells you when to leave, traffic included.
- **Sources at a glance**: unfolded, the card lists its calendars and lists. Each one shows when fresh data last arrived, a red warning when Home Assistant cannot read it, and a ⟳ button that asks a synced calendar (ICS, Google, CalDAV…) to reload now.
- **Birthdays, concerts and bin days**: events from [Life Events](https://github.com/calebgab/ha-life-events) read as *🎂 Sarah · turns 40* or *💍 Tom · 12 years*; events from [Waste Collection Schedule](https://github.com/mampfes/hacs_waste_collection_schedule) get an icon and a colour per bin type (🗑 ♻ 📰 🍾 🍂…), guessed from the type name in English, French, German, Swedish or Dutch. Any event with *concert*, *Konzert*, *konsert* or *festival* in its title gets a 🎸.
- **Suggested slots** (optional): dashed, translucent blocks drawn from the hourly forecast (rain expected, a sunny window, morning frost) and from your habits (an event that came back at the same time 3 of the last 4 weeks). A click fills the add field; nothing is written until you confirm.
- **Holidays**: calendars from the Holiday integration are detected and shown apart, muted and labelled *holiday*; they never count as a clash when you add an event, nor as a habit.
- **Optional effects**: a halo that follows your home power use, an accent colour borrowed from the current event, a weather tint, film grain, background blur, and a stock ticker line.
- **Visual editor**, with no YAML needed (English and French).
- Follows your Home Assistant theme colours, your 12 h or 24 h time format and your first day of the week. Respects `prefers-reduced-motion`.

## 📦 Installation

**Requires Home Assistant 2026.5 or newer** (the card uses the live calendar subscription added in that release).

### HACS (recommended)

1. Click the **Open in HACS** button above, or add this repository as a custom repository in HACS (category **Dashboard**): `https://github.com/cerealkiller57540/neon-calendar-card`.
2. Download **Neon Calendar Card**.
3. Reload your browser.

### Manual

1. Copy [`dist/neon-calendar-card.js`](dist/neon-calendar-card.js) to `config/www/`.
2. Add a dashboard resource: URL `/local/neon-calendar-card.js`, type **JavaScript module**.

## 🚀 Usage

Add a card from the dashboard editor and search for **Neon Calendar**, or use YAML:

```yaml
type: custom:neon-calendar-card
title: Agenda
entities:
  - calendar.family
  - entity: calendar.work
    name: Work
    color: '#ff4fd8'
  - todo.shopping_list
weather_entity: weather.home        # optional: header weather, suggested slots
```

## ⚙️ Options

| Option | Type | Default | Description |
|---|---|---|---|
| `entities` | list | **required** | `calendar.*` and `todo.*` entities. Each item is an id, or `{ entity, name, color, holiday, kind }` (`holiday: true/false` overrides the automatic detection; `kind: life` or `kind: waste` applies the birthday or bin-day look to a calendar from another integration) |
| `title` | string | language default | Card title |
| `default_view` | string | `week` | View when unfolded: `agenda`, `day`, `week`, `month` |
| `expand` | string | `inline` | Unfold `inline` (in the card) or as a `popup` |
| `remember_view` | bool | `true` | Remember the last view and whether the card was unfolded, per device |
| `show_next` | bool | `true` | Show the next event in the "now" banner. It is always hidden while an event is ongoing; `false` hides it everywhere |
| `compact_days` | number | `3` | Days shown in the compact view (1–7) |
| `compact_max` | number | `3` | Maximum rows per day in the compact view (1–10) |
| `weather_entity` | string | — | `weather.*` entity for the header and the weather-based suggested slots |
| `quick_add` | bool | `true` | Show the add field and the `+` button |
| `default_calendar` / `default_todo` | string | first writable | Where a new event or task goes when no `@name` is typed |
| `reminder_tag` | string | — | e.g. `remind`: the card writes `remind:<minutes>` in the description and reads "remind 30 min" / "no reminder" when adding. Unset, reminder words stay in the title |
| `reminder_default` | number | `15` | Default reminder in minutes; it is not written, only a different value is |
| `reminder_automation` | string | — | Blueprint only: `automation.*` restarted after the card creates an event, so a calendar-triggered automation reads the new event at once |
| `reminder_entity` | string | — | Sensor published by the [reminder script](#-per-event-reminders) (`sensor.calendar_reminders`): shows the reminder row in the event window, for the calendars it covers |
| `reminder_glow`, `reminder_fill`, `reminder_radius`, `reminder_size` | number | `7`, `0.16`, `7`, `13` | Look of the reminder row: glow, fill of the selected choices, corner radius, text size |
| `ghost` | number | `0.75` | Opacity of the suggested slots (`0` = off) |
| `ghost_types` | list | all | Which suggestions to show: `rain`, `sun`, `frost`, `habit` |
| `hour_h` | number | `40` | Height of one hour in Day and Week views, in px (20–120) |
| `radius`, `fill`, `glow`, `edge`, `now_glow`, `density`, `progress_h`, `pulse`, `scan` | number | `7`, `0.13`, `14`, `3`, `13`, `1.1`, `9`, `0.5`, `0.6` | Look: corner radius, block fill, glow, left edge, now-line glow, row density, progress bar height, pulse of the current event, scanline |
| `power_entity` | string | — | Power sensor (W or kW) driving the halo |
| `power_low` / `power_high` | number | `1500` / `4500` | Calm below this power (W), red from that one |
| `ambient` | number | `0.6` | Strength of the power halo (`0` = off) |
| `chameleon` | number | `0.5` | Accent borrowed from the colour of the current event (`0` = off) |
| `weather_tint` | number | `0.5` | Tint from the current weather (`0` = off) |
| `grain` | number | `0.08` | Film grain (0–0.4) |
| `blur` | number | `0` | Background blur in px (0–20) |
| `stock_entities` | list | — | Sensors with Yahoo Finance–style attributes (`regularMarketPrice`, `marketState`…), shown as a rotating ticker line |

## 🔔 Per-event reminders

Pick the reminders of each event from the card: open the event, tap 15 min, 30 min, 1 h, 2 h, *Day before 18:00* or *None*. The row below says when they will come, and *Back to automatic* returns to the calendar's default. A recurring event shares one setting for the whole series.

The card stores these choices in a to-do list; the script [`pyscript/neon_calendar_reminders.py`](pyscript/neon_calendar_reminders.py) reads them, along with the events, and sends the reminders. It needs [pyscript](https://github.com/custom-components/pyscript), because a calendar trigger cannot honour any number of minutes nor 6 PM the day before a timed event: the card would show reminders that never come.

1. Install **pyscript** from HACS and add the integration.
2. Create a **Local To-do** list named *Calendar reminders* (entity `todo.calendar_reminders`). It holds one item per event you set by hand; you never need to open it.
3. Copy [`neon_calendar_reminders.py`](pyscript/neon_calendar_reminders.py) to `config/pyscript/`.
4. Add the settings to `configuration.yaml`, then restart Home Assistant (afterwards, `pyscript.reload` is enough):

   ```yaml
   pyscript:
     allow_all_imports: true
     hass_is_global: true
     apps:
       neon_calendar_reminders:
         defaults:                  # without a setting or a tag; calendars not listed: none
           calendar.work: [30, v]   # 30 min before, and the day before at 6 PM
           calendar.family: [15]
         notify:
           - notify.mobile_app_my_phone
   ```

5. In the card, set `reminder_entity: sensor.calendar_reminders` and `reminder_tag: remind`.

The sensor's state is `actif` and its `calendars` attribute lists the calendars it covers; the card shows the reminder row only for those, and hides it if the script has not run for 30 minutes.

| Setting | Default | Description |
|---|---|---|
| `calendars` | all | Calendars covered; empty = every `calendar.*` entity |
| `exclude` | — | Calendars never covered, e.g. a holidays calendar |
| `defaults` | — | Per calendar: minutes before the start and/or `v` (the day before at 6 PM); `0` = none |
| `default` | `[0]` | Same, for covered calendars not in `defaults` |
| `tag` | `remind` | Same word as the card's `reminder_tag`: `remind:N` in a description sets that event (`0` = none; an all-day event gets the day before) |
| `notify` | — | Actions to call, each with `title` and `message` added: `notify.mobile_app_x`, or `{action: telegram_bot.send_message, data: {entity_id: notify.my_chat, parse_mode: plain_text}}` |
| `persistent` | `true` | Also a persistent notification, dismissed when the event ends |
| `language` | `en` | Texts of the notifications: `en` or `fr` |
| `store` / `sensor` | `todo.calendar_reminders` / `sensor.calendar_reminders` | Entities used |
| `refresh_minutes` | `15` | How often calendars outside Home Assistant are read (CalDAV queries its server on every read); Local Calendar is read every minute |
| `state_file` | `/config/neon_calendar_reminders.json` | Reminders already sent, kept across restarts |
| `dry_run` | `false` | Log what would be sent, send nothing; the card then shows no reminder row |

Which reminder applies: the choice made in the card, then a `remind:N` tag in the description, then the calendar's default. Reminders of the same evening are grouped in one *Tomorrow* message per calendar. A reminder whose time has passed by more than 10 minutes (Home Assistant was stopped, or the event was added late) is still sent if it is the only one the event would get. Settings of events gone for 40 days are removed from the list at night.

**Coming from the blueprint?** Disable the blueprint automation, or every reminder comes twice. Calendars without `defaults` get no reminder at all (the blueprint gave 15 minutes): list them. `reminder_automation` is no longer needed. Typed reminders keep working: with the script, `remind 15 min` is always written, even when it equals `reminder_default`.

### 🚗 Time to leave

An event whose location holds a Google Maps link (`maps.app.goo.gl/…` or a full link) gets one more choice, *Travel*. On the day, the script asks Waze for the drive from home and sends a message such as *Leave at 14:33 · 1 h 30 min drive (142 km), to be there 15 min early*, with a link that opens Waze. By default it aims for 15 minutes early and warns you 15 minutes before it is time to leave.

It needs the **Waze Travel Time** integration (Settings → Devices & services → Add integration; any route will do, the script only uses its action). Without it, the card still shows the directions, but no place name, drive time or *Travel* choice.

| Setting | Default | Description |
|---|---|---|
| `travel` | `true` | `false` removes the *Travel* choice |
| `travel_margin` | `15` | Minutes to be there before the start |
| `travel_notice` | `15` | Minutes between the message and the time to leave |
| `travel_origin` | `zone.home` | Entity with a latitude and a longitude to leave from |
| `travel_region` | `eu` | Waze region: `eu`, `us`, `na`, `il` or `au` |

If Waze does not answer, the message uses the last known drive time, or a rough estimate from the distance, and says so. A few Google Maps links do not hold the position of the place: the card tells you, and the message then comes 2 hours before the start, without a drive time.

What leaves your network: the map link goes to Google, and the coordinates of your origin and of the place go to Waze. Only Google Maps addresses are ever opened.

## 🔔 Reminder blueprint (tags only)

[![Open your Home Assistant instance and show the blueprint import dialog with this blueprint pre-filled.](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Fcerealkiller57540%2Fneon-calendar-card%2Fblob%2Fmain%2Fblueprints%2Fneon-calendar-reminders.yaml)

[`blueprints/neon-calendar-reminders.yaml`](blueprints/neon-calendar-reminders.yaml) creates a reminder for each event of a calendar, as a persistent notification, dismissed when the event ends. Add extra actions in the blueprint, such as a phone notification.

1. Import it with the button above, then create an automation from it and pick your calendar.
2. In the card, set `reminder_tag` to the same word as the blueprint (`remind` by default), and `reminder_automation` to the automation you just created.
3. Add `meeting friday 10am remind 30 min`: the card writes `remind:30` in the description, and the reminder comes 30 minutes before.

Events without a tag use the default delay (15 minutes, 6 PM the day before for all-day events); set it to 0 to be reminded of tagged events only. Delays are rounded to the nearest step: 5, 15, 30, 60, 120, 360 or 1440 minutes.

Home Assistant's calendar trigger reads the calendar only every 15 minutes, so an event added shortly before its reminder could be missed. The automation restarts itself after any `calendar.create_event`, update or delete service call (scripts, voice assistants), and the card restarts it after its own writes through `reminder_automation`: new events are seen at once.

## ❓ FAQ

**Which languages are supported?** The card speaks English, French and Swedish, following your Home Assistant language; the editor is in English and French. The add field understands the three languages' day names and keywords, whatever the card language.

**Does the card write anything on its own?** No. It writes only when you confirm an addition, tick a task, or save or delete in the event dialog. Suggested slots are drawn, never written.

**Why can't I edit some events?** The card offers what the calendar integration allows. Some calendars accept deleting but not editing, and some are read-only: the dialog says so.

**How do the reminders work?** The card does not send notifications itself. With the [reminder script](#-per-event-reminders), it stores your choices in a to-do list and the script sends them. With `reminder_tag` alone, it stores the reminder in the event description, and the [reminder blueprint](#-reminder-blueprint-tags-only) (or your own automation) reads it and notifies you. If an event's title changes between its reminder and its end, that one notification is not dismissed automatically: dismiss it by hand.

**What does ⟳ do, and why not on every source?** It asks Home Assistant to reload that calendar or list now (`homeassistant.update_entity`), instead of waiting for the integration's own schedule (once a day for a Remote Calendar ICS). Calendars and lists stored inside Home Assistant (Local Calendar, Local To-do, Shopping List, Holiday) have nothing to reload, so they have no ⟳. If an integration ignores the request, the button stops spinning after 20 seconds and nothing changes. *Received HH:MM* is the time the card last got fresh data from Home Assistant, not a sync time reported by the integration: Home Assistant does not expose one.

**Where do the habit suggestions come from?** From the past 4 weeks of your calendars, read once a day: an event with the same title, on the same weekday at about the same time, in at least 3 of those weeks.

**My calendar stays empty.** The card needs Home Assistant 2026.5 or newer: older versions refuse the live calendar subscription it relies on.

## 🌃 More neon cards

## 🧱 How this repository is built

`dist/neon-calendar-card.js` is the file HACS installs. It is built from the version running on the author's own Home Assistant: personal defaults are replaced with neutral ones, the version number is stamped, and the build stops if a local IP address or a token is found. That working copy is not published; bugs and suggestions are welcome as issues.

This card is part of a family. See the full collection at [**Home-Assistant-Neon-Cards**](https://github.com/cerealkiller57540/Home-Assistant-Neon-Cards).

---

## 🐾 Support this project

If you enjoy these cards, please consider donating to **Quatre Pattes**, an animal rescue organization.

[![Sauver des animaux](https://img.shields.io/badge/🐾%20Sauver%20des%20animaux-Faire%20un%20don-ff69b4?style=for-the-badge)](https://www.four-paws.org/)

> 💛 No need to support me — just help the animals. Thank you!

---

## 🤝 Contributing

1. Fork the repo
2. Create your branch: `git checkout -b feature/my-card`
3. Commit and push
4. Open a Pull Request

---

## 📄 License

[MIT License][license-url]

[hacs-badge]: https://img.shields.io/badge/HACS-Custom-orange.svg?style=for-the-badge
[hacs-url]: https://hacs.xyz
[release-badge]: https://img.shields.io/github/v/release/cerealkiller57540/neon-calendar-card?style=for-the-badge
[release-url]: https://github.com/cerealkiller57540/neon-calendar-card/releases
[validate-badge]: https://img.shields.io/github/actions/workflow/status/cerealkiller57540/neon-calendar-card/validate.yml?branch=main&label=HACS&style=for-the-badge
[validate-url]: https://github.com/cerealkiller57540/neon-calendar-card/actions/workflows/validate.yml
[license-badge]: https://img.shields.io/github/license/cerealkiller57540/neon-calendar-card?style=for-the-badge
[license-url]: LICENSE
