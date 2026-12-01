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

*The screenshots use demo calendars. The card follows your Home Assistant language: English, French or Swedish.*

## ✨ Features

- **Calendars and to-do lists together**: any `calendar.*` and `todo.*` entity (Local Calendar, CalDAV, Google Calendar, Local To-do, Shopping List…), each in its own colour.
- **Compact view** that unfolds into **Agenda**, **Day**, **Week** and **Month**, inline or in a popup. The last view used is remembered per device, across reloads.
- **Live**: a now line, the current event with its progress bar and time left, a countdown to the next one, overdue tasks.
- **Add in plain words**: type `meeting friday 10am`, `thursday 2pm-4pm team sync` or `task: water the plants saturday`; a preview shows the date, time and target before anything is written. English, French and Swedish words are understood, whatever the card language. `@name` picks another calendar or list.
- **The `+` button** opens the full creation dialog (title, date, start, end, location, description), prefilled with what you typed.
- **Event details**: tap an event to read it, edit it or delete it, including "this event" or "this and following" for recurring events, when the calendar allows it. Read-only calendars stay read-only.
- **Tasks**: tick them off from the card; tasks with a due date appear on their day.
- **Reminders** (optional): the card can write a tag such as `remind:30` in the event description, for your own reminder automation to read. Type `remind 30 min` or `no reminder` when adding.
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
| `entities` | list | **required** | `calendar.*` and `todo.*` entities. Each item is an id, or `{ entity, name, color, holiday }` (`holiday: true/false` overrides the automatic detection) |
| `title` | string | language default | Card title |
| `default_view` | string | `week` | View when unfolded: `agenda`, `day`, `week`, `month` |
| `expand` | string | `inline` | Unfold `inline` (in the card) or as a `popup` |
| `remember_view` | bool | `true` | Remember the last view and whether the card was unfolded, per device |
| `compact_days` | number | `3` | Days shown in the compact view (1–7) |
| `compact_max` | number | `3` | Maximum rows per day in the compact view (1–10) |
| `weather_entity` | string | — | `weather.*` entity for the header and the weather-based suggested slots |
| `quick_add` | bool | `true` | Show the add field and the `+` button |
| `default_calendar` / `default_todo` | string | first writable | Where a new event or task goes when no `@name` is typed |
| `reminder_tag` | string | — | e.g. `remind`: the card writes `remind:<minutes>` in the description and reads "remind 30 min" / "no reminder" when adding. Unset, reminder words stay in the title |
| `reminder_default` | number | `15` | Default reminder in minutes; it is not written, only a different value is |
| `reminder_automation` | string | — | `automation.*` restarted after the card creates an event, so a calendar-triggered automation reads the new event at once |
| `ghost` | number | `0.45` | Opacity of the suggested slots (`0` = off) |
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

## ❓ FAQ

**Which languages are supported?** The card speaks English, French and Swedish, following your Home Assistant language; the editor is in English and French. The add field understands the three languages' day names and keywords, whatever the card language.

**Does the card write anything on its own?** No. It writes only when you confirm an addition, tick a task, or save or delete in the event dialog. Suggested slots are drawn, never written.

**Why can't I edit some events?** The card offers what the calendar integration allows. Some calendars accept deleting but not editing, and some are read-only: the dialog says so.

**How do the reminders work?** The card does not send notifications itself. With `reminder_tag` set, it stores the reminder in the event description, where an automation with a calendar trigger can read it and notify you. `reminder_automation` restarts that automation after an event is created, because an event written by a card would otherwise only be seen at its next refresh.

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
