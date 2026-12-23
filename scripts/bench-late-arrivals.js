// Time addEvents and the frame after it for a live feed with late arrivals,
// on the stand-in browser the tests use (test/support/fake-dom.js). The same
// feed as the 0.9.1 browser check: 20 events a second with maxEvents 5,000,
// seen in a 5-minute view, a quarter of them bars of 1 to 30 s, and 1 in 10
// starting up to 2 s before the latest event. The fake DOM has no layout or
// paint, so this measures Chroniko's own work: packing, and working out what
// to write to the DOM. Compare a late feed with an in-order one, or one
// build of src/ with another:
//
//   node scripts/bench-late-arrivals.js [path/to/chroniko.js]

import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { installDom } from '../test/support/fake-dom.js';

const modulePath = resolve(process.argv[2] ?? new URL('../src/chroniko.js', import.meta.url).pathname);
const { Chroniko } = await import(pathToFileURL(modulePath).href);

const RATE = 20; // events a second
const KEPT = 5000;
const MEASURED = 60 * RATE; // a minute of the feed, after KEPT events
const BASE = Date.parse('2026-12-23T10:00:00Z');

// A seeded random number generator, so every run gets the same feed.
function random(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function run(lateShare) {
  const rand = random(42);
  const dom = installDom();
  const at = (i) => BASE + (i * 1000) / RATE;
  const timeline = new Chroniko(dom.container, {
    timeScale: 'clock',
    timeZone: 'UTC',
    maxEvents: KEPT,
    start: at(KEPT + MEASURED) - 5 * 60_000,
    end: at(KEPT + MEASURED),
  });
  const categories = ['deploy', 'job', 'error', 'alert'];
  const event = (i) => {
    const late = rand() < lateShare;
    const start = Math.round(at(i) - (late ? rand() * 2000 : 0));
    const e = { id: `e${i}`, title: `${categories[i % 4]} ${i}`, start, category: categories[i % 4] };
    if (!late && rand() < 0.25) e.end = start + Math.round(1000 + rand() * 29_000);
    return e;
  };
  for (let i = 0; i < KEPT; i++) timeline.addEvents(event(i));
  dom.frame();

  let layouts = 0;
  const layout = timeline._layout;
  timeline._layout = function (scale) {
    layouts++;
    return layout.call(this, scale);
  };
  const times = [];
  for (let i = KEPT; i < KEPT + MEASURED; i++) {
    const t0 = performance.now();
    timeline.addEvents(event(i));
    dom.frame();
    times.push(performance.now() - t0);
  }
  timeline.destroy();
  times.sort((a, b) => a - b);
  const pick = (q) => times[Math.min(times.length - 1, Math.floor(q * times.length))].toFixed(2);
  const total = times.reduce((sum, t) => sum + t, 0);
  return {
    feed: lateShare ? `${lateShare * 100} % late` : 'in order',
    'full layouts': layouts,
    'mean ms': (total / times.length).toFixed(2),
    'median ms': pick(0.5),
    'p95 ms': pick(0.95),
    'max ms': times.at(-1).toFixed(2),
    'over 16 ms': times.filter((t) => t > 16).length,
  };
}

console.log(modulePath);
// One run first, so both measured runs are with warm, optimised code.
run(0.1);
console.table([run(0), run(0.1)]);
