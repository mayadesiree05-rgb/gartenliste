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
  return `<div class="pwrap ${cls}">${plantSVG(p.seed_type, i.stage)}</div><span class="tag"><span class="tag-txt">${esc(p.task)}</span></span>`;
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
      p.completed_at = t; logEvent(true);
    } else {
      p.harvested_at = t;
      dlg.close();
    }
    persist(); refreshBeds(); renderBasket(); updateReward(); if (dlg.open) updateDialog(true);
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
const harvestedDone = () => plants.filter((p) => p.harvested_at && p.completed_at).sort((x, y) => +new Date(y.harvested_at) - +new Date(x.harvested_at));
function renderBasket() {
  const n = harvestedDone().length;
  $("basketCount").textContent = n ? `${n} geerntet` : "";
  // wackelt, solange es Neues gibt, das noch nicht angesehen wurde
  $("basketBtn").classList.toggle("swing", n > lsGet("garden.basketSeen", 0));
}
function renderBasketDialog() {
  const items = harvestedDone(), rotten = plants.filter((p) => p.harvested_at && !p.completed_at).length, counts = {};
  items.forEach((p) => { counts[p.seed_type] = (counts[p.seed_type] || 0) + 1; });
  $("basketSummary").innerHTML = SEED_ORDER.filter((k) => counts[k]).map((k) => `<span class="bk"><svg viewBox="0 0 100 100">${SEEDS[k].draw(4)}</svg>×${counts[k]}</span>`).join("");
  const fmtDate = (iso) => new Date(iso).toLocaleString("de-DE", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
  $("basketItems").innerHTML = items.length
    ? items.map((p) => `<li><svg viewBox="0 0 100 100" class="di">${SEEDS[p.seed_type].draw(4)}</svg><span class="dt">${esc(p.task)}</span><small>${fmtDate(p.completed_at)}</small></li>`).join("")
    : `<li class="empty">Noch nichts geerntet.</li>`;
  $("compost").textContent = rotten ? `🍂 Kompost: ${rotten} verpasst` : "";
}

/* ---------- Erntekorb zum Anklicken ---------- */
const bdlg = $("basketDialog");
$("basketBtn").addEventListener("click", () => {
  renderBasketDialog();
  lsSet("garden.basketSeen", harvestedDone().length); renderBasket();
  bdlg.showModal();
});
$("basketClose").addEventListener("click", () => bdlg.close());
bdlg.addEventListener("click", (e) => { if (e.target === bdlg) bdlg.close(); });

/* ---------- Anleitung (Holzschild) ---------- */
const guide = $("guideDialog");
// Das Schild baumelt auffällig, bis die Anleitung zum ersten Mal geöffnet wurde, danach versteckt es sich oben.
const syncGuideHint = () => {
  const seen = lsGet("garden.guideSeen", false);
  $("signBtn").classList.toggle("swing", !seen);   // auffällig baumeln, solange ungelesen
  $("signBtn").classList.toggle("stowed", seen);   // danach nach oben aus dem Bild geschoben, nur eine Ecke bleibt sichtbar
};
$("signBtn").addEventListener("click", () => { lsSet("garden.guideSeen", true); syncGuideHint(); guide.showModal(); });
syncGuideHint();
$("guideClose").addEventListener("click", () => guide.close());
guide.addEventListener("click", (e) => { if (e.target === guide) guide.close(); });

/* ---------- Streak des Tages: Blumen und Schmetterlinge ---------- */
// Jede rechtzeitig erledigte Aufgabe zählt +1, eine verpasste Aufgabe setzt den Streak auf 0.
// Gezählt wird nur, was heute (ab Mitternacht) passiert ist – so beginnt der Streak jeden Tag neu.
let events = lsGet("garden.events", []); // { t: Zeitstempel, ok: geschafft? }
function dayBounds() { const d = new Date(now()); d.setHours(0, 0, 0, 0); return [+d, +d + DAY]; }
function logEvent(ok, t = now()) {
  events.push({ t, ok });
  const keep = dayBounds()[0] - DAY; // nur die letzten Tage aufheben
  events = events.filter((e) => e.t >= keep);
  lsSet("garden.events", events);
}
function detectMisses() { // Pflanzen, deren Frist abgelaufen ist, ohne erledigt zu sein
  let changed = false;
  plants.forEach((p) => {
    if (!p.completed_at && !p.missed && now() >= +new Date(p.due_at)) { p.missed = true; logEvent(false, +new Date(p.due_at)); changed = true; }
  });
  if (changed) persist();
}
function streakToday() {
  const [a, b] = dayBounds(), t = now();
  return events.filter((e) => e.t >= a && e.t < b && e.t <= t).sort((x, y) => x.t - y.t).reduce((n, e) => (e.ok ? n + 1 : 0), 0);
}

// 15 Blumenplätze unten links (zwischen Stand und Acker). Die Reihenfolge, in der sie wachsen, ist gemischt – die erste steht ganz links.
const FLOWER_COUNT = 15, BUTTERFLY_AT = 5, BUTTERFLIES = 5;
const FLOWER_COLORS = ["#ff6b8a", "#ffd23a", "#ffffff", "#b388ff", "#ff9f43", "#4fc3f7", "#ff8ad8", "#a7e05a"];
const FLOWER_HEIGHTS = [74, 92, 80, 100, 68, 88, 104, 76, 96, 84, 70, 102, 80, 92, 72];
const FLOWER_ORDER = [0, 7, 3, 11, 5, 13, 1, 9, 4, 12, 2, 10, 6, 14, 8]; // Rang → Platz
function flowerSVG(col, h) {
  const petals = Array.from({ length: 7 }, (_, i) => `<ellipse cx="20" cy="21" rx="5.5" ry="9" transform="rotate(${i * 360 / 7} 20 31)" fill="${col}" stroke="#0002" stroke-width=".6"/>`).join("");
  return `<svg viewBox="0 0 40 100" style="height:${h}px" aria-hidden="true"><path d="M20 100 Q16 70 20 40" stroke="#3f8530" stroke-width="3" fill="none" stroke-linecap="round"/>` +
    `<ellipse cx="12" cy="80" rx="9" ry="3.6" transform="rotate(-35 12 80)" fill="#58a63f"/><ellipse cx="28" cy="66" rx="9" ry="3.6" transform="rotate(35 28 66)" fill="#58a63f"/>` +
    `${petals}<circle cx="20" cy="31" r="5.5" fill="#ffb703" stroke="#b36b00" stroke-width="1"/></svg>`;
}
function butterflySVG(c1, c2) {
  return `<svg viewBox="0 0 30 24" width="42" aria-hidden="true"><g class="wings"><path d="M15 12 C8 0 0 4 3 11 C5 16 11 15 15 12Z" fill="${c1}"/><path d="M15 12 C22 0 30 4 27 11 C25 16 19 15 15 12Z" fill="${c1}"/>` +
    `<path d="M15 12 C9 14 5 22 10 22 C13 22 15 17 15 12Z" fill="${c2}"/><path d="M15 12 C21 14 25 22 20 22 C17 22 15 17 15 12Z" fill="${c2}"/></g>` +
    `<path d="M15 6 V19" stroke="#3b2a1a" stroke-width="1.8" stroke-linecap="round"/></svg>`;
}
function buildReward() {
  // Plätze in der Reihenfolge von links nach rechts anlegen; welcher Rang zu welchem Platz gehört, steht in FLOWER_ORDER
  const rankOfSlot = [];
  FLOWER_ORDER.forEach((slot, rank) => { rankOfSlot[slot] = rank; });
  $("flowers").innerHTML = Array.from({ length: FLOWER_COUNT }, (_, slot) =>
    `<span class="fl" data-rank="${rankOfSlot[slot]}">${flowerSVG(FLOWER_COLORS[(slot * 3 + 1) % FLOWER_COLORS.length], FLOWER_HEIGHTS[slot])}</span>`).join("");
  // 5 Schmetterlinge fliegen über die ganze Breite im Himmel, jeder mit eigener Bahn
  const bf = [["#ff8a5c", "#ffd36b", 4, "bf-a", 24, -3], ["#7aa7ff", "#cfe0ff", 24, "bf-b", 28, -11], ["#ff6bb5", "#ffc1e3", 44, "bf-c", 22, -6], ["#ffd23a", "#fff1a8", 64, "bf-a", 30, -17], ["#b388ff", "#e4d4ff", 84, "bf-b", 26, -9]];
  $("fliers").innerHTML = bf.slice(0, BUTTERFLIES).map(([c1, c2, x, path, dur, delay]) =>
    `<span class="bf" style="left:${x}%;animation-name:${path};animation-duration:${dur}s;animation-delay:${delay}s">${butterflySVG(c1, c2)}</span>`).join("");
}
function updateReward() {
  detectMisses();
  const n = streakToday(), shown = Math.min(n, FLOWER_COUNT);
  $("streak").textContent = `🌼 Streak heute: ${n}`;
  document.querySelectorAll(".fl").forEach((el) => el.classList.toggle("on", +el.dataset.rank < shown)); // pro Streak-Punkt eine Blume, höchstens 15
  document.querySelector(".scene").classList.toggle("with-bf", n >= BUTTERFLY_AT);                        // ab 5: Schmetterlinge
}

/* ---------- Tick ---------- */
function tick() {
  refreshBeds(); updateReward(); if (dlg.open) updateDialog(false);
}
setInterval(tick, 1000);
document.addEventListener("visibilitychange", () => { if (!document.hidden) tick(); });

/* ---------- Bugs und Feedback (Supabase) ---------- */
const fbDlg = $("feedbackDialog"), fbText = $("fbText"), fbStatus = $("fbStatus");
function fbMsg(t, err) { fbStatus.textContent = t; fbStatus.classList.toggle("err", !!err); fbStatus.hidden = !t; }
$("ladybugBtn").addEventListener("click", () => { fbMsg(""); fbDlg.showModal(); fbText.focus(); });
$("fbClose").addEventListener("click", () => fbDlg.close());
fbDlg.addEventListener("click", (e) => { if (e.target === fbDlg) fbDlg.close(); });
fbText.addEventListener("input", () => { $("fbCount").textContent = fbText.value.length; });
$("feedbackForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const message = fbText.value.trim();
  if (!message || $("fbHp").value) return; // leer oder Spam-Bot
  if (!window.SUPABASE_URL || !window.SUPABASE_ANON_KEY) return fbMsg("Das Formular ist noch nicht eingerichtet.", true);
  const btn = $("fbSend"); btn.disabled = true; fbMsg("Wird gesendet …");
  try {
    const r = await fetch(window.SUPABASE_URL + "/rest/v1/feedback", {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: window.SUPABASE_ANON_KEY, Prefer: "return=minimal" },
      body: JSON.stringify({ message, user_agent: navigator.userAgent, viewport: innerWidth + "x" + innerHeight }),
    });
    if (!r.ok) throw new Error(r.status);
    fbText.value = ""; $("fbCount").textContent = "0";
    fbMsg("Danke! Der Marienkäfer bringt's weiter 🐞");
    setTimeout(() => { if (fbDlg.open) fbDlg.close(); }, 1800);
  } catch { fbMsg("Das hat leider nicht geklappt. Dein Text bleibt stehen, versuch es gleich nochmal.", true); }
  finally { btn.disabled = false; }
});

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
buildReward(); renderPackets(); buildBeds(); renderBasket(); updateReward();
