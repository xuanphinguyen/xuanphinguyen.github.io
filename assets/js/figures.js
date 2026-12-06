/* Interactive figures for blog posts and the homepage.
   Usage: <div data-fig="penalty"></div>, then Figures.mountAll().
   Figures: swarm, penalty, evals, group, topology, spark.
   All color comes from CSS tokens (see figures.css), so a theme switch
   restyles a figure without redrawing it. No dependencies. */
(() => {
"use strict";

const NS = "http://www.w3.org/2000/svg";
const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const mmss = s => { s = Math.max(0, Math.round(s)); const m = Math.floor(s / 60), x = s % 60; return m + ":" + String(x).padStart(2, "0"); };
let uid = 0;

function el(tag, attrs, parent, text) {
  const e = document.createElementNS(NS, tag);
  if (attrs) for (const k in attrs) if (attrs[k] != null) e.setAttribute(k, attrs[k]);
  if (text != null) e.textContent = text;
  if (parent) parent.appendChild(e);
  return e;
}
function h(tag, attrs, parent, html) {
  const e = document.createElement(tag);
  if (attrs) for (const k in attrs) if (attrs[k] != null) e.setAttribute(k, attrs[k]);
  if (html != null) e.innerHTML = html;
  if (parent) parent.appendChild(e);
  return e;
}
const scale = (d0, d1, r0, r1) => v => r0 + (v - d0) * (r1 - r0) / (d1 - d0);

/* ---------- tooltip ---------- */
let tip;
function showTip(html, e) {
  if (!tip) { tip = h("div", { class: "fx-tip", role: "status" }, document.body); }
  tip.innerHTML = html; tip.hidden = false;
  const r = tip.getBoundingClientRect();
  let x = e.clientX + 14, y = e.clientY + 14;
  if (x + r.width > innerWidth - 8) x = e.clientX - r.width - 14;
  if (y + r.height > innerHeight - 8) y = e.clientY - r.height - 14;
  tip.style.left = Math.max(8, x) + "px"; tip.style.top = Math.max(8, y) + "px";
}
function hideTip() { if (tip) tip.hidden = true; }
addEventListener("scroll", hideTip, { passive: true });

/* ---------- lifecycle helpers ---------- */
function onResize(host, fn) {
  let w = -1;
  const run = () => { const nw = Math.round(host.clientWidth); if (nw !== w && nw > 0) { w = nw; fn(); } };
  if ("ResizeObserver" in window) new ResizeObserver(run).observe(host);
  run();
}
function onVisible(host, fn, threshold = 0.3) {
  if (!("IntersectionObserver" in window)) return fn();
  const io = new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting) { io.disconnect(); fn(); } }, { threshold });
  io.observe(host);
}

/* ---------- generic line chart ---------- */
function nearest(pts, xv) { let best = null, bd = Infinity; for (const p of pts) { if (p[1] == null) continue; const d = Math.abs(p[0] - xv); if (d < bd) { bd = d; best = p; } } return best; }
function pathOf(pts, x, y) { let d = "", pen = false; for (const p of pts) { if (p[1] == null) { pen = false; continue; } d += (pen ? "L" : "M") + x(p[0]).toFixed(1) + "," + y(p[1]).toFixed(1); pen = true; } return d; }

function lineChart(host, o) {
  host.innerHTML = "";
  const W = Math.max(200, host.clientWidth), H = o.h || 200;
  const m = Object.assign({ t: 10, r: 14, b: 24, l: 38 }, o.margin || {});
  const x = scale(o.x[0], o.x[1], m.l, W - m.r), y = scale(o.y[0], o.y[1], H - m.b, m.t);
  const svg = el("svg", { class: "fx-svg", width: W, height: H, viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": o.label || "" }, host);
  const yf = o.yFmt || (v => v), xf = o.xFmt || (v => v);
  for (const t of o.yTicks) {
    el("line", { class: "fx-grid", x1: m.l, x2: W - m.r, y1: y(t), y2: y(t) }, svg);
    el("text", { class: "fx-tick", x: m.l - 7, y: y(t), dy: "0.32em", "text-anchor": "end" }, svg, yf(t));
  }
  for (const t of o.xTicks) {
    const px = x(t), anchor = px - m.l < 14 ? "start" : (W - m.r - px < 14 ? "end" : "middle");
    el("text", { class: "fx-tick", x: px, y: H - m.b + 15, "text-anchor": anchor }, svg, xf(t));
  }
  el("line", { class: "fx-axis", x1: m.l, x2: W - m.r, y1: H - m.b, y2: H - m.b }, svg);
  if (o.cursor != null) el("line", { class: "fx-cursor", x1: x(o.cursor), x2: x(o.cursor), y1: m.t - 2, y2: H - m.b }, svg);

  for (const s of o.series) {
    if (s.area) el("path", { class: "fx-area " + s.cls, d: pathOf(s.pts, x, y) + `L${x(s.pts.at(-1)[0])},${y(o.y[0])}L${x(s.pts[0][0])},${y(o.y[0])}Z` }, svg);
    el("path", { class: "fx-line " + s.cls, d: pathOf(s.pts, x, y) }, svg);
    if (s.dots) for (const p of s.pts) if (p[1] != null) el("circle", { class: "fx-dot " + s.cls, cx: x(p[0]), cy: y(p[1]), r: s.r || 4 }, svg);
  }
  // end labels, pushed apart with a leader line when they would collide
  const ends = o.series.filter(s => s.endLabel).map(s => { const p = s.pts.filter(d => d[1] != null).at(-1); return { s, p, py: y(p[1]), ly: y(p[1]) }; }).sort((a, b) => a.py - b.py);
  for (let i = 1; i < ends.length; i++) if (ends[i].ly - ends[i - 1].ly < 13) ends[i].ly = ends[i - 1].ly + 13;
  const lx = Math.max(...ends.map(e => x(e.p[0]))) + 10;
  for (const e of ends) {
    const px = x(e.p[0]);
    if (!e.s.dots) el("circle", { class: "fx-dot " + e.s.cls, cx: px, cy: e.py, r: 4 }, svg);
    if (Math.abs(e.ly - e.py) > 2 || lx - px > 12) el("path", { class: "fx-leader", fill: "none", d: `M${px + 5},${e.py} L${lx - 8},${e.py} L${lx - 3},${e.ly}` }, svg);
    el("text", { class: "fx-endlbl", x: lx, y: e.ly, dy: "0.32em" }, svg, e.s.endLabel);
  }
  if (o.cursor != null) for (const s of o.series) { const p = nearest(s.pts, o.cursor); if (p && Math.abs(p[0] - o.cursor) <= (o.cursorTol ?? 0.5)) el("circle", { class: "fx-dot " + s.cls, cx: x(p[0]), cy: y(p[1]), r: 5 }, svg); }

  // hover layer
  const hov = el("g", { style: "display:none" }, svg);
  const cross = el("line", { class: "fx-cross", y1: m.t, y2: H - m.b }, hov);
  const hd = o.series.map(s => el("circle", { class: "fx-dot " + s.cls, r: 5 }, hov));
  const hit = el("rect", { class: "fx-hit", x: m.l, y: 0, width: Math.max(0, W - m.l - m.r), height: H - m.b }, svg);
  const move = e => {
    const r = svg.getBoundingClientRect(), xv = o.x[0] + (e.clientX - r.left - m.l) * (o.x[1] - o.x[0]) / (W - m.l - m.r);
    const rows = []; let sx = null;
    o.series.forEach((s, i) => {
      const p = nearest(s.pts, xv);
      if (!p || (o.hoverTol && Math.abs(p[0] - xv) > o.hoverTol)) { hd[i].setAttribute("display", "none"); return; }
      hd[i].removeAttribute("display"); hd[i].setAttribute("cx", x(p[0])); hd[i].setAttribute("cy", y(p[1]));
      rows.push([s, p]); if (sx == null) sx = p[0];
    });
    if (!rows.length) { hov.style.display = "none"; hideTip(); return; }
    hov.style.display = ""; cross.setAttribute("x1", x(sx)); cross.setAttribute("x2", x(sx));
    showTip(o.tip(rows), e);
  };
  hit.addEventListener("pointermove", move);
  hit.addEventListener("pointerdown", move);
  hit.addEventListener("pointerleave", () => { hov.style.display = "none"; hideTip(); });
  return { svg, x, y, W, H, m };
}

/* ---------- data ---------- */
const DATA = () => window.SWARM_DATA;
function laneOrder() {
  const ag = DATA().swarm.agents, hues = ["var(--fx-a1)", "var(--fx-a2)", "var(--fx-a3)"];
  const founders = ag.filter(a => a.founder);
  const out = [];
  founders.forEach((f, i) => {
    out.push(Object.assign({ hue: hues[i % 3], child: false }, f));
    ag.filter(a => a.parent === f.name).forEach(c => out.push(Object.assign({ hue: hues[i % 3], child: true }, c)));
  });
  ag.filter(a => !out.some(o => o.name === a.name)).forEach(a => out.push(Object.assign({ hue: "var(--fx-muted)", child: true }, a)));
  return out;
}
const SHORT = { "hypothesis-fuzzer": "fuzzer", "alphabet-tester": "tester" };
const KIND = { d: "Direct message", r: "Reply", s: "Spawn", b: "Broadcast", w: "Board write" };

/* ---------- 1. swarm strip: one real swarm episode ---------- */
function swarm(host, opt = {}) {
  const compact = opt.compact === true || opt.compact === "true";
  const loop = opt.loop === true || opt.loop === "true";
  const sw = DATA().swarm, agents = laneOrder();
  const idx = Object.fromEntries(agents.map((a, i) => [a.name, i]));
  const T = Math.max(sw.seconds, ...sw.events.map(e => e[0])) * 1.01;
  const counts = sw.events.reduce((c, e) => (c[e[1]] = (c[e[1]] || 0) + 1, c), {});
  host.classList.add("fx");
  const chart = h("div", { class: "fx-chart" }, host);
  let bar, clock, replay;
  if (!compact) {
    bar = h("div", { class: "fx-bar" }, host);
    replay = h("button", { class: "fx-btn", type: "button" }, bar, "&#9654; Replay");
    clock = h("span", { class: "fx-clock", "aria-live": "off" }, bar);
    h("span", null, bar, `${agents.length} agents · ${counts.t} model calls · ${counts.d || 0} DMs · ${counts.s || 0} spawns · ${counts.w || 0} board writes`);
  }
  let progress = reducedMotion() ? 1 : 0, raf = 0, started = false, geom = null;

  function draw() {
    chart.innerHTML = "";
    const W = Math.max(280, chart.clientWidth);
    const narrow = W < 560;
    const LW = compact ? 2 : (narrow ? 74 : 132), R = compact ? 2 : 14;
    const top = compact ? 8 : 26, LH = compact ? 0 : (narrow ? 36 : 44);
    const H = compact ? (+opt.height || 96) : top + agents.length * LH + 6;
    const x = t => LW + (W - LW - R) * t / T;
    const ly = i => compact ? top + i * ((H - 2 * top) / Math.max(1, agents.length - 1)) : top + i * LH + LH / 2;
    const svg = el("svg", { class: "fx-svg", width: W, height: H, viewBox: `0 0 ${W} ${H}`, role: "img",
      "aria-label": `Timeline of one swarm episode: ${agents.length} agents over ${Math.round(sw.seconds / 60)} minutes, with model calls, messages, spawns and board writes.` }, chart);
    const cid = "fxclip" + (++uid);
    const clip = el("rect", { x: 0, y: 0, width: W, height: H });
    el("clipPath", { id: cid }, el("defs", null, svg)).appendChild(clip);

    if (!compact) {
      for (let s = 0; s <= sw.seconds; s += 600) {
        el("line", { class: "fx-grid", x1: x(s), x2: x(s), y1: top - 4, y2: H - 4 }, svg);
        if (!narrow || (s / 600) % 2 === 0) el("text", { class: "fx-tick", x: x(s), y: top - 10, "text-anchor": s === 0 ? "start" : "middle" }, svg, mmss(s));
      }
      agents.forEach((a, i) => {
        const g = el("g", { style: `--c:${a.hue}` }, svg);
        el("text", { class: "fx-lane-name", x: 0, y: ly(i) - (narrow ? 1 : 2) }, g, narrow ? (SHORT[a.name] || a.name) : a.name);
        el("text", { class: "fx-lane-sub", x: 0, y: ly(i) + (narrow ? 11 : 12) }, g, (a.child ? "child" : "founder") + " · " + a.turns + (narrow ? "" : " calls"));
        const hit = el("rect", { class: "fx-hitr", x: 0, y: ly(i) - LH / 2, width: LW - 6, height: LH }, g);
        hit.addEventListener("pointermove", e => showTip(`<b>${esc(a.name)}</b><br>${a.child ? "child of " + esc(a.parent) : "founder"} · ${a.turns} model calls<br>active ${mmss(a.t0)}–${mmss(a.t1)}`, e));
        hit.addEventListener("pointerleave", hideTip);
      });
    }
    const body = el("g", { "clip-path": `url(#${cid})` }, svg);
    agents.forEach((a, i) => {
      const g = el("g", { style: `--c:${a.hue}` }, body);
      if (compact) el("line", { class: "fx-lane", x1: x(a.t0), x2: x(a.t1), y1: ly(i), y2: ly(i) }, g);
      else el("rect", { class: "fx-lane-bg" + (a.child ? " child" : ""), x: x(a.t0), y: ly(i) - LH / 2 + 5, width: Math.max(2, x(a.t1) - x(a.t0)), height: LH - 10, rx: 5 }, g);
    });
    const tk = compact ? 4 : (narrow ? 7 : 9);
    const layers = { t: el("g", null, body), m: el("g", null, body), w: el("g", null, body) };
    for (const e of sw.events) {
      const [t, k] = e;
      if (k === "t") {
        const i = idx[e[2]]; if (i == null) continue;
        el("line", { class: "fx-tickm", style: `--c:${agents[i].hue}`, x1: x(t), x2: x(t), y1: ly(i) - tk, y2: ly(i) + tk }, layers.t);
      } else if (k === "w") {
        const i = idx[e[2]]; if (i == null || compact) continue;
        const s = narrow ? 5 : 6;
        const r = el("rect", { class: "fx-board", style: `--c:${agents[i].hue}`, x: x(t) - s / 2, y: ly(i) - tk - s - 1, width: s, height: s, rx: 1 }, layers.w);
        r.addEventListener("pointermove", ev => showTip(`<b>Board write</b> · ${esc(e[2])}<br>${mmss(t)}`, ev));
        r.addEventListener("pointerleave", hideTip);
      } else {
        const fi = idx[e[2]], ti = idx[e[3]]; if (fi == null || ti == null) continue;
        const xx = x(t), y1 = ly(fi), y2 = ly(ti);
        let bend = (compact ? 8 : 12) + Math.abs(y2 - y1) * .22;
        if (xx + bend * .75 > W - 2) bend = -bend; // near the right edge, bulge left instead
        const d = `M${xx},${y1} C${xx + bend},${y1} ${xx + bend},${y2} ${xx},${y2}`;
        const g = el("g", { style: `--c:${agents[fi].hue}` }, layers.m);
        el("path", { class: "fx-msg" + (k === "r" ? " reply" : k === "s" ? " spawn" : ""), d }, g);
        if (!compact) {
          el("circle", { class: "fx-msg-end", cx: xx, cy: y2, r: k === "s" ? 3.5 : 2.4 }, g);
          const hp = el("path", { class: "fx-hitp", d }, g);
          hp.addEventListener("pointermove", ev => showTip(`<b>${KIND[k]}</b><br>${esc(e[2])} → ${esc(e[3])}<br>${mmss(t)}`, ev));
          hp.addEventListener("pointerleave", hideTip);
        }
      }
    }
    // faint full-episode ghost under the animated reveal, so no frame is ever empty
    const ghost = body.cloneNode(true);
    ghost.removeAttribute("clip-path"); ghost.setAttribute("class", "fx-ghost"); ghost.setAttribute("aria-hidden", "true");
    svg.insertBefore(ghost, body);
    const ph = el("g", null, svg);
    const phl = el("line", { class: "fx-playhead", y1: compact ? 0 : top - 4, y2: H }, ph);
    const pht = compact ? null : el("text", { class: "fx-playhead-t", y: H - 2, dx: 4 }, ph);
    geom = { x, W, LW, clip, ph, phl, pht };
    paint();
  }
  function paint() {
    if (!geom) return;
    const t = progress * T, px = geom.x(t);
    geom.clip.setAttribute("width", progress >= 1 ? geom.W : Math.max(0, px));
    const show = progress > 0 && progress < 1;
    geom.ph.style.display = show ? "" : "none";
    geom.phl.setAttribute("x1", px); geom.phl.setAttribute("x2", px);
    if (geom.pht) { geom.pht.setAttribute("x", px); geom.pht.textContent = mmss(Math.min(t, sw.seconds)); }
    if (clock) clock.textContent = mmss(Math.min(t, sw.seconds)) + " / " + mmss(sw.seconds);
  }
  function play() {
    cancelAnimationFrame(raf);
    if (reducedMotion()) { progress = 1; paint(); return; }
    const dur = +opt.duration || (compact ? 5200 : 7000), t0 = performance.now();
    const step = now => {
      const u = Math.min(1, (now - t0) / dur);
      progress = u < .5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
      paint();
      if (u < 1) raf = requestAnimationFrame(step);
      else if (loop) setTimeout(() => { progress = 0; paint(); play(); }, 4000);
    };
    raf = requestAnimationFrame(step);
  }
  onResize(chart, draw);
  if (replay) replay.addEventListener("click", play);
  onVisible(host, () => { if (!started) { started = true; play(); } }, 0.2);
}

/* ---------- 2. power length penalty explorer ---------- */
function penalty(host) {
  host.classList.add("fx");
  const ctrl = h("div", { class: "fx-ctrl" }, host);
  const la = h("label", null, ctrl, `<span>exponent α</span>`);
  const a = h("input", { type: "range", min: 1, max: 2, step: 0.1, value: 1.5, "aria-label": "Exponent alpha" }, la);
  const ao = h("output", null, la, "1.5");
  const lk = h("label", null, ctrl, `<span>agents k</span>`);
  const k = h("input", { type: "range", min: 1, max: 8, step: 1, value: 3, "aria-label": "Number of agents k" }, lk);
  const ko = h("output", null, lk, "3");
  h("div", { class: "fx-legend" }, host, `<span class="fx-key acc">selected α</span><span class="fx-key ref">α = 1 and α = 2 for reference</span>`);
  const chart = h("div", { class: "fx-chart" }, host);
  const read = h("p", { class: "fx-readout", "aria-live": "polite" }, host);
  const ks = [1, 2, 3, 4, 5, 6, 7, 8];
  const draw = () => {
    const al = +a.value, kk = +k.value;
    ao.textContent = al.toFixed(1); ko.textContent = kk;
    const ser = (aa, cls, name, extra) => Object.assign({ cls, name, pts: ks.map(q => [q, Math.pow(q, 1 - aa)]) }, extra);
    const series = [];
    if (al !== 1) series.push(ser(1, "ref", "α = 1", { endLabel: "α = 1" }));
    if (al !== 2) series.push(ser(2, "ref", "α = 2", { endLabel: "α = 2" }));
    series.push(ser(al, "acc", "α = " + al.toFixed(1), { dots: true, endLabel: "α = " + al.toFixed(1) }));
    lineChart(chart, { h: 220, x: [1, 8], y: [0, 1.05], yTicks: [0, .25, .5, .75, 1], yFmt: v => Math.round(v * 100) + "%", xTicks: ks,
      xFmt: v => "k=" + v, cursor: kk, cursorTol: .4, margin: { r: 58, l: 42 }, series, hoverTol: .5,
      label: "Relative cost of splitting one job across k agents for different exponents alpha.",
      tip: rows => `<b>${Math.round(rows[0][1][0])} agent${rows[0][1][0] > 1 ? "s" : ""}</b><br>` + rows.map(([s, p]) => `<span class="sw" style="background:var(--fx-${s.cls === "acc" ? "accent" : "muted"})"></span>${esc(s.name)}: ${Math.round(p[1] * 100)}% of one agent`).join("<br>") });
    const r = Math.pow(kk, 1 - al);
    const keep = 1 - (Math.pow(.9, al) + (kk - 1) * Math.pow(.1 / (kk - 1), al));
    read.innerHTML = kk === 1 ? `With one agent the cost is the baseline. Move <b>k</b> to split the job.`
      : `Splitting one job evenly across <b>${kk}</b> agents costs <b>${Math.round(r * 100)}%</b> of one agent doing it alone at α = ${al.toFixed(1)}` +
        (al === 1 ? `: splitting is neutral.` : al >= 2 ? `: every split is rewarded, needed or not.` : `. The saving comes only from shorter contexts: a founder that keeps 90% of the work saves just <b>${Math.round(keep * 100)}%</b>.`);
  };
  a.addEventListener("input", draw); k.addEventListener("input", draw);
  onResize(chart, draw);
}

/* ---------- 3. eval curves r2 vs r3 ---------- */
function evals(host, opt = {}) {
  const metric = opt.metric || "aime";
  const ev = DATA().evals[metric];
  const cfg = metric === "aime"
    ? { y: [0.3, 1.0], t: [0.3, 0.5, 0.7, 0.9], name: "AIME 2026, avg@4" }
    : { y: [0.4, 0.72], t: [0.4, 0.5, 0.6, 0.7], name: "SWE-bench Verified, 100 tasks" };
  host.classList.add("fx");
  // data-legend="false" keeps the legend's space (so paired charts align) but hides it
  const lg = h("div", { class: "fx-legend" }, host, `<span class="fx-key s1">r2 · baseline length penalty</span><span class="fx-key s2">r3 · + power length penalty</span>`);
  if (opt.legend === "false") { lg.style.visibility = "hidden"; lg.setAttribute("aria-hidden", "true"); }
  const chart = h("div", { class: "fx-chart" }, host);
  const last = run => ev[run].at(-1)[1].toFixed(2);
  onResize(chart, () => lineChart(chart, {
    h: +opt.height || 220, x: [0, 2300], y: cfg.y, yTicks: cfg.t, yFmt: v => v.toFixed(1), xTicks: [0, 500, 1000, 1500, 2000],
    xFmt: v => v === 0 ? "step 0" : v, margin: { r: 62, l: 36 }, hoverTol: 40, label: cfg.name + " over training steps, r2 versus r3.",
    series: [{ cls: "s1", name: "r2", pts: ev.r2, endLabel: "r2 " + last("r2") }, { cls: "s2", name: "r3", pts: ev.r3, endLabel: "r3 " + last("r3") }],
    tip: rows => `<b>step ${rows[0][1][0]}</b><br>` + rows.map(([s, p]) => `<span class="sw" style="background:var(--fx-${s.cls})"></span>${s.name} ${p[1].toFixed(3)}`).join("<br>")
  }));
}

/* ---------- 4. sparkline (homepage cards) ---------- */
function spark(host, opt = {}) {
  const pts = DATA().evals[opt.metric || "aime"][opt.run || "r3"];
  const draw = () => {
    host.innerHTML = "";
    const W = Math.max(60, host.clientWidth), H = +opt.height || 44;
    const ys = pts.map(p => p[1]), lo = Math.min(...ys), hi = Math.max(...ys);
    const x = scale(0, pts.at(-1)[0], 3, W - 5), y = scale(lo, hi, H - 4, 4);
    const svg = el("svg", { class: "fx-spark", width: W, height: H, viewBox: `0 0 ${W} ${H}`, "aria-hidden": "true" }, host);
    const d = pathOf(pts, x, y);
    el("path", { class: "fx-area acc", d: d + `L${x(pts.at(-1)[0])},${H}L${x(0)},${H}Z` }, svg);
    el("path", { class: "fx-line acc", d, style: "stroke-width:1.6" }, svg);
    el("circle", { class: "fx-dot acc", cx: x(pts.at(-1)[0]), cy: y(pts.at(-1)[1]), r: 3.5 }, svg);
  };
  onResize(host, draw);
}

/* ---------- 5. GRPO group diagram (animated) ---------- */
function group(host) {
  const R = [1, 0, 1, 1, 0, 1, 0, 1];
  const mean = R.reduce((a, b) => a + b, 0) / R.length;
  host.classList.add("fx", "fx-g");
  const chart = h("div", { class: "fx-chart" }, host);
  const bar = h("div", { class: "fx-bar" }, host);
  const replay = h("button", { class: "fx-btn", type: "button" }, bar, "&#9654; Replay");
  h("span", null, bar, `Illustrative rewards for one math task, G = 8 rollouts. Mean r̄ = ${mean.toFixed(3)}.`);
  let timers = [], root;
  const hues = ["var(--fx-a1)", "var(--fx-a2)", "var(--fx-a3)"];
  function draw() {
    chart.innerHTML = "";
    const W = Math.max(300, chart.clientWidth), narrow = W < 600;
    const cols = narrow ? 4 : 8, rows = narrow ? 2 : 1;
    const LW = narrow ? 0 : 92, RM = narrow ? 0 : 56, gap = narrow ? 10 : 12;
    const tw = (W - LW - RM - gap * (cols - 1)) / cols;
    const taskH = 26, fanH = narrow ? 26 : 40, tileH = 56, barH = narrow ? 40 : 54, advH = 26, rowGap = 26;
    const rowH = tileH + 10 + barH + 16 + advH * 2 + 14;
    const H = taskH + fanH + rows * rowH + (rows - 1) * rowGap + 4;
    const svg = el("svg", { class: "fx-svg", width: W, height: H, viewBox: `0 0 ${W} ${H}`, role: "img",
      "aria-label": "One task is rolled out as 8 swarms. Each swarm gets one reward; its advantage, reward minus the group mean, applies to every token of every agent in it." }, chart);
    root = el("g", null, svg);
    const cx = LW + (W - LW - RM) / 2;
    el("rect", { class: "fx-g-task", x: cx - 44, y: 0, width: 88, height: taskH, rx: 13 }, root);
    el("text", { class: "fx-g-task-t", x: cx, y: taskH / 2, dy: "0.34em", "text-anchor": "middle" }, root, "one task");
    R.forEach((r, i) => {
      const c = i % cols, rw = Math.floor(i / cols);
      const x0 = LW + c * (tw + gap), y0 = taskH + fanH + rw * (rowH + rowGap), mx = x0 + tw / 2;
      if (rw === 0) el("path", { class: "fx-g-fan", d: `M${cx},${taskH} C${cx},${taskH + fanH * .6} ${mx},${taskH + fanH * .4} ${mx},${y0}`, style: `transition-delay:${i * 40}ms` }, root);
      const g = el("g", { style: `--d:${i}` }, root);
      el("rect", { class: "fx-g-tile", x: x0, y: y0, width: tw, height: tileH, rx: 7, style: `transition-delay:${i * 70}ms` }, g);
      const pos = [[mx - tw * .2, y0 + 14], [mx + tw * .2, y0 + 14], [mx, y0 + 29]];
      el("line", { class: "fx-g-link", x1: pos[0][0], y1: pos[0][1], x2: pos[1][0], y2: pos[1][1], style: `transition-delay:${i * 70}ms` }, g);
      el("line", { class: "fx-g-link", x1: pos[1][0], y1: pos[1][1], x2: pos[2][0], y2: pos[2][1], style: `transition-delay:${i * 70}ms` }, g);
      el("line", { class: "fx-g-link", x1: pos[0][0], y1: pos[0][1], x2: pos[2][0], y2: pos[2][1], style: `transition-delay:${i * 70}ms` }, g);
      pos.forEach((p, j) => el("circle", { class: "fx-g-agent", cx: p[0], cy: p[1], r: 5, style: `--c:${hues[j]};transition-delay:${i * 70}ms;animation-delay:${(i * 130 + j * 300) % 900}ms` }, g));
      el("text", { class: "fx-g-lbl", x: mx, y: y0 + tileH - 7, "text-anchor": "middle", style: `transition-delay:${i * 70}ms` }, g, "swarm " + (i + 1));
      const by = y0 + tileH + 10, bw = Math.min(22, tw * .4);
      el("rect", { class: "fx-g-track", x: mx - bw / 2, y: by, width: bw, height: barH, rx: 3 }, g);
      if (r > 0) el("rect", { class: "fx-g-fill", x: mx - bw / 2, y: by + barH * (1 - r), width: bw, height: barH * r, rx: 3, style: `transition-delay:${i * 60}ms` }, g);
      el("text", { class: "fx-g-val", x: mx, y: by + barH + 12, "text-anchor": "middle", style: `transition-delay:${i * 60}ms` }, g, "r = " + r);
      const zy = by + barH + 16 + advH, adv = r - mean, ah = Math.abs(adv) / 1 * advH;
      el("line", { class: "fx-g-zero", x1: x0 + 4, x2: x0 + tw - 4, y1: zy, y2: zy }, g);
      el("rect", { class: "fx-g-adv " + (adv >= 0 ? "pos" : "neg"), x: mx - bw / 2, y: adv >= 0 ? zy - ah : zy, width: bw, height: Math.max(1, ah), rx: 2, style: `transition-delay:${i * 60}ms` }, g);
      el("text", { class: "fx-g-val adv", x: mx, y: adv >= 0 ? zy + 13 : zy - 5, "text-anchor": "middle", style: `transition-delay:${300 + i * 60}ms` }, g, (adv >= 0 ? "+" : "−") + Math.abs(adv).toFixed(2));
      if (c === 0 && !narrow) {
        el("text", { class: "fx-g-rowlbl", x: 0, y: y0 + tileH / 2, dy: "0.32em" }, root, "rollouts");
        el("text", { class: "fx-g-rowlbl", x: 0, y: by + barH / 2, dy: "0.32em" }, root, "reward rᵢ");
        el("text", { class: "fx-g-rowlbl", x: 0, y: zy, dy: "0.32em" }, root, "advantage Aᵢ");
      }
      if (c === 0) {
        const my = by + barH * (1 - mean), rowRight = LW + (Math.min(cols, R.length - rw * cols)) * (tw + gap) - gap;
        el("line", { class: "fx-g-mean", x1: x0 - 2, x2: rowRight + 2, y1: my, y2: my }, root);
        if (rw === 0 && !narrow) el("text", { class: "fx-g-mean-t", x: rowRight + 8, y: my, dy: "0.32em" }, root, "r̄ = " + mean.toFixed(2));
      }
    });
    apply(stage);
  }
  let stage = 0;
  function apply(s) {
    stage = s;
    if (!root) return;
    for (let i = 1; i <= 5; i++) root.classList.toggle("st" + i, s >= i);
    host.classList.toggle("fx-g-run", s === 2);
  }
  function play() {
    timers.forEach(clearTimeout); timers = [];
    if (reducedMotion()) { apply(5); return; }
    apply(0);
    const seq = [[1, 80], [2, 700], [3, 2150], [4, 2950], [5, 3750]];
    for (const [s, t] of seq) timers.push(setTimeout(() => apply(s), t));
  }
  onResize(chart, draw);
  replay.addEventListener("click", play);
  onVisible(host, play, 0.2);
}

/* ---------- 6. topology: call tree vs population ---------- */
function topology(host) {
  host.classList.add("fx", "fx-topo");
  const anim = !reducedMotion();
  const panel = (title, sub) => { const d = h("div", null, host); h("h4", null, d, title); h("p", null, d, sub); return d; };
  const mk = (p, label) => {
    const svg = el("svg", { class: "fx-svg", viewBox: "0 0 360 230", width: "100%", role: "img", "aria-label": label }, p);
    const id = "fxa" + (++uid);
    const mrk = el("marker", { id, viewBox: "0 0 10 10", refX: 9, refY: 5, markerWidth: 7, markerHeight: 7, orient: "auto-start-reverse" }, el("defs", null, svg));
    el("path", { class: "fx-t-head", d: "M0,0 L10,5 L0,10 z" }, mrk);
    return [svg, `url(#${id})`];
  };
  const pulse = (svg, d, cls, dur, begin) => {
    if (!anim) return;
    const c = el("circle", { class: "fx-t-pulse " + (cls || ""), r: 3.2 }, svg);
    const m = el("animateMotion", { dur: dur + "s", begin: begin + "s", repeatCount: "indefinite", path: d, keyPoints: "0;1;1", keyTimes: "0;0.45;1", calcMode: "linear" }, c);
    el("animate", { attributeName: "opacity", values: "0;1;1;0;0", keyTimes: "0;0.05;0.42;0.47;1", dur: dur + "s", begin: begin + "s", repeatCount: "indefinite" }, c);
    return m;
  };

  // call tree
  const [t, A] = mk(panel("Standard: a call tree", "A parent hands a child a task and waits for its result."), "Call tree: a root agent spawns three children and one grandchild; each parent awaits its child.");
  const box = (x, y, w, label) => { el("rect", { class: "fx-t-box", x: x - w / 2, y, width: w, height: 30, rx: 6 }, t); el("text", { class: "fx-t-lbl", x, y: y + 15, dy: "0.34em", "text-anchor": "middle" }, t, label); };
  const edges = [[180, 46, 70, 96], [180, 46, 180, 96], [180, 46, 290, 96], [180, 126, 180, 176]];
  edges.forEach(([x1, y1, x2, y2], i) => {
    const d = `M${x1},${y1} C${x1},${(y1 + y2) / 2} ${x2},${(y1 + y2) / 2} ${x2},${y2 - 2}`;
    el("path", { class: "fx-t-edge", d, "marker-end": A }, t);
    pulse(t, d, "down", 4, i * 0.6);
  });
  box(180, 16, 70, "root"); box(70, 96, 76, "child"); box(180, 96, 76, "child"); box(290, 96, 76, "child"); box(180, 176, 100, "grandchild");
  el("text", { class: "fx-t-note", x: 222, y: 35 }, t, "spawn, then await");

  // population
  const [p] = mk(panel("Population mode: a society of peers", "Founders start together; any agent spawns, messages anyone and writes the board."), "Population: three founders, two spawned children, messages between any agents, and a shared board.");
  const hues = ["var(--fx-a1)", "var(--fx-a2)", "var(--fx-a3)"];
  const F = [[70, 46], [180, 46], [290, 46]], C = [[110, 128, 0], [300, 128, 2]];
  C.forEach(([x, y, pi]) => el("path", { class: "fx-t-spawn", style: `--c:${hues[pi]}`, d: `M${F[pi][0]},${F[pi][1] + 16} L${x},${y - 14}` }, p));
  const msgs = [[F[0], F[1], -26], [F[1], F[2], -26], [F[2], [C[0][0], C[0][1]], 30], [[C[1][0], C[1][1]], F[0], 40], [F[1], [C[1][0], C[1][1]], -20]];
  msgs.forEach(([a, b, bend], i) => {
    const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2 + bend;
    const d = `M${a[0]},${a[1]} Q${mx},${my} ${b[0]},${b[1]}`;
    el("path", { class: "fx-t-msg", d }, p);
    pulse(p, d, "", 3.2, i * 0.7);
  });
  el("rect", { class: "fx-t-board", x: 120, y: 182, width: 120, height: 34, rx: 6 }, p);
  el("text", { class: "fx-t-lbl", x: 180, y: 199, dy: "0.34em", "text-anchor": "middle" }, p, "shared board");
  [[F[1][0], F[1][1] + 16], [C[0][0], C[0][1] + 14], [C[1][0], C[1][1] + 14]].forEach(([x, y]) => el("path", { class: "fx-t-boardw", d: `M${x},${y} L${Math.min(230, Math.max(130, x))},182` }, p));
  F.forEach(([x, y], i) => { el("circle", { class: "fx-t-agent", style: `--c:${hues[i]}`, cx: x, cy: y, r: 16 }, p); el("text", { class: "fx-t-lbl", x, y, dy: "0.34em", "text-anchor": "middle" }, p, "F" + (i + 1)); });
  C.forEach(([x, y, pi], i) => { el("circle", { class: "fx-t-agent child", style: `--c:${hues[pi]}`, cx: x, cy: y, r: 13 }, p); el("text", { class: "fx-t-lbl", x, y, dy: "0.34em", "text-anchor": "middle" }, p, "c" + (i + 1)); });
}

/* ---------- post enhancements ---------- */
function enhance(root = document) {
  // KaTeX auto-render, if loaded
  if (window.renderMathInElement) {
    renderMathInElement(root.body || root, { delimiters: [{ left: "$$", right: "$$", display: true }, { left: "\\[", right: "\\]", display: true }, { left: "\\(", right: "\\)", display: false }], throwOnError: false });
  }
  // copy buttons on code blocks
  root.querySelectorAll("pre[data-copy]").forEach(pre => {
    const b = h("button", { class: "copy", type: "button", "aria-label": "Copy code" }, pre, "Copy");
    b.addEventListener("click", async () => {
      try { await navigator.clipboard.writeText(pre.querySelector("code").innerText); b.textContent = "Copied"; }
      catch { b.textContent = "Select and copy"; }
      setTimeout(() => (b.textContent = "Copy"), 1600);
    });
  });
  // scrollspy for any table of contents
  const links = [...root.querySelectorAll(".toc a[href^='#']")];
  if (links.length && "IntersectionObserver" in window) {
    const io = new IntersectionObserver(es => {
      for (const e of es) if (e.isIntersecting) links.forEach(a => a.classList.toggle("is-active", a.getAttribute("href") === "#" + e.target.id));
    }, { rootMargin: "-40% 0px -55% 0px" });
    links.forEach(a => { const s = root.getElementById(a.getAttribute("href").slice(1)); if (s) io.observe(s); });
  }
  // reading progress
  const prog = root.querySelector(".read-progress");
  if (prog) {
    const upd = () => { const d = document.documentElement, max = d.scrollHeight - innerHeight; prog.style.transform = `scaleX(${max > 0 ? Math.min(1, scrollY / max) : 0})`; };
    addEventListener("scroll", upd, { passive: true }); upd();
  }
}

/* ---------- theme toggle (light / dark), remembered per viewer ---------- */
function themeToggle() {
  document.querySelectorAll("[data-theme-toggle]").forEach(btn => {
    const cur = () => document.documentElement.dataset.theme || (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
    const label = () => btn.setAttribute("aria-label", cur() === "dark" ? "Switch to light theme" : "Switch to dark theme");
    label();
    btn.addEventListener("click", () => {
      const next = cur() === "dark" ? "light" : "dark";
      document.documentElement.dataset.theme = next;
      try { localStorage.setItem("theme", next); } catch {}
      label();
    });
  });
}

const REG = { swarm, penalty, evals, spark, group, topology };
function mountAll(root = document) {
  root.querySelectorAll("[data-fig]").forEach(n => {
    if (n.dataset.mounted) return;
    const fn = REG[n.dataset.fig]; if (!fn) return;
    n.dataset.mounted = "1";
    try { fn(n, Object.assign({}, n.dataset)); }
    catch (err) { n.innerHTML = `<p class="fx-readout">This figure could not be drawn (${esc(err.message)}).</p>`; }
  });
}

/* a post can add its own figures: Figures.register("name", (host, opts) => {...}) */
function register(name, fn) { REG[name] = fn; }

window.Figures = { mountAll, enhance, themeToggle, register, lineChart, showTip, hideTip, onResize, onVisible, el, h, esc, ...REG };
})();
