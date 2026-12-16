"use strict";
const BEDS = 6;
const cfg = window.GARDEN_CONFIG || {};
const REMOTE = !!(cfg.SUPABASE_URL && cfg.SUPABASE_KEY && window.supabase);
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

/* ---------- Speicher: Supabase oder lokal ---------- */
let sb = null, user = null, plants = [];
const cacheKey = () => (REMOTE ? "garden.cache." + (user && user.id) : "garden.local");
const persist = () => lsSet(cacheKey(), plants);

const store = {
  async load() {
    if (!REMOTE) return lsGet("garden.local", []);
    const { data, error } = await sb.from("plants").select("*").is("harvested_at", null).order("planted_at");
    if (error) throw error;
    // Geerntetes für den Korb separat
    const { data: done } = await sb.from("plants").select("*").not("harvested_at", "is", null);
    return [...(data || []), ...(done || [])];
  },
  async insert(row) {
    if (!REMOTE) { row.id = crypto.randomUUID(); row.user_id = "local"; return row; }
    const { data, error } = await sb.from("plants").insert(row).select().single();
    if (error) throw error;
    return data;
  },
  async update(id, patch) {
    if (!REMOTE) return patch;
    const { data, error } = await sb.from("plants").update(patch).eq("id", id).select().single();
    if (error) throw error;
    return data;
  },
  async remove(id) {
    if (!REMOTE) return;
    const { error } = await sb.from("plants").delete().eq("id", id);
    if (error) throw error;
  }
};

/* ---------- Banner / Fehler ---------- */
function banner(msg, kind = "info") {
  const b = $("banner");
  b.textContent = msg || ""; b.hidden = !msg; b.className = "banner " + kind;
}
const fail = (e) => { console.error(e); banner("Das hat nicht geklappt: " + (e.message || e), "err"); };

/* ---------- Samenstand ---------- */
let selected = null; // seed_type
function renderPackets() {
  $("packets").innerHTML = SEED_ORDER.map((k) => {
    const s = SEEDS[k];
    return `<button class="packet ${selected === k ? "sel" : ""}" data-seed="${k}" aria-pressed="${selected === k}">
      <svg viewBox="0 0 100 130" class="pk"><path d="M10 8 H90 V122 H10Z" fill="#fffaf0" stroke="#b79a6a" stroke-width="3"/>
      <path d="M10 8 L18 16 L26 8 L34 16 L42 8 L50 16 L58 8 L66 16 L74 8 L82 16 L90 8Z" fill="${s.pack}" stroke="#b79a6a" stroke-width="2"/>
      <rect x="18" y="24" width="64" height="58" rx="6" fill="${s.pack}" opacity=".55"/>
      <g transform="translate(18 20) scale(.64)">${s.draw(4)}</g></svg>
      <b>${s.name}</b><small>${s.label}</small></button>`;
  }).join("");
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
  if (!p) return `<span class="bed-num">${n}</span>`;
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
    `<button class="bed" data-bed="${k + 1}" aria-label="Beet ${k + 1}"></button>`).join("");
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
    if (REMOTE) row.user_id = user.id;
    plants.push(await store.insert(row));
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
      Object.assign(p, await store.update(p.id, { completed_at: t }));
    } else {
      Object.assign(p, await store.update(p.id, { harvested_at: t }));
      dlg.close();
    }
    persist(); refreshBeds(); renderBasket(); if (dlg.open) updateDialog(true);
  } catch (err) { fail(err); }
});
$("dlgRemove").addEventListener("click", async () => {
  if (!confirm("Diese Pflanze wirklich ausreißen? Die Aufgabe wird gelöscht.")) return;
  try {
    await store.remove(openId);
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

/* ---------- Tick ---------- */
function tick() {
  if ($("gameView").hidden) return;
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

/* ---------- Start / Login ---------- */
function showGame() {
  $("loginView").hidden = true; $("gameView").hidden = false;
  renderPackets(); buildBeds(); renderBasket(); syncTestUI();
}
async function loadAndShow() {
  plants = lsGet(cacheKey(), []);       // sofort aus dem Cache zeigen
  showGame();
  try { plants = await store.load(); persist(); refreshBeds(true); renderBasket(); }
  catch (e) { banner("Offline oder Fehler – zeige den zuletzt gespeicherten Stand.", "err"); console.error(e); }
}
function showLogin() { $("gameView").hidden = true; $("loginView").hidden = false; $("userBox").hidden = true; }

async function init() {
  syncTestUI();
  if (!REMOTE) {
    banner("Lokal-Modus: Supabase ist noch nicht in config.js eingetragen. Die Daten bleiben nur in diesem Browser.", "info");
    return loadAndShow();
  }
  sb = window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_KEY);
  sb.auth.onAuthStateChange((ev, session) => {
    if (ev === "SIGNED_OUT") { user = null; plants = []; showLogin(); }
    else if (session && (!user || user.id !== session.user.id)) {
      user = session.user; $("userMail").textContent = user.email; $("userBox").hidden = false;
      setTimeout(loadAndShow, 0); // nicht im Auth-Callback awaiten
    }
  });
  const { data } = await sb.auth.getSession();
  if (!data.session) showLogin();
}
$("loginForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const msg = $("loginMsg"); msg.textContent = "Sende …";
  const { error } = await sb.auth.signInWithOtp({
    email: $("loginEmail").value.trim(),
    options: { emailRedirectTo: location.origin + location.pathname }
  });
  msg.textContent = error ? "Fehler: " + error.message : "Link gesendet! Schau in dein Postfach und klicke auf den Link.";
});
$("logoutBtn").addEventListener("click", () => sb.auth.signOut());
init();
