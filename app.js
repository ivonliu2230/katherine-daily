const START = new Date(2026, 0, 1);
const store = JSON.parse(localStorage.getItem("kdc") || "{}"); // {"YYYY-MM-DD":{math:true,earth:true}}
const save = () => localStorage.setItem("kdc", JSON.stringify(store));
const key = d => d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
const dayNum = d => Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()) - START) / 864e5);
const real = () => { const n = new Date(); return new Date(n.getFullYear(), n.getMonth(), n.getDate()); };
let cur = real();
const LEVELS = { regents: { name: "Regents prep", min: 2 }, hard: { name: "Hard", min: 3 }, expert: { name: "Expert", min: 4 } };
let level = localStorage.getItem("kdc_level") || "hard";
if (!LEVELS[level]) level = "hard";

function parseNum(s) {
  s = s.trim().replace(/[,\s]/g, "").replace("−", "-");
  const m = s.match(/^(-?\d+\.?\d*)\/(\d+\.?\d*)$/);
  return m ? parseFloat(m[1]) / parseFloat(m[2]) : parseFloat(s);
}
const esc = t => t.replace(/</g, "&lt;");

function seededShuffle(arr, seed) {
  const a = arr.slice();
  let s = seed >>> 0;
  const rnd = () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

function card(el, kind, label, fullBank, cls) {
  const k = key(cur), n = dayNum(cur);
  const weekend = cur.getDay() === 0 || cur.getDay() === 6;
  const bank0 = fullBank.filter(x => x.comp === weekend);
  const minD = weekend ? 0 : LEVELS[level].min;
  const lv = bank0.filter(x => x.d >= minD);
  const bank = lv.length >= 10 ? seededShuffle(lv, 7 + lv.length) : seededShuffle(bank0, 11 + bank0.length);
  // count only days of the same type (weekday / weekend) so problems never repeat until the pool is exhausted
  const full = Math.floor(n / 7), dow = (cur.getDay() + 6) % 7; // Mon=0..Sun=6
  const seq = weekend ? full * 2 + (dow - 5) : full * 5 + dow;
  const off = weekend ? 3 : 7; // offset so the first days aren't always the oldest problems
  const idx = ((seq + off) % bank.length + bank.length) % bank.length;
  const p = bank[idx];
  const done = store[k] && store[k][kind];
  el.className = "card " + cls;
  el.innerHTML = `
    <h2>${label} ${done ? '<span class="done">✔ done</span>' : ""}</h2>
    <span class="tag">${weekend ? "🏆 Weekend challenge" : "📝 " + LEVELS[level].name}</span><span class="tag">${esc(p.r || p.t)}</span><span class="tag">Difficulty ${"★".repeat(p.d)}${"☆".repeat(5 - p.d)}</span>
    <div class="q">${esc(p.q)}</div>
    ${p.ans !== undefined
      ? `<input type="text" placeholder="Type your answer here" autocomplete="off" autocapitalize="off" spellcheck="false" inputmode="text" enterkeyhint="done"> <button class="primary chk">Check</button> <button class="bks" title="Delete last character">⌫</button> <button class="clr" title="Clear">Clear</button>`
      : `<textarea placeholder="Write your reasoning here first…"></textarea>`}
    <div><button class="hint">💡 Hint</button> <button class="sol">📖 Solution</button>
    ${p.ans === undefined ? '<button class="mark">I got it ✔</button>' : ""}</div>
    <div class="out"></div>`;
  const out = el.querySelector(".out");
  const show = (html) => out.innerHTML = '<div class="box">' + html + "</div>";
  const mark = () => { (store[k] = store[k] || {})[kind] = true; save(); render(); };
  el.querySelector(".hint").onclick = () => show("💡 " + esc(p.h));
  el.querySelector(".sol").onclick = () => show("📖 " + (p.ans !== undefined ? "<b>Answer: " + p.ans + "</b><br>" : "") + esc(p.s));
  const chk = el.querySelector(".chk");
  if (chk) {
    const go = () => {
      const v = parseNum(el.querySelector("input").value);
      if (isNaN(v)) return show("Enter a number (fractions like 3/4 are OK).");
      if (Math.abs(v - p.ans) <= (p.tol || 1e-6)) { show('<span class="ok">🎉 Correct!</span>'); setTimeout(mark, 900); }
      else show('<span class="bad">Not yet — try again, or open a hint.</span>');
    };
    chk.onclick = go;
    const inp = el.querySelector("input");
    el.querySelector(".bks").onclick = () => { inp.value = inp.value.slice(0, -1); inp.focus(); };
    el.querySelector(".clr").onclick = () => { inp.value = ""; inp.focus(); };
    // on-screen keypad: works even when the physical/virtual keyboard cannot type into the page
    const pad = document.createElement("div");
    pad.className = "pad";
    ["7","8","9","4","5","6","1","2","3","-","0",".","/"].forEach(c => {
      const b = document.createElement("button");
      b.type = "button"; b.textContent = c;
      b.onclick = () => { inp.value += c; };
      pad.appendChild(b);
    });
    el.querySelector(".clr").after(pad);
    el.querySelector("input").onkeydown = e => e.key === "Enter" && go();
  }
  const mk = el.querySelector(".mark");
  if (mk) mk.onclick = mark;
}

function stats() {
  let streak = 0, d = real();
  if (!(store[key(d)] && store[key(d)].math && store[key(d)].earth)) d.setDate(d.getDate() - 1);
  while (store[key(d)] && store[key(d)].math && store[key(d)].earth) { streak++; d.setDate(d.getDate() - 1); }
  document.getElementById("streak").textContent = streak;
  document.getElementById("total").textContent = Object.values(store).reduce((a, v) => a + (v.math ? 1 : 0) + (v.earth ? 1 : 0), 0);
}

function render() {
  document.getElementById("date").textContent = cur.toLocaleDateString("en-US", { weekday: "long", year: "numeric", month: "long", day: "numeric" });
  card(document.getElementById("math"), "math", "📐 Math: Algebra & Geometry", MATH, "");
  card(document.getElementById("earth"), "earth", "🌍 Earth & Space Science", EARTH, "earth");
  stats();
}
document.getElementById("prev").onclick = () => { cur.setDate(cur.getDate() - 1); render(); };
document.getElementById("next").onclick = () => { cur.setDate(cur.getDate() + 1); render(); };
document.getElementById("today").onclick = () => { cur = real(); render(); };
const lvSel = document.getElementById("level");
lvSel.value = level;
lvSel.onchange = () => { level = lvSel.value; localStorage.setItem("kdc_level", level); render(); };

// ---- export / import progress (merge) ----
const msg = t => document.getElementById("syncmsg").textContent = t;
document.getElementById("exp").onclick = () => {
  document.getElementById("code").value = "KDC1:" + btoa(JSON.stringify(store));
  msg("Code created. Press Copy, then paste it on the other device.");
};
document.getElementById("cpy").onclick = async () => {
  const c = document.getElementById("code"); c.select();
  try { await navigator.clipboard.writeText(c.value); msg("Copied!"); } catch (e) { document.execCommand("copy"); msg("Copied (or press Ctrl/Cmd+C)."); }
};
document.getElementById("imp").onclick = () => {
  try {
    const t = document.getElementById("code").value.trim();
    if (!t.startsWith("KDC1:")) throw new Error("bad");
    const o = JSON.parse(atob(t.slice(5)));
    let n = 0;
    for (const d of Object.keys(o)) for (const k of ["math", "earth"]) if (o[d] && o[d][k] && !(store[d] && store[d][k])) { (store[d] = store[d] || {})[k] = true; n++; }
    save(); render(); msg("Imported. " + n + " new completed problem(s) added.");
  } catch (e) { msg("That code is not valid. Please copy the whole code again."); }
};
render();
