---
title: Eliciting Collective Intelligence via Reinforcement Learning
kicker: Research note · Multi-agent RL
dek: "A good multi-agent harness can make a good model collaborate better. It can’t help a bad model behave better."
description: "Train a whole swarm of agents as one rollout with one reward. With no roles or workflows given, swarms learn to spawn helpers, split work and check each other."
tags: [RL, Multi-agent, Agents]
minutes: 9
featured: true
interactive: true
math: true
scripts:
  - /assets/posts/collective-intelligence-rl/swarm-data.js
hero:
  fig: swarm
  attrs: { compact: "true", height: "104" }
  caption: "A real swarm: five agents fixing one repository over 71 minutes. Ticks are model calls; arcs are messages and spawns. [Explore it below.](#a-swarm-up-close)"
stats:
  - { v: "0.39 → 0.97", l: "AIME 2026, avg@4: SFT vs best checkpoint" }
  - { v: "0.52 → 0.66", l: "SWE-bench Verified, 100 tasks: SFT vs best checkpoint" }
  - { v: "1% → 41%", l: "3-founder math episodes that spawn a helper" }
  - { v: "−50%", l: "output tokens per solo math episode, at equal reward" }
card:
  fig: swarm
  attrs: { compact: "true", height: "96" }
  caption: "live figure from the post · 5 agents fixing one repository over 71 min"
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

Our harness runs an agent as a model that writes Python into a persistent kernel. Its standard mode lets an agent spawn sub-agents, which form a call tree: a parent hands a child a task and waits for the result. **Population mode** replaces the tree with peers.<sup class="sn-ref"><a href="#sn1" id="sn1-ref">1</a></sup>

<aside class="sidenote" id="sn1"><sup>1</sup> Caps per episode: one founder may grow to 4 live agents and 8 admissions in total; three founders may grow to 6 and 12.</aside>

Founders start together. Any agent can spawn a peer, message anyone, and read or edit a shared Markdown board. Agents go idle instead of exiting, so the swarm can wake them later, and the episode ends only when every agent is idle.

<figure class="fig fig-wide" id="fig-topology">
  <div data-fig="topology"></div>
  <figcaption><b class="fig-n">Figure 1.</b> In a call tree, work flows down and results flow back up. In a population, any agent can talk to any other, and the board holds shared state.</figcaption>
</figure>

Everything is a Python call from the agent’s kernel. Nothing is a special tool:

```python
await rlm.agent.spawn(brief, name="verifier")   # admit a peer
await rlm.agent.dm("agent-3", text)             # wakes it if idle
await rlm.agent.broadcast(text)                 # all live peers
b = await rlm.board.read()                      # shared board
await rlm.board.edit(old, new,
    expected_revision=b["revision"])            # fails if not first
await rlm.population.submit(r"\boxed{4}")       # episode answer
```

## RL on a swarm

Training is plain GRPO. The only new idea is what counts as a rollout: the *entire* swarm episode. For a task rolled out as $$G$$ swarms, swarm $$i$$ receives one reward $$r_i$$, and its advantage is shared by every sampled token of every agent in it:

$$
A_i \;=\; r_i - \bar r, \qquad \bar r = \frac{1}{G}\sum_{j=1}^{G} r_j .
$$

There is no credit assignment between agents, no roles, and no hints about how to cooperate. Two reward terms remain: task success and a length penalty. Nothing rewards collaboration directly.

<figure class="fig fig-wide" id="fig-group">
  <div data-fig="group"></div>
  <figcaption><b class="fig-n">Figure 2.</b> One task, eight swarms, eight rewards. Every token of every agent in swarm \(i\) is pushed by the same \(A_i\): up if the swarm beat the group, down if it did not.</figcaption>
</figure>

Nothing forces agents to cooperate. Instead, a single agent’s linear execution is capped (65,536 tokens per model call, a turn budget, and a wall clock), so extra capacity has to come from peers.<sup class="sn-ref"><a href="#sn2" id="sn2-ref">2</a></sup>

<aside class="sidenote" id="sn2"><sup>2</sup> The system prompt adds a single line: spawn when the work splits into independent parts, and divide the work on the shared board instead of repeating it.</aside>

## A length penalty that favors splitting

The baseline run, **r2**, uses a linear length penalty. Run **r3** adds a *power* length penalty: each agent’s lifetime tokens $$L_a$$ cost $$L_a^{\alpha}$$, summed over the swarm and normalized by the group’s maximum.

$$
\tilde r_i \;=\; r_i \;-\; w\,\bar r\,\frac{C_i}{\max_j C_j}, \qquad C_i = \sum_{a \,\in\, \text{swarm}_i} L_a^{\alpha}, \qquad \alpha = 1.5,\; w = 0.2 .
$$

Splitting one job of $$L$$ tokens evenly across $$k$$ agents costs $$k\,(L/k)^{\alpha} = k^{1-\alpha} L^{\alpha}$$, so a superlinear $$\alpha$$ makes one long chain more expensive than the same tokens spread over peers.<sup class="sn-ref"><a href="#sn3" id="sn3-ref">3</a></sup> Try it:

<aside class="sidenote" id="sn3"><sup>3</sup> The penalty scales with the group’s mean reward \(\bar r\), so it never outweighs solving the task.</aside>

<figure class="fig fig-wide fig-interactive" id="fig-penalty">
  <p class="fig-title">Why α = 1.5</p>
  <p class="fig-sub">Cost of splitting one job across \(k\) agents, relative to a single agent doing it alone.</p>
  <div data-fig="penalty"></div>
  <figcaption><b class="fig-n">Figure 3.</b> At α = 1 splitting is neutral. At α = 2 any k-way split costs 1/k, which pushes swarms to spawn to the cap whether or not it helps. α = 1.5 rewards splitting only when it actually shortens the longest context.</figcaption>
</figure>

## A swarm, up close

A rewarded episode from late in training (step 882). Three founders and two children fix one repository: each lane is an agent, ticks are its model calls, arcs are messages and spawns, and small squares are board writes. Hover anything to read it.

<figure class="fig fig-full" id="fig-swarm">
  <div data-fig="swarm"></div>
  <figcaption><b class="fig-n">Figure 4.</b> A real three-founder SWE episode: 396 model calls, 13 direct messages, 2 spawns and 16 board writes over 71 minutes, reward 1.0.</figcaption>
</figure>

<ol class="moments">
  <li><time>12:42</time> agent-3 spawns two test writers: one for alphabet edge cases, one for Hypothesis fuzz tests.</li>
  <li><time>40:15</time> agent-1’s CI run finds three failing tests from alphabet-tester and sends it the details.</li>
  <li><time>60:44</time> alphabet-tester replies that the failures came from stale versions, already fixed.</li>
  <li><time>71:23</time> every agent is idle; the episode ends and the workspace passes the hidden tests.</li>
</ol>

## Results

Math kept improving in both runs. SWE-bench sat flat for 600 steps, then moved in r3 only, the run with the power penalty.

<figure class="fig fig-wide" id="fig-evals">
  <div class="fig-pair">
    <div><p class="fig-sub">AIME 2026, avg@4 (30 problems × 4)</p><div data-fig="evals" data-metric="aime"></div></div>
    <div><p class="fig-sub">SWE-bench Verified, fixed 100-task subset</p><div data-fig="evals" data-metric="swe" data-legend="false"></div></div>
  </div>
  <figcaption><b class="fig-n">Figure 5.</b> Evaluations every 50 steps, run as populations. Step 0 is the SFT model. Hover to read values.</figcaption>
</figure>

<div class="callout">
  <p class="callout-title">How much to trust the SWE-bench gap</p>
  <p>Consecutive checkpoints disagree on 17–21 of the 100 tasks, so one evaluation moves about ±0.05 on its own. Over 27 matched checkpoints, r3 averages 0.603 against r2’s 0.560 and leads at 24 of them. Neighbouring checkpoints are correlated, so read this as a consistent lead rather than 27 independent tests.</p>
</div>

The power penalty also made swarms cheaper. Over steps 201–1400, r3 used 11–28% fewer output tokens and 17–34% fewer turns at equal training reward:

<div class="table-wrap">
  <table>
    <thead><tr><th>Steps 201–1400</th><th class="num">Reward r2 → r3</th><th class="num">Output tokens</th><th class="num">Turns</th></tr></thead>
    <tbody>
      <tr><td>SWE · solo</td><td class="num">0.498 → 0.503</td><td class="num">53.4K → 47.0K <span class="delta">−12%</span></td><td class="num">99 → 82 <span class="delta">−17%</span></td></tr>
      <tr><td>SWE · 3 founders</td><td class="num">0.494 → 0.508</td><td class="num">167K → 149K <span class="delta">−11%</span></td><td class="num">302 → 251 <span class="delta">−17%</span></td></tr>
      <tr><td>Math · solo</td><td class="num">0.610 → 0.615</td><td class="num">29.2K → 21.0K <span class="delta">−28%</span></td><td class="num">19.1 → 12.6 <span class="delta">−34%</span></td></tr>
      <tr><td>Math · 3 founders</td><td class="num">0.665 → 0.656</td><td class="num">81.5K → 59.9K <span class="delta">−26%</span></td><td class="num">56.4 → 39.8 <span class="delta">−29%</span></td></tr>
    </tbody>
  </table>
</div>

Next: bigger swarms that live longer, larger base models, and tasks no single context can hold, such as machine-checked proofs, multi-feature software changes and open-ended research loops.
