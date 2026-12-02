import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import {
  DAYS, FIRST_DAY, LAST_DAY, TREE_SLOT, calendarDate, nextMidnight, readChallenges,
  createCalendar, readCalendar, doorStatus, openDoor, setCompleted, completedCount, canCelebrate,
} from "../calendar.js";

const data = JSON.parse(await readFile(new URL("../challenges.json", import.meta.url), "utf8"));
const catalog = readChallenges(data);
const dec = day => Date.UTC(2026, 11, day, 12);
const make = () => createCalendar(catalog, 20261201);
const restore = state => readCalendar(JSON.stringify(state), () => 99).state;

test("dates and the next midnight follow Europe/Bratislava, including DST", () => {
  const decemberMidnight = Date.UTC(2026, 10, 30, 23);
  assert.equal(calendarDate(decemberMidnight - 1), 20261130);
  assert.equal(calendarDate(decemberMidnight), FIRST_DAY);
  assert.equal(nextMidnight(decemberMidnight - 1), decemberMidnight);
  assert.equal(nextMidnight(decemberMidnight), decemberMidnight + 86400000);
  const autumnMidnight = Date.UTC(2026, 9, 24, 22);
  assert.equal(nextMidnight(autumnMidnight), autumnMidnight + 25 * 60 * 60 * 1000);
});

test("every door is locked in November and only today's door unlocks on December 1", () => {
  const state = make();
  for (const day of DAYS) {
    assert.deepEqual(doorStatus(state, day, 20261130), {
      locked: true, today: false, opened: false, late: false, completed: false,
    });
    assert.equal(openDoor(state, day, Date.UTC(2026, 10, 30, 21)), false);
    assert.equal(doorStatus(state, day, FIRST_DAY).locked, day !== 1);
  }
  assert.equal(openDoor(state, 2, dec(1)), false);
});

test("the first door starts open, completed and on time even when the first visit is later", () => {
  const state = make();
  assert.equal(openDoor(state, 1, dec(1)), false);
  assert.deepEqual(doorStatus(state, 1, FIRST_DAY), {
    locked: false, today: true, opened: true, late: false, completed: true,
  });
  assert.deepEqual(doorStatus(restore(state), 1, FIRST_DAY + 1), {
    locked: false, today: false, opened: true, late: false, completed: true,
  });
  assert.equal(calendarDate(Date.parse(state.progress[1].openedAt)), FIRST_DAY);
  assert.equal(completedCount(state), 1);
});

test("existing calendars receive the first star once without losing other progress", () => {
  const saved = make();
  saved.version = 1;
  saved.sound = false;
  openDoor(saved, 2, dec(3));
  setCompleted(saved, 2, true);
  for (const [openedAt, late] of [[undefined, false], [dec(1), false], [dec(2), true]]) {
    if (openedAt) saved.progress[1] = { openedAt: new Date(openedAt).toISOString(), late, completed: false };
    else delete saved.progress[1];
    const updated = readCalendar(JSON.stringify(saved), () => 99);
    assert.equal(updated.migrated, true);
    assert.equal(updated.recovered, false);
    assert.equal(updated.state.version, 2);
    assert.equal(updated.state.seed, saved.seed);
    assert.equal(updated.state.sound, false);
    assert.deepEqual(updated.state.assignments, saved.assignments);
    assert.deepEqual(updated.state.layout, saved.layout);
    assert.deepEqual(updated.state.progress[2], saved.progress[2]);
    assert.deepEqual(updated.state.progress[1], {
      openedAt: openedAt && !late ? new Date(openedAt).toISOString() : "2026-11-30T23:00:00.000Z",
      late: false,
      completed: true,
    });
    assert.equal(setCompleted(updated.state, 1, false), true);
    assert.equal(restore(updated.state).progress[1].completed, false);
  }
});

test("opening once records the original timestamp and preserves on-time status", () => {
  let state = make();
  assert.equal(setCompleted(state, 2, true), false);
  assert.equal(openDoor(state, 2, dec(2)), true);
  assert.equal(state.progress[2].completed, false);
  state = restore(state);
  assert.equal(openDoor(state, 2, dec(3)), false);
  assert.equal(state.progress[2].openedAt, new Date(dec(2)).toISOString());
  assert.deepEqual(doorStatus(state, 2, FIRST_DAY + 2), {
    locked: false, today: false, opened: true, late: false, completed: false,
  });
  assert.equal(setCompleted(state, 2, true), true);
  assert.equal(setCompleted(state, 2, false), true);
  assert.equal(state.progress[2].openedAt, new Date(dec(2)).toISOString());
});

test("late doors stay distinguishable before opening, after completion and after reload", () => {
  let state = make();
  assert.deepEqual(doorStatus(state, 2, FIRST_DAY + 2), {
    locked: false, today: false, opened: false, late: true, completed: false,
  });
  assert.equal(openDoor(state, 2, dec(3)), true);
  assert.equal(setCompleted(state, 2, true), true);
  state = restore(state);
  assert.equal(state.progress[2].openedAt, new Date(dec(3)).toISOString());
  assert.equal(doorStatus(state, 2, LAST_DAY).late, true);
  assert.equal(doorStatus(state, 2, LAST_DAY).completed, true);
  assert.equal(setCompleted(state, 2, false), true);
  assert.equal(doorStatus(state, 2, LAST_DAY).late, true);
  assert.equal(doorStatus(state, 2, LAST_DAY).opened, true);
});

test("all dates remain accessible in January", () => {
  const state = make();
  const january = Date.UTC(2027, 0, 3, 12);
  for (const day of DAYS) {
    assert.equal(doorStatus(state, day, calendarDate(january)).locked, false);
    assert.equal(openDoor(state, day, january), day !== 1);
    assert.equal(setCompleted(state, day, true), day !== 1);
  }
  assert.equal(completedCount(state), 24);
});

test("the seed determines unique assignments and a stable visual shuffle", () => {
  assert.ok(catalog.pool.length > 22);
  const layouts = new Set();
  const assignments = new Set();
  for (let seed = 0; seed < 100; seed++) {
    const state = createCalendar(catalog, seed);
    assert.deepEqual(state, createCalendar(catalog, seed));
    assert.deepEqual(state, restore(state));
    assert.equal(new Set(state.assignments).size, DAYS.length);
    assert.equal(state.assignments[0], data.fixed[1].id);
    assert.equal(state.assignments[23], data.fixed[24].id);
    assert.ok(state.assignments.slice(1, -1).every(id => catalog.pool.includes(id)));
    assert.deepEqual([...state.layout].sort((a, b) => a - b), DAYS);
    assert.equal(state.layout[TREE_SLOT], 24);
    layouts.add(state.layout.join(","));
    assignments.add(state.assignments.join(","));
  }
  assert.equal(layouts.size, 100);
  assert.equal(assignments.size, 100);
});

test("duplicate or invalid catalog entries do not get assigned and removed text keeps its original ID", () => {
  const state = make();
  openDoor(state, 2, dec(4));
  setCompleted(state, 2, true);
  const id = state.assignments[1];
  const replacement = readChallenges({
    fixed: data.fixed,
    pool: [data.fixed[1], { id }, ...data.pool.filter(entry => entry.id !== id), data.pool[0]],
  });
  assert.equal(replacement.byId.has(id), false);
  assert.equal(replacement.pool.includes(data.fixed[1].id), false);
  assert.equal(new Set(replacement.pool).size, replacement.pool.length);
  assert.equal(restore(state).assignments[1], id);
  assert.equal(restore(state).progress[2].completed, true);
});

test("malformed fields are recovered without discarding other dates", () => {
  assert.deepEqual(readCalendar("{", () => 1), { state: null, recovered: true });
  assert.deepEqual(readCalendar('{"version":3}', () => 1), { state: null, unsupported: true });
  const state = make();
  const layout = state.layout;
  openDoor(state, 3, dec(3));
  setCompleted(state, 3, true);
  state.progress[2] = { openedAt: "invalid", completed: true };
  state.assignments[0] = 123;
  state.layout = [];
  const restored = readCalendar(JSON.stringify(state), () => 2);
  assert.equal(restored.recovered, true);
  assert.equal(restored.state.assignments[0], null);
  assert.deepEqual(restored.state.layout, layout);
  assert.equal(restored.state.progress[2], undefined);
  assert.equal(restored.state.progress[3].completed, true);
  state.assignments = null;
  const missingAssignments = readCalendar(JSON.stringify(state), () => 2);
  assert.ok(missingAssignments.state.assignments.every(id => id === null));
  assert.equal(missingAssignments.state.progress[3].completed, true);
});

test("every day can be the last completion and the finale triggers only once, on or after Christmas Eve", () => {
  for (const last of DAYS) {
    const state = make();
    const dayOfFinale = last % 2 ? LAST_DAY : 20270101;
    setCompleted(state, 1, false);
    for (const day of DAYS) {
      openDoor(state, day, Date.UTC(2027, 0, 1, 0));
      if (day !== last) setCompleted(state, day, true);
    }
    assert.equal(canCelebrate(state, dayOfFinale), false);
    setCompleted(state, last, true);
    assert.equal(canCelebrate(state, LAST_DAY - 1), false);
    assert.equal(canCelebrate(state, dayOfFinale), true);
    state.celebrationShown = true;
    assert.equal(canCelebrate(restore(state), dayOfFinale), false);
  }
});
