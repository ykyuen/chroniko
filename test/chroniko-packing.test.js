// Lane packing of events that arrive late, on the Chroniko class: addEvents
// with an event that starts before the last one repacks only the events from
// its start on (_repackFrom), not every event, and must give exactly the
// lanes a full _layout() gives. Runs on the stand-in browser (see
// support/fake-dom.js), whose labels are 7 px a character.

import { describe, test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { Chroniko } from '../src/chroniko.js';
import { installDom } from './support/fake-dom.js';

const NOW = Date.parse('2026-12-23T10:00:00Z');
const SECOND = 1000;

let dom;
beforeEach(() => {
  dom = installDom();
});

// A small seeded random number generator, so a failing sequence can be rerun.
function random(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// A clock timeline showing a minute, laid out by a first frame. Its running
// events' timer stops when the test ends, even if an assertion fails.
function clock(t, options = {}) {
  const timeline = new Chroniko(dom.container, { timeScale: 'clock', start: NOW, end: NOW + 60 * SECOND, ...options });
  t.after(() => timeline.destroy());
  dom.frame();
  return timeline;
}

const lanesOf = (timeline) => timeline.items.map((it) => [it.id, it.lane]);

// The lanes as they are, and as a full _layout() at the same scale packs them.
function compareWithLayout(timeline, what) {
  const incremental = { lanes: lanesOf(timeline), count: timeline._laneCount, ends: [...timeline._laneEnds] };
  timeline._layout(timeline._layoutScale);
  const full = { lanes: lanesOf(timeline), count: timeline._laneCount, ends: [...timeline._laneEnds] };
  assert.deepEqual(incremental, full, what);
}

// No two events in a lane take the same space.
function assertNoOverlap(timeline, what) {
  const scale = timeline._layoutScale;
  const byLane = new Map();
  for (const it of timeline.items) {
    if (it.lane < 0) continue;
    if (!byLane.has(it.lane)) byLane.set(it.lane, []);
    byLane.get(it.lane).push(it);
  }
  for (const [lane, items] of byLane) {
    items.sort((a, b) => a.from - b.from);
    for (let i = 1; i < items.length; i++) {
      const prev = items[i - 1];
      const left = timeline._packedLeft(items[i], scale);
      assert.ok(
        timeline._packedRight(prev, scale) <= left,
        `${what}: ${prev.id} and ${items[i].id} overlap in lane ${lane}`,
      );
    }
  }
}

// A random event: mostly points, some ranges and running events, starts on a
// coarse grid so some are equal, titles of different lengths, and a
// category that may be hidden.
function eventAt(rand, i, start) {
  const kind = rand();
  const event = {
    id: `e${i}`,
    title: 'x'.repeat(1 + Math.floor(rand() * 12)),
    start,
    category: ['deploy', 'job', 'alert'][Math.floor(rand() * 3)],
  };
  if (kind < 0.25) event.end = start + Math.floor(rand() * 8) * 250;
  else if (kind < 0.3) event.running = true;
  return event;
}

describe('late arrivals', () => {
  test('give the same lanes as a full layout, in random sequences', (t) => {
    for (let seed = 1; seed <= 30; seed++) {
      const rand = random(seed);
      const timeline = clock(t, seed % 3 === 0 ? { events: [] } : {});
      if (seed % 5 === 0) timeline.setState({ hidden: ['alert'] });
      dom.frame();
      let latest = NOW;
      let i = 0;
      for (let step = 0; step < 40; step++) {
        const batch = [];
        for (let n = 1 + Math.floor(rand() * 3); n > 0; n--) {
          latest += Math.floor(rand() * 4) * 250;
          // One in three is late, by up to 10 s.
          const start = rand() < 0.33 ? latest - Math.floor(rand() * 40) * 250 : latest;
          batch.push(eventAt(rand, i++, start));
        }
        timeline.addEvents(batch.length === 1 ? batch[0] : batch);
        assertNoOverlap(timeline, `seed ${seed}, step ${step}`);
        compareWithLayout(timeline, `seed ${seed}, step ${step}`);
      }
    }
  });

  test('repack only the events from the late start on, without a full layout', (t) => {
    const timeline = clock(t);
    const events = [];
    for (let i = 0; i < 200; i++) events.push({ id: `e${i}`, title: 'Event', start: NOW + i * 250 });
    timeline.addEvents(events);
    let layouts = 0;
    const packed = [];
    const layout = timeline._layout;
    const pack = timeline._pack;
    timeline._layout = function (scale) {
      layouts++;
      return layout.call(this, scale);
    };
    timeline._pack = function (items) {
      packed.push(items.map((it) => it.id));
      return pack.call(this, items);
    };

    // Starts with e196, so e196 to e199 are packed again after it.
    timeline.addEvents({ id: 'late', title: 'Late', start: NOW + 196 * 250 });
    dom.frame();
    assert.equal(layouts, 0);
    assert.deepEqual(packed, [['e196', 'late', 'e197', 'e198', 'e199']]);
    timeline._layout = layout;
    timeline._pack = pack;
    compareWithLayout(timeline, 'after one late event');
  });

  test('can move a later event to another lane, as a full layout would', (t) => {
    // At 1 px a ms, a point at s with an n-letter title takes s - 5 to
    // s + 23 + 7n: a takes -5 to 30, and c, from 35, fits after it in lane 0.
    // b, late, starts at 31, so it takes lane 0 after a, and c moves down.
    const timeline = clock(t, { start: 0, end: 1000, maxSpan: 10_000, timeZone: 'UTC' });
    timeline.addEvents([
      { id: 'a', title: 'A', start: 0 },
      { id: 'c', title: 'C', start: 40 },
    ]);
    assert.deepEqual(lanesOf(timeline), [['a', 0], ['c', 0]]);
    timeline.addEvents({ id: 'b', title: 'B', start: 36 });
    assert.deepEqual(lanesOf(timeline), [['a', 0], ['b', 0], ['c', 1]]);
    compareWithLayout(timeline, 'after moving');
  });

  test('drop the lanes the rewound events had opened', (t) => {
    const timeline = clock(t, { start: 0, end: 1000, maxSpan: 10_000, timeZone: 'UTC' });
    // Three events at once take three lanes; a late one before them all,
    // short enough to end before them, lets them keep theirs.
    timeline.addEvents([0, 1, 2].map((i) => ({ id: `e${i}`, title: 'Event', start: 500 })));
    assert.equal(timeline._laneCount, 3);
    timeline.addEvents({ id: 'late', title: 'L', start: 100 });
    assert.equal(timeline._laneCount, 3);
    assert.deepEqual(Object.fromEntries(lanesOf(timeline)), { late: 0, e0: 0, e1: 1, e2: 2 });
    compareWithLayout(timeline, 'after a late event before them');
  });

  test('never overlap, with updates and retention mixed in', (t) => {
    for (let seed = 1; seed <= 10; seed++) {
      const rand = random(100 + seed);
      const timeline = clock(t, { maxEvents: 60 });
      let latest = NOW;
      let i = 0;
      for (let step = 0; step < 120; step++) {
        latest += Math.floor(rand() * 4) * 250;
        const late = rand() < 0.3;
        timeline.addEvents(eventAt(rand, i++, late ? latest - Math.floor(rand() * 20) * 250 : latest));
        // Close a running event, which keeps its lane, or shorten a title.
        const open = timeline.items.find((it) => it.running);
        if (open && rand() < 0.3) timeline.updateEvent(open.id, { running: false, end: open.from });
        const some = timeline.items[Math.floor(rand() * timeline.items.length)];
        if (rand() < 0.2) timeline.updateEvent(some.id, { title: 'x' });
        dom.frame();
        assertNoOverlap(timeline, `seed ${seed}, step ${step}`);
      }
    }
  });
});
