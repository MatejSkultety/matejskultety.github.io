import {
  FIRST_DAY, LAST_DAY, STORAGE_KEY, calendarDate, nextMidnight, readChallenges, createCalendar,
  readCalendar, doorStatus, openDoor, setCompleted, completedCount, canCelebrate,
} from "./calendar.js";

const $ = id => document.getElementById(id);
const doors = $("doors");
const village = $("village");
const letter = $("letter");
const finale = $("finale");
const completion = $("completed");
const motion = matchMedia("(prefers-reduced-motion: reduce)");

// Each position is x, y and size as a percentage of the scene width or height.
// The final pair places the number on a recognizable part of the object.
const plots = [
  // Ulička
  ["bells", "Zvončeky", [83, 20, 5.5], [76, 17, 18.5], [65, 68]],
  ["window", "Okno s okenicami", [8, 31, 10], [21, 28, 28], [59, 57]],
  ["streetlamp", "Pouličná lampa", [26, 40, 6], [36, 46, 26], [70, 61]],
  ["wreath", "Adventný veniec", [94, 29, 6.5], [81, 39, 22], [52, 59]],
  ["green-door", "Zelené dvere", [14, 51, 8], [78, 63, 30], [57, 57]],
  ["skates", "Korčule", [87, 43, 6.1], [16, 66, 19], [69, 75]],
  ["postbox", "Poštová schránka", [6.8, 64, 5.9], [30, 88, 24], [56, 61]],
  ["lantern", "Prenosný lampáš", [73, 42, 5.7], [74, 89, 19], [72, 76]],
  // Námestie
  ["stall", "Trhový stánok", [21, 68, 11.5], [24, 19, 34], [68, 68]],
  ["bakery", "Pekáreň", [95, 55, 8.3], [79, 20, 28], [65, 63]],
  ["chapel", "Kaplnka", [64, 30, 7.4], [82, 44, 23], [61, 66]],
  ["snowman", "Snehuliak", [91.7, 73, 6.8], [13, 42, 19], [58, 77]],
  ["tree", "Vianočný stromček", [36, 59, 16], [46, 63, 45], [53, 56]],
  ["gifts", "Darčeky", [44, 79, 7.2], [81, 66, 22], [46, 68]],
  ["horse", "Hojdací koník", [16, 86, 9.5], [22, 88, 25], [57, 67]],
  ["gingerbread", "Medovník", [29, 90, 6.2], [70, 89, 19], [49, 57]],
  // Pri potoku
  ["bridge", "Kamenný mostík", [51, 51, 11], [43, 24, 34], [55, 60]],
  ["well", "Studňa", [61, 65, 8.6], [78, 12, 23], [52, 58]],
  ["cart", "Vozík s čečinou", [85, 86, 10.1], [18, 46, 26], [63, 62]],
  ["chalet", "Drevená chalúpka", [77, 64, 9.5], [80, 53, 33], [62, 70]],
  ["train", "Vláčik", [56, 87, 10.2], [32, 66, 29], [71, 66]],
  ["garland", "Čečinová girlanda", [5.9, 91, 8.9], [46, 47, 24], [52, 62]],
  ["ornament", "Mosadzná hviezda", [8, 76, 5.2], [15, 84, 20], [50, 56]],
  ["sleigh", "Sane", [70, 82, 10.1], [69, 82, 29], [52, 61]],
];
const extraLabels = { fact: "Zaujímavosť", quote: "Citát", reflection: "Na zamyslenie" };
const doorViews = new Map();
let catalog;
let state;
let today;
let midnightTimer;
let openTimer;
let finaleTimer;
let activeDay;
let returnFocus;
let savedScroll;
let unsupportedStorage = false;
let audio;

// Skrytá funkcia: okienka otvorené v poradí písmen hesla v abecede (A = 1).
// HESLO = 8, 5, 19, 12, 15. Heslo musí byť bez diakritiky a iba z písmen A–X.
const SECRET_WORD = "HESLO";
const SECRET_SEQUENCE = [...SECRET_WORD].map(char => char.charCodeAt(0) - 64);
const SECRET_GIF_ID = "15806768545979774296";
const SECRET_GIF_URL = `https://tenor.com/view/jester-entertaining-princess-jester-dancing-princess-jester-court-jester-princess-gif-${SECRET_GIF_ID}`;
const recentDoors = []; // posledné kliknuté okienka, najstaršie je prvé
let secretDialog;

// Zapamätá si okienko a vráti true, ak posledné kliknutia tvoria heslo.
function rememberDoor(day) {
  recentDoors.push(day);
  if (recentDoors.length > SECRET_SEQUENCE.length) recentDoors.shift();
  return SECRET_SEQUENCE.every((value, index) => recentDoors[index] === value);
}

const secretStyles = `
  .secret { box-sizing: border-box; width: min(94vw, 440px); max-height: 92vh; margin: auto; padding: 3.2rem 0 1.5rem;
    overflow: hidden auto; border: 2px solid #e8c36a; border-radius: 20px; background: #14213d; color: #fff8e7; text-align: center; }
  .secret::backdrop { background: rgb(5 10 25 / .88); }
  .secret-close { position: absolute; top: .6rem; right: .6rem; width: 2.4rem; height: 2.4rem; border: 0;
    border-radius: 50%; background: #fff8e7; color: #14213d; font-size: 1.1rem; cursor: pointer; }
  .secret-window { position: relative; width: 72%; margin: 0 auto; aspect-ratio: 1.09375; perspective: 900px;
    border: 8px solid #7a3f20; border-radius: 10px; background: #000; animation: secret-knock 5s both; }
  .secret-window iframe { display: block; width: 100%; height: 100%; border: 0; }
  .secret-shutter { position: absolute; top: 0; bottom: 0; width: 50%; z-index: 1;
    background: repeating-linear-gradient(#9d2f2f 0 18px, #842424 18px 22px); animation: 5s ease-in-out both; }
  .secret-shutter::after { content: ""; position: absolute; top: 50%; width: 12px; height: 12px; border-radius: 50%; background: #e8c36a; }
  .secret-left { left: 0; transform-origin: left; animation-name: secret-left; }
  .secret-right { right: 0; transform-origin: right; animation-name: secret-right; }
  .secret-left::after { right: 8px; }
  .secret-right::after { left: 8px; }
  .secret-spark { position: absolute; left: 50%; top: 45%; z-index: 2; color: #ffe39a; font-style: normal;
    pointer-events: none; opacity: 0; animation: secret-spark 1.6s 3.4s ease-out both; }
  .secret p { margin: 1.2rem 1rem .4rem; font-size: 1.25rem; }
  .secret a { color: #e8c36a; font-size: .8rem; }
  @keyframes secret-knock {
    0%, 12%, 24%, 36%, 48%, 70%, 100% { transform: none; box-shadow: 0 0 0 #ffd36b; }
    14%, 38% { transform: rotate(-2deg); } 17%, 41% { transform: rotate(2deg); }
    50%, 56%, 62% { transform: rotate(-3deg) scale(1.03); } 53%, 59%, 65% { transform: rotate(3deg) scale(1.03); }
    72% { box-shadow: 0 0 70px 24px #ffd36b; }
  }
  @keyframes secret-left { 0%, 52% { transform: none; } 66% { transform: rotateY(-14deg); } 72% { transform: rotateY(-7deg); } 100% { transform: rotateY(-108deg); } }
  @keyframes secret-right { 0%, 52% { transform: none; } 66% { transform: rotateY(14deg); } 72% { transform: rotateY(7deg); } 100% { transform: rotateY(108deg); } }
  @keyframes secret-spark { 0% { opacity: 1; transform: scale(.3); } 100% { opacity: 0; transform: translate(var(--dx), var(--dy)) rotate(240deg) scale(1.8); } }
  .secret.no-motion * { animation-duration: 1ms; animation-delay: 0s; }
`;

function showSecret() {
  const dialog = document.createElement("dialog");
  dialog.className = motion.matches ? "secret no-motion" : "secret";
  dialog.setAttribute("aria-label", "Tajné okienko");
  const sparks = Array.from({ length: 28 }, (_, index) => {
    const angle = index / 28 * Math.PI * 2;
    const reach = 110 + index % 4 * 35;
    return `<i class="secret-spark" aria-hidden="true" style="--dx:${Math.round(Math.cos(angle) * reach)}px; --dy:${Math.round(Math.sin(angle) * reach)}px">✦</i>`;
  }).join("");
  dialog.innerHTML = `
    <style>${secretStyles}</style>
    <button type="button" class="secret-close" aria-label="Zavrieť">✕</button>
    <div class="secret-window">
      <iframe src="https://tenor.com/embed/${SECRET_GIF_ID}" title="Tancujúci šašo zabáva princeznú"></iframe>
      <div class="secret-shutter secret-left"></div>
      <div class="secret-shutter secret-right"></div>
    </div>
    ${sparks}
    <p role="status">Niekto klope zvnútra…</p>
    <a href="${SECRET_GIF_URL}" target="_blank" rel="noopener" hidden>GIF zo služby Tenor</a>`;

  const reveal = setTimeout(() => {
    dialog.querySelector("p").textContent = "Tajné okienko je otvorené!";
    dialog.querySelector("a").hidden = false;
    for (const shutter of dialog.querySelectorAll(".secret-shutter")) shutter.style.pointerEvents = "none";
    playSound("complete");
  }, motion.matches ? 0 : 5000);

  dialog.querySelector(".secret-close").addEventListener("click", () => dialog.close());
  dialog.addEventListener("close", () => {
    clearTimeout(reveal);
    dialog.remove();
    secretDialog = undefined;
    if (!letter.open && !finale.open) restoreScroll();
  });

  secretDialog = dialog;
  document.body.append(dialog);
  lockScroll();
  dialog.showModal();
  playSound("open");
}

function browserSeed() {
  return crypto.getRandomValues(new Uint32Array(1))[0];
}

function storageMessage(message = "") {
  $("storage-note").textContent = message;
  $("storage-note").hidden = !message;
}

function save() {
  if (unsupportedStorage) return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    storageMessage("Prehliadač nedokáže uložiť zmeny. Kým je stránka otvorená, môžeš pokračovať.");
  }
}

function loadState() {
  let raw = null;
  try {
    raw = localStorage.getItem(STORAGE_KEY);
  } catch {
    storageMessage("Prehliadač neumožňuje uložiť kalendár. Po zatvorení stránky sa postup stratí.");
  }
  const stored = readCalendar(raw, browserSeed);
  state = stored.state ?? createCalendar(catalog, browserSeed());
  unsupportedStorage = stored.unsupported === true;
  if (unsupportedStorage) {
    storageMessage("Uložený kalendár je z novšej verzie. Zmeny v tejto verzii sa neuložia.");
  } else if (stored.recovered) {
    storageMessage("Časť uložených údajov sa nepodarilo načítať. Dostupný postup sme zachovali.");
  }
  if (!stored.state || stored.recovered || stored.migrated) save();
}

function icon(name, classes = "") {
  return `<svg class="icon ${classes}" aria-hidden="true"><use href="#icon-${name}"/></svg>`;
}

function renderVillage() {
  doors.replaceChildren();
  doorViews.clear();
  state.layout.forEach((day, index) => {
    const [kind, name, [x, y, size], [mobileX, mobileY, mobileSize], [tagX, tagY]] = plots[index];
    const slot = document.createElement("li");
    slot.className = "door-slot";
    slot.style.cssText = `--x:${x}%; --y:${y}%; --size:${size}cqw; --size-depth:${size / 67};
      --lane-x:${mobileX}%; --lane-y:${(Math.floor(index / 8) * 100 + mobileY) / 3}%;
      --lane-size:${mobileSize}cqw; --lane-depth:${mobileSize / 154}; --tag-x:${tagX}%; --tag-y:${tagY}%`;
    const button = document.createElement("button");
    button.className = "door";
    button.type = "button";
    button.dataset.day = day;
    button.dataset.kind = kind;
    button.innerHTML = `
      <img class="door-art" src="./assets/objects/${kind}.webp" alt="" draggable="false"${index >= 8 ? ' loading="lazy"' : ""}>
      <span class="object-light" aria-hidden="true"></span>
      <span class="door-reveal" aria-hidden="true"></span>
      <span class="today-spark" aria-hidden="true">✦</span>
      <span class="door-plate" aria-hidden="true">${day}
        ${icon("lock", "door-status")}${icon("star", "door-star")}
      </span>`;
    button.addEventListener("click", () => selectDoor(day, button));
    slot.append(button);
    doors.append(slot);
    doorViews.set(day, { slot, button, name, statusIcon: button.querySelector(".door-status use") });
  });
}

function renderDoor(day, view) {
  const { button, name, statusIcon } = view;
  const status = doorStatus(state, day, today);
  for (const [name, value] of Object.entries(status)) button.toggleAttribute(`data-${name}`, value);
  button.setAttribute("aria-disabled", String(status.locked));
  const statuses = [];
  let statusIconName = "";
  if (status.today) statuses.push("dnešné okienko");
  if (status.locked) {
    statuses.push("zamknuté");
    statusIconName = "lock";
  } else if (status.late) {
    statuses.push(status.opened ? "otvorené neskoro" : "neotvorené po termíne");
    statusIconName = "clock";
  } else if (status.opened) {
    statuses.push("otvorené");
    statusIconName = "open";
  }
  if (status.completed) statuses.push("rozsvietené");
  const label = [`${day}. december`, name, ...statuses].join(", ");
  button.setAttribute("aria-label", label);
  button.title = label;
  button.toggleAttribute("data-status-icon", Boolean(statusIconName));
  if (statusIconName) statusIcon.setAttribute("href", `#icon-${statusIconName}`);
}

function paint() {
  for (const [day, view] of doorViews) renderDoor(day, view);
  $("counter").textContent = `${today < FIRST_DAY ? 0 : completedCount(state)} / 24`;
  $("sound").setAttribute("aria-pressed", String(state.sound));
  $("sound").title = state.sound ? "Vypnúť zvuk" : "Zapnúť zvuk";
  $("sound").querySelector("use").setAttribute("href", state.sound ? "#icon-sound" : "#icon-muted");
  const inAdvent = today >= FIRST_DAY && today <= LAST_DAY;
  $("find-today").hidden = !inAdvent;
  $("date-note").hidden = today >= FIRST_DAY;
  $("date-note").textContent = today < FIRST_DAY ? "Prvé okienko sa otvorí 1. decembra 2026." : "";
  if (letter.open) completion.checked = state.progress[activeDay]?.completed === true;
}

function refreshDate() {
  if (!state) return;
  const now = Date.now();
  const currentDate = calendarDate(now);
  if (currentDate !== today) {
    today = currentDate;
    paint();
  }
  clearTimeout(midnightTimer);
  midnightTimer = setTimeout(refreshDate, nextMidnight(now) - now + 30);
  if (!finaleTimer) showFinale();
}

function selectDoor(day, button) {
  if (openTimer || finale.open) return;
  const instant = Date.now();
  const currentDate = calendarDate(instant);
  if (currentDate !== today) refreshDate();
  if (finale.open || doorStatus(state, day, today).locked) return;
  returnFocus = button;
  const secretUnlocked = rememberDoor(day);
  const newlyOpened = openDoor(state, day, instant);
  if (newlyOpened) {
    save();
    renderDoor(day, doorViews.get(day));
  }
  if (secretUnlocked) {
    recentDoors.length = 0;
    showSecret();
    return;
  }
  if (!newlyOpened) {
    showLetter(day);
    return;
  }

  playSound("open");
  if (motion.matches) {
    showLetter(day);
    return;
  }
  button.classList.add("is-opening");
  openTimer = setTimeout(() => {
    openTimer = null;
    button.classList.remove("is-opening");
    if (!finale.open) showLetter(day);
  }, 420);
}

function lockScroll() {
  if (savedScroll !== undefined) return;
  savedScroll = window.scrollY;
  document.body.style.setProperty("--saved-scroll", `-${savedScroll}px`);
  document.body.classList.add("dialog-open");
}

function restoreScroll() {
  if (savedScroll === undefined) return;
  document.body.classList.remove("dialog-open");
  document.body.style.removeProperty("--saved-scroll");
  window.scrollTo(0, savedScroll);
  savedScroll = undefined;
  returnFocus?.focus({ preventScroll: true });
  returnFocus = undefined;
}

function showLetter(day) {
  activeDay = day;
  const challenge = catalog.byId.get(state.assignments[day - 1]);
  $("challenge-date").textContent = `${day}. decembra 2026`;
  $("challenge-title").textContent = challenge?.title ?? "Text výzvy sa nepodarilo načítať";
  $("challenge-text").textContent = challenge?.challenge ?? "Ak už túto výzvu poznáš, stále ju môžeš označiť ako splnenú. Tvoj postup zostáva uložený.";
  $("extra").hidden = !challenge;
  if (challenge) {
    const extra = challenge.extra;
    $("extra-label").textContent = extraLabels[extra.type];
    $("extra-text").textContent = extra.text;
    const source = [extra.attribution, extra.source].filter(value => typeof value === "string" && value.trim());
    $("extra-source").textContent = source.join(" · ");
    $("extra-source").hidden = source.length === 0;
  }
  completion.checked = state.progress[day]?.completed === true;
  completion.closest("label").classList.remove("sparkle");
  lockScroll();
  letter.showModal();
  letter.scrollTop = 0;
  letter.querySelector("[data-close]").focus({ preventScroll: true });
}

function showFinale(withSound = false) {
  if (!canCelebrate(state, today) || finale.open || secretDialog) return;
  if (letter.open) letter.close();
  returnFocus ??= doorViews.get(24)?.button;
  lockScroll();
  $("play-melody").hidden = !state.sound || withSound;
  finale.showModal();
  finale.querySelector(".finale-content").focus({ preventScroll: true });
  state.celebrationShown = true;
  save();
  if (withSound) playSound("finale", true);
}

const sounds = {
  open: [[0, 659.25, .48], [.09, 880, .53], [.2, 1174.66, .55]],
  complete: [[0, 783.99, .56], [.08, 987.77, .63], [.17, 1318.51, .6], [.26, 1567.98, .62]],
  finale: [[0, 392, .7], [.15, 523.25, .66], [.33, 659.25, .66], [.56, 587.33, .63], [.77, 783.99, .9],
    [1.01, 659.25, .6], [1.17, 880, .7], [1.37, 783.99, .7], [1.6, 523.25, 1.05], [1.6, 659.25, 1.05], [1.6, 1046.5, 1.18]],
};

function playSound(name, alreadyUnlocked = false) {
  if (!state.sound) return;
  try {
    if (alreadyUnlocked && audio?.state !== "running") {
      if (name === "finale") $("play-melody").hidden = false;
      return;
    }
    const Audio = window.AudioContext ?? window.webkitAudioContext;
    if (!Audio) return;
    audio ??= new Audio();
    const schedule = () => {
      if (!state.sound || (name === "finale" && !finale.open)) return;
      const start = audio.currentTime + .025;
      for (const [offset, frequency, duration] of sounds[name]) {
        const time = start + offset;
        const note = audio.createOscillator();
        const overtone = audio.createOscillator();
        const envelope = audio.createGain();
        const shimmer = audio.createGain();
        note.frequency.value = frequency;
        overtone.frequency.value = frequency * 2.01;
        shimmer.gain.value = .17;
        note.connect(envelope);
        overtone.connect(shimmer).connect(envelope);
        envelope.connect(audio.destination);
        envelope.gain.setValueAtTime(.0001, time);
        envelope.gain.exponentialRampToValueAtTime(.045, time + .022);
        envelope.gain.exponentialRampToValueAtTime(.0001, time + duration);
        for (const voice of [note, overtone]) {
          voice.start(time);
          voice.stop(time + duration);
        }
      }
    };
    if (audio.state === "running") schedule();
    else audio.resume().then(schedule).catch(() => {});
  } catch {
    // Audio support and permissions never block an interaction.
  }
}

function addParticles(container, count) {
  for (let index = 0; index < count; index++) {
    const particle = document.createElement("i");
    particle.style.setProperty("--flake", `${1 + (index * 7 % 13) / 4}px`);
    particle.style.setProperty("--x", `${(index * 43 + 7) % 98}%`);
    particle.style.setProperty("--y", `${(index * 31 + 9) % 100}%`);
    particle.style.setProperty("--speed", `${8 + index % 12}s`);
    particle.style.setProperty("--delay", `-${index % 16}s`);
    container.append(particle);
  }
}

$("sound").addEventListener("click", () => {
  state.sound = !state.sound;
  if (!state.sound && audio?.state === "running") audio.suspend().catch(() => {});
  save();
  paint();
});

$("find-today").addEventListener("click", () => {
  refreshDate();
  const view = doorViews.get(today - FIRST_DAY + 1);
  if (!view) return;
  view.slot.scrollIntoView({ behavior: motion.matches ? "auto" : "smooth", block: "center" });
  view.button.focus({ preventScroll: true });
});

completion.addEventListener("change", () => {
  const checked = completion.checked;
  refreshDate();
  if (!letter.open || !setCompleted(state, activeDay, checked)) return;
  save();
  paint();
  const label = completion.closest("label");
  label.classList.remove("sparkle");
  clearTimeout(finaleTimer);
  finaleTimer = null;
  if (!completion.checked) return;

  label.classList.add("sparkle");
  playSound("complete");
  if (canCelebrate(state, today)) {
    finaleTimer = setTimeout(() => {
      finaleTimer = null;
      today = calendarDate(Date.now());
      showFinale(true);
    }, motion.matches ? 24 : 620);
  }
});

completion.closest("label").addEventListener("animationend", event => {
  if (event.animationName === "sparkle") event.currentTarget.classList.remove("sparkle");
});

for (const dialog of [letter, finale]) {
  dialog.querySelector("[data-close]").addEventListener("click", () => dialog.close());
  dialog.addEventListener("close", () => {
    if (!letter.open && !finale.open) restoreScroll();
  });
}
letter.addEventListener("click", event => {
  if (event.target !== letter) return;
  const bounds = letter.getBoundingClientRect();
  if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) {
    letter.close();
  }
});
finale.querySelector(".finale-content").tabIndex = -1;
$("play-melody").addEventListener("click", () => playSound("finale"));

window.addEventListener("focus", refreshDate);
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) refreshDate();
});
window.addEventListener("storage", event => {
  if (!state || event.key !== STORAGE_KEY || event.newValue === null) return;
  const update = readCalendar(event.newValue, () => state.seed);
  if (update.unsupported) {
    unsupportedStorage = true;
    storageMessage("Uložený kalendár je z novšej verzie. Zmeny v tejto verzii sa neuložia.");
  }
  if (update.state?.seed !== state.seed || update.recovered) return;
  state = update.state;
  if (update.migrated) save();
  paint();
  refreshDate();
});

async function start() {
  const loading = $("loading");
  loading.textContent = "Dedinka sa načítava…";
  village.setAttribute("aria-busy", "true");
  try {
    const response = await fetch("./challenges.json");
    if (!response.ok) throw new Error("Dedinku sa nepodarilo načítať.");
    catalog = readChallenges(await response.json());
    loadState();
  } catch {
    loading.textContent = "Dedinku sa nepodarilo načítať.";
    const retry = document.createElement("button");
    retry.type = "button";
    retry.className = "primary-button";
    retry.textContent = "Skúsiť znova";
    retry.addEventListener("click", start, { once: true });
    loading.append(retry);
    village.setAttribute("aria-busy", "false");
    return;
  }

  renderVillage();
  addParticles($("snow"), 20);
  addParticles($("finale-field"), 45);
  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver(([entry]) => village.classList.toggle("in-view", entry.isIntersecting));
    observer.observe(village);
  } else {
    village.classList.add("in-view");
  }
  loading.hidden = true;
  village.setAttribute("aria-busy", "false");
  $("sound").disabled = false;
  refreshDate();
}

start();
