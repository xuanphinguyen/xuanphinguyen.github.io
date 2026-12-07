/* Night Lab site script. Loaded with `defer` on every page (after KaTeX when a
   page sets `math: true`). Handles:
   - publication filter chips ("selected work", "all", topics) + "show all"
   - post table of contents built from the post's h2 headings
   - copy buttons on code blocks, figures, math, theme toggle (via figures.js)
   - the ⌘K / Ctrl+K / "/" search palette over /search.json */
(() => {
"use strict";
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

/* ---------- publications ---------- */
document.querySelectorAll("[data-pubs]").forEach(list => {
  const block = list.closest("[data-pub-block]") || document;
  const chips = block.querySelector("[data-pub-chips]");
  const toggle = block.querySelector("[data-pubs-toggle]");
  const rows = [...list.children];
  const LIMIT = +list.dataset.limit || 0;
  let filter = list.dataset.default || "all", expanded = false;
  function apply() {
    const match = rows.filter(r => filter === "selected" ? r.hasAttribute("data-selected") : filter === "all" || r.dataset.topic === filter);
    const cap = filter === "selected" || expanded || !LIMIT ? Infinity : LIMIT;
    rows.forEach(r => (r.hidden = true));
    match.forEach((r, i) => (r.hidden = i >= cap));
    if (toggle) {
      toggle.hidden = filter === "selected" || !LIMIT || match.length <= LIMIT;
      toggle.textContent = expanded ? "show fewer" : `show all ${match.length}`;
      toggle.setAttribute("aria-expanded", String(expanded));
    }
  }
  if (chips) chips.addEventListener("click", e => {
    const b = e.target.closest(".chip"); if (!b) return;
    filter = b.dataset.filter; expanded = false;
    chips.querySelectorAll(".chip").forEach(c => c.setAttribute("aria-pressed", String(c === b)));
    apply();
  });
  if (toggle) toggle.addEventListener("click", () => { expanded = !expanded; apply(); });
  apply();
});

/* ---------- post: table of contents from h2 headings ---------- */
const toc = document.querySelector(".post .toc");
if (toc) {
  const heads = [...document.querySelectorAll(".post-body > h2[id]")];
  const cite = document.getElementById("cite");
  const items = heads.map(h => [h.id, h.textContent]).concat(cite ? [["cite", "Cite"]] : []);
  if (items.length > 1) {
    toc.querySelector("ol").innerHTML = items.map(([id, t]) => `<li><a href="#${esc(id)}">${esc(t)}</a></li>`).join("");
    toc.hidden = false;
  }
}

/* ---------- figures, math, copy buttons, theme ---------- */
document.querySelectorAll(".post-body .highlighter-rouge pre.highlight").forEach(p => p.setAttribute("data-copy", ""));
if (window.Figures) { Figures.mountAll(); Figures.enhance(); Figures.themeToggle(); }

/* ---------- search palette ---------- */
const trigger = document.getElementById("palette-open");
const root = document.getElementById("palette");
if (!trigger || !root) return;
const input = root.querySelector("input");
const list = root.querySelector("ul");
const src = document.currentScript?.dataset.search || trigger.dataset.search || "/search.json";
let items = null, loading = null;

/* acronyms of hyphenated terms, so "moe" finds Mixture-of-Experts and "rag" finds SFR-RAG */
const acr = t => (t.match(/[A-Za-z]+(?:-[A-Za-z]+)+/g) || []).map(w => w.split("-").map(x => x[0]).join("")).join(" ");
function load() {
  if (items || loading) return loading;
  loading = fetch(src).then(r => r.json()).then(data => {
    items = data.map(i => Object.assign(i, { x: ((i.x || "") + " " + (i.k === "paper" ? acr(i.t) : "")).toLowerCase() }));
    render();
  }).catch(() => { items = []; list.innerHTML = `<li class="palette-empty" role="option" aria-disabled="true">Search is unavailable right now.</li>`; });
  return loading;
}

/* score: whole-word and prefix hits in the title rank first, then title substrings,
   then keyword substrings; a loose subsequence on the title is only a last resort */
function score(q, it) {
  const t = it.t.toLowerCase(), x = (it.s + " " + (it.x || "")).toLowerCase();
  const at = t.indexOf(q);
  if (at >= 0) {
    const start = at === 0 || /[\s\-:(]/.test(t[at - 1]);
    return { s: 1000 + (start ? 300 : 0) - at, hit: [at, at + q.length] };
  }
  const words = q.split(/\s+/).filter(Boolean);
  if (words.every(w => t.includes(w) || x.includes(w))) return { s: 600 - words.filter(w => !t.includes(w)).length * 50, hit: null };
  let ti = 0, first = -1, last = -1;
  for (const ch of q.replace(/\s+/g, "")) { const f = t.indexOf(ch, ti); if (f < 0) return null; if (first < 0) first = f; last = f; ti = f + 1; }
  return last - first + 1 <= q.length * 2 ? { s: 100 - (last - first), hit: null } : null;
}
let shown = [], active = 0, lastFocus = null;
function render() {
  if (!items) { list.innerHTML = `<li class="palette-empty" role="option" aria-disabled="true">Loading…</li>`; return; }
  const q = input.value.trim().toLowerCase();
  if (!q) shown = items.filter(i => i.k !== "paper").slice(0, 9).map(i => ({ i, hit: null }));
  else shown = items.map(i => { const r = score(q, i); return r ? { i, sc: r.s, hit: r.hit } : null; })
    .filter(Boolean).sort((x, y) => y.sc - x.sc);
  if (q && shown.some(r => r.sc >= 500)) shown = shown.filter(r => r.sc >= 500);
  shown = shown.slice(0, 12);
  active = Math.min(active, Math.max(0, shown.length - 1));
  list.innerHTML = shown.length ? shown.map(({ i, hit }, n) => {
    const t = hit ? esc(i.t.slice(0, hit[0])) + "<mark>" + esc(i.t.slice(hit[0], hit[1])) + "</mark>" + esc(i.t.slice(hit[1])) : esc(i.t);
    return `<li role="option" id="pal-${n}" aria-selected="${n === active}" data-n="${n}"><span class="k">${esc(i.k)}</span><span class="t">${t}</span><span class="s">${esc(i.s)}</span></li>`;
  }).join("") : `<li class="palette-empty" role="option" aria-disabled="true">No matches. Try “rl”, “moe” or “seallms”.</li>`;
  input.setAttribute("aria-activedescendant", shown.length ? "pal-" + active : "");
}
function move(d) {
  if (!shown.length) return;
  active = (active + d + shown.length) % shown.length;
  list.querySelectorAll("li[role=option]").forEach((li, n) => li.setAttribute("aria-selected", String(n === active)));
  input.setAttribute("aria-activedescendant", "pal-" + active);
  const li = list.querySelector(`#pal-${active}`); if (li) li.scrollIntoView({ block: "nearest" });
}
function go(n) {
  const it = shown[n]; if (!it) return;
  close();
  /* index urls resolve against search.json itself, so the index works from any folder */
  const url = new URL(it.i.url, new URL(src, location.href)).href;
  if (/^(https?|mailto):/.test(url) && new URL(url).origin !== location.origin) {
    /* a real link click rather than window.open, which sandboxed frames refuse */
    const a = Object.assign(document.createElement("a"), { href: url, target: "_blank", rel: "noopener" });
    document.body.appendChild(a); a.click(); a.remove();
  } else location.href = url;
}
function open() {
  if (!root.hidden) return;
  lastFocus = document.activeElement;
  root.hidden = false; input.value = ""; active = 0; render(); load();
  document.body.style.overflow = "hidden";
  input.focus();
}
function close() {
  if (root.hidden) return;
  root.hidden = true; document.body.style.overflow = "";
  (lastFocus && lastFocus !== document.body && document.contains(lastFocus) ? lastFocus : trigger).focus();
}
trigger.addEventListener("click", open);
trigger.addEventListener("pointerenter", load, { once: true });
root.addEventListener("click", e => {
  if (e.target.closest("[data-close]")) return close();
  const li = e.target.closest("li[data-n]"); if (li) go(+li.dataset.n);
});
list.addEventListener("pointermove", e => { const li = e.target.closest("li[data-n]"); if (li && +li.dataset.n !== active) { active = +li.dataset.n; move(0); } });
input.addEventListener("input", () => { active = 0; render(); });
input.addEventListener("keydown", e => {
  if (e.key === "ArrowDown") { e.preventDefault(); move(1); }
  else if (e.key === "ArrowUp") { e.preventDefault(); move(-1); }
  else if (e.key === "Enter") { e.preventDefault(); go(active); }
  else if (e.key === "Escape") { e.preventDefault(); close(); }
  else if (e.key === "Tab") { e.preventDefault(); }
});
document.addEventListener("keydown", e => {
  const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName) || document.activeElement?.isContentEditable;
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); root.hidden ? open() : close(); }
  else if (e.key === "/" && !typing && root.hidden) { e.preventDefault(); open(); }
  else if (e.key === "Escape" && !root.hidden) close();
});
// show the right shortcut hint on non-Mac platforms
if (!/Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent)) document.querySelectorAll("kbd[data-mod]").forEach(k => (k.textContent = "Ctrl K"));
})();
