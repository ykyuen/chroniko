// Time zones on the Chroniko class itself: the timeZone and timeZones
// options, setTimeZone, the toolbar toggle, getState/setState and the URL
// hash. The class needs a browser, so these run on a stand-in for one (see
// support/fake-dom.js). The zone maths is covered in zone.test.js and
// clock.test.js.
//
// The machine is in Hong Kong: GMT+8 all year, so local time is never UTC.

import { describe, test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { Chroniko } from '../src/chroniko.js';
import { installDom, clickOn } from './support/fake-dom.js';

const utc = (s) => Date.parse(s);

const originalTZ = process.env.TZ;
before(() => {
  process.env.TZ = 'Asia/Hong_Kong';
});
after(() => {
  if (originalTZ === undefined) delete process.env.TZ;
  else process.env.TZ = originalTZ;
});

let dom;
beforeEach(() => {
  dom = installDom();
});

// A timed range, an all-day event and an exact instant.
const events = () => [
  { id: 'deploy', title: 'Deploy', start: '2026-11-04T09:00', end: '2026-11-04T09:30', category: 'deploy' },
  { id: 'oncall', title: 'On-call', start: '2026-11-04', end: '2026-11-04', category: 'job' },
  { id: 'beat', title: 'Heartbeat', start: '2026-11-04T12:00Z' },
];

// A clock timeline that records its onTimeZoneChange calls in timeline.calls.
function clock(options = {}) {
  const calls = [];
  const timeline = new Chroniko(dom.container, {
    timeScale: 'clock',
    events: events(),
    onTimeZoneChange: (tz) => calls.push(tz),
    ...options,
  });
  timeline.calls = calls;
  return timeline;
}

const item = (timeline, id) => timeline.items.find((it) => it.id === id);
const span = (timeline, id) => [item(timeline, id).from, item(timeline, id).to];
const positions = (timeline) => timeline.items.map((it) => [it.id, it.from, it.to]);

// The axis labels, after letting the timeline render.
function axisLabels(timeline) {
  dom.frame();
  return [...timeline._axisInner.innerHTML.matchAll(/>([^<]*)<\/span>/g)].map((m) => m[1]);
}

// An event's tooltip, after letting the timeline render.
function tooltip(timeline, title) {
  dom.frame();
  return timeline.lanesEl.querySelectorAll('.ck-event').map((b) => b.title).find((t) => t.startsWith(`${title} · `));
}

const clickToggle = (timeline) =>
  clickOn(timeline.root.querySelector('.ck-controls'), 'button', { action: 'time-zone' });

describe('the timeZone option', () => {
  test('is local time by default', () => {
    const timeline = clock();
    assert.equal(timeline.getTimeZone(), 'local');
    assert.equal(timeline.getState().timeZone, 'local');
    assert.deepEqual(span(timeline, 'deploy'), [utc('2026-11-04T01:00Z'), utc('2026-11-04T01:30Z')]);
    assert.deepEqual(timeline.calls, []);
  });

  test('UTC reads offset-free strings in UTC', () => {
    const timeline = clock({ timeZone: 'UTC' });
    assert.equal(timeline.getTimeZone(), 'UTC');
    assert.equal(timeline.getState().timeZone, 'UTC');
    assert.deepEqual(span(timeline, 'deploy'), [utc('2026-11-04T09:00Z'), utc('2026-11-04T09:30Z')]);
    // A date-only range covers the whole UTC day.
    assert.deepEqual(span(timeline, 'oncall'), [utc('2026-11-04T00:00Z'), utc('2026-11-05T00:00Z')]);
    // Exact inputs don't depend on the zone.
    assert.equal(item(timeline, 'beat').from, utc('2026-11-04T12:00Z'));
    // The option itself isn't a change.
    assert.deepEqual(timeline.calls, []);
  });

  test('throws for a zone Intl does not know', () => {
    for (const timeZone of ['Mars/Olympus_Mons', 'Local', '', 8]) {
      assert.throws(() => clock({ timeZone }), /timeZone must be 'local', 'UTC' or an IANA time zone/);
    }
  });

  test('throws on the historical scale, which has no zone', () => {
    const historical = (options) => new Chroniko(dom.container, { events: [{ title: 'A', start: 1300 }], ...options });
    assert.throws(() => historical({ timeZone: 'UTC' }), /timeZone needs timeScale: 'clock'/);
    assert.throws(() => historical({ timeZones: ['local', 'UTC'] }), /timeZones needs timeScale: 'clock'/);
    const timeline = historical();
    assert.equal(timeline.getTimeZone(), null);
    assert.equal('timeZone' in timeline.getState(), false);
    assert.throws(() => timeline.setTimeZone('UTC'), /setTimeZone needs timeScale: 'clock'/);
    assert.throws(() => timeline.setState({ timeZone: 'UTC' }), /setState timeZone needs timeScale: 'clock'/);
  });
});

describe('setTimeZone', () => {
  test('moves no event and keeps the view', () => {
    const timeline = clock();
    const before = { ...timeline.getState(), positions: positions(timeline) };
    timeline.setTimeZone('UTC');
    assert.equal(timeline.getTimeZone(), 'UTC');
    assert.deepEqual({ ...timeline.getState(), positions: positions(timeline) }, { ...before, timeZone: 'UTC' });
  });

  test('calls onTimeZoneChange once per change', () => {
    const timeline = clock();
    timeline.setTimeZone('UTC');
    timeline.setTimeZone('UTC'); // no change
    timeline.setTimeZone('local');
    assert.deepEqual(timeline.calls, ['UTC', 'local']);
  });

  test('throws for an unknown zone and changes nothing', () => {
    const timeline = clock();
    assert.throws(() => timeline.setTimeZone('Mars/Olympus_Mons'), /timeZone must be 'local', 'UTC' or an IANA time zone/);
    assert.equal(timeline.getTimeZone(), 'local');
    assert.deepEqual(timeline.calls, []);
  });

  test('labels the axis again in the new zone', () => {
    const timeline = clock();
    timeline.zoomTo('2026-11-04T00:00', '2026-11-05T00:00'); // the local day
    assert.deepEqual(axisLabels(timeline), ['4 Nov', '03:00', '06:00', '09:00', '12:00', '15:00', '18:00', '21:00', '5 Nov']);
    assert.equal(timeline.zoneEl.textContent, 'GMT+8');

    timeline.setTimeZone('UTC'); // the same view is 16:00 to 16:00 in UTC
    assert.deepEqual(axisLabels(timeline), ['18:00', '21:00', '4 Nov', '03:00', '06:00', '09:00', '12:00', '15:00']);
    assert.equal(timeline.zoneEl.textContent, 'UTC');
  });

  test('shows times in the new zone in tooltips and the story', () => {
    const timeline = clock();
    timeline.select('deploy');
    assert.equal(tooltip(timeline, 'Deploy'), 'Deploy · 4 Nov 2026, 09:00 – 4 Nov 2026, 09:30');
    assert.match(timeline.storyEl.innerHTML, /4 Nov 2026, 09:00 – 4 Nov 2026, 09:30/);

    timeline.setTimeZone('UTC');
    assert.equal(tooltip(timeline, 'Deploy'), 'Deploy · 4 Nov 2026, 01:00 – 4 Nov 2026, 01:30');
    assert.match(timeline.storyEl.innerHTML, /4 Nov 2026, 01:00 – 4 Nov 2026, 01:30/);
  });

  test('a date-only event shows its time once it is in another zone', () => {
    const timeline = clock();
    timeline.select('oncall');
    assert.equal(tooltip(timeline, 'On-call'), 'On-call · 4 Nov 2026 – 4 Nov 2026');

    // Hong Kong's 4 November runs from 16:00 UTC on the 3rd to 16:00 on the 4th.
    timeline.setTimeZone('UTC');
    assert.equal(tooltip(timeline, 'On-call'), 'On-call · 3 Nov 2026, 16:00 – 4 Nov 2026, 16:00');
    assert.match(timeline.storyEl.innerHTML, /3 Nov 2026, 16:00 – 4 Nov 2026, 16:00/);

    timeline.setTimeZone('local');
    assert.equal(tooltip(timeline, 'On-call'), 'On-call · 4 Nov 2026 – 4 Nov 2026');
  });

  test('a date-only end is measured to the midnight after it, in any zone', () => {
    const timeline = clock({
      events: [
        { id: 'days', title: 'Days', start: '2026-11-01', end: '2026-11-04' },
        { id: 'day', title: 'Day', start: '2026-11-04', end: '2026-11-04' },
        { id: 'rest', title: 'Rest', start: '2026-11-04T09:00', end: '2026-11-04' },
      ],
    });
    for (const id of ['days', 'day', 'rest']) timeline.select(id);
    const lasted = () => {
      dom.frame();
      return [...timeline.storyEl.innerHTML.matchAll(/ck-end-duration">([^<]*)</g)].map((m) => m[1]);
    };
    const expected = ['lasted 4 days', 'lasted 1 day', 'lasted 15 hours'];
    assert.deepEqual(lasted(), expected);
    timeline.setTimeZone('UTC');
    assert.deepEqual(lasted(), expected);
  });

  test('events added afterwards are read in the new zone', () => {
    const timeline = clock();
    timeline.setTimeZone('UTC');
    timeline.addEvents({ id: 'late', title: 'Late', start: '2026-11-04T09:00' });
    assert.equal(item(timeline, 'late').from, utc('2026-11-04T09:00Z'));
    // The one added in local time stays where it was.
    assert.equal(item(timeline, 'deploy').from, utc('2026-11-04T01:00Z'));
  });
});

describe('updateEvent after a zone switch', () => {
  test('keeps the dates the patch leaves alone', () => {
    const timeline = clock();
    const before = [span(timeline, 'deploy'), span(timeline, 'oncall')];
    timeline.setTimeZone('UTC');
    timeline.updateEvent('deploy', { title: 'Deploy api' });
    timeline.updateEvent('oncall', { description: 'All day' });
    assert.deepEqual([span(timeline, 'deploy'), span(timeline, 'oncall')], before);
    assert.equal(item(timeline, 'deploy').event.title, 'Deploy api');
  });

  test('reads the dates in the patch in the new zone', () => {
    const timeline = clock();
    timeline.setTimeZone('UTC');
    timeline.updateEvent('deploy', { end: '2026-11-04T10:00' });
    // The start was read in local time, the new end in UTC.
    assert.deepEqual(span(timeline, 'deploy'), [utc('2026-11-04T01:00Z'), utc('2026-11-04T10:00Z')]);
    timeline.updateEvent('oncall', { start: '2026-11-04' });
    assert.deepEqual(span(timeline, 'oncall'), [utc('2026-11-04T00:00Z'), utc('2026-11-04T16:00Z')]);
  });

  test('a date-only end on the day of a timed start is not before it', () => {
    const timeline = clock();
    timeline.setTimeZone('UTC');
    // Read in UTC, 4 Nov runs to midnight UTC, after 09:00 UTC.
    timeline.updateEvent('deploy', { start: '2026-11-04T09:00', end: '2026-11-04' });
    assert.deepEqual(span(timeline, 'deploy'), [utc('2026-11-04T09:00Z'), utc('2026-11-05T00:00Z')]);
    assert.throws(
      () => timeline.updateEvent('deploy', { end: '2026-11-03' }),
      /event "Deploy" ends \(2026-11-03\) before it starts \(2026-11-04T09:00\)/,
    );
  });

  test('removes an end, and still needs a start', () => {
    const timeline = clock();
    timeline.setTimeZone('UTC');
    timeline.updateEvent('deploy', { end: undefined });
    assert.deepEqual(span(timeline, 'deploy'), [utc('2026-11-04T01:00Z'), null]);
    assert.throws(() => timeline.updateEvent('deploy', { start: undefined }), /event "Deploy" has no start date/);
    assert.equal(item(timeline, 'deploy').from, utc('2026-11-04T01:00Z'));
  });
});

describe('the timeZones option', () => {
  test('shows no toggle when omitted', () => {
    const timeline = clock();
    assert.doesNotMatch(timeline.root.innerHTML, /data-action="time-zone"/);
    assert.equal(timeline.zoneToggleEl, null);
    timeline.setTimeZone('UTC'); // still works without the button
    assert.equal(timeline.getTimeZone(), 'UTC');
  });

  test('adds a toggle that shows the zone in use', () => {
    const timeline = clock({ timeZones: ['local', 'UTC'] });
    assert.match(timeline.root.innerHTML, /data-action="time-zone"/);
    assert.equal(timeline.zoneToggleEl.textContent, 'Local time');
    assert.equal(timeline.zoneToggleEl.getAttribute('aria-label'), 'Local time (time zone). Switch to UTC');
  });

  test('the toggle switches to the next zone and wraps around', () => {
    const timeline = clock({ timeZones: ['local', 'UTC'] });
    clickToggle(timeline);
    assert.equal(timeline.getTimeZone(), 'UTC');
    assert.equal(timeline.zoneToggleEl.textContent, 'UTC');
    assert.equal(timeline.zoneToggleEl.getAttribute('aria-label'), 'UTC (time zone). Switch to Local time');
    clickToggle(timeline);
    assert.equal(timeline.getTimeZone(), 'local');
    assert.equal(timeline.zoneToggleEl.textContent, 'Local time');
    assert.deepEqual(timeline.calls, ['UTC', 'local']);
  });

  test('the toggle follows setTimeZone and the timeZone option', () => {
    const timeline = clock({ timeZones: ['local', 'UTC'], timeZone: 'UTC' });
    assert.equal(timeline.zoneToggleEl.textContent, 'UTC');
    timeline.setTimeZone('local');
    assert.equal(timeline.zoneToggleEl.textContent, 'Local time');
    assert.equal(timeline.zoneToggleEl.getAttribute('aria-label'), 'Local time (time zone). Switch to UTC');
  });

  test('the toggle is translated, and uiText can replace its text', () => {
    const chinese = clock({ timeZones: ['local', 'UTC'], language: 'zh-Hant' });
    assert.equal(chinese.zoneToggleEl.textContent, '本地時間');
    assert.equal(chinese.zoneToggleEl.getAttribute('aria-label'), '時區：本地時間。切換至UTC');
    const custom = clock({ timeZones: ['local', 'UTC'], uiText: { localTime: 'Your time' } });
    assert.equal(custom.zoneToggleEl.textContent, 'Your time');
    assert.equal(custom.zoneToggleEl.getAttribute('aria-label'), 'Your time (time zone). Switch to UTC');
  });

  test('throws unless it lists two or more different zones', () => {
    for (const timeZones of ['UTC', [], ['UTC']]) {
      assert.throws(() => clock({ timeZones }), /timeZones must be an array of at least two time zones/);
    }
    assert.throws(() => clock({ timeZones: ['UTC', 'local', 'UTC'] }), /timeZones lists "UTC" more than once/);
    assert.throws(() => clock({ timeZones: ['local', 'Mars/Olympus_Mons'] }), /timeZone must be 'local', 'UTC' or an IANA time zone/);
  });
});

describe('setState with a time zone', () => {
  test('restores the zone', () => {
    const timeline = clock();
    timeline.setState({ timeZone: 'UTC' });
    assert.equal(timeline.getTimeZone(), 'UTC');
    assert.deepEqual(timeline.calls, ['UTC']);
  });

  test('reads string dates in the zone of the state', () => {
    const timeline = clock();
    timeline.setState({ timeZone: 'UTC', start: '2026-11-04', end: '2026-11-05' });
    assert.deepEqual([timeline.start, timeline.end], [utc('2026-11-04T00:00Z'), utc('2026-11-05T00:00Z')]);
    // Without a zone in the state, the zone in use reads them.
    timeline.setState({ start: '2026-11-04T06:00', end: '2026-11-04T18:00' });
    assert.deepEqual([timeline.start, timeline.end], [utc('2026-11-04T06:00Z'), utc('2026-11-04T18:00Z')]);
  });

  test('a getState() result puts everything back', () => {
    const timeline = clock();
    timeline.setTimeZone('UTC');
    timeline.zoomTo('2026-11-04T00:00', '2026-11-04T12:00');
    timeline.select('deploy');
    const saved = timeline.getState();

    const other = clock();
    other.setState(JSON.parse(JSON.stringify(saved)));
    assert.deepEqual(other.getState(), saved);
  });

  test('a state that throws changes nothing', () => {
    const timeline = clock();
    const before = timeline.getState();
    const bad = [
      [{ timeZone: 'UTC', start: 'nope', end: '2026-11-05' }, /setState start is invalid: cannot parse time "nope"/],
      [{ timeZone: 'UTC', start: '2026-11-05', end: '2026-11-04' }, /setState start \(2026-11-05\) must be before setState end \(2026-11-04\)/],
      [{ timeZone: 'Mars/Olympus_Mons', hidden: ['job'] }, /timeZone must be 'local', 'UTC' or an IANA time zone/],
      [{ timeZone: 'UTC', start: '2026-11-04', end: '2026-11-05', hidden: 'job' }, TypeError],
      [{ timeZone: 'UTC', selected: 5 }, TypeError],
    ];
    for (const [state, error] of bad) {
      assert.throws(() => timeline.setState(state), error);
      assert.deepEqual(timeline.getState(), before);
      assert.deepEqual(timeline.calls, []);
    }
  });
});

describe('errors for a bad range name the caller', () => {
  test('zoomTo', () => {
    const timeline = clock();
    assert.throws(() => timeline.zoomTo('nope', '2026-11-05'), /^Error: Chroniko: zoomTo start is invalid: cannot parse time "nope"$/);
    assert.throws(() => timeline.zoomTo('2026-11-04'), /^Error: Chroniko: zoomTo end is missing$/);
    assert.throws(
      () => timeline.zoomTo('2026-11-05', '2026-11-04'),
      /^Error: Chroniko: zoomTo start \(2026-11-05\) must be before zoomTo end \(2026-11-04\)$/,
    );
    assert.throws(
      () => timeline.setState({ start: new Date('2026-11-05T00:00Z'), end: new Date('2026-11-04T00:00Z') }),
      /^Error: Chroniko: setState start \(2026-11-05T00:00:00\.000Z\) must be before setState end \(2026-11-04T00:00:00\.000Z\)$/,
    );
  });

  test('the start and end options', () => {
    assert.throws(() => clock({ start: '2026-11-04', end: 'x' }), /^Error: Chroniko: the end option is invalid: cannot parse time "x"$/);
    assert.throws(
      () => new Chroniko(dom.container, { start: 1500, end: 1300 }),
      /^Error: Chroniko: the start option \(1500\) must be before the end option \(1300\)$/,
    );
  });
});

describe('the URL hash', () => {
  // The hash is written 250 ms after a change.
  const synced = (t, options) => {
    t.mock.timers.enable({ apis: ['setTimeout'] });
    return clock({ syncUrl: true, ...options });
  };
  const param = (key) => new RegExp(`[#&]${key}=([^&]*)`).exec(dom.location.hash)?.[1];

  test('loading the page does not write the hash', (t) => {
    synced(t);
    t.mock.timers.tick(1000);
    assert.equal(dom.location.hash, '');
  });

  test('stores the zone as ck-tz, local time included', (t) => {
    const timeline = synced(t);
    timeline.zoomTo('2026-11-04T00:00', '2026-11-05T00:00');
    t.mock.timers.tick(250);
    assert.equal(param('ck-tz'), 'local');
    timeline.setTimeZone('UTC');
    t.mock.timers.tick(250);
    assert.equal(param('ck-tz'), 'UTC');
    assert.equal(param('ck-view'), `${utc('2026-11-03T16:00Z')},${utc('2026-11-04T16:00Z')}`);
  });

  test('a link opens in the zone of its sender', (t) => {
    dom.location.hash = `#ck-view=${utc('2026-11-04T00:00Z')},${utc('2026-11-04T12:00Z')}&ck-tz=UTC&ck-sel=deploy`;
    const timeline = synced(t, { timeZones: ['local', 'UTC'] });
    assert.deepEqual(timeline.getState(), {
      start: utc('2026-11-04T00:00Z'),
      end: utc('2026-11-04T12:00Z'),
      selected: ['deploy'],
      hidden: [],
      timeZone: 'UTC',
      following: false,
    });
    assert.equal(timeline.zoneToggleEl.textContent, 'UTC');
    // Called during construction, like onSelectionChange.
    assert.deepEqual(timeline.calls, ['UTC']);
    // The events were added before the hash was read, in the page's own zone.
    assert.equal(item(timeline, 'deploy').from, utc('2026-11-04T01:00Z'));
  });

  test('a zone it does not know is ignored', (t) => {
    for (const tz of ['Mars%2FOlympus_Mons', 'utc', '%E0%A4%A']) {
      dom.location.hash = `#ck-tz=${tz}&ck-sel=deploy`;
      const timeline = synced(t, { timeZone: 'UTC' });
      assert.equal(timeline.getTimeZone(), 'UTC');
      assert.deepEqual(timeline.getState().selected, ['deploy']); // the rest still applies
      assert.deepEqual(timeline.calls, []);
      t.mock.timers.reset();
    }
  });

  test('a hash change on an open page switches the zone', (t) => {
    const timeline = synced(t);
    dom.location.hash = '#ck-tz=UTC';
    dom.window.fire('hashchange');
    assert.equal(timeline.getTimeZone(), 'UTC');
    assert.deepEqual(timeline.calls, ['UTC']);
    // A hash without ck-tz keeps the zone in use.
    dom.location.hash = '#ck-sel=deploy';
    dom.window.fire('hashchange');
    assert.equal(timeline.getTimeZone(), 'UTC');
  });

  test('the historical scale has no ck-tz', (t) => {
    t.mock.timers.enable({ apis: ['setTimeout'] });
    const timeline = new Chroniko(dom.container, { events: [{ title: 'A', start: 1300, end: 1500 }], syncUrl: true });
    timeline.zoomTo(1200, 1600);
    t.mock.timers.tick(250);
    assert.equal(param('ck-view'), '1200,1600');
    assert.equal(param('ck-tz'), undefined);
  });
});

// IANA zones through the class. The zone maths is covered in zone.test.js
// and clock-ticks.test.js; these check the wiring.
describe('IANA time zones', () => {
  const synced = (t, options) => {
    t.mock.timers.enable({ apis: ['setTimeout'] });
    return clock({ syncUrl: true, ...options });
  };
  const param = (key) => new RegExp(`[#&]${key}=([^&]*)`).exec(dom.location.hash)?.[1];

  test('the timeZone option reads offset-free strings in that zone', () => {
    const timeline = clock({ timeZone: 'Asia/Tokyo' });
    assert.equal(timeline.getTimeZone(), 'Asia/Tokyo');
    assert.equal(timeline.getState().timeZone, 'Asia/Tokyo');
    assert.deepEqual(span(timeline, 'deploy'), [utc('2026-11-04T00:00Z'), utc('2026-11-04T00:30Z')]);
    // A date-only range covers Tokyo's whole day.
    assert.deepEqual(span(timeline, 'oncall'), [utc('2026-11-03T15:00Z'), utc('2026-11-04T15:00Z')]);
    assert.deepEqual(timeline.calls, []);
  });

  test("names keep the developer's alias, with Intl's capitalisation", () => {
    assert.equal(clock({ timeZone: 'asia/tokyo' }).getTimeZone(), 'Asia/Tokyo');
    const timeline = clock({ timeZone: 'US/Eastern' });
    assert.equal(timeline.getTimeZone(), 'US/Eastern');
    timeline.setTimeZone('America/New_York'); // the same zone, by another name
    assert.equal(timeline.getTimeZone(), 'America/New_York');
    assert.deepEqual(timeline.calls, ['America/New_York']);
    // Names Intl reads as UTC are UTC.
    assert.equal(clock({ timeZone: 'Etc/UTC' }).getTimeZone(), 'UTC');
  });

  test('setTimeZone relabels the axis, tooltips and story, and names the offset', () => {
    const timeline = clock();
    timeline.select('deploy');
    timeline.setTimeZone('America/New_York');
    assert.deepEqual(timeline.calls, ['America/New_York']);
    assert.equal(tooltip(timeline, 'Deploy'), 'Deploy · 3 Nov 2026, 20:00 – 3 Nov 2026, 20:30');
    assert.match(timeline.storyEl.innerHTML, /3 Nov 2026, 20:00 – 3 Nov 2026, 20:30/);

    timeline.zoomTo(utc('2026-11-04T05:00Z'), utc('2026-11-05T05:00Z')); // New York's 4 November
    assert.deepEqual(axisLabels(timeline), ['4 Nov', '03:00', '06:00', '09:00', '12:00', '15:00', '18:00', '21:00', '5 Nov']);
    assert.equal(timeline.zoneEl.textContent, 'GMT-5');
    // A view across the night clocks go back names both offsets.
    timeline.zoomTo(utc('2026-10-31T04:00Z'), utc('2026-11-02T05:00Z'));
    dom.frame();
    assert.equal(timeline.zoneEl.textContent, 'GMT-4 – GMT-5');
  });

  test('setState takes an IANA zone, and a getState() result puts it back', () => {
    const timeline = clock();
    timeline.setState({ timeZone: 'Asia/Kolkata', start: '2026-11-04', end: '2026-11-05' });
    assert.equal(timeline.getTimeZone(), 'Asia/Kolkata');
    // The view's strings are read in the zone of the state.
    assert.deepEqual([timeline.getState().start, timeline.getState().end], [utc('2026-11-03T18:30Z'), utc('2026-11-04T18:30Z')]);
    const saved = timeline.getState();
    timeline.setTimeZone('UTC');
    timeline.setState(saved);
    assert.deepEqual(timeline.getState(), saved);
  });

  test('timeZones throws for two names of the same zone', () => {
    assert.throws(
      () => clock({ timeZones: ['local', 'US/Eastern', 'America/New_York'] }),
      /timeZones lists "US\/Eastern" and "America\/New_York", which are the same time zone/,
    );
    assert.throws(() => clock({ timeZones: ['Asia/Tokyo', 'asia/tokyo'] }), /timeZones lists "Asia\/Tokyo" more than once/);
    assert.throws(() => clock({ timeZones: ['UTC', 'Etc/UTC'] }), /timeZones lists "UTC" more than once/);
    // The local zone isn't an alias of the machine's IANA zone: it follows the viewer.
    assert.doesNotThrow(() => clock({ timeZones: ['local', 'Asia/Hong_Kong'] }));
  });

  test('the toggle treats an alias of a listed zone as that zone', () => {
    const timeline = clock({ timeZone: 'UTC', timeZones: ['UTC', 'America/New_York'] });
    clickToggle(timeline);
    assert.equal(timeline.getTimeZone(), 'America/New_York');
    timeline.setTimeZone('US/Eastern');
    clickToggle(timeline);
    assert.equal(timeline.getTimeZone(), 'UTC');
    // A zone that isn't listed goes to the first.
    timeline.setTimeZone('Asia/Tokyo');
    clickToggle(timeline);
    assert.equal(timeline.getTimeZone(), 'UTC');
  });

  test('ck-tz keeps the "/" readable and escapes the rest', (t) => {
    const timeline = synced(t);
    timeline.setTimeZone('Asia/Tokyo');
    t.mock.timers.tick(250);
    assert.equal(param('ck-tz'), 'Asia/Tokyo');
    timeline.setTimeZone('Etc/GMT+9');
    t.mock.timers.tick(250);
    assert.equal(param('ck-tz'), 'Etc/GMT%2B9');
  });

  test('a link opens in its IANA zone, with or without an escaped "/"', (t) => {
    for (const [tz, name] of [['Asia/Tokyo', 'Asia/Tokyo'], ['Asia%2FTokyo', 'Asia/Tokyo'], ['US%2FEastern', 'US/Eastern'], ['Etc/GMT%2B9', 'Etc/GMT+9']]) {
      dom.location.hash = `#ck-tz=${tz}`;
      const timeline = synced(t);
      assert.equal(timeline.getTimeZone(), name);
      assert.deepEqual(timeline.calls, [name]);
      t.mock.timers.reset();
    }
  });
});

// Three or more zones give a <select>. The fake DOM keeps its options as
// markup in innerHTML; changing the zone sets value and fires "change".
describe('the time zone menu', () => {
  const options = (timeline) => [...timeline.zoneToggleEl.innerHTML.matchAll(/<option value="([^"]*)"( selected)?>([^<]*)<\/option>/g)].map((m) => [m[1], m[3], Boolean(m[2])]);
  const choose = (timeline, name) => {
    timeline.zoneToggleEl.value = name;
    timeline.zoneToggleEl.fire('change');
  };
  // Offsets are the ones now; pin now for zones with DST.
  const at = (t, iso) => t.mock.timers.enable({ apis: ['Date'], now: utc(iso) });

  test('replaces the toggle, names IANA zones with their offset, and marks the zone in use', () => {
    const timeline = clock({ timeZones: ['local', 'UTC', 'Asia/Tokyo'] });
    assert.doesNotMatch(timeline.root.innerHTML, /data-action="time-zone"/);
    assert.match(timeline.root.innerHTML, /<select class="ck-zone-toggle ck-zone-select" aria-label="Time zone">/);
    assert.deepEqual(options(timeline), [
      ['local', 'Local time', true],
      ['UTC', 'UTC', false],
      ['Asia/Tokyo', 'Japan Standard Time (GMT+9)', false],
    ]);
    assert.equal(timeline.zoneToggleEl.value, 'local');
  });

  test('choosing a zone switches to it', () => {
    const timeline = clock({ timeZones: ['local', 'UTC', 'Asia/Tokyo'] });
    choose(timeline, 'Asia/Tokyo');
    assert.equal(timeline.getTimeZone(), 'Asia/Tokyo');
    assert.deepEqual(timeline.calls, ['Asia/Tokyo']);
    assert.deepEqual(options(timeline).map(([name, , selected]) => [name, selected]), [['local', false], ['UTC', false], ['Asia/Tokyo', true]]);
    assert.equal(timeline.zoneToggleEl.value, 'Asia/Tokyo');
  });

  test('a zone in use that is not listed gets an option of its own while in use', () => {
    const timeline = clock({ timeZones: ['local', 'UTC', 'Asia/Tokyo'] });
    timeline.setTimeZone('Asia/Kolkata');
    assert.deepEqual(options(timeline).at(-1), ['Asia/Kolkata', 'India Standard Time (GMT+5:30)', true]);
    choose(timeline, 'UTC');
    assert.deepEqual(options(timeline).map(([name]) => name), ['local', 'UTC', 'Asia/Tokyo']);
  });

  test('an alias of a listed zone selects that zone', (t) => {
    at(t, '2026-01-15T12:00:00Z');
    const timeline = clock({ timeZones: ['local', 'UTC', 'America/New_York'] });
    timeline.setTimeZone('US/Eastern');
    assert.deepEqual(options(timeline).map(([name, , selected]) => [name, selected]), [['local', false], ['UTC', false], ['America/New_York', true]]);
    assert.equal(timeline.zoneToggleEl.value, 'America/New_York');
  });

  test('zones with the same name also get their place', () => {
    const timeline = clock({ timeZone: 'America/New_York', timeZones: ['America/New_York', 'America/Toronto', 'Etc/GMT+9'] });
    assert.deepEqual(options(timeline).map(([, text]) => text), ['Eastern Time, New York (GMT-5)', 'Eastern Time, Toronto (GMT-5)', 'GMT-9']);
  });

  // The events are in November (GMT-5 in New York); now is pinned in July
  // (GMT-4), so the two can't be confused.
  test('offsets are the ones in the middle of the view, not now', (t) => {
    at(t, '2026-07-15T12:00:00Z');
    const timeline = clock({ timeZones: ['local', 'America/New_York', 'America/Chicago'] });
    assert.deepEqual(options(timeline).map(([, text]) => text), ['Local time', 'Eastern Time (GMT-5)', 'Central Time (GMT-6)']);
  });

  test('offsets for a past period match the axis', () => {
    const timeline = clock({ timeZone: 'America/New_York', timeZones: ['America/New_York', 'America/Chicago', 'UTC'] });
    timeline.zoomTo(utc('1969-07-20T12:00Z'), utc('1969-07-21T12:00Z')); // Apollo 11
    dom.frame();
    assert.equal(timeline.zoneEl.textContent, 'GMT-4');
    assert.deepEqual(options(timeline).map(([, text]) => text), ['Eastern Time (GMT-4)', 'Central Time (GMT-5)', 'UTC']);
  });

  test('offsets change when the middle of the view crosses a DST change, and only then', () => {
    const timeline = clock({ timeZone: 'America/New_York', timeZones: ['America/New_York', 'America/Chicago', 'UTC'] });
    // New York's clocks go back at 06:00Z on 1 November 2026.
    timeline.zoomTo(utc('2026-10-31T18:00Z'), utc('2026-11-01T02:00Z'));
    dom.frame();
    assert.deepEqual(options(timeline).map(([, text]) => text), ['Eastern Time (GMT-4)', 'Central Time (GMT-5)', 'UTC']);
    // Panning without crossing it doesn't rewrite the menu, which would
    // close it if open.
    const menu = timeline.zoneToggleEl.innerHTML;
    timeline.zoneToggleEl.innerHTML = 'untouched';
    timeline.zoomTo(utc('2026-10-31T20:00Z'), utc('2026-11-01T04:00Z'));
    dom.frame();
    assert.equal(timeline.zoneToggleEl.innerHTML, 'untouched');
    timeline.zoneToggleEl.innerHTML = menu;
    // The middle at 08:00Z is past New York's change, and Chicago's at 07:00Z.
    timeline.zoomTo(utc('2026-11-01T04:00Z'), utc('2026-11-01T12:00Z'));
    dom.frame();
    assert.deepEqual(options(timeline).map(([, text]) => text), ['Eastern Time (GMT-5)', 'Central Time (GMT-6)', 'UTC']);
    assert.equal(timeline.zoneToggleEl.value, 'America/New_York');
  });

  test('is translated, and uiText can replace its label', () => {
    const japanese = clock({ timeZones: ['local', 'UTC', 'Asia/Tokyo'], language: 'ja' });
    assert.match(japanese.root.innerHTML, /aria-label="タイムゾーン"/);
    assert.deepEqual(options(japanese).map(([, text]) => text), ['現地時間', 'UTC', '日本標準時 (GMT+9)']);
    const custom = clock({ timeZones: ['local', 'UTC', 'Asia/Tokyo'], uiText: { timeZone: 'Show times in' } });
    assert.match(custom.root.innerHTML, /aria-label="Show times in"/);
  });

  test('the two-zone toggle names IANA zones the same way', () => {
    const timeline = clock({ timeZones: ['local', 'Asia/Tokyo'] });
    assert.equal(timeline.zoneToggleEl.getAttribute('aria-label'), 'Local time (time zone). Switch to Japan Standard Time (GMT+9)');
    clickToggle(timeline);
    assert.equal(timeline.zoneToggleEl.textContent, 'Japan Standard Time (GMT+9)');
  });

  test('the two-zone toggle takes its offsets from the view too', () => {
    const timeline = clock({ timeZones: ['local', 'America/New_York'] });
    assert.equal(timeline.zoneToggleEl.getAttribute('aria-label'), 'Local time (time zone). Switch to Eastern Time (GMT-5)');
    timeline.zoomTo(utc('1969-07-20T12:00Z'), utc('1969-07-21T12:00Z'));
    dom.frame();
    assert.equal(timeline.zoneToggleEl.getAttribute('aria-label'), 'Local time (time zone). Switch to Eastern Time (GMT-4)');
  });
});

// timeZoneLabels names zones in the toolbar control the app's way. The events
// are in November, so New York and Toronto are on GMT-5 in the view.
describe('the timeZoneLabels option', () => {
  const options = (timeline) => [...timeline.zoneToggleEl.innerHTML.matchAll(/<option value="([^"]*)"( selected)?>([^<]*)<\/option>/g)].map((m) => [m[1], m[3]]);

  test('replaces the name in the menu, keeping an IANA zone offset', () => {
    const timeline = clock({
      timeZones: ['local', 'UTC', 'Asia/Tokyo', 'America/New_York'],
      timeZoneLabels: { local: 'Office', UTC: 'Server time', 'Asia/Tokyo': 'Venue time' },
    });
    assert.deepEqual(options(timeline), [
      ['local', 'Office'],
      ['UTC', 'Server time'],
      ['Asia/Tokyo', 'Venue time (GMT+9)'],
      ['America/New_York', 'Eastern Time (GMT-5)'],
    ]);
  });

  test('labels a zone named by an alias, either way round', () => {
    const byAlias = clock({ timeZones: ['local', 'UTC', 'America/New_York'], timeZoneLabels: { 'US/Eastern': 'HQ' } });
    assert.deepEqual(options(byAlias).at(-1), ['America/New_York', 'HQ (GMT-5)']);
    const ofAlias = clock({ timeZones: ['local', 'UTC', 'US/Eastern'], timeZoneLabels: { 'America/New_York': 'HQ' } });
    assert.deepEqual(options(ofAlias).at(-1), ['US/Eastern', 'HQ (GMT-5)']);
  });

  test('a labelled zone is shown as labelled, and others with its name get no place', () => {
    const timeline = clock({
      timeZone: 'America/New_York',
      timeZones: ['America/New_York', 'America/Toronto', 'UTC'],
      timeZoneLabels: { 'America/Toronto': 'Branch' },
    });
    assert.deepEqual(options(timeline).map(([, text]) => text), ['Eastern Time (GMT-5)', 'Branch (GMT-5)', 'UTC']);
  });

  test('the offset follows the view, and the axis keeps showing only the offset', () => {
    const timeline = clock({
      timeZone: 'America/New_York',
      timeZones: ['America/New_York', 'America/Chicago', 'UTC'],
      timeZoneLabels: { 'America/New_York': 'HQ' },
    });
    timeline.zoomTo(utc('1969-07-20T12:00Z'), utc('1969-07-21T12:00Z'));
    dom.frame();
    assert.equal(timeline.zoneEl.textContent, 'GMT-4');
    assert.deepEqual(options(timeline)[0], ['America/New_York', 'HQ (GMT-4)']);
  });

  test('labels the two-zone toggle and its accessible label', () => {
    const timeline = clock({ timeZones: ['local', 'Asia/Tokyo'], timeZoneLabels: { local: 'Office', 'Asia/Tokyo': 'Venue time' } });
    assert.equal(timeline.zoneToggleEl.textContent, 'Office');
    assert.equal(timeline.zoneToggleEl.getAttribute('aria-label'), 'Office (time zone). Switch to Venue time (GMT+9)');
    clickToggle(timeline);
    assert.equal(timeline.zoneToggleEl.textContent, 'Venue time (GMT+9)');
  });

  test('labels a zone in use that is not listed, and wins over uiText.localTime', () => {
    const timeline = clock({
      timeZones: ['local', 'UTC', 'Asia/Tokyo'],
      timeZoneLabels: { 'Asia/Kolkata': 'Studio', local: 'Office' },
      uiText: { localTime: 'Your time' },
    });
    assert.equal(options(timeline)[0][1], 'Office');
    timeline.setTimeZone('Asia/Kolkata');
    assert.deepEqual(options(timeline).at(-1), ['Asia/Kolkata', 'Studio (GMT+5:30)']);
  });

  test('without a timeZones control, changes nothing', () => {
    const timeline = clock({ timeZone: 'Asia/Tokyo', timeZoneLabels: { 'Asia/Tokyo': 'Venue time' } });
    assert.equal(timeline.zoneToggleEl, null);
    dom.frame();
    assert.equal(timeline.zoneEl.textContent, 'GMT+9');
  });

  test('throws for a bad option', () => {
    assert.throws(() => new Chroniko(dom.container, { timeZoneLabels: { UTC: 'Server' } }), {
      message: "Chroniko: timeZoneLabels needs timeScale: 'clock'; historical dates have no time of day",
    });
    for (const bad of [['UTC'], 'UTC']) {
      assert.throws(() => clock({ timeZoneLabels: bad }), /timeZoneLabels must be an object of time zone → label/);
    }
    assert.throws(() => clock({ timeZoneLabels: { UTC: '' } }), {
      message: 'Chroniko: timeZoneLabels has an empty or non-string label for "UTC": ""',
    });
    assert.throws(() => clock({ timeZoneLabels: { UTC: 7 } }), /non-string label for "UTC": 7/);
    assert.throws(() => clock({ timeZoneLabels: { 'Mars/Olympus': 'Base' } }), {
      message: `Chroniko: timeZoneLabels has "Mars/Olympus", which isn't 'local', 'UTC' or an IANA time zone such as 'Asia/Tokyo'`,
    });
    assert.throws(() => clock({ timeZoneLabels: { 'US/Eastern': 'HQ', 'America/New_York': 'Office' } }), {
      message: 'Chroniko: timeZoneLabels has "US/Eastern" and "America/New_York", which are the same time zone',
    });
    assert.throws(() => clock({ timeZoneLabels: { UTC: 'Server', 'Etc/UTC': 'Logs' } }), /has "UTC" and "Etc\/UTC", which are the same/);
  });
});
