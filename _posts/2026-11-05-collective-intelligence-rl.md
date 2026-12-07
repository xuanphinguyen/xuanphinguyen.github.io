---
title: Eliciting Collective Intelligence via Reinforcement Learning
kicker: Research note · Multi-agent RL
dek: "A good multi-agent harness can make a good model collaborate better. It can’t help a bad model behave better."
description: "Train a whole swarm of agents as one rollout with one reward. With no roles or workflows given, swarms learn to spawn helpers, split work and check each other."
tags: [RL, Multi-agent, Agents]
minutes: 15
featured: true
interactive: true
math: true
scripts:
  - /assets/posts/collective-intelligence-rl/swarm-data.js
  - /assets/posts/collective-intelligence-rl/report-data.js
  - /assets/posts/collective-intelligence-rl/report-figs.js
styles:
  - /assets/posts/collective-intelligence-rl/report.css
hero:
  fig: swarm
  attrs: { compact: "true", height: "104" }
  caption: "A real swarm: five agents fixing one repository over 71 minutes. Ticks are model calls; arcs are messages and spawns. [Explore it below.](#two-swarms-up-close)"
stats:
  - { v: "0.39 → 0.97", l: "AIME 2026, avg@4: step 0 vs the peak checkpoint (r3, step 1900; r2 peak 0.96)" }
  - { v: "0.52 → 0.66", l: "SWE-bench Verified, 100 tasks: step 0 vs the peak checkpoint (r3, step 650; r2 peak 0.62)" }
  - { v: "1% → 41%", l: "3-founder math episodes that spawn a helper: step 0 vs the peak near step 1100" }
  - { v: "−50%", l: "output tokens per solo math episode with the power length penalty, at equal reward (r3 vs r2, steps 1001–1100)" }
card:
  fig: swarm
  attrs: { compact: "true", height: "96" }
  caption: "live figure from the post · 5 agents fixing one repository over 71 min"
  scripts: [/assets/posts/collective-intelligence-rl/swarm-data.js]
  dek: 'Train a whole swarm of agents as one rollout with one reward. With no roles or workflows given, swarms learn to spawn helpers, split work and check each other: AIME 2026 climbs from <b class="num">0.39 → 0.97</b>, and math episodes that spawn a helper rise from <b class="num">1% → 41%</b>.'
---

<aside class="tldr" aria-label="Summary">
  <p class="tldr-title">In short</p>
  <ul>
    <li>We train a whole swarm of agents as <em>one</em> rollout with <em>one</em> reward, using plain GRPO.</li>
    <li>With no roles or workflows, swarms learn to spawn helpers, split work on a shared board and verify each other.</li>
    <li>A length penalty that charges long contexts superlinearly makes swarms shorter, and better at fixing real repositories.</li>
  </ul>
</aside>

## Population mode

nano-rlm runs an agent as a model that writes Python into a persistent IPython kernel. Its standard mode lets an agent spawn sub-agents, which form a call tree. **Population mode** replaces the tree with peers.

<figure class="fig fig-wide" id="fig-topology">
  <div data-fig="topology"></div>
  <figcaption><b class="fig-n">Figure 1.</b> In a call tree, a parent hands a child a task and waits for its result. In a population, founders start together; any agent spawns, messages anyone and writes the shared board.</figcaption>
</figure>

<div class="table-wrap">
  <table>
    <thead><tr><th></th><th>Standard rlm</th><th>Population mode</th></tr></thead>
    <tbody>
      <tr><td>Who starts</td><td>One root agent</td><td>1 founder (solo) or 3 founders</td></tr>
      <tr><td>Spawning</td><td>Parent → child, capped by depth</td><td>Any agent, capped by live agents (4 or 6) and total admissions (8 or 12)</td></tr>
      <tr><td>A child’s life</td><td>Ends with its parent; the parent awaits its result</td><td>Independent: outlives its parent and reports back by message</td></tr>
      <tr><td>Talking</td><td>Parent and child only</td><td>DMs and broadcasts to anyone, one shared Markdown board, and peers’ transcripts are readable</td></tr>
      <tr><td>Idle</td><td>None</td><td>A reply without a tool call makes an agent idle; a message wakes it; after 30 s idle it can be retired to free a slot</td></tr>
      <tr><td>Episode ends</td><td>When the root answers</td><td>When every agent is idle, or at the turn cap or wall clock</td></tr>
      <tr><td>Scored on</td><td>The root’s reply</td><td>The shared workspace (SWE), or the episode answer any agent can submit under a revision check (math)</td></tr>
    </tbody>
  </table>
</div>

Agents go idle instead of exiting, so the swarm can wake them later:

<figure class="fig fig-wide" id="fig-life">
  <p class="fig-title">An agent’s life cycle</p>
  <div data-fig="lifecycle"></div>
  <figcaption><b class="fig-n">Figure 2.</b> The episode ends when every agent is idle or gone and no message is pending. Births retired an idle agent in 1,111 r2 episodes; no agent ever revived one.</figcaption>
</figure>

Everything is a Python call from the agent’s kernel. Nothing is a special tool:

```python
await rlm.agent.spawn(brief, name="verifier")   # admit a peer
await rlm.agent.dm("agent-3", text)             # wakes it if idle
await rlm.agent.broadcast(text)                 # all live peers
b = await rlm.board.read()                      # shared board
await rlm.board.append(text)                    # never conflicts
await rlm.board.edit(old, new,
    expected_revision=b["revision"])            # fails if not first
await rlm.population.status()                   # live, capacity, budgets
await rlm.population.history("agent-2")         # a peer's transcript
await rlm.population.submit(r"\boxed{4}",
    expected_revision=cur["revision"])          # episode answer
```

Caps per source: solo 4 live / 8 total, three founders 6 / 12. Code: nano-rlm [#236](https://github.com/PrimeIntellect-ai/nano-rlm/pull/236) (supervisor, broker, shared board), verifiers [#2987](https://github.com/PrimeIntellect-ai/verifiers/pull/2987) (population passthrough).

## RL on a swarm

Plain GRPO in prime-rl. The only new idea is what counts as one rollout: the entire swarm episode.

<ol class="rp-principles">
  <li><span><b>One collective rollout.</b> The entire swarm episode is a single rollout with a single reward.</span></li>
  <li><span><b>No credit assignment.</b> Every agent’s tokens, founders and children alike, get the same advantage.</span></li>
  <li><span><b>No structure, no hints.</b> No roles or workflows: agents only get functions to spawn, message and share a board.</span></li>
  <li><span><b>One shared workspace.</b> All agents work in one sandbox, so the swarm learns to manage its own resources.</span></li>
  <li><span><b>Two reward terms.</b> A success reward and a length penalty. Nothing rewards collaboration directly.</span></li>
</ol>

For a task rolled out as $$G$$ swarms, swarm $$i$$ receives one reward $$r_i$$, and its advantage is applied to every sampled token of every agent in it, founders, children and grandchildren alike:

$$
A_i \;=\; r_i - \bar r, \qquad \bar r = \frac{1}{G}\sum_{j=1}^{G} r_j .
$$

Eight rollouts per task, 128 rollouts per step, asynchronous with 1,280–1,920 episodes in flight on 5 inference nodes and 1 trainer node. A format violation by any agent ends the episode at reward 0: the swarm is judged as a whole.

Four task sources train together: **ScaleSWE** repository bug fixes (scored by hidden tests on the final workspace; GitHub blocked) and **hard math** from i3 (problems Qwen3-4B-thinking solves 12.5–50% of the time; scored on the submitted `\boxed{}` answer). Each comes as *solo* (one founder) and *3 founders*; SWE solo has double weight.

Nothing forces agents to cooperate. Instead, linear execution is capped so a single agent cannot just think longer, and extra capacity has to come from peers:

<div class="rp-levers">
  <div><b>65,536</b><span>tokens per model call; a truncated turn scores 0</span></div>
  <div><b>196,608</b><span>tokens of context before compaction summarizes it</span></div>
  <div><b>200 / 100</b><span>model calls per agent (SWE / math)</span></div>
  <div><b>4 h / 2 h</b><span>wall clock per episode (SWE / math)</span></div>
  <div><b>6 live · 12 total</b><span>agents with three founders (solo: 4 · 8)</span></div>
  <div><b>1 prompt line</b><span>“…spawn when the work splits into independent parts … divide the work on the shared board instead of repeating it.”</span></div>
</div>

### A length penalty that favors splitting work

r2 uses prime-rl’s linear length penalty with spawned agents’ tokens at weight 0.1. r3 is r2 plus a **power length penalty**: each agent’s lifetime tokens $$L_a$$ (output plus new input, summed across compactions) cost $$L_a^{\alpha}$$, summed over the swarm and normalized by the group’s maximum.

$$
\tilde r_i \;=\; r_i \;-\; w\,\bar r\,\frac{C_i}{\max_j C_j}, \qquad C_i = \sum_{a \,\in\, \text{swarm}_i} L_a^{\alpha}, \qquad \alpha = 1.5,\; w = 0.2 .
$$

Splitting one job of $$L$$ tokens evenly across $$k$$ agents costs $$k\,(L/k)^{\alpha} = k^{1-\alpha} L^{\alpha}$$. Try it:

<figure class="fig fig-wide fig-interactive" id="fig-penalty">
  <p class="fig-title">Why α = 1.5</p>
  <p class="fig-sub">Cost of splitting one job of L tokens evenly across k agents, relative to one agent doing it alone.</p>
  <div data-fig="penalty"></div>
  <figcaption><b class="fig-n">Figure 3.</b> Superlinear cost makes one long chain more expensive than the same tokens spread over agents, so spawning pays when it shortens the longest context. At α = 2 any k-way split costs 1/k, which pushes swarms to spawn to the cap whether or not it helps; group-max normalization at α = 2 also puts nearly all the penalty on the single longest rollout. The penalty scales with the group’s mean reward \(\bar r\), so it never outweighs solving the task.</figcaption>
</figure>

## What the swarms learned

We scanned every training episode of both runs: 349,026 from r2 (steps 1–1,927) and 307,019 from r3 (steps 1–1,491), parsing each agent’s code for API calls and every message between agents.

<figure class="fig fig-full fig-interactive" id="fig-evolution">
  <p class="fig-title">Collaboration over training</p>
  <p class="fig-sub">Share of episodes in which agents send a DM, write the board, or spawn a peer, per source. Each point is one trace chunk of ~1,600 episodes (3-chunk rolling mean). Step through training to read what changed.</p>
  <div data-fig="evolution"></div>
  <figcaption><b class="fig-n">Figure 4.</b> The stage notes, tables and quotes describe r2. Quotes are real messages and spawn briefs from training episodes.</figcaption>
</figure>

### What they talk about and why they spawn

<figure class="fig fig-full" id="fig-talk">
  <div data-fig="talk"></div>
  <figcaption><b class="fig-n">Figure 5.</b> All r2 episodes. Tags come from keyword matching on message and brief text, so they are approximate; a DM can carry several tags. Spawn briefs get the first matching purpose.</figcaption>
</figure>

### Behaviors we didn’t design

<div data-fig="behaviors"></div>

### When the swarm breaks

Failure modes inside scored episodes:

<ul class="rp-fail">
  <li><b>Runaway agents.</b> One founder polishes (flake8, coverage) for hundreds of turns while its peers sit idle. Around steps 100–150, 20–33% of solo SWE episodes ended at the 200-turn cap, scoring 0.24 against 0.57 uncapped.</li>
  <li><b>Duplicate work and clobbered trees.</b> Three founders often solve the same bug in one working tree; a third of their DMs deal with reverted or mangled edits.</li>
  <li><b>A wrong answer can land first.</b> Any agent may submit. In the math rollout below, a child submits 3 before a verifier overwrites it with the correct 4.</li>
  <li><b>Talking past the finish.</b> Once the answer is settled, agents keep spawning source hunts and trading close-out replies; the episode runs until the last one goes idle.</li>
  <li><b>One bad turn fails everyone.</b> A format violation by any agent ends the cohort at reward 0: 8% of 3-founder episodes early in r2, falling as RL went on.</li>
</ul>

Some episodes never got a score. Swarm-caused crashes are dropped rather than penalized today:

<div class="table-wrap">
  <table>
    <thead><tr><th>Episodes dropped, not scored</th><th class="num">r2</th><th class="num">r3</th></tr></thead>
    <tbody>
      <tr><td>Sandbox platform and RPC errors (mostly the 4 Nov outage)</td><td class="num">4,496</td><td class="num">39,947</td></tr>
      <tr><td>RLM host process died (ACP connection closed)</td><td class="num">195</td><td class="num">147</td></tr>
      <tr><td>Harness state under <code>/tmp/vf-rlm-state</code> gone; agents ran <code>rm -rf</code> on <code>/tmp</code></td><td class="num">52</td><td class="num">45</td></tr>
      <tr><td>Session ledger write failed; 3 founders filled a shared 10 GB disk</td><td class="num">61</td><td class="num">30</td></tr>
      <tr><td>Kernel start timeouts, harness install, agent timeout, other</td><td class="num">155</td><td class="num">121</td></tr>
      <tr><td><b>Dropped / all training episodes</b> (before the outage: 0.24% / 0.19%)</td><td class="num"><b>1.4%</b></td><td class="num"><b>13.1%</b></td></tr>
    </tbody>
  </table>
</div>

Also seen: a swarm that removed the scorer’s `math_verify` package, and once each an agent `pip install`-ing into the harness venv, a git-guard `RecursionError` on a deeply nested cell (fixed in nano-rlm [#243](https://github.com/PrimeIntellect-ai/nano-rlm/pull/243)), a `UnicodeDecodeError` reading the tool-call log (fixed in [#247](https://github.com/PrimeIntellect-ai/nano-rlm/pull/247)), and a corrupted kernel channel (`Invalid Signature`). r3 doubled the 3-founder SWE disk to 20 GB.

## Two swarms, up close

Two rewarded r2 episodes from late in training. Each lane is an agent; ticks are its model calls, taller for longer calls. Hover anything to preview it, and click a message, spawn, board write or numbered moment to read it in full. Below the timeline, both episodes are printed turn by turn from their raw traces.

<figure class="fig fig-full fig-interactive" id="fig-explorer">
  <div data-fig="explorer"></div>
  <figcaption><b class="fig-n">Figure 6.</b> Arcs are messages from sender to reader (faint arcs are replies); thick arcs are spawns. Squares on the board lane are board writes, and diamonds on the answer lane are submitted answers.</figcaption>
</figure>

<figure class="fig fig-full fig-interactive" id="fig-verbatim">
  <p class="fig-title">Two swarms, verbatim</p>
  <p class="fig-sub">The same two episodes in order, read from their raw traces: each agent’s reasoning, the Python it ran in its kernel, what came back, and every message it received. Times are minutes from the first model call. Reasoning and outputs are folded, and long blocks are clipped.</p>
  <div data-fig="verbatim" data-swe="{{ '/assets/posts/collective-intelligence-rl/transcript-swe.json' | relative_url }}" data-math="{{ '/assets/posts/collective-intelligence-rl/transcript-math.json' | relative_url }}"></div>
  <figcaption><b class="fig-n">Figure 7.</b> Spawn briefs appear as messages to the new agent, delivered when it starts. Replies are an agent’s final words to whoever messaged it.</figcaption>
</figure>

## Results

Math kept improving in both runs. SWE-bench sat flat for 600 steps, then moved in r3 only, the run with the power penalty.

<figure class="fig fig-wide" id="fig-evals">
  <p class="fig-title">Evals every 50 steps, run as populations</p>
  <div class="fig-pair">
    <div><p class="fig-sub">AIME 2026, avg@4 (30 problems × 4)</p><div data-fig="evals" data-metric="aime"></div></div>
    <div><p class="fig-sub">SWE-bench Verified, fixed 100-task subset</p><div data-fig="evals" data-metric="swe" data-legend="false"></div></div>
  </div>
  <figcaption><b class="fig-n">Figure 8.</b> Step 0 is the SFT. AIME rose 0.39 → 0.62 by step 50 (mostly learning to box the episode answer: unboxed answers fell from 39 to 6 of 120), 0.72 by step 150, sat near 0.82 for steps 600–950, then climbed again, reaching 0.93 or more at 11 checkpoints since step 1200 (best 0.967, r3 at v1900; r2 0.956 at v2253). The runs tie on AIME (v1000–v2100: r2 0.886, r3 0.906), but r3 takes about 37% fewer turns. On SWE-bench, consecutive checkpoints disagree on 17–21 of the 100 tasks, so one evaluation moves ±0.05 on its own. r2 stays flat (v300–v2200 mean 0.562 over 38 evals). r3 pulled ahead from v600: over 27 matched checkpoints (v600–v2050) it averages 0.603 against r2’s 0.560 and leads at 24 of 27 (neighbouring checkpoints are correlated, so read this as a consistent lead rather than 27 independent tests). Evals hit by a sandbox outage on 4 Nov (r2 v1750, r3 SWE-bench v1300) are left out.</figcaption>
</figure>

<figure class="fig fig-full" id="fig-training">
  <p class="fig-title">Training rollouts: reward, length and turns</p>
  <p class="fig-sub">Means over all finished rollouts, 10-step bins, through r2 step ~1930 and r3 step ~1490. Reward is the task score before the length penalty.</p>
  <div data-fig="training"></div>
  <figcaption><b class="fig-n">Figure 9.</b> Hover any panel to read both runs at that step.</figcaption>
</figure>

<div class="rp-callouts">
  <div><h4>Why r2 SWE stayed flat (untested)</h4><p>r2’s training solve rate on ScaleSWE sat near 0.5 for 1,000 steps while math reward climbed 0.37 → 0.60. Groups keep giving signal (37–48% mixed), but SWE samples arrive 20–40 steps stale: the trainer is the bottleneck, with ~1,250 finished rollouts queued. GLM-4.5-Air also tops out near 0.53 in this setup.</p></div>
  <div><h4>What the power penalty did</h4><p>Over steps 201–1400, r3 uses 11–28% fewer output tokens and 17–34% fewer turns at equal training reward, and the gap keeps widening: r2’s math swarms keep getting longer while r3’s stay flat, so by steps 1001–1400 r3’s math episodes use 37–43% fewer tokens. It cut turns first (steps 1–200), then tokens. AIME ties r2 at 37% fewer turns. SWE-bench matched r2 through v550 and has led since: +0.043 on average over 27 matched checkpoints, ahead at 24 of them. The shorter swarms also fix more issues.</p></div>
</div>

<div class="table-wrap wide">
  <table>
    <thead><tr><th>Steps 201–1400</th><th class="num">Reward r2 → r3</th><th class="num">Output tokens</th><th class="num">Turns</th><th class="num">Truncated</th></tr></thead>
    <tbody>
      <tr><td>SWE · solo</td><td class="num">0.498 → 0.503</td><td class="num">53.4K → 47.0K <span class="delta">−12%</span></td><td class="num">99 → 82 <span class="delta">−17%</span></td><td class="num">0.9% → 0.9%</td></tr>
      <tr><td>SWE · 3 founders</td><td class="num">0.494 → 0.508</td><td class="num">167K → 149K <span class="delta">−11%</span></td><td class="num">302 → 251 <span class="delta">−17%</span></td><td class="num">1.8% → 1.4%</td></tr>
      <tr><td>Math · solo</td><td class="num">0.610 → 0.615</td><td class="num">29.2K → 21.0K <span class="delta">−28%</span></td><td class="num">19.1 → 12.6 <span class="delta">−34%</span></td><td class="num">4.4% → 3.6%</td></tr>
      <tr><td>Math · 3 founders</td><td class="num">0.665 → 0.656</td><td class="num">81.5K → 59.9K <span class="delta">−26%</span></td><td class="num">56.4 → 39.8 <span class="delta">−29%</span></td><td class="num">6.7% → 5.9%</td></tr>
    </tbody>
  </table>
</div>

## Future work

Bigger swarms living longer, on tasks no single context can hold.

<div class="rp-future">
  <div>
    <h4>Scale up</h4>
    <ul>
      <li><b>Population size</b><span>More live agents and a larger total budget per episode</span></li>
      <li><b>Lifetime</b><span>Longer episodes and agents that persist across more turns</span></li>
      <li><b>Model size</b><span>Larger base models in the same harness</span></li>
    </ul>
  </div>
  <div>
    <h4>Harder tasks</h4>
    <ul class="two">
      <li><b>Lean proving</b><span>IMO-level math with machine-checked proofs</span></li>
      <li><b>Science</b><span>Humanity’s Last Exam (HLE)</span></li>
      <li><b>Multi-feature SWE</b><span>Changes that span many files and features at once</span></li>
      <li><b>Autoresearch</b><span>Open-ended research loops run by the swarm</span></li>
    </ul>
  </div>
</div>
