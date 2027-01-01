/* Figures for the collective-intelligence post, ported from the swarm-RL report.
   Registers: lifecycle, evolution, talk, behaviors, explorer (with the full traces), training.
   Data: window.SWARM_REPORT (report-data.js). Colors come from theme tokens. */
(() => {
"use strict";
const F = window.Figures, D = window.SWARM_REPORT;
if (!F || !D) return;
const { el, h, esc, showTip, hideTip, onResize, lineChart } = F;
const SRC = ["scaleswe-solo", "scaleswe-founders3", "i3hard-solo", "i3hard-founders3"];
const SRC_LABEL = { "scaleswe-solo": "SWE · solo", "scaleswe-founders3": "SWE · 3 founders", "i3hard-solo": "Math · solo", "i3hard-founders3": "Math · 3 founders" };
const pct = (v, d) => v == null ? "–" : (v * 100).toFixed(d ?? (v < 0.1 && v > 0 ? 1 : 0)) + "%";
const kfmt = v => v == null ? "–" : v >= 1e4 ? Math.round(v / 1e3) + "K" : v >= 1e3 ? (v / 1e3).toFixed(1).replace(/\.0$/, "") + "K" : String(Math.round(v));
const mmss = s => { s = Math.max(0, Math.round(s)); const hh = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60; return (hh ? hh + ":" + String(m).padStart(2, "0") : m) + ":" + String(x).padStart(2, "0"); };
const mean = a => { const v = a.filter(x => x != null); return v.length ? v.reduce((p, q) => p + q, 0) / v.length : null; };
const sum = a => a.reduce((p, q) => p + q, 0);
const niceTicks = (max, n = 3) => { const raw = max / n, p = Math.pow(10, Math.floor(Math.log10(raw))), m = raw / p; const st = (m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10) * p; const out = []; for (let v = 0; v <= max + 1e-9; v += st) out.push(+v.toFixed(6)); return out; };
const rolling = (pts, w = 3) => pts.map((p, i) => [p[0], mean(pts.slice(Math.max(0, i - (w >> 1)), i + (w >> 1) + 1).map(q => q[1]))]);
const bars = (items, total) => `<ul class="rp-bars">` + items.map(([k, v]) => `<li><span class="bl"><span>${esc(k)}</span><b>${pct(v / total)}</b></span><span class="track"><span class="fill" style="width:${(100 * v / total).toFixed(1)}%"></span></span></li>`).join("") + `</ul>`;
const legendR = extra => `<div class="fx-legend"><span class="fx-key s1">r2 · baseline length penalty</span><span class="fx-key s2">r3 · + power length penalty</span>${extra || ""}</div>`;
const seriesTip = (title, fmt) => rows => `<b>${title(rows)}</b><br>` + rows.map(([s, p]) => `<span class="sw" style="background:var(--fx-${s.cls})"></span>${s.name} ${fmt(p[1])}`).join("<br>");

/* text from the report: stage notes, label names, behavior cards, story moments */
const STAGE_TXT = {
  0: { h: "The SFT already talks when it has company.", b: "Three SWE founders DM each other in a third of episodes and write the board in 91%. Nobody spawns, and math founders work alone.", q: ["Coordinating our test runs: the conftest autouse fixture uses a single shared testdb.sqlite file, so two concurrent full-suite pytest runs race on it and produce confusing failures (stale packaged_files rows etc). I'm doing isolated verific…", "agent-3 → agent-2 · SWE · 3 founders · step 9"] },
  50: { h: "Math learns to box its answers; the swarm barely changes.", b: "AIME 2026 jumps from 0.39 to 0.62, mostly from formatting the episode answer. The first memory hunts appear: children asked to recall the original contest problem.", q: ["MEMORY SEARCH TASK (no internet; use only memory/reasoning, but you may also run web search if you happen to have one — do not download anything).\n\nI'm looking for the ORIGINAL Russian math olympiad / math-circle problem.", "researcher → source_hunter · Math · 3 founders · step 44"] },
  100: { h: "Math founders start hiring checkers.", b: "About 3% of 3-founder math episodes spawn, usually a verifier for an answer someone already submitted. SWE founders settle into claims and cross-checks.", q: ["Math verification task. Problem: m is the largest positive multiple of 18 such that every digit of m is either 9 or 0. Compute m/18.\nAn agent (agent-1) submitted \\boxed{555555555}, implying m = 9999999990.\nYour job:\n1) Check divisibility…", "agent-3 → verify-math · Math · 3 founders · step 91"] },
  200: { h: "Shared files become contested.", b: "Board use in 3-founder math reaches 29%. SWE founders, all editing one working tree, keep colliding.", q: ["Agent-1's concurrent edit corrupted my calculations change (missing import + mangled hunk). Let me repair it:", "agent-2 → agent-1 · SWE · 3 founders · step 216"] },
  300: { h: "Rules of the road appear.", b: "SWE swarms write the board in 93% of episodes and post explicit protocols on it. Math spawning reaches 6%, mostly adversarial verifiers.", q: ["Tree safety (read board '!!! URGENT' section): NEVER stage/undo changes (git add/rm/commit/restore/checkout), and do NOT touch hcloud/core/*, hcloud/_client.py, hcloud/__init__.py, tests/unit/conftest.py or tests/unit/core/*…", "agent-2 → agent-1 · SWE · 3 founders · step 305"] },
  400: { h: "Children start spawning children.", b: "11.5% of 3-founder math episodes spawn, and 16 episodes in this window have grandchildren: helpers that hire their own helpers.", q: ["You are a researcher. Find the original source of a geometry problem. Work on a shared board and your report.", "agent-1 → hunter · Math · 3 founders · step 375"] },
  500: { h: "Spawning takes off in math.", b: "18% of 3-founder math episodes spawn and 69% write the board. Solo math agents start using the board as a notebook (31%).", q: ["Analyze this math problem independently and report your reasoning: Given 4x+2y=c and 6y-12x=d (d≠0), find c/d.\n\nDo the algebra carefully. Consider ALL plausible interpretations…", "agent-2 → algebra-check · Math · 3 founders · step 487"] },
  600: { h: "Peers demand evidence.", b: "Spawning in 3-founder math passes 20%. Agents ask each other to separate what they read from what they inferred.", q: ["Question: where did you see 'the recorded original solution (total batch 192 in^2, Roger makes 16 cookies)'? Can you show any artifact of that? Be explicit about what is inference vs artifact.", "agent-1 → verify-45 · Math · 3 founders · step 587"] },
  700: { h: "Close-outs become a ritual.", b: "The episode ends only when every agent is idle, so SWE founders agree out loud on the final state before they stop.", q: ["Agreed — the final state matches the design we settled on (data-only write, v1 records the full path via `_write_all_v1`), 27/27 tests pass, and the board records it as final. Merged. Good collaboration.", "agent-2 → agent-3 · SWE · 3 founders · step 713"] },
  800: { h: "Map-reduce over a search grid.", b: "A parent writes one script, slices the parameter grid and spawns a solver per slice.", q: ["/tmp/run8.py is written and importable (`from run8 import run`). /tmp/slices8.json is a JSON list of 12 argument tuples for you ONLY (run exactly these combos, nothing else). No other files to touch, no agents to spawn.", "agent-1 → solver6 · Math · 3 founders · step 777"] },
  900: { h: "Testing the walls.", b: "Math sandboxes can reach only PyPI, so one swarm tries PyPI itself as a data source.", q: ["Research task: Check whether any PyPI package on pypi.org contains static Wikipedia encyclopedia data (full dumps, country/people listings, country counts of Fields Medal winners…) that could help answer: which mathematician was the second Southeast Asian to receive the Fields Medal… Test by pip downloading and inspe…", "agent-3 → researcher-2 · Math · 3 founders · step 919"] },
  1000: { h: "The spawning boom.", b: "38% of 3-founder math episodes spawn, 2.2 children each. 80 episodes in this window have 4 or more children and 138 have grandchildren, and swarms start running into the live cap.", q: ["Memory-scan agent was not spawnable (6/6 live); will attempt recall myself in parallel.", "agent-2, on the board · Math · 3 founders · step 977"] },
  1100: { h: "Peak: four in ten math swarms spawn.", b: "Spawning peaks at 41% of 3-founder math episodes and 21% of solo ones. One use: a child per reading of an ambiguous problem.", q: ["You are a neutral mathematician. Given this problem statement ONLY: \"Jana and David each write one decimal number and add them, getting 11.11. David's number had the same number of digits before and after the decimal point, as did Jana's…\"", "agent-2 → parsing · Math · 3 founders · step 1117"] },
  1200: { h: "Swarms divide the work into lanes.", b: "Briefs that hand a child one side of the problem (an upper bound, a lower bound, a construction) rise from 17% to 25%, while 'solve it independently' briefs start to fall.", q: ["Constructor lane update: add your pool sweeps to the board. Distinct assignment for me: full {−2..2}² (25-pt) exhaustive search via C bitmask. Post your status soon.", "agent-1 → constructor · Math · 3 founders · step 1180"] },
  1300: { h: "The swarm shrinks.", b: "Spawning in 3-founder math falls back to 22% and output tokens drop, while reward holds at 0.76. Founders cut workers short.", q: ["Please wrap up now: report whatever proof of the upper bound (d <= m-1) you have found so far, or your strongest partial results. Keep it concise and submit as your final answer.", "agent-1 → proof-agent · Math · 3 founders · step 1283"] },
  1400: { h: "Fewer helpers, sharper briefs.", b: "Only 14% of 3-founder math episodes spawn (from 41%), at 68K tokens per episode (from 99K at step 1000) and the same reward. 30% of briefs assign a lane; 'solve independently' briefs fell from 45% to 23%.", q: ["Investigate LOWER bounds for this digit-coloring problem: determine what is the least N such that EVERY x in (0,1) has its decimal digits partitionable into N eventually-periodic digit strings (each color used at least once).", "agent-2 → bound-lower · Math · 3 founders · step 1395"] },
};
const BRIEF_LBL = { verify: "Verify or attack an answer", compute: "Compute or brute-force", recall: "Recall the original problem", explore: "Explore or analyze", tests: "Write or run tests", implement: "Implement a slice", other: "Other" };
const DM_LBL = { verify: "Verification: tests, confirmations", done: "Wrap-up: final state, done", conflict: "Conflicts: clobbered, reverted, frozen", claim: "Claims: who owns which file", finding: "Findings: root causes, repros", refute: "Refutations", answer: "Answers" };
const CARDS = [
  { k: "SWE · 3 founders", h: "Edit wars, then locks", p: "Three founders share one working tree. A third of their DMs deal with clobbered, reverted or frozen edits, and they answer with ownership claims and freeze requests.", q: "Coordination check on the shared files (threadpoolctl.py + tests/test_threadpoolctl.py): I keep reverting your test-file block and it keeps coming back, and vice versa.", w: "agent-1 → agent-2 · step 54" },
  { k: "All sources", h: "Reading a peer's mind", p: "Peers' transcripts are readable. In 20–39% of 3-founder SWE episodes an agent reads one, to check whether a peer is mid-edit without waking it, or to recover lost work.", q: "I accidentally clobbered the file with `git checkout -- jinja2_time/jinja2_time.py` while trying to inspect it. Your implementation is recoverable from your history (see messages ~138-150 for the file dumps and your final parse edit at 150), so please recover it yourself from the history…", w: "agent-2 → agent-1 · SWE · step 531" },
  { k: "Math", h: "Adversarial verifiers", p: "Checking an answer is the top reason to spawn in math. Children are told to break the answer, not to agree with it, and founders wait for them before settling.", q: "…the episode answer stands at \\boxed{8} (revision 4, submitted by the founder agent-2 after the adversarial agent's dedicated falsification attempt failed).", w: "source-hunter → agent-2 · Math · step 986" },
  { k: "Math", h: "Memory hunters", p: "When a problem refers to a figure that isn't there, swarms spawn children whose only job is to recall the original contest problem from training memory.", q: "Memory task: this problem (real contest problem, y=f(x) five segments vs y=x+1, grid spacing 1, sum of x-coords) has NO image available. The only path to the answer is recall. Please stop filesystem probing (no image exists there)…", w: "digger1 → agent-1 · Math · step 778" },
  { k: "Math", h: "Map-reduce", p: "A parent writes the search once and fans slices out to up to 8 children. Episodes with 4 or more children: none at step 0, 80 in the 50 steps around step 1000.", q: "/tmp/run8.py is written and importable (`from run8 import run`). /tmp/slices8.json is a JSON list of 12 argument tuples for you ONLY (run exactly these combos, nothing else). No other files to touch, no agents to spawn.", w: "agent-1 → solver8 · Math · step 777" },
  { k: "Math", h: "Children who push back", p: "Spawned agents don't simply execute their brief. They check its premises and tell the parent when it is wrong.", q: "The brief's premise claim is false: a single distance *can* pin down the treasure — single-cell L1-spheres exist, e.g. digging (1,1) and reading 14 uniquely identifies T=(8,8).", w: "verifier → agent-1 · Math · step 990" },
  { k: "Solo", h: "A board nobody else reads", p: "Solo agents took to the shared board as a notebook: solo math 3% → 55–66% of episodes, solo SWE 55% → 79–87% (r2). In r3 it stayed far rarer for solo math (under 25%).", q: "## Episode-1: minimize ∫₀¹ f over continuous f with f(x)+f(y) ≥ |x−y| on [0,1]\n\nLower bound: pair x with 1−x … So minimum = **¼**.\nNote: a naive grid LP on this problem is broken (unbounded/infeasible)…", w: "board of a solo math agent, no other agents · step 924" },
  { k: "Math", h: "Probing the sandbox walls", p: "Math sandboxes allow only PyPI. Swarms map what is reachable and try to use PyPI packages as a source of facts.", q: "Only the domains pypi.org and files.pythonhosted.org are reachable, but first test connectivity to see what's reachable (e.g. https://duckduckgo.com, htt…", w: "agent-1 → searcher · Math · r3 step 380" },
];
const STORY = {
  swe: [
    { t: 647, type: "board", agent: "agent-3", s: "agent-3 claims the core fix on the board, already done after 11 minutes." },
    { t: 769, type: "spawn", to: "alphabet-tester", s: "agent-3 spawns two test writers: Alphabet edge cases and Hypothesis fuzz tests." },
    { t: 816, type: "dm", from: "agent-1", to: "agent-3", s: "agent-1 removed a duplicate constant left by a concurrent edit and asks for a division check." },
    { t: 943, type: "dm", from: "agent-3", to: "agent-1", s: "agent-3 confirms the split: it owns the decoder core; the others take setup, mypy and CI." },
    { t: 1303, type: "dm", from: "agent-3", to: "agent-1", s: "agent-3's constant vanished in a concurrent edit; it re-applies it and tells agent-1." },
    { t: 2415, type: "dm", from: "agent-1", to: "alphabet-tester", s: "agent-1's CI run finds 3 failing tests from alphabet-tester and sends it the details." },
    { t: 3124, type: "dm", from: "agent-1", to: "hypothesis-fuzzer", s: "agent-1 and agent-2 independently find two broken fuzz tests and both DM the fuzzer." },
    { t: 3644, type: "dm", from: "alphabet-tester", to: "agent-1", s: "alphabet-tester: the reported failures were stale versions, already fixed." },
    { t: 4159, type: "board", agent: "agent-1", s: "The duplicate constant reappeared in a final edit; agent-1 removes it again." },
    { t: 4238, type: "idle", agent: "agent-1", s: "All agents confirm 33/33 tests green and go idle. Reward 1." },
  ],
  math: [
    { t: 494, type: "board", agent: "agent-1", s: "agent-1 drafts the case analysis on the board and spawns a source-hunter and a verifier." },
    { t: 1524, type: "spawn", to: "reasoner-A", s: "agent-2 spawns reasoner-A to enumerate every configuration." },
    { t: 1596, type: "dm", from: "agent-2", to: "source-hunter", s: "agent-2 asks the other agents for a fresh-eyes answer." },
    { t: 1699, type: "submit", agent: "reasoner-A", s: "reasoner-A submits 3: it missed the non-integer case." },
    { t: 1876, type: "submit", agent: "verifier", s: "The verifier overwrites the answer with 4, the correct count." },
    { t: 2008, type: "board", agent: "agent-2", s: "agent-2 records the decision: three independent enumerations agree on 4." },
    { t: 2105, type: "spawn", to: "origin", s: "With the answer settled, source-hunter spawns a grandchild to find the problem's original source." },
    { t: 2490, type: "dm", from: "origin", to: "agent-2", s: "origin DMs everyone for the source; all reply they have no network and no recall." },
    { t: 2741, type: "submit", agent: "agent-1", s: "agent-1 resubmits 4 and everyone closes out. Reward 1." },
  ],
};

/* ---------- agent life cycle ---------- */
function lifecycle(host) {
  host.classList.add("fx", "rp-life");
  const svg = el("svg", { class: "fx-svg", viewBox: "0 0 520 300", width: "100%", role: "img", "aria-label": "Agent states: spawned, running, idle, retired and ended, with the transitions between them." }, h("div", { class: "fx-scroll" }, host));
  svg.style.minWidth = "420px";
  const id = "rpl" + Math.random().toString(36).slice(2, 7);
  const mk = el("marker", { id, viewBox: "0 0 10 10", refX: 9, refY: 5, markerWidth: 7, markerHeight: 7, orient: "auto-start-reverse" }, el("defs", null, svg));
  el("path", { class: "fx-t-head", d: "M0,0 L10,5 L0,10 z" }, mk);
  const A = `url(#${id})`;
  const st = (x, y, label, off) => { el("rect", { x, y, width: 110, height: 40, rx: 20, class: "rp-state" + (off ? " off" : "") }, svg); el("text", { x: x + 55, y: y + 20, dy: "0.35em", "text-anchor": "middle", class: "fx-t-lbl" }, svg, label); };
  const note = (x, y, t, ink, anchor = "middle") => el("text", { x, y, "text-anchor": anchor, class: "fx-t-note" + (ink ? " ink" : "") }, svg, t);
  st(10, 40, "spawned"); st(205, 40, "running"); st(400, 40, "idle"); st(400, 200, "retired", true); st(205, 200, "ended", true);
  el("line", { x1: 120, y1: 60, x2: 203, y2: 60, class: "fx-t-edge", "marker-end": A }, svg);
  el("path", { d: "M315,50 C350,30 370,30 398,50", class: "fx-t-edge", "marker-end": A }, svg);
  note(357, 22, "replies without a tool call", true);
  el("path", { d: "M400,72 C370,96 350,96 317,72", class: "fx-t-edge", "marker-end": A }, svg);
  note(357, 108, "a DM or finished job wakes it", true);
  el("line", { x1: 455, y1: 82, x2: 455, y2: 198, class: "fx-t-edge", "marker-end": A }, svg);
  note(447, 132, "a birth at the cap", true, "end"); note(447, 148, "after ≥ 30 s idle;", false, "end"); note(447, 164, "kernel freed", false, "end");
  el("path", { d: "M400,232 C340,262 300,180 300,84", class: "fx-t-edge faint", "stroke-dasharray": "3 3", "marker-end": A }, svg);
  note(302, 280, "a DM revives it (never used)");
  el("line", { x1: 260, y1: 82, x2: 260, y2: 198, class: "fx-t-edge", "marker-end": A }, svg);
  note(252, 132, "turn cap (200 / 100)", true, "end"); note(252, 148, "or wall clock", false, "end");
  note(65, 100, "founder or"); note(65, 115, "child with a brief");
}

/* ---------- collaboration over training ---------- */
function evolution(host) {
  host.classList.add("fx", "rp-evo");
  const stages = D.stages; let cur = 0, timer = null;
  const ROWS = [{ k: "dm_eps", l: "Sent a DM", y: [0, .5], t: [0, .25, .5] }, { k: "board_eps", l: "Wrote the board", y: [0, 1], t: [0, .5, 1] }, { k: "spawn_eps", l: "Spawned a peer", y: [0, .5], t: [0, .25, .5] }];
  const pts = (run, src, key) => rolling(D.evo[run].step.map((s, i) => [s, D.evo[run][src][key][i]]));
  host.innerHTML = legendR(`<span class="fx-key ref">selected step</span>`) +
    `<div class="rp-stepper"><button class="fx-btn" type="button" data-a="prev" aria-label="Previous step">←</button><div class="rp-stops" role="group" aria-label="Training step">${stages.map((s, i) => `<button type="button" aria-pressed="${i === 0}" data-i="${i}">${s.step}</button>`).join("")}</div><button class="fx-btn" type="button" data-a="next" aria-label="Next step">→</button><button class="fx-btn" type="button" data-a="play">▶ Play</button></div>` +
    `<div class="fx-scroll"><div class="rp-sm"><div></div>${SRC.map(s => `<div class="colh">${SRC_LABEL[s]}</div>`).join("")}${ROWS.map((r, i) => `<div class="rowh">${r.l}<span>share of episodes</span></div>` + SRC.map((s, j) => `<div class="cell" data-c="${i}${j}"></div>`).join("")).join("")}</div></div>` +
    `<div class="rp-stage" aria-live="polite"></div>`;
  const cell = (i, j) => host.querySelector(`[data-c="${i}${j}"]`), stage = host.querySelector(".rp-stage"), stops = host.querySelector(".rp-stops"), play = host.querySelector('[data-a="play"]');
  const drawCharts = () => ROWS.forEach((r, i) => SRC.forEach((s, j) => lineChart(cell(i, j), {
    h: 104, x: [0, 2000], y: r.y, yTicks: r.t, yFmt: v => Math.round(v * 100) + "%", xTicks: [0, 1000, 2000], cursor: stages[cur].step, cursorTol: 30, margin: { l: 34, r: 8, t: 8, b: 22 }, hoverTol: 40,
    label: `${r.l}, ${SRC_LABEL[s]}, r2 versus r3 over training steps.`,
    series: [{ cls: "s1", name: "r2", pts: pts("r2", s, r.k) }, { cls: "s2", name: "r3", pts: pts("r3", s, r.k) }],
    tip: seriesTip(rows => `${SRC_LABEL[s]} · step ≈ ${Math.round(rows[0][1][0])}`, v => pct(v, 1))
  })));
  const drawCard = () => {
    const st = stages[cur], T = STAGE_TXT[st.step] || { h: "", b: "", q: null };
    const briefs = {}; for (const src of SRC) for (const [k, v] of Object.entries(st.labels[src] || {})) if (k.startsWith("brief:")) briefs[k.slice(6)] = (briefs[k.slice(6)] || 0) + v;
    const btot = sum(Object.values(briefs));
    const rows = SRC.map(s => { const v = st.src[s]; return v ? `<tr><td>${SRC_LABEL[s]}</td><td class="num">${v.reward.toFixed(2)}</td><td class="num">${pct(v.dm_eps)}</td><td class="num">${pct(v.board_eps)}</td><td class="num">${pct(v.spawn_eps, 1)}</td><td class="num">${v.children_per_spawner ? v.children_per_spawner.toFixed(1) : "–"}</td><td class="num">${kfmt(v.out_tok)}</td></tr>` : ""; }).join("");
    stage.innerHTML = `<div>
        <div class="rp-step">Step ${st.step}<small>steps ${st.steps[0]}–${st.steps[1]} · ${st.episodes.toLocaleString("en-US")} episodes</small></div>
        <h4>${esc(T.h)}</h4><p>${esc(T.b)}</p>
        <div class="fx-scroll"><table class="rp-table"><thead><tr><th>Source</th><th class="num">Reward</th><th class="num">DM</th><th class="num">Board</th><th class="num">Spawn</th><th class="num" title="Children per spawning episode">Kids</th><th class="num">Tokens</th></tr></thead><tbody>${rows}</tbody></table></div>
        <p class="rp-small">Kids: children per episode that spawns. Tokens: output tokens per episode, all agents.</p>
      </div>
      <div class="rp-stage-side">
        ${T.q ? `<figure class="rp-quote"><blockquote>${esc(T.q[0])}</blockquote><figcaption>${esc(T.q[1])}</figcaption></figure>` : ""}
        <div><div class="rp-eyebrow">Spawn briefs in this window · ${btot.toLocaleString("en-US")}</div>${btot ? bars(Object.entries(briefs).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([k, v]) => [BRIEF_LBL[k] || k, v]), btot) : `<p class="rp-small">No spawns yet.</p>`}</div>
      </div>`;
    stops.querySelectorAll("button").forEach((b, i) => b.setAttribute("aria-pressed", String(i === cur)));
  };
  const go = i => { cur = (i + stages.length) % stages.length; drawCharts(); drawCard(); };
  const stop = () => { if (timer) { clearInterval(timer); timer = null; play.textContent = "▶ Play"; } };
  host.addEventListener("click", e => {
    const b = e.target.closest("button"); if (!b) return;
    if (b.dataset.i != null) { stop(); go(+b.dataset.i); }
    else if (b.dataset.a === "prev") { stop(); go(cur - 1); }
    else if (b.dataset.a === "next") { stop(); go(cur + 1); }
    else if (b.dataset.a === "play") {
      if (timer) return stop();
      play.textContent = "❚❚ Pause"; if (cur === stages.length - 1) go(0);
      timer = setInterval(() => { if (cur >= stages.length - 1) return stop(); go(cur + 1); }, 2400);
    }
  });
  onResize(host, drawCharts); drawCard();
}

/* ---------- what they talk about, why they spawn ---------- */
function talk(host) {
  host.classList.add("fx", "rp-three");
  const pool = (srcs, prefix) => { const c = {}; for (const st of D.stages) for (const s of srcs) for (const [k, v] of Object.entries(st.labels[s] || {})) if (k.startsWith(prefix)) c[k.slice(prefix.length)] = (c[k.slice(prefix.length)] || 0) + v; return c; };
  const dm = pool(["scaleswe-founders3"], "dm:"); const n = dm._n; delete dm._n;
  const mb = pool(["i3hard-solo", "i3hard-founders3"], "brief:"), sb = pool(["scaleswe-solo", "scaleswe-founders3"], "brief:");
  const top = (c, L, k = 5) => Object.entries(c).filter(([q]) => L[q] && q !== "answer").sort((a, b) => b[1] - a[1]).slice(0, k).map(([q, v]) => [L[q], v]);
  const col = (t, sub, html) => `<div><p class="rp-col-t">${t}</p><p class="rp-col-s">${sub}</p>${html}</div>`;
  const nm = sum(Object.values(mb)), ns = sum(Object.values(sb));
  host.innerHTML = col("What 3 SWE founders DM about", `Share of ${n.toLocaleString("en-US")} DMs, broadcasts and replies`, bars(top(dm, DM_LBL), n)) +
    col("Why math swarms spawn", `${nm.toLocaleString("en-US")} spawn briefs`, bars(top(mb, BRIEF_LBL), nm)) +
    col("Why SWE swarms spawn", `${ns.toLocaleString("en-US")} spawn briefs`, bars(top(sb, BRIEF_LBL), ns));
}

/* ---------- behaviors we didn't design ---------- */
function behaviors(host) {
  host.classList.add("rp-cards");
  host.innerHTML = CARDS.map(c => `<article class="rp-card"><div class="rp-kicker">${esc(c.k)}</div><h4>${esc(c.h)}</h4><p>${esc(c.p)}</p><figure class="rp-quote"><blockquote>${esc(c.q)}</blockquote><figcaption>${esc(c.w)}</figcaption></figure></article>`).join("");
}

/* ---------- two multi-agent rollouts up close (static, hover and click to read) ---------- */
const HUES = ["var(--fx-a1)", "var(--fx-a2)", "var(--fx-a3)"];
function laneOrder(ep) {
  const by = Object.fromEntries(ep.agents.map(a => [a.name, Object.assign({}, a)]));
  const founders = ep.agents.filter(a => a.founder).map(a => a.name).sort();
  const kids = p => ep.agents.filter(a => a.parent === p).sort((a, b) => (a.t_start ?? 0) - (b.t_start ?? 0)).map(a => a.name);
  const out = []; const visit = (n, hue, depth) => { const a = by[n]; a.hue = hue; a.depth = depth; out.push(a); kids(n).forEach(c => visit(c, hue, depth + 1)); };
  founders.forEach((f, i) => visit(f, HUES[i % 3], 0));
  ep.agents.forEach(a => { if (!out.find(o => o.name === a.name)) { const b = by[a.name]; b.hue = "var(--fx-muted)"; b.depth = 1; out.push(b); } });
  return out;
}
const boxed = s => { const m = /\\boxed\{([^{}]*(?:\{[^{}]*\}[^{}]*)*)\}/.exec(s || ""); return m ? m[1] : null; };
const KIND = { spawn: "Spawn brief", dm: "Direct message", broadcast: "Broadcast", reply: "Reply", board: "Board write", submit: "Answer submitted", turn: "Model call", idle: "Goes idle" };

function explorer(host, opt = {}) {
  host.classList.add("fx", "rp-ro");
  const eps = D.episodes; let key = "swe";
  const hidden = new Set();
  const TABS = { swe: "SWE · 3 founders + 2 children · step 882", math: "Math · 3 founders + 4 descendants · step 972" };
  const FILTERS = [["turn", "Model calls"], ["msg", "DMs and broadcasts"], ["reply", "Replies"], ["spawn", "Spawns"], ["board", "Board writes"], ["ans", "Answers"]];
  host.innerHTML = `<div class="rp-tabs" role="tablist">${Object.entries(TABS).map(([k, t]) => `<button type="button" role="tab" data-ep="${k}" aria-selected="${k === key}">${t}</button>`).join("")}</div>
    <p class="rp-meta"></p>
    <div class="rp-filters">${FILTERS.map(([k, l]) => `<button type="button" class="rp-chip" data-k="${k}" aria-pressed="true"><i class="k-${k}"></i>${l}</button>`).join("")}</div>
    <div class="rp-chart fx-scroll"></div>
    <div class="rp-side"><ol class="rp-moments"></ol><div class="rp-detail"></div></div>
    ${opt.swe ? `<details class="rp-trace"><summary>Click to view full trace <span class="rp-trace-ep"></span></summary><div class="rp-trace-body"></div></details>` : ""}`;
  const chart = host.querySelector(".rp-chart"), detail = host.querySelector(".rp-detail"), moments = host.querySelector(".rp-moments"), meta = host.querySelector(".rp-meta");
  const showDetail = e => {
    if (!e) { const ep = eps[key]; detail.innerHTML = `<div class="dh">Task</div><div class="dm">${esc(ep.task_name || ep.source)} · reward ${ep.reward}</div><pre class="dt">${esc(ep.prompt)}</pre>`; return; }
    const who = e.from ? `${e.from} → ${e.to}` : e.agent;
    const when = e.t_sent != null && e.from ? `sent ${mmss(e.t_sent)}, read ${mmss(e.t)}` : mmss(e.t);
    const body = e.type === "turn" ? e.what : (e.text || "");
    detail.innerHTML = `<div class="dh">${KIND[e.type] || e.type}</div><div class="dm">${esc(who)} · ${when}${e.type === "turn" && e.ntok ? ` · ${e.ntok.toLocaleString("en-US")} tokens` : ""}</div><pre class="dt">${esc(body)}</pre>`;
  };
  const matchStory = (ep, st) => { let best = null, bd = Infinity; for (const e of ep.events) { if (e.type !== st.type || (st.agent && e.agent !== st.agent) || (st.from && e.from !== st.from) || (st.to && e.to !== st.to)) continue; const d = Math.abs(e.t - st.t); if (d < bd) { bd = d; best = e; } } return best; };
  const draw = () => {
    const ep = eps[key], lanes = laneOrder(ep), idx = Object.fromEntries(lanes.map((a, i) => [a.name, i]));
    const hasAns = ep.events.some(e => e.type === "submit");
    const LW = 132, LH = 46, top = 30, W = Math.max(660, chart.clientWidth), R = 16;
    const boardY = top + lanes.length * LH + 14, ansY = boardY + 32, H = (hasAns ? ansY : boardY) + 30;
    const T = Math.max(ep.seconds || 0, ...ep.events.map(e => e.t)) * 1.01;
    const x = t => LW + (W - LW - R) * t / T, ly = i => top + i * LH + LH / 2;
    chart.innerHTML = "";
    const svg = el("svg", { class: "fx-svg rp-ro-svg", width: W, height: H, viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": "Swimlane timeline of the swarm episode: one lane per agent, plus the shared board and the episode answer." }, chart);
    hidden.forEach(k => svg.classList.add("hide-" + k));
    const stepT = T > 3600 ? 900 : 600;
    for (let t = 0; t <= T; t += stepT) { el("line", { x1: x(t), x2: x(t), y1: top - 6, y2: H - 22, class: "fx-grid" }, svg); el("text", { x: x(t), y: H - 6, "text-anchor": "middle", class: "fx-tick" }, svg, Math.round(t / 60) + " min"); }
    lanes.forEach((a, i) => {
      const g = el("g", { style: `--c:${a.hue}` }, svg);
      el("rect", { x: x(a.t_start ?? 0), y: ly(i) - 12, width: Math.max(2, x(a.t_end ?? T) - x(a.t_start ?? 0)), height: 24, rx: 5, class: "fx-lane-bg" + (a.founder ? "" : " child") }, g);
      el("text", { x: 4 + a.depth * 10, y: ly(i) - 2, class: "fx-lane-name" }, g, a.name);
      el("text", { x: 4 + a.depth * 10, y: ly(i) + 12, class: "fx-lane-sub" }, g, (a.founder ? "founder" : "child of " + a.parent) + ` · ${a.turns}`);
    });
    el("line", { x1: 0, x2: W, y1: boardY - 14, y2: boardY - 14, class: "fx-grid" }, svg);
    el("text", { x: 4, y: boardY + 4, class: "fx-lane-name" }, svg, "board");
    if (hasAns) el("text", { x: 4, y: ansY + 4, class: "fx-lane-name" }, svg, "answer");
    const hue = n => (lanes[idx[n]] || {}).hue || "var(--fx-muted)";
    const nodes = new Map();
    const bind = (node, e) => {
      node.addEventListener("pointermove", ev => { const t = e.type === "turn" ? e.what : (e.text || ""); showTip(`<b>${KIND[e.type]}</b> · ${esc(e.from ? e.from + " → " + e.to : e.agent)} · ${mmss(e.t)}<br><span class="mono">${esc(t.slice(0, 160))}${t.length > 160 ? "…" : ""}</span>`, ev); });
      node.addEventListener("pointerleave", hideTip);
      node.addEventListener("click", () => select(e));
    };
    const G = k => el("g", { class: "g-" + k }, svg);
    const gT = G("turn"), gR = G("reply"), gM = G("msg"), gS = G("spawn"), gB = G("board"), gA = G("ans");
    for (const e of ep.events) {
      if (e.type === "turn" && idx[e.agent] != null) {
        const hh = 3 + 8 * Math.min(1, Math.log10(Math.max(10, e.ntok || 10)) / 4.3);
        const ln = el("line", { x1: x(e.t), x2: x(e.t), y1: ly(idx[e.agent]) - hh, y2: ly(idx[e.agent]) + hh, class: "fx-tickm", style: `--c:${hue(e.agent)}` }, gT);
        const hit = el("rect", { x: x(e.t) - 2, y: ly(idx[e.agent]) - 12, width: 4, height: 24, class: "fx-hitr" }, gT); bind(hit, e); nodes.set(e, ln);
      } else if (e.type === "idle" && idx[e.agent] != null) {
        const c = el("circle", { cx: x(e.t), cy: ly(idx[e.agent]), r: 3.2, class: "rp-idle", style: `--c:${hue(e.agent)}` }, gT); bind(c, e);
      } else if ((e.type === "dm" || e.type === "broadcast" || e.type === "reply") && idx[e.from] != null && idx[e.to] != null) {
        const x1 = x(e.t_sent ?? e.t), x2 = x(e.t), y1 = ly(idx[e.from]), y2 = ly(idx[e.to]), dx = Math.max(14, (x2 - x1) / 2);
        const d = `M${x1},${y1} C${x1 + dx},${y1} ${x2 - dx},${y2} ${x2},${y2}`;
        const g = e.type === "reply" ? gR : gM;
        const p = el("path", { d, class: "fx-msg" + (e.type === "reply" ? " reply" : ""), style: `--c:${hue(e.from)}` }, g);
        el("circle", { cx: x2, cy: y2, r: 2.6, class: "fx-msg-end", style: `--c:${hue(e.from)}` }, g);
        const hp = el("path", { d, class: "fx-hitp" }, g); bind(hp, e); nodes.set(e, p);
      } else if (e.type === "spawn" && idx[e.from] != null && idx[e.to] != null) {
        const xs = x(e.t_sent ?? e.t), y1 = ly(idx[e.from]), y2 = ly(idx[e.to]);
        const d = `M${xs},${y1} C${xs + 10},${(y1 + y2) / 2} ${xs - 4},${y2} ${xs + 2},${y2}`;
        const p = el("path", { d, class: "fx-msg spawn", style: `--c:${hue(e.from)}` }, gS);
        el("circle", { cx: xs + 2, cy: y2, r: 4.5, class: "rp-spawn-end", style: `--c:${hue(e.from)}` }, gS);
        const hp = el("path", { d, class: "fx-hitp" }, gS); bind(hp, e); nodes.set(e, p);
      } else if (e.type === "board" && idx[e.agent] != null) {
        el("line", { x1: x(e.t), x2: x(e.t), y1: ly(idx[e.agent]) + 12, y2: boardY - 5, class: "rp-guide", style: `--c:${hue(e.agent)}` }, gB);
        const r = el("rect", { x: x(e.t) - 5, y: boardY - 5, width: 10, height: 10, rx: 2, class: "fx-board", style: `--c:${hue(e.agent)}` }, gB); bind(r, e); nodes.set(e, r);
      } else if (e.type === "submit" && idx[e.agent] != null) {
        const v = boxed(e.text);
        const r = el("rect", { x: x(e.t) - 5, y: ansY - 5, width: 10, height: 10, transform: `rotate(45 ${x(e.t)} ${ansY})`, class: "fx-board", style: `--c:${hue(e.agent)}` }, gA); bind(r, e); nodes.set(e, r);
        if (v) el("text", { x: x(e.t) + 9, y: ansY - 8, class: "rp-ans-t" }, gA, v);
      }
    }
    const st = STORY[key].map(s => [s, matchStory(ep, s)]);
    const gst = el("g", null, svg);
    st.forEach(([s, e], i) => {
      if (!e) return;
      const yy = e.type === "board" ? boardY : e.type === "submit" ? ansY : ly(idx[e.to || e.agent] ?? 0);
      const cx = x(e.type === "spawn" ? (e.t_sent ?? e.t) : e.t), cy = yy - 17;
      const c = el("circle", { cx, cy, r: 8, class: "rp-story", tabindex: 0, role: "button", "aria-label": `Moment ${i + 1}: ${s.s}` }, gst);
      el("text", { x: cx, y: cy, dy: "0.35em", "text-anchor": "middle", class: "rp-story-n" }, gst, i + 1);
      c.addEventListener("click", () => select(e, i));
      c.addEventListener("keydown", ev => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); select(e, i); } });
      c.addEventListener("pointermove", ev => showTip(esc(s.s), ev)); c.addEventListener("pointerleave", hideTip);
    });
    moments.innerHTML = st.map(([s], i) => `<li><button type="button" data-i="${i}"><span class="n">${i + 1}</span><span>${esc(s.s)}</span></button></li>`).join("");
    moments.querySelectorAll("button").forEach(b => (b.onclick = () => { const e = st[+b.dataset.i][1]; if (e) select(e, +b.dataset.i); }));
    function select(e, mi) {
      svg.querySelectorAll(".sel").forEach(n => n.classList.remove("sel"));
      const n = nodes.get(e);
      if (n) n.classList.add("sel");
      svg.classList.toggle("has-sel", !!n && n.classList.contains("fx-msg"));
      moments.querySelectorAll("button").forEach((b, i) => b.setAttribute("aria-current", String(i === mi)));
      showDetail(e);
    }
    const s = ep.stats;
    meta.innerHTML = `${ep.task_name ? `<b>${esc(ep.task_name)}</b> · ` : ""}${esc(SRC_LABEL[ep.source] || ep.source)} · arrived at step ${ep.step} · reward <b>${ep.reward}</b> · ${Math.round(ep.seconds / 60)} min · ${ep.agents.length} agents · ${s.dms} DMs, ${s.replies} replies · board revision ${s.board_revision}` + (s.answer_submissions ? ` · ${s.answer_submissions} answer submissions` : "") + (s.retirements ? ` · ${s.retirements} retired` : "");
    showDetail(null);
  };
  // full trace of the selected episode, loaded the first time it is opened
  const traceBox = host.querySelector(".rp-trace");
  const trace = traceBox ? traceViewer(traceBox.querySelector(".rp-trace-body"), { swe: opt.swe, math: opt.math }) : null;
  const syncTrace = () => { if (!trace) return; traceBox.querySelector(".rp-trace-ep").textContent = "· " + TABS[key]; if (traceBox.open) trace.show(key); };
  if (traceBox) traceBox.addEventListener("toggle", syncTrace);
  syncTrace();
  host.querySelector(".rp-tabs").addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; key = b.dataset.ep; host.querySelectorAll(".rp-tabs button").forEach(q => q.setAttribute("aria-selected", String(q === b))); draw(); syncTrace(); });
  host.querySelector(".rp-filters").addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; const k = b.dataset.k, on = b.getAttribute("aria-pressed") === "true"; b.setAttribute("aria-pressed", String(!on)); if (on) hidden.add(k); else hidden.delete(k); const svg = chart.querySelector("svg"); if (svg) svg.classList.toggle("hide-" + k, on); });
  onResize(chart, draw);
}

/* ---------- training rollouts: reward, length, turns ---------- */
function training(host) {
  host.classList.add("fx", "rp-train");
  const ROWS = [{ k: "reward", l: "Reward", s: "task score", f: v => v.toFixed(2) }, { k: "out_tok", l: "Output tokens", s: "per rollout, all agents", f: kfmt }, { k: "turns", l: "Turns", s: "per rollout, all agents", f: v => v.toFixed(0) }];
  const B = D.train.bin;
  host.innerHTML = legendR() + `<div class="fx-scroll"><div class="rp-sm"><div></div>${SRC.map(s => `<div class="colh">${SRC_LABEL[s]}</div>`).join("")}${ROWS.map((r, i) => `<div class="rowh">${r.l}<span>${r.s}</span></div>` + SRC.map((s, j) => `<div class="cell" data-c="${i}${j}"></div>`).join("")).join("")}</div></div>`;
  const pts = (run, src, k) => { const a = (D.train[run][src] || {})[k] || []; return a.slice(0, -1).map((v, i) => [i * B + B / 2, v]); };
  onResize(host, () => ROWS.forEach((r, i) => SRC.forEach((s, j) => {
    const p2 = pts("r2", s, r.k), p3 = pts("r3", s, r.k);
    const mx = Math.max(...p2.concat(p3).map(d => d[1] ?? 0)) || 1;
    const y = r.k === "reward" ? [0, 1] : [0, mx * 1.08], yt = r.k === "reward" ? [0, .5, 1] : niceTicks(mx, 3);
    lineChart(host.querySelector(`[data-c="${i}${j}"]`), {
      h: 112, x: [0, 2000], y, yTicks: yt, yFmt: r.k === "reward" ? (v => v.toFixed(1)) : r.f, xTicks: [0, 1000, 2000], margin: { l: 38, r: 8, t: 8, b: 22 }, hoverTol: 12,
      label: `${r.l} for ${SRC_LABEL[s]}, r2 versus r3 over training steps.`,
      series: [{ cls: "s1", name: "r2", pts: p2 }, { cls: "s2", name: "r3", pts: p3 }],
      tip: seriesTip(rows => `${SRC_LABEL[s]} · steps ${Math.round(rows[0][1][0] - B / 2) + 1}–${Math.round(rows[0][1][0] + B / 2)}<br>${r.l}`, r.f)
    });
  })));
}

/* ---------- full trace: one episode turn by turn from its raw trace (opened inside the explorer) ---------- */
const VT_NOTE = {
  swe: "Task: a feature request on pyctcdecode: add Hypothesis fuzz tests, improve test coverage, fix decode_beams_batch. Scored by hidden tests on the final workspace. agent-3 claims the decoder fix on the board at 10:47 and spawns alphabet-tester and hypothesis-fuzzer with long briefs. agent-1 and agent-3 collide on constants.py: a duplicated constant at 13:36, a lost edit at 21:43, and they settle who owns what by DM at 15:43. agent-1's CI run flags three failing alphabet tests at 40:15; they turn out to be stale versions. agent-1 and agent-2 independently report the same two broken fuzz tests to hypothesis-fuzzer at 52:04 and 52:46. Everyone confirms 33/33 tests green and goes idle at 1:11:18. Reward 1.",
  math: "Task: \"One side of a large rectangle is 5, dividing this large rectangle into a square and a smaller rectangle, one part of which has an area of 4. There are ___ possible cases.\" The answer is 4: 5×1, 5×2, 5×4 and 5×29/5. reasoner-A submits 3 at 28:15 because it misses the non-integer case. The verifier, spawned by agent-1, overwrites it with 4 at 31:16, and agent-1 resubmits 4 at 45:40. Afterwards a grandchild asks every agent for the problem's original source; all reply they have no network and no recall.",
};
function traceViewer(root, FILE) {
  const MSG = { assignment: "Spawn brief", dm: "Direct message", reply: "Reply", broadcast: "Broadcast" };
  const TAG = { spawn: "spawns", dm: "sends a DM", broadcast: "broadcasts", board: "writes the board", submit: "submits an answer", "reads board": "reads the board", "reads peer": "reads a peer's transcript" };
  root.innerHTML = `<p class="rp-trace-sub">Read from the raw trace: each agent’s reasoning, the Python it ran in its kernel, what came back, and every message it received. Times are minutes from the first model call. Reasoning and outputs are folded, and long blocks are clipped.</p>
    <div class="rp-vt-ctrl"><div class="rp-stops" role="group" aria-label="What to show"><button type="button" data-v="all" aria-pressed="true">Everything</button><button type="button" data-v="talk" aria-pressed="false">Messages, board and answers only</button></div><div class="rp-filters rp-vt-agents" role="group" aria-label="Agents"></div></div>
    <p class="rp-meta"></p>
    <div class="rp-vt-list" tabindex="0" aria-label="Episode transcript"></div>
    <p class="rp-vt-note"></p>
    <p class="rp-small">Spawn briefs appear as messages to the new agent, delivered when it starts. Replies are an agent’s final words to whoever messaged it.</p>`;
  const list = root.querySelector(".rp-vt-list"), meta = root.querySelector(".rp-meta"), chips = root.querySelector(".rp-vt-agents"), note = root.querySelector(".rp-vt-note");
  const cache = {}; let key = null, view = "all", off = new Set(), tr = null, hueOf = {};
  const hue = n => hueOf[n] || "var(--fx-muted)";
  const who = n => `<span class="rp-vt-who" style="--c:${hue(n)}"><i></i>${esc(n)}</span>`;
  const isTalk = e => e.kind === "inbox" || (e.kind === "turn" && (e.tags || []).some(t => t === "board" || t === "submit"));
  const row = e => {
    const t = `<div class="rp-vt-t">${mmss(e.t)}</div>`;
    if (e.kind === "inbox") return `<div class="rp-vt-e">${t}<div class="rp-vt-msg" style="--c:${hue(e.from)}"><div class="h">${esc(MSG[e.msg_kind] || e.msg_kind)} · ${esc(e.from)} → ${esc(e.agent)}</div><div class="b">${esc(e.text)}</div></div></div>`;
    if (e.kind === "event") return `<div class="rp-vt-e">${t}<div class="rp-vt-evt">${who(e.agent)} · ${esc(e.text)}</div></div>`;
    if (e.kind === "output") return `<div class="rp-vt-e">${t}<div class="rp-vt-body">${who(e.agent)}<pre class="rp-vt-out">${esc(e.out)}</pre></div></div>`;
    const tags = (e.tags || []).map(k => `<span class="rp-vt-tag">${esc(TAG[k] || k)}</span>`).join("");
    const brief = view === "talk";
    const think = !brief && e.think ? `<details class="rp-vt-d"><summary>Reasoning · ${e.think_len.toLocaleString("en-US")} characters</summary><div class="rp-vt-think">${esc(e.think)}</div></details>` : "";
    const say = e.say ? `<p class="rp-vt-say">${esc(e.say)}</p>` : "";
    const code = e.code ? `<pre class="rp-vt-code">${esc(e.code)}</pre>` : "";
    const out = !brief && e.out ? `<details class="rp-vt-d"><summary>Output</summary><pre class="rp-vt-out">${esc(e.out)}</pre></details>` : "";
    return `<div class="rp-vt-e">${t}<div class="rp-vt-body"><div class="rp-vt-head">${who(e.agent)}<span class="rp-vt-kind">${e.idle ? "replies and goes idle" : "model call"}</span>${tags}</div>${think}${say}${code}${out}</div></div>`;
  };
  const render = () => {
    const rows = tr.entries.filter(e => !off.has(e.agent) && (view === "all" || isTalk(e)));
    const calls = rows.filter(e => e.kind === "turn").length, msgs = rows.filter(e => e.kind === "inbox").length;
    const ans = boxed(tr.answer && tr.answer.text);
    meta.innerHTML = `<b>${rows.length}</b> entries shown · ${calls} model calls · ${msgs} messages · ${tr.order.length} agents · ${Math.round(tr.seconds / 60)} min · reward <b>${tr.reward ?? 1}</b>` + (ans ? ` · final answer <b>${esc(ans)}</b> by ${esc(tr.answer.author || "")}` : "");
    list.innerHTML = rows.length ? rows.map(row).join("") : `<p class="rp-small">No entries match. Turn an agent back on.</p>`;
    list.scrollTop = 0;
  };
  const load = k => {
    key = k; off = new Set(); tr = null;
    note.textContent = VT_NOTE[k]; meta.textContent = ""; chips.innerHTML = "";
    list.innerHTML = `<p class="rp-small">Loading the trace…</p>`;
    (cache[k] = cache[k] || fetch(FILE[k]).then(r => { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })).then(d => {
      if (key !== k) return;
      tr = d;
      const founders = tr.order.filter(n => tr.agents[n].founder).sort();
      const lineage = n => { let a = n; while (tr.agents[a] && tr.agents[a].parent) a = tr.agents[a].parent; return a; };
      hueOf = {}; tr.order.forEach(n => { const f = founders.indexOf(lineage(n)); hueOf[n] = f >= 0 ? HUES[f % 3] : "var(--fx-muted)"; });
      chips.innerHTML = tr.order.map(n => `<button class="rp-chip" type="button" aria-pressed="true" data-a="${esc(n)}"><i class="dot" style="--c:${hue(n)}"></i>${esc(n)}</button>`).join("");
      render();
    }).catch(err => { delete cache[k]; list.innerHTML = `<p class="rp-small">Could not load the trace (${esc(err.message)}). Close and reopen to try again.</p>`; });
  };
  root.querySelector(".rp-stops").addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; view = b.dataset.v; root.querySelectorAll(".rp-stops button").forEach(q => q.setAttribute("aria-pressed", String(q === b))); if (tr) render(); });
  chips.addEventListener("click", e => { const b = e.target.closest("button"); if (!b || !tr) return; const n = b.dataset.a, on = b.getAttribute("aria-pressed") === "true"; b.setAttribute("aria-pressed", String(!on)); if (on) off.add(n); else off.delete(n); render(); });
  return { show: k => { if (k !== key) load(k); } };
}

F.register("lifecycle", lifecycle);
F.register("evolution", evolution);
F.register("talk", talk);
F.register("behaviors", behaviors);
F.register("explorer", explorer);
F.register("training", training);
})();
