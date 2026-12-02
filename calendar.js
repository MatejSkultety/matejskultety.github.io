export const DAYS = Array.from({ length: 24 }, (_, index) => index + 1);
export const FIRST_DAY = 20261201;
export const LAST_DAY = 20261224;
export const STORAGE_KEY = "adventna-dedinka-2026";
export const TREE_SLOT = 12;

const year = 2026;
const version = 2;
const firstDoor = { openedAt: "2026-11-30T23:00:00.000Z", late: false, completed: true };
const extraTypes = ["fact", "quote", "reflection"];
const dateFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Europe/Bratislava",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

export function calendarDate(instant) {
  const parts = Object.fromEntries(dateFormatter.formatToParts(instant).map(({ type, value }) => [type, value]));
  return Number(parts.year + parts.month + parts.day);
}

export function nextMidnight(instant) {
  const today = calendarDate(instant);
  let low = instant;
  let high = instant + 27 * 60 * 60 * 1000;
  while (high - low > 1) {
    const midpoint = Math.floor((low + high) / 2);
    if (calendarDate(midpoint) === today) low = midpoint;
    else high = midpoint;
  }
  return high;
}

function randomSequence(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) >>> 0;
    let value = Math.imul(seed ^ (seed >>> 15), seed | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle(items, random) {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index--) {
    const swap = Math.floor(random() * (index + 1));
    [result[index], result[swap]] = [result[swap], result[index]];
  }
  return result;
}

function arrangeDoors(seed) {
  const layout = shuffle(DAYS.slice(0, -1), randomSequence(seed ^ 0x61cb756d));
  layout.splice(TREE_SLOT, 0, 24);
  return layout;
}

function hasText(value) {
  return typeof value === "string" && value.trim().length > 0;
}

function validId(value) {
  return typeof value === "string" && /^[a-z0-9][a-z0-9-]*$/.test(value);
}

function validChallenge(entry) {
  return validId(entry?.id) && hasText(entry.category) && hasText(entry.title) &&
    hasText(entry.challenge) && hasText(entry.extra?.text) && extraTypes.includes(entry.extra.type);
}

export function readChallenges(data) {
  const first = data?.fixed?.[1];
  const last = data?.fixed?.[24];
  const validFixed = validChallenge(first) && validChallenge(last) && first.id !== last.id;
  const byId = new Map();
  for (const entry of [first, last]) {
    if (validChallenge(entry) && !byId.has(entry.id)) byId.set(entry.id, entry);
  }
  const pool = [];
  for (const entry of Array.isArray(data?.pool) ? data.pool : []) {
    if (!validChallenge(entry) || byId.has(entry.id) || entry.id === first?.id || entry.id === last?.id) continue;
    byId.set(entry.id, entry);
    pool.push(entry.id);
  }
  return { byId, pool, fixedIds: validFixed ? [first.id, last.id] : null };
}

export function createCalendar(catalog, seed) {
  if (!catalog.fixedIds || catalog.pool.length <= 22) {
    throw new Error("Nedostatok platných výziev v kalendári.");
  }
  const pool = shuffle(catalog.pool, randomSequence(seed));
  return {
    version,
    year,
    seed,
    assignments: [catalog.fixedIds[0], ...pool.slice(0, 22), catalog.fixedIds[1]],
    layout: arrangeDoors(seed),
    progress: { 1: { ...firstDoor } },
    sound: true,
    celebrationShown: false,
  };
}

export function readCalendar(raw, fallbackSeed) {
  if (raw === null) return { state: null };
  let stored;
  try {
    stored = JSON.parse(raw);
  } catch {
    return { state: null, recovered: true };
  }
  if (stored?.version > version) return { state: null, unsupported: true };
  const migrated = stored?.version === 1;
  if ((!migrated && stored?.version !== version) || stored.year !== year) {
    return { state: null, recovered: true };
  }

  const validSeed = Number.isInteger(stored.seed) && stored.seed >= 0 && stored.seed <= 0xffffffff;
  const seed = validSeed ? stored.seed : fallbackSeed();
  const validLayout = Array.isArray(stored.layout) && stored.layout.length === DAYS.length &&
    DAYS.every(day => stored.layout.includes(day)) && stored.layout[TREE_SLOT] === 24;
  const savedAssignments = Array.isArray(stored.assignments) ? stored.assignments : [];
  let recovered = !validSeed || !validLayout || savedAssignments.length !== DAYS.length;
  const assigned = new Set();
  const assignments = DAYS.map(day => {
    const id = savedAssignments[day - 1];
    if (validId(id) && !assigned.has(id)) {
      assigned.add(id);
      return id;
    }
    if (id !== null) recovered = true;
    return null;
  });
  const progress = {};
  for (const day of DAYS) {
    const entry = stored.progress?.[day];
    if (entry == null) continue;
    const instant = typeof entry.openedAt === "string" ? Date.parse(entry.openedAt) : NaN;
    if (!Number.isFinite(instant)) {
      recovered = true;
      continue;
    }
    progress[day] = {
      openedAt: entry.openedAt,
      late: entry.late === true || calendarDate(instant) > FIRST_DAY + day - 1,
      completed: entry.completed === true,
    };
  }
  if (!assigned.size && !Object.keys(progress).length) return { state: null, recovered: true };
  if (migrated || !progress[1]) {
    const previous = progress[1];
    progress[1] = {
      ...firstDoor,
      openedAt: previous && !previous.late ? previous.openedAt : firstDoor.openedAt,
    };
    if (!migrated) recovered = true;
  }
  return {
    state: {
      version,
      year,
      seed,
      assignments,
      layout: validLayout ? stored.layout : arrangeDoors(seed),
      progress,
      sound: stored.sound !== false,
      celebrationShown: stored.celebrationShown === true,
    },
    migrated,
    recovered,
  };
}

export function doorStatus(state, day, today) {
  const assignedDate = FIRST_DAY + day - 1;
  const locked = today < assignedDate;
  const progress = locked ? undefined : state.progress[day];
  return {
    locked,
    today: today === assignedDate,
    opened: Boolean(progress),
    late: progress ? progress.late : today > assignedDate,
    completed: progress?.completed === true,
  };
}

export function openDoor(state, day, instant) {
  if (!DAYS.includes(day)) return false;
  const today = calendarDate(instant);
  const status = doorStatus(state, day, today);
  if (status.locked || status.opened) return false;
  state.progress[day] = { openedAt: new Date(instant).toISOString(), late: status.late, completed: false };
  return true;
}

export function setCompleted(state, day, completed) {
  if (!state.progress[day] || state.progress[day].completed === completed) return false;
  state.progress[day].completed = completed;
  return true;
}

export function completedCount(state) {
  return DAYS.filter(day => state.progress[day]?.completed).length;
}

export function canCelebrate(state, today) {
  return today >= LAST_DAY && !state.celebrationShown && completedCount(state) === DAYS.length;
}
