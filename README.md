<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://chroniko.ykyuen.info/images/favicon-dark-180.png">
  <img src="https://chroniko.ykyuen.info/images/favicon-light-180.png" alt="Chroniko logo">
</picture>

# Chroniko

Render events on a single zoomable time axis, from historical dates across millennia to deploys and incidents timed to the second. Plain HTML, CSS and JavaScript, with no dependencies.

View the [demos](https://chroniko.ykyuen.info/).

## Install

```sh
npm install chroniko
```

## Run the example

```sh
npm start   # http://localhost:3000/
```

Add `?story=right` to the example's URL to see the [story beside the timeline](#story-beside-the-timeline), or `?lang=ja` (any [language code](#languages)) to see the UI in another language. Both can be combined, e.g. `?story=right&lang=zh-Hant`.

A second page, `http://localhost:3000/examples/clock.html`, shows a day of deploys, jobs and incidents on the [clock time scale](#clock-time-scale), with a toolbar menu that shows the times in local time, UTC, New York or Tokyo.

A third, `http://localhost:3000/examples/live.html`, shows [live mode](#live-mode): a made-up feed of deploys, jobs, errors and alerts, streamed from the example server's `/events` endpoint, with the view following the current time.

## Usage

The minified files can be loaded from jsDelivr without installing anything.

```html
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Chroniko</title>
  <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/chroniko@0.10.0/dist/chroniko.min.css">
</head>
<body>
  <div id="timeline"></div>

  <script type="module">
    import { Chroniko } from 'https://cdn.jsdelivr.net/npm/chroniko@0.10.0/dist/chroniko.min.js';

    const timeline = new Chroniko('#timeline', {
      events: [
        { id: 'caesar', title: 'Assassination of Julius Caesar', start: '-44-03-15', category: 'politics' },
        { id: 'ww2', title: 'World War II', start: '1939-09-01', end: '1945-09-02', category: 'war',
          description: 'The deadliest conflict in human history.' },
      ],
      onSelectionChange: (events) => console.log(events),
    });
  </script>
</body>
</html>
```

### Event fields

| Field         | Required | Notes |
| ------------- | -------- | ----- |
| `title`       | yes      | |
| `start`       | yes      | A date in the time scale's format, e.g. `"1453-05-29"` or `-221`. See [Historical time scale](#historical-time-scale) and [Clock time scale](#clock-time-scale). An invalid date throws an error naming the event. |
| `end`         | no       | Same formats as `start`. If set, the event is drawn as a bar. An end before the start throws. |
| `running`     | no       | Clock scale only. `true` for an event that has started and not yet ended: a bar from `start` to now that grows as time passes. It can't have an `end`. See [Running events](#running-events). |
| `id`          | no       | Must be unique. See [Event ids](#event-ids). |
| `category`    | no       | Used for colors and the legend filter. |
| `tags`        | no       | Array of strings, shown as tags on the event's card in the story. Tags are toggles with three states: a tag is on while every event with it is selected, partly on (light grey fill) while only some are, and off while none are. Clicking an off or partly-on tag adds all its events to the selection; clicking an on tag removes them all again. When any event has tags, a collapsible **Tags** bar between the toolbar and the timeline lists them all, with how many events have each; those tags are clickable too. A single string is one tag. Blank and repeated tags are dropped. |
| `description` | no       | Shown in the detail panel. |
| `url`         | no       | `http(s)` link shown in the detail panel. |
| `color`       | no       | Overrides the category color. |

### Event ids

An event's `id` identifies it for `select(id)`, `deselect(id)`, `toggle(id)` and for keeping the selection across `setEvents` calls. Ids are compared as strings, so `7` and `'7'` are the same id.

If an event has no `id`, one is generated from its category and its 0-based position in the `events` array: the category is lowercased and each run of whitespace becomes a hyphen. For example, the event at position 3 in category `"Olympic Game"` gets `"olympic-game-3"`. An event without a category uses `event`, e.g. `"event-3"`.

Generated ids depend on position, so they change when events are inserted, removed or reordered. Give events an explicit `id` if you call `setEvents` more than once and want the selection to follow the same events.

Events passed to `addEvents` without an `id` continue the numbering: after `setEvents` with 5 events, the next event added gets position 5, then 6, and so on, even if some events were removed in between. So adding events never changes the ids of the ones already there.

Ids must be unique. If two events end up with the same id, whether given or generated, `setEvents` (and the constructor) throws an error naming both events and leaves the timeline unchanged.

### Options

| Option              | Type                 | Required | Default | Notes |
| ------------------- | -------------------- | -------- | ------- | ----- |
| `events`            | `object[]`           | no       | `[]`    | Array of events. See [Event fields](#event-fields). |
| `timeScale`         | `'historical' \| 'clock'` | no  | `'historical'` | `'historical'` for years, months and days, BCE included. `'clock'` for timelines measured in days, hours, minutes and seconds. See [Historical time scale](#historical-time-scale) and [Clock time scale](#clock-time-scale). |
| `timeZone`          | `string`             | no       | `'local'` | Clock scale only: the zone times are shown in, and offset-free strings read in: `'local'`, `'UTC'` or an IANA name such as `'Asia/Tokyo'`. See [Time zones](#time-zones). |
| `timeZones`         | `string[]`           | no       | N/A     | Clock scale only: the zones the viewer can switch between, e.g. `['local', 'UTC']` for a toolbar button, or three or more for a menu. No control when omitted. See [Time zones](#time-zones). |
| `timeZoneLabels`    | `object`             | no       | N/A     | Clock scale only: zone → the text the time zone control shows, e.g. `{ 'Asia/Tokyo': 'Venue time' }`. See [Time zones](#time-zones). |
| `onTimeZoneChange`  | `function(timeZone)` | no       | N/A     | Called with the new zone's name when the time zone changes. |
| `follow`            | `boolean`            | no       | N/A     | Clock scale only: start following the current time (`true`) or not (`false`). Either value adds a **● Live** toolbar button. See [Following now](#following-now). |
| `onFollowChange`    | `function(following)` | no      | N/A     | Called with `true` or `false` when following starts or stops. |
| `retain`            | `number`             | no       | N/A     | Clock scale only: drop events that ended more than this many ms ago. See [Retention](#retention). |
| `maxEvents`         | `number`             | no       | N/A     | Keep at most this many events, dropping those that start first. See [Retention](#retention). |
| `source`            | `function(api)`      | no       | N/A     | Feeds the timeline from a stream, e.g. Server-Sent Events or a WebSocket. See [Sources](#sources). |
| `start`             | `number \| string`   | no       | Fit all events | Start of the initial visible range. Same formats as event dates, or a fractional year (epoch ms on the clock scale). Only used if `end` is also set. |
| `end`               | `number \| string`   | no       | Fit all events | End of the initial visible range. Only used if `start` is also set. |
| `colors`            | `object`             | no       | `{}`    | Category → color, e.g. `{ war: '#c0392b' }`. Categories without a color get one from the built-in palette. |
| `minSpan`           | `number`             | no       | `1/12` (one month); clock: `1000` (one second) | Smallest visible span, in years (ms on the clock scale). |
| `maxSpan`           | `number`             | no       | 3× the data span, at least 100 years (clock: one day) | Largest visible span, in years (ms on the clock scale). |
| `onSelectionChange` | `function(events)`   | no       | N/A     | Called with the selected events in chronological order. |
| `syncUrl`           | `boolean`            | no       | `false` | Keep the view, selection and hidden categories in the URL hash. See [Sharing](#sharing). |
| `storyPosition`     | `'below' \| 'right'` | no       | `'below'` | Where the [story](#story-view) goes. See [Story beside the timeline](#story-beside-the-timeline). |
| `split`             | `number`             | no       | `0.6`   | With `storyPosition: 'right'`, the timeline's share of the width, between 0 and 1 (exclusive). The story gets the rest. |
| `dimToggle`         | `boolean`            | no       | `true`  | Show a **◐** button in the toolbar. While it is on and at least one event is selected, the unselected events are dimmed. Set to `false` to remove the button and never dim. |
| `textSizeToggle`    | `boolean`            | no       | `false` | Show an **Aa** button in the toolbar that switches the event and category labels from 13px to 14px and the time axis labels from 12px to 13px. Text in the story and the toolbar buttons also grows by 1px. |
| `language`          | `string`             | no       | `'en'`  | Language of the timeline's own text and dates. See [Languages](#languages). An unknown code throws. |
| `uiText`            | `object`             | no       | N/A     | Replaces individual UI strings of the chosen language. See [Languages](#languages). |
| `categoryLabels`    | `object`             | no       | `{}`    | Category → text shown in the legend and on cards, e.g. `{ war: '戰爭' }`. Categories without a label show their name. |
| `categoryOrder`     | `string[]`           | no       | N/A     | Categories listed first in the legend, in this order, e.g. `['micro', 'minor', 'light']`. The others follow by first appearance. See [Updating events](#updating-events). |
| `tagLabels`         | `object`             | no       | `{}`    | Tag → text shown in the tag bar and on cards, e.g. `{ Egypt: '埃及' }`. The tag bar is sorted by these labels. Tags without a label show their name. |

### Methods

`setEvents(events)`, `addEvents(events)`, `updateEvent(id, patch)`, `removeEvents(ids)`, `getEvents()`, `getEvent(id)`, `zoomTo(start, end)`, `zoomBy(factor)`, `panBy(px)`, `fit()`, `select(id)`, `deselect(id)`, `toggle(id)`, `clearSelection()`, `getSelection()`, `reveal(id)`, `setTimeZone(timeZone)`, `getTimeZone()`, `follow(on)`, `isFollowing()`, `getState()`, `setState(state)`, `destroy()`.

See the [API reference](docs/API.md) for every method's parameters, return value and errors.

`zoomTo(start, end)` takes the same date formats as events, or fractional years. `start` must be before `end`, or it throws. A span outside `minSpan` / `maxSpan` is clamped around the middle of the range. This also applies to the `start` / `end` options, `setState` and shared links.

`reveal(id)` pans and zooms so the event is in view (a range fills the middle of the timeline; a point is centered at the current zoom), shows its category if hidden, scrolls the timeline onto the screen, focuses the event and briefly highlights it.

### Updating events

`setEvents(events)` replaces every event. To change a few without starting over, use:

```js
const [id] = timeline.addEvents({ title: 'Deploy started', start: '2026-10-28', category: 'deploy' });
timeline.updateEvent(id, { end: '2026-10-30' });
timeline.removeEvents(id);
```

- `addEvents(events)` takes one event or an array and returns the added events' ids. It throws, naming the event, on an invalid date, a missing start or an id that is already used, and then adds none of them. An event without an `id` gets one as if it were appended to the `events` array (see [Event ids](#event-ids)), so existing ids never change.
- `updateEvent(id, patch)` merges `patch` into the event, e.g. `{ end: '1945-09-02' }`; a field set to `undefined` is removed. It throws if there is no event with that id, if the patch changes the id (remove the event and add it again instead), or if the result is invalid, and then leaves the event as it was.
- `removeEvents(ids)` takes one id or an array; unknown ids are ignored. Removed events leave the selection, and `onSelectionChange` is called if the selection changed.
- The view doesn't move, and selected events stay selected. Call `fit()` to show everything again.
- Events added later than all others keep the lanes of those already shown. So does an update that keeps the event's start and takes no more room than before, such as closing a [running event](#running-events) or shortening a title. An earlier event can move only the events that start at or after it, as if they had all arrived in order. Any other update, or a removal, rearranges the lanes.
- **Legend order:** the legend lists the `categoryOrder` categories first, then the others in order of their first event in time. After `setEvents`, a category keeps its place: one that `addEvents` or `updateEvent` brings in goes after those already shown, even if its event is earlier, and removing events, or [`retain`](#retention) dropping them, never moves the others. So a live legend doesn't reshuffle under the pointer. `setEvents` works the order out again from the events' times. For categories with a natural order, such as severities or magnitudes, list them in `categoryOrder`.
- The legend, tag bar and story are redrawn once per animation frame, however many calls were made in it, so adding events one at a time is cheap.

### Reading events

`getEvents()` returns every event, in time order, and `getEvent(id)` one event, or `undefined`:

```js
timeline.getEvents();               // [{ id: 'hyw', title: "Hundred Years' War", start: '1337', end: '1453', … }, …]
timeline.getEvent('hyw');           // { id: 'hyw', title: "Hundred Years' War", … }
timeline.setEvents(timeline.getEvents());  // the same timeline
```

- **They're copies** of the events as you gave them, with `updateEvent` patches applied and [generated ids](#event-ids) filled in, so changing one changes nothing on the timeline. Their `tags` arrays and `Date`s are copied too; other objects you put in an event are shared, so don't change those.
- **Dates come back as given**, e.g. `'1453-05-29'` stays a string at day precision. On the clock scale, an offset-free string is read again in the [time zone](#time-zones) in use when you pass it back to `setEvents`, so after a zone change those events move. Epoch ms, `Date`s and strings with an offset don't.
- Events in hidden categories are included. Events that [retention](#retention) dropped are not.

Chroniko has no export of its own, but a few lines turn the events into a file:

```js
// JSON
const json = JSON.stringify(timeline.getEvents(), null, 2);

// CSV, with Dates as ISO strings and tags joined by "|"
const fields = ['id', 'title', 'start', 'end', 'category', 'tags'];
const cell = (v) => {
  const text = v == null ? '' : v instanceof Date ? v.toISOString() : Array.isArray(v) ? v.join('|') : String(v);
  return /[",\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
};
const csv = [fields.join(','), ...timeline.getEvents().map((e) => fields.map((f) => cell(e[f])).join(','))].join('\n');

// Download either one
const download = (text, name, type) => {
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([text], { type })), download: name });
  a.click();
  URL.revokeObjectURL(a.href);
};
download(csv, 'timeline.csv', 'text/csv');
```

### Historical time scale

The default, `timeScale: 'historical'`, is for history measured in years, months and days, from BCE to today:

```js
new Chroniko('#timeline', {
  events: [
    { title: 'Qin unifies China', start: -221, category: 'politics' },
    { title: 'Fall of Constantinople', start: '1453-05-29', category: 'war' },
    { title: 'Hundred Years\' War', start: '1337', end: '1453', category: 'war' },
    { title: 'Moon landing', start: { year: 1969, month: 7, day: 20 }, category: 'science' },
  ],
});
```

- **Dates** are a year number, `"YYYY"`, `"YYYY-MM"`, `"YYYY-MM-DD"` or an object `{ year, month?, day? }`. Negative years are BCE, e.g. `-221` or `"-44-03-15"`.
- **Calendar:** a date that doesn't exist, such as month 13 or 31 April, throws an error naming the event. 29 February is accepted in any year, since historical dates may follow the Julian calendar.
- **Precision** comes from the input: a year, a month or a day. The story shows each date at that precision, e.g. "1337", "Mar 1644" or "29 May 1453".
- **Range ends** cover the whole of their last year, month or day, so `end: '1453'` reaches the end of 1453.
- **Durations** use the coarser precision of the two dates and show at most two units, e.g. "116 years" or "2 years, 11 months". There is no year zero, so 27 BCE to 14 CE lasted 40 years.
- **The axis** steps from months and quarters (labelled with month names, and the year at January) up to thousands of years.
- **Positions** in `getState()`, `minSpan`, `maxSpan` and the `ck-view` URL parameter are fractional years, e.g. `1453.5` is the middle of 1453. `zoomTo` and `setState` take any historical date or a fractional year.
- `parseDate(input)`, `formatDate(date, language)`, `formatDuration(start, end, language)` and `formatYear(year, language)` are exported to read and write dates the same way; `language` defaults to `'en'`.

### Clock time scale

For deploys, jobs, incidents and other events measured in hours, minutes and seconds, set `timeScale: 'clock'`:

```js
new Chroniko('#timeline', {
  timeScale: 'clock',
  events: [
    { title: 'Deploy api v2.14.0', start: '2026-11-04T09:02:30', end: '2026-11-04T09:14:05', category: 'deploy' },
    { title: 'Checkout errors', start: '2026-11-04T10:18+08:00', end: '2026-11-04T11:05+08:00', category: 'incident' },
    { title: 'Heartbeat missed', start: 1793836798250, category: 'alert' },
  ],
});
```

- **Dates** are epoch ms, `Date` objects or ISO strings: `"2026-11-04"`, `"2026-11-04T09:02"`, `"2026-11-04T09:02:30.250Z"`, `"2026-11-04 09:02+08:00"`.
- **Strings with `Z` or an offset are exact.** Strings without one, including date-only strings, are read in the [time zone](#time-zones), which is the viewer's local time unless you choose another. This differs from JavaScript, which reads `"2026-11-04"` as UTC midnight. For data from servers, prefer epoch ms or strings with an offset, so every viewer sees the same instant.
- **Times are shown in the time zone**, on a 24-hour clock. The axis names the zone, e.g. `GMT+8` or `UTC`, so screenshots aren't ambiguous.
- **Precision** comes from the input: a date, minutes, seconds or ms (for numbers and `Date`s). The story shows times at that precision, and "lasted …" uses the coarser of the two, e.g. "11 minutes, 35 seconds".
- **Range ends:** a timed `end` is the instant itself. A date-only `end` covers that whole day, like an all-day calendar event.
- **Durations** count days, months and years on the calendar, and hours and less as the time that actually passed. So 01:00 to 04:00 on the night the clocks go forward lasted 2 hours. In the story, a date-only `end` is counted to the end of its day, like the bar: 1 Nov to 4 Nov lasted 4 days, and 09:00 to the same date lasted 15 hours. `formatDuration` measures to the end date itself.
- **The axis** steps from seconds to years. Day and longer steps fall on midnight in the time zone, so in local time a day with a daylight saving change is 23 or 25 hours wide.
- **Positions** in `getState()`, `minSpan`, `maxSpan` and the `ck-view` URL parameter are epoch ms. `zoomTo` and `setState` take any clock date.
- `parseTime(input)` is exported alongside `parseDate`. `formatDate` and `formatDuration` accept its results too. These helpers always use local time.

#### Time zones

Times are shown in the viewer's local time by default. To show them in another zone, set `timeZone`: `'UTC'`, for example to compare with server logs, or an IANA name such as `'Asia/Tokyo'` for a venue's time or a region's business hours. To let the viewer switch, list the zones in `timeZones`:

```js
const timeline = new Chroniko('#timeline', {
  timeScale: 'clock',
  events,
  timeZone: 'America/New_York',  // 'local' (default), 'UTC' or an IANA name
  timeZones: ['local', 'UTC', 'America/New_York', 'Asia/Tokyo'],  // adds a toolbar menu
  onTimeZoneChange: (tz) => console.log(tz),
});
timeline.setTimeZone('Asia/Tokyo');
timeline.getTimeZone();          // 'Asia/Tokyo'
```

- **The toolbar control** shows the zone in use. With two zones in `timeZones` it's a button that switches to the other; with three or more, a menu. A zone in use that isn't listed, set by `setTimeZone` or a [shared link](#sharing), joins the menu while it's in use. Without `timeZones` there is no control, but `setTimeZone` still works.
- **Zone names come from the browser,** in the timeline's [language](#languages), with the offset in force in the middle of the view, like the axis: "Japan Standard Time (GMT+9)", or "日本標準時 (GMT+9)" in Japanese. The name stays the same all year ("Eastern Time", not "Eastern Daylight Time"), and the offset changes as the view moves across a daylight saving change, so a view of July shows "Eastern Time (GMT-4)" even in November. Two zones with the same name get their city too, e.g. "Eastern Time, Toronto (GMT-5)", and a zone the browser has no name for shows only its offset, e.g. "GMT-9" for `'Etc/GMT+9'`. `'local'` and `'UTC'` show as "Local time" and "UTC".
- **Your own names:** `timeZoneLabels` replaces a zone's name in the control, e.g. `{ 'Asia/Tokyo': 'Venue time', local: 'Office' }` shows "Venue time (GMT+9)" and "Office". IANA zones keep their offset; `'local'` and `'UTC'` show only the label. An alias labels its zone too, and the axis keeps showing the offset.
- **IANA names** are checked by the browser's `Intl`, so a name it doesn't know throws. Aliases such as `'US/Eastern'` work, and keep the name you gave in `getTimeZone()`, `getState()`, the URL and `onTimeZoneChange`; the capitalisation is corrected (`'asia/tokyo'` becomes `'Asia/Tokyo'`). Names the browser reads as UTC, such as `'Etc/UTC'`, are `'UTC'`. Listing two names for the same zone in `timeZones` throws.
- **Daylight saving changes** follow the zone, wherever the viewer is: a day with a change is 23 or 25 hours wide on the axis, also in zones that change by half an hour.
- **Switching zones moves no event** and keeps the view. The axis, the story and the tooltips are labelled again in the new zone, and `onTimeZoneChange` is called.
- **Offset-free strings are read in the zone in use when they're added**, and keep that instant afterwards. So `"2026-11-04"` added in local time stays at local midnight, and after switching to UTC it starts at, say, 16:00 the day before for a viewer in Hong Kong. Its tooltip and story card then show the time as well, e.g. "3 Nov 2026, 16:00", since the bare date would be a day off. Use epoch ms or strings with an offset if events must not depend on the zone.
- `timeZone` and `timeZones` with the historical scale throw, since historical dates have no time of day.

### Live mode

On the clock scale, a timeline can follow the current time while events stream in, for activity feeds of deploys, jobs, incidents or alerts:

```js
const timeline = new Chroniko('#timeline', {
  timeScale: 'clock',
  start: Date.now() - 10 * 60_000,   // the span to follow: 10 minutes
  end: Date.now(),
  follow: true,                      // keep now near the right edge
  retain: 30 * 60_000,               // drop events that ended over 30 minutes ago
  maxEvents: 5000,                   // and keep at most 5,000
  source: (api) => {
    const stream = new EventSource('/events');
    stream.addEventListener('add', (e) => api.add(JSON.parse(e.data)));
    stream.addEventListener('update', (e) => {
      const { id, patch } = JSON.parse(e.data);
      api.update(id, patch);
    });
    return () => stream.close();     // called by destroy()
  },
});
```

Chroniko is meant for meaningful events, not raw log lines: filter high-volume logs before they reach it.

On the clock scale, a red line marks the current time whenever it is in view, following or not. Its color is `--ck-now` (see [Component colors](#component-colors)).

New events flash briefly when they arrive by `addEvents` (or a source's `add`). Events added while the timeline is being built, such as a source's history, don't. With `prefers-reduced-motion`, nothing flashes.

#### Following now

While following, the view keeps now 5% of its width from the right edge, at the current zoom, and moves as time passes.

- **Panning stops following:** dragging, scrolling sideways, the arrow keys, `panBy()`, `zoomTo()`, `fit()`, `reveal()`, and `setState()` with a view. **Zooming doesn't:** the wheel, pinch, the +/− buttons and `zoomBy()` zoom around now and keep following.
- **The ● Live button**, shown when the `follow` option is given (`true` or `false`), is lit while following. Pressing it jumps back to now at the current zoom; pressing it again stops following. Its text is the `live` [UI string](#languages).
- `follow()` starts following and `follow(false)` stops it, with or without the option. `isFollowing()` says whether the view is following, and `onFollowChange` is called with `true` or `false` when that changes.
- With `start` and `end`, `follow: true` follows at their span. Without them, it follows at the span that fits the events.
- The view only pans as time passes, so following never rearranges the rows. It pauses while the page is hidden and catches up when it's shown.

#### Running events

An event with `running: true` has started and not yet ended. It's drawn as a bar from its start to now that grows as time passes, with an open right end. Its tooltip and story card say how long it has run so far, e.g. "17 Nov 2026, 09:45:00 – running for 15 minutes, 12 seconds", updated every second, and no more precisely than its start was given. Close it with an `end` when it finishes:

```js
timeline.addEvents({ id: 'deploy-42', title: 'Deploy api', start: Date.now(), running: true });
// later
timeline.updateEvent('deploy-42', { end: Date.now(), running: false });
```

- A running event can't have an `end`, so `updateEvent(id, { end })` alone throws; pass `running: false` with it. `running: false` without an `end` makes it a point at its start.
- A running bar keeps its row to itself until it ends, so later events never sit under it.
- `fit()` counts running events up to now.

#### Retention

A feed that runs for hours would otherwise keep every event. Two options drop old ones:

- `retain: ms` drops events that ended more than `ms` ago (a point counts from when it happened): straight away if they're added already expired, and otherwise as they expire.
- `maxEvents: n` keeps at most `n` events, dropping those that start first, after each `setEvents` or `addEvents`. It works on both scales.

Running events are never dropped, since they haven't ended, so closing one never finds it gone; they can take the count above `maxEvents`. Selected events are dropped too: they leave the selection and `onSelectionChange` is called, as with `removeEvents`. Dropping events doesn't rearrange the rows, so a stream isn't rearranged at every arrival; the empty rows go the next time the rows are rearranged.

#### Sources

`source(api)` is called once, at the end of the constructor, after the view (and any [shared link](#sharing)) is set. `api` is `{ add, update, remove, events }`: [`addEvents`](#updating-events), `updateEvent`, `removeEvents` and [`getEvents`](#reading-events). Chroniko has no transport of its own, so the source can use anything:

```js
// WebSocket: messages like { op: 'add', event } or { op: 'update', id, patch }
source: (api) => {
  const socket = new WebSocket('wss://example.com/activity');
  socket.onmessage = (e) => {
    const msg = JSON.parse(e.data);
    if (msg.op === 'add') api.add(msg.event);
    else if (msg.op === 'update') api.update(msg.id, msg.patch);
  };
  return () => socket.close();
},

// Polling an endpoint that returns the events since a given time
source: (api) => {
  let since = Date.now() - 10 * 60_000;
  const poll = async () => {
    const from = since;
    since = Date.now(); // taken before the request, so nothing is missed in between
    api.add(await (await fetch(`/activity?since=${from}`)).json());
  };
  poll();
  const timer = setInterval(poll, 5000);
  return () => clearInterval(timer);
},
```

- A function the source returns, or an `async` source resolves to, is called by `destroy()`, once. Anything else it returns is ignored.
- Calls made through `api` after `destroy()` are ignored, so a message arriving late doesn't throw; `api.events()` then returns `[]`. Errors from `api` calls, such as a bad event, are thrown to the source as usual.
- If the source itself throws, the timeline is removed and the error passes through the constructor.
- To combine several streams, open them all in one source, and return one cleanup that closes them all. Their events share one set of ids.
- `npm start` serves a demo stream at `/events`; see [`scripts/serve.js`](scripts/serve.js) and [`examples/live.html`](examples/live.html).

#### Reconnecting

Chroniko can't tell when a source's connection drops, so it's up to the source to catch up when it comes back. This matters most for [running events](#running-events): if the message that closes one is lost while the connection is down, its bar keeps growing and its row stays taken, and since running events are never dropped by `retain` or `maxEvents`, it stays for as long as the page is open.

After reconnecting, a source should:

1. **Get the current state** from its server, such as the events from the last few minutes and those still running.
2. **Close or remove the running events that have ended:** `api.update(id, { end, running: false })` if the server knows the end, otherwise `api.remove(id)`. `api.events().filter((e) => e.running)` lists the running events the timeline has.
3. **Add only the events it doesn't have.** `api.add` throws on an id that's already there, so skip those, or pass them to `api.update` if they may have changed.

```js
// After reconnecting: `current` is the server's state, such as the last
// few minutes' events and those still running.
function resync(api, current) {
  const byId = new Map(current.map((e) => [String(e.id), e]));
  for (const e of api.events().filter((e) => e.running)) {
    const now = byId.get(String(e.id));
    if (!now) api.remove(e.id);  // the server no longer knows it
    else if (!now.running) api.update(e.id, { end: now.end, running: false });
  }
  const have = new Set(api.events().map((e) => String(e.id)));
  api.add(current.filter((e) => !have.has(String(e.id))));
}
```

Server-Sent Events reconnect by themselves, and the `Last-Event-ID` header lets a server send what was missed, if it keeps that long. The demo server keeps a page's feed for a minute after it disconnects. After that it starts a new feed, which begins with a `reset` message, and [`examples/live.html`](examples/live.html) then removes the running events whose ends won't come, found with `api.events()`.

#### Performance

Measured with the live example's feed at 20 new events a second, a few hundred of them running at any time, `maxEvents: 5000`, and the view following now at a 5-minute span, so all 5,000 events are in view. Headless Chromium 136, without a GPU, on a laptop with an Intel Core i7-12700H:

| Measure | Result |
| ------- | ------ |
| Frame rate | 57–59 fps |
| Frame time | 16.7 ms median, 16.8 ms at the 95th percentile |
| Long tasks (over 50 ms) | none in 60 seconds |
| JavaScript heap after garbage collection | about 6 MB through a 60-second run; 6.0–7.9 MB through a one-hour run, with no growth (0.9.0, Chromium 159) |

- Following and panning move the lanes, axis and grid together with one CSS transform, so events don't have to be moved one by one as time passes. Events, labels and tooltips are only redrawn when they change.
- Every event in view has a button, so frame time grows with the number of events in view, not the number kept. To keep a busy feed fast, zoom in, or limit what's kept with `retain` and `maxEvents`.
- These are one machine's results. A slower device, or many more events in view, will take longer per frame. On the same laptop with headless Chromium 159, the same setup gives about 50 fps, both for the version measured above and for 0.9.0, so the frame rate also depends on the browser version and on what else the machine is doing.
- Events that arrive out of order, starting before events already shown, rearrange only the rows of the events from their start on. With 1 event in 10 arriving up to 2 seconds late, a minute has 0 or 1 long tasks, the same as a feed in order (Chromium 161, same laptop). *Before 0.10.0*, every row was rearranged, and about 40 frames a minute took 80–105 ms.
- An [IANA time zone](#time-zones) costs about the same as local time. Its offsets come from `Intl` and are remembered, so a frame or 5,000 offset-free strings take about as long to work out as in local time.

### Sharing

`getState()` returns `{ start, end, selected, hidden }`: the visible range (in fractional years on the [historical](#historical-time-scale) scale, or epoch ms on the [clock](#clock-time-scale) scale), the selected event ids in chronological order, and the hidden categories. On the clock scale it also has `timeZone`, and `following`, whether the view is [following now](#following-now). `setState(state)` restores it. Every field is optional, so `setState({ selected: ['ww2'] })` changes only the selection; unknown ids are ignored. A view (`start` and `end`) stops following unless the state also has `following: true`, which follows at that view's span. Use these to save a story yourself, for example in `localStorage` or your own URL format.

With `syncUrl: true`, the timeline keeps this state in the URL hash, so the address bar is always a shareable link:

```
#ck-view=1300,1500&ck-sel=black-death,constantinople&ck-hide=science
```

- Opening the link restores the view, selection and hidden categories. Editing the hash on an open page applies it too.
- On the clock scale the hash also has the time zone, e.g. `ck-tz=UTC` or `ck-tz=Asia/Tokyo`, so a link opens in the sender's zone.
- While the view is following now, the hash has `ck-live=<span in ms>` instead of `ck-view`, e.g. `#ck-live=600000&ck-tz=UTC`, so it isn't rewritten as time passes. Opening such a link follows now at that span.
- The URL is updated with `history.replaceState` shortly after each change, so it doesn't fill the back-button history. Loading the page doesn't change the URL.
- Other hash parameters are kept, but the hash no longer works as a plain `#section` anchor once the timeline writes to it. Use `syncUrl` on one timeline per page.
- Generated ids depend on position (see [Event ids](#event-ids)), so give events explicit ids if shared links must survive changes to the event list.
- When a link restores a selection, `onSelectionChange` is called during construction, before `new Chroniko(...)` returns.

### Navigation

Drag, use the arrow keys or scroll sideways to pan. To zoom, use the +/− buttons or keys, or hold Ctrl (⌘ on macOS) while scrolling; trackpad pinch works too. On touch screens, pinch with two fingers to zoom around the point between them, and slide both fingers to pan while zooming. Once the timeline has focus (click it), a plain vertical scroll zooms as well, and a faint ring around the timeline shows this mode is on. Until then it scrolls the page, so the timeline doesn't trap readers scrolling past it.

Events keep their row while you pan. While a wheel, trackpad or touch zoom is in progress the rows stay put and are rearranged once the gesture settles.

### Story view

Clicking an event toggles its selection. Selected events are listed below the timeline (or beside it, see below) in chronological order. Each event appears at its start date, and an event with an `end` also gets a small "End of …" marker at its end date, showing how long it lasted (e.g. "lasted 2 years, 11 months"; see how durations are counted on the [historical](#historical-time-scale) and [clock](#clock-time-scale) scales); clicking the marker jumps to the event's card. **Show on timeline** on a card calls `reveal(id)` for that event. Hovering or focusing an event, its card or its end marker highlights all three. Press Esc or **Clear all** to clear the selection.

#### Story beside the timeline

With `storyPosition: 'right'`, the toolbar and timeline take the left `split` of the width and the story takes the rest:

```js
new Chroniko('#timeline', { events, storyPosition: 'right', split: 0.6 });
```

- The timeline sticks to the top of the browser window while the page scrolls the story beside it. Scrolling over the timeline scrolls the story too, until you click the timeline. Its height is `--ck-height` (`420px` by default), as in the stacked layout.
- If your page has a fixed header, set `--ck-sticky-top` on `.chroniko` to its height (e.g. `--ck-sticky-top: 56px`) so the timeline sticks below the header.
- The story column is shown even when nothing is selected, with a short hint, so the first click doesn't resize the timeline.
- When the component is 640px wide or narrower, it falls back to the stacked layout. This uses the component's own width, not the window's, so it also works in a narrow column. It relies on CSS container queries and `overflow: clip`, which all current browsers support.

### Languages

Set `language` when creating the timeline to translate its own text: the toolbar, the story, screen-reader labels, and how dates and durations are written. The language is fixed for the timeline's lifetime.

```js
new Chroniko('#timeline', { events, language: 'zh-Hant' });
```

| Code      | Language | Example date | Example duration |
| --------- | -------- | ------------ | ---------------- |
| `en`      | English (default) | 19 Mar 1644 · 221 BCE | 3 years, 2 months |
| `zh-Hant` | Traditional Chinese | 1644年3月19日 · 公元前221年 | 3年2個月 |
| `zh-Hans` | Simplified Chinese | 1644年3月19日 · 公元前221年 | 3年2个月 |
| `yue`     | Cantonese (colloquial, traditional characters) | 1644年3月19日 · 公元前221年 | 3年2個月 |
| `ja`      | Japanese | 1644年3月19日 · 紀元前221年 | 3年2か月 |
| `ko`      | Korean | 1644년 3월 19일 · 기원전 221년 | 3년 2개월 |
| `fr`      | French | 19 mars 1644 · 221 av. J.-C. | 3 ans et 2 mois |
| `de`      | German | 19. März 1644 · 221 v. Chr. | 3 Jahre, 2 Monate |
| `it`      | Italian | 19 mar 1644 · 221 a.C. | 3 anni e 2 mesi |
| `es`      | Spanish | 19 mar 1644 · 221 a. C. | 3 años y 2 meses |
| `pt`      | Portuguese | 19 mar 1644 · 221 a.C. | 3 anos e 2 meses |
| `pl`      | Polish | 19 mar 1644 · 221 p.n.e. | 3 lata, 2 miesiące |
| `nl`      | Dutch | 19 mrt 1644 · 221 v.Chr. | 3 jaar en 2 maanden |

- **Your events aren't translated.** Titles, descriptions and category names come from your data, so pass events in the reader's language. Keep the same `id`s across languages so shared links work in every language.
- **Category names are keys.** They're used by `colors`, the URL hash and `getState()`, so translate them with `categoryLabels` rather than in the events: `{ category: 'war' }` plus `categoryLabels: { war: 'Krieg' }`.
- **Tag names are keys too.** They decide which events share a tag, so keep them the same in every language and translate them with `tagLabels`: `{ tags: ['Egypt'] }` plus `tagLabels: { Egypt: 'Ägypten' }`.
- The component's root gets the `lang` attribute, so screen readers use the right pronunciation and browsers use the right Chinese, Japanese or Korean character forms.
- `uiText` replaces individual strings, e.g. `uiText: { fit: 'Show all' }`. The keys, and what each function receives, are listed in [`src/locales/en.js`](src/locales/en.js). Keys you leave out keep the language's text.
- **`languages`** is exported: the codes above, as a frozen array. An unknown `language` throws, since in code it's a mistake; for a language from outside the code, such as a `?lang=` parameter or a saved setting, check it first: `language: languages.includes(lang) ? lang : 'en'`. It can also build a language menu.
- To add a language, copy `src/locales/en.js`, translate it, and register it in `src/locales/index.js`.

### Colors

There are two kinds of color: the colors of the events, set from JavaScript, and the colors of the component itself (background, text, borders), set with CSS.

#### Event colors

Each event's color is picked in this order:

1. The event's own `color` field.
2. The color of its category in the `colors` option.
3. A color from the built-in palette. Each category without a configured color gets the next palette color that isn't already used in `colors`, and keeps it for the timeline's lifetime, so adding or replacing events never recolors a category. Events without a category use the first palette color.

```js
new Chroniko('#timeline', {
  colors: { war: '#c0392b', politics: '#2c7be5' },
  events: [
    { title: 'World War II', start: 1939, end: 1945, category: 'war' },
    { title: 'Moon landing', start: '1969-07-20', category: 'science' },              // palette color
    { title: 'Fall of the Berlin Wall', start: '1989-11-09', category: 'politics',
      color: 'gold' },                                                                // overrides 'politics'
  ],
});
```

Any CSS color works, e.g. `'#c0392b'`, `'rgb(192 57 43)'`, `'tomato'` or `'var(--my-war-color)'`. The legend uses the category colors, so an event with its own `color` doesn't change its category's legend entry. To change colors after construction, pass new events with `setEvents(events)`.

Event colors are the same in light and dark mode. To use a different color in each, point the option at a CSS variable of your own and set that variable per mode:

```js
colors: { war: 'var(--war-color)' }
```

```css
.chroniko { --war-color: #c0392b; }
@media (prefers-color-scheme: dark) {
  .chroniko { --war-color: #ff7b72; }
}
```

#### Component colors

The component's colors are CSS custom properties on `.chroniko`:

| Property       | Used for | Light     | Dark      |
| -------------- | -------- | --------- | --------- |
| `--ck-bg`      | Timeline and card background | `#ffffff` | `#0d1117` |
| `--ck-surface` | Toolbar and story list background | `#f6f7f9` | `#161b22` |
| `--ck-fg`      | Text | `#1f2328` | `#e6edf3` |
| `--ck-muted`   | Secondary text, axis labels | `#656d76` | `#8d96a0` |
| `--ck-border`  | Borders and dividers | `#d8dee4` | `#30363d` |
| `--ck-grid`    | Grid lines behind the events | `#eef1f4` | `#1c2128` |
| `--ck-focus`   | Focus rings and links | `#0969da` | `#4493f8` |
| `--ck-now`     | The "now" line on the clock scale, and the ● Live button while following | `#cf222e` | `#f85149` |

Override them in your own stylesheet, loaded after `chroniko.min.css`:

```css
.chroniko {
  --ck-bg: #fffdf7;
  --ck-surface: #f5f0e6;
  --ck-border: #e0d6c3;
}
```

The dark values are set in a `prefers-color-scheme: dark` media query. A rule like the one above applies in both modes, so if your page supports dark mode, also override the dark values:

```css
@media (prefers-color-scheme: dark) {
  .chroniko {
    --ck-bg: #1b1915;
    --ck-surface: #24211c;
    --ck-border: #3a352d;
  }
}
```

To theme one timeline only, use a more specific selector such as `#timeline.chroniko`.

### Theming

Besides the [colors](#component-colors), you can override `--ck-height` (the timeline's height, `420px` by default) and `--ck-sticky-top` (see [Story beside the timeline](#story-beside-the-timeline)) on `.chroniko`. Dark mode follows `prefers-color-scheme`. All other class names inside the component use the `ck-` prefix (e.g. `.ck-event`, `.ck-card`), so they won't clash with your page's styles.

## License

[Apache License 2.0](LICENSE)
