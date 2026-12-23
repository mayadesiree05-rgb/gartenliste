"use strict";
const BEDS = 24; // Felder im Acker (6 × 4)
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const lsGet = (k, d) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* voll/gesperrt */ } };

/* ---------- Uhr (mit Testmodus) ---------- */
const clock = Object.assign({ test: false, factor: 600, base: 0, anchor: 0 }, lsGet("garden.clock", {}));
const saveClock = () => lsSet("garden.clock", clock);
function now() { return clock.test ? clock.base + (Date.now() - clock.anchor) * clock.factor : Date.now(); }
function setTest(on, factor) {
  const t = now();
  clock.test = on;
  if (factor) clock.factor = factor;
  clock.base = on ? t : 0;
  clock.anchor = Date.now();
  saveClock();
}

/* ---------- Zustand einer Pflanze – alles aus Zeitstempeln berechnet ---------- */
function info(p, t) {
  const planted = +new Date(p.planted_at), due = +new Date(p.due_at);
  if (p.completed_at) return { status: "ripe", stage: 4, remaining: 0, warn: false };
  if (t >= due) return { status: "withered", stage: 3, remaining: 0, warn: false };
  const total = due - planted, prog = Math.max(0, (t - planted) / total), remaining = due - t;
  const stage = prog < 0.25 ? 0 : prog < 0.5 ? 1 : prog < 0.8 ? 2 : 3;
  const warn = remaining <= Math.min(total * 0.15, DAY);
  return { status: "growing", stage, remaining, warn };
}
function fmt(ms) {
  let s = Math.max(0, Math.ceil(ms / 1000));
  const d = Math.floor(s / 86400); s %= 86400;
  const h = Math.floor(s / 3600); s %= 3600;
  const m = Math.floor(s / 60); s %= 60;
  if (d) return `${d} Tg ${h} Std ${m} Min`;
  if (h) return `${h} Std ${m} Min`;
  return `${m} Min ${String(s).padStart(2, "0")} Sek`;
}

/* ---------- Speicher: lokal im Browser ---------- */
let plants = [];
const persist = () => lsSet("garden.local", plants);

/* ---------- Banner / Fehler ---------- */
function banner(msg, kind = "info") {
  const b = $("banner");
  b.textContent = msg || ""; b.hidden = !msg; b.className = "banner " + kind;
}
const fail = (e) => { console.error(e); banner("Das hat nicht geklappt: " + (e.message || e), "err"); };

/* ---------- Samenstand ---------- */
let selected = null; // seed_type
function packetSVG(s) {
  let zig = "M6 16";
  for (let i = 0; i < 16; i++) zig += ` L${6 + i * 5.5 + 2.75} 6 L${6 + (i + 1) * 5.5} 16`;
  return `<svg viewBox="0 0 100 130" class="pk" aria-hidden="true">
    <path d="${zig} L94 124 L6 124Z" fill="#c9985c" stroke="#7a4d23" stroke-width="2.5" stroke-linejoin="round"/>
    <path d="M6 24 H94" stroke="#a87a42" stroke-width="2" stroke-dasharray="4 3"/>
    <rect x="11" y="31" width="78" height="88" rx="5" fill="#fff1cf" stroke="#a07a45" stroke-width="1.5"/>
    <rect x="11" y="31" width="78" height="50" rx="5" fill="${s.pack}" opacity=".6"/>
    <g transform="translate(23 32) scale(.54)">${s.draw(4)}</g>
    <text x="50" y="98" text-anchor="middle" font-size="11.5" font-weight="bold" fill="#3b2a1a">${s.name}</text>
    <text x="50" y="111" text-anchor="middle" font-size="10" fill="#6b5a45">${s.label}</text>
  </svg>`;
}
function renderPackets() {
  const pk = (k) => `<button class="packet ${selected === k ? "sel" : ""}" data-seed="${k}" aria-pressed="${selected === k}" aria-label="${SEEDS[k].name}, ${SEEDS[k].label}">${packetSVG(SEEDS[k])}</button>`;
  let html = "";
  for (let i = 0; i < SEED_ORDER.length; i += 3) // je 3 Päckchen pro Regalbrett
    html += `<div class="shelf"><div class="row">${SEED_ORDER.slice(i, i + 3).map(pk).join("")}</div><div class="plank"></div></div>`;
  $("packets").innerHTML = html;
}
$("packets").addEventListener("click", (e) => {
  const b = e.target.closest(".packet"); if (!b) return;
  selectSeed(b.dataset.seed);
});
function selectSeed(k) {
  selected = k;
  renderPackets();
  $("taskForm").hidden = false;
  document.body.classList.add("planting");
  $("taskInput").focus();
}
function cancelSeed() {
  selected = null; renderPackets();
  $("taskForm").hidden = true; $("taskInput").value = "";
  document.body.classList.remove("planting");
}
$("cancelSeed").addEventListener("click", cancelSeed);
$("taskForm").addEventListener("submit", (e) => { e.preventDefault(); });

/* ---------- Beete ---------- */
const bedKeys = {};
const growing = () => plants.filter((p) => !p.harvested_at);
const plantAt = (n) => growing().find((p) => p.bed_number === n);

function bedHTML(n) {
  const p = plantAt(n);
  if (!p) return "";
  const i = info(p, now());
  const cls = [i.status, i.warn ? "droop" : ""].join(" ");
  return `<div class="pwrap ${cls}">${plantSVG(p.seed_type, i.stage)}</div><span class="tag">${esc(p.task)}</span>`;
}
function bedKey(n) {
  const p = plantAt(n); if (!p) return "empty";
  const i = info(p, now());
  return [p.id, i.status, i.stage, i.warn].join("|");
}
function buildBeds() {
  $("beds").innerHTML = Array.from({ length: BEDS }, (_, k) =>
    `<button class="bed" data-bed="${k + 1}" aria-label="Feld ${k + 1}"></button>`).join("");
  refreshBeds(true);
}
function refreshBeds(force) {
  document.querySelectorAll(".bed").forEach((el) => {
    const n = +el.dataset.bed, key = bedKey(n);
    if (!force && bedKeys[n] === key) return;
    bedKeys[n] = key;
    el.innerHTML = bedHTML(n);
    el.classList.toggle("free", key === "empty");
  });
}
$("beds").addEventListener("click", async (e) => {
  const el = e.target.closest(".bed"); if (!el) return;
  const n = +el.dataset.bed, p = plantAt(n);
  if (p) return openDialog(p.id);
  if (!selected) { banner("Wähle zuerst am Stand eine Samenpackung aus.", "info"); setTimeout(() => banner(""), 3000); return; }
  const task = $("taskInput").value.trim();
  if (!task) { $("taskInput").focus(); $("taskInput").classList.add("shake"); setTimeout(() => $("taskInput").classList.remove("shake"), 500); return; }
  try {
    const t = now();
    const row = { seed_type: selected, task, bed_number: n, planted_at: new Date(t).toISOString(), due_at: new Date(t + SEEDS[selected].ms).toISOString(), completed_at: null, harvested_at: null };
    row.id = crypto.randomUUID();
    plants.push(row);
    persist(); cancelSeed(); refreshBeds(); renderBasket();
  } catch (err) { fail(err); }
});

/* ---------- Dialog ---------- */
let openId = null;
const dlg = $("plantDialog");
function openDialog(id) { openId = id; updateDialog(true); dlg.showModal(); }
dlg.addEventListener("close", () => { openId = null; });
function updateDialog(full) {
  const p = plants.find((x) => x.id === openId); if (!p) { if (dlg.open) dlg.close(); return; }
  const i = info(p, now()), s = SEEDS[p.seed_type];
  if (full) {
    $("dlgTask").textContent = p.task;
    $("dlgSeed").textContent = s.name + " · " + s.label;
    const main = $("dlgMain");
    main.hidden = false;
    main.dataset.act = i.status;
  }
  $("dlgPic").innerHTML = `<div class="pwrap ${i.status} ${i.warn ? "droop" : ""}">${plantSVG(p.seed_type, i.stage)}</div>`;
  const main = $("dlgMain");
  main.dataset.act = i.status;
  if (i.status === "growing") { $("dlgTime").textContent = (i.warn ? "⚠ Gleich zu spät! " : "") + "Noch " + fmt(i.remaining); main.textContent = "✓ Erledigt"; }
  else if (i.status === "ripe") { $("dlgTime").textContent = "Reif! Ab in den Korb."; main.textContent = "🧺 Ernten"; }
  else { $("dlgTime").textContent = "Die Zeit ist abgelaufen – die Pflanze ist verwelkt."; main.textContent = "🧹 Beet abräumen"; }
}
$("dlgMain").addEventListener("click", async () => {
  const p = plants.find((x) => x.id === openId); if (!p) return;
  const act = $("dlgMain").dataset.act, t = new Date(now()).toISOString();
  try {
    if (act === "growing") {
      // Sicherheitscheck: inzwischen abgelaufen?
      if (info(p, now()).status !== "growing") return updateDialog(true);
      p.completed_at = t;
    } else {
      p.harvested_at = t;
      dlg.close();
    }
    persist(); refreshBeds(); renderBasket(); if (dlg.open) updateDialog(true);
  } catch (err) { fail(err); }
});
$("dlgRemove").addEventListener("click", async () => {
  if (!confirm("Diese Pflanze wirklich ausreißen? Die Aufgabe wird gelöscht.")) return;
  try {
    plants = plants.filter((x) => x.id !== openId);
    persist(); dlg.close(); refreshBeds(); renderBasket();
  } catch (err) { fail(err); }
});

/* ---------- Korb ---------- */
function renderBasket() {
  const counts = {}; let rotten = 0;
  plants.filter((p) => p.harvested_at).forEach((p) => { if (p.completed_at) counts[p.seed_type] = (counts[p.seed_type] || 0) + 1; else rotten++; });
  const keys = SEED_ORDER.filter((k) => counts[k]);
  $("basketList").innerHTML = keys.length
    ? keys.map((k) => `<span class="bk"><svg viewBox="0 0 100 100">${SEEDS[k].draw(4)}</svg>×${counts[k]}</span>`).join("")
    : `<span class="empty">Noch nichts geerntet.</span>`;
  $("compost").textContent = rotten ? `🍂 Kompost: ${rotten} verpasst` : "";
}

/* ---------- Anleitung (Holzschild) ---------- */
const guide = $("guideDialog");
$("guideSeeds").innerHTML = SEED_ORDER.map((k) => `<li><b>${SEEDS[k].name}</b>: ${SEEDS[k].label}</li>`).join("");
$("signBtn").addEventListener("click", () => guide.showModal());
$("guideClose").addEventListener("click", () => guide.close());
guide.addEventListener("click", (e) => { if (e.target === guide) guide.close(); });

/* ---------- Tick ---------- */
function tick() {
  refreshBeds(); if (dlg.open) updateDialog(false);
}
setInterval(tick, 1000);
document.addEventListener("visibilitychange", () => { if (!document.hidden) tick(); });

/* ---------- Testmodus ---------- */
function syncTestUI() {
  $("testMode").checked = clock.test; $("testFactor").hidden = !clock.test; $("testFactor").value = String(clock.factor);
  document.body.classList.toggle("testing", clock.test);
}
$("testMode").addEventListener("change", (e) => { setTest(e.target.checked, +$("testFactor").value); syncTestUI(); refreshBeds(true); });
$("testFactor").addEventListener("change", (e) => { setTest(true, +e.target.value); refreshBeds(true); });

/* ---------- Start ---------- */
plants = lsGet("garden.local", []);
syncTestUI();
renderPackets(); buildBeds(); renderBasket();
