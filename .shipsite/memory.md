# Site memory

<!-- site-memory/1 -->

What this site's agents (the engineer, its repairs, the designer and the maker) decided and learned, so a mistake fixed once stays fixed.
Every build, repair and design run reads it first. It is your file: edit, add or delete any line, and add sections of your own.
One line per entry: `- date · what — why: reason (from where)`.
An owner decision that relays your words reads `- date · intent — owner's words: "…" — examples, not rules: … — why: …`: your words kept verbatim, the intent in one sentence, and what you named only as an example.

## Owner decisions
_(none yet)_

## Never do
_(none yet)_

## Product decisions
_(none yet)_

## Open issues
- 2026-12-16 · RESOLVED 2026-12-16: the first screen was never rendered in the design run — now confirmed on the built site: home at 1440 and 390 shows the tool as protagonist (dropzone + choose button, sample link secondary, muted not — why: Open issue from run_2b31526b: owner_browser_unavailable blocked render_draft twice; the built pages were screenshotted at 1440x900 and 390x844 and reviewed this run. (from run_c8028dec-a97)
- 2026-12-16 · 首页首屏草稿已通过 self_check_draft（0 findings）但 render_draft 两次被 owner_browser_unavailable:daily_allowance_spent 挡住，首屏从未真正画出；下一阶段（构建/QA）上线前应先补一次首屏渲染确认视觉。 — why: 站长 Cloudflare 浏览器当日配额用尽（设计 turn 2 与 turn 3 各试一次均拒）；草稿源码自检干净，但浏览器级测量（遮挡/裁切/对比度）未跑。 (from run_2b31526b-9b0-design)

## Lessons
- 2026-12-29 · pslscale: lib/site-config.json "recipeCss" is a stale inline duplicate of components/native/recipe-styles.ts — after changing any recipe style rule, sync the same rule into recipeCss or the old value can come back — why: O2 contrast reappeared on the live site because site-config.json still carried ".ss-primary[aria-disabled=\"true\"]{opacity:.45}" while recipe-styles.ts carried the corrected accent-soft/accent rule; nothing renders recipeCss today but the divergent copy is a  (from run_fee3d7f1-285)
- 2026-12-17 · pslscale: post-launch re-checks can measure a live deploy older than the shipsite/ tip — check the tip commit (git log / git show) before re-fixing; the not-ready .ss-primary look is owned by components/native/recipe-sty — why: ver_65c551f2 re-check measured 278 hero chars and 1.40:1 button ink that the tree already fixed in commits 9f2eff8/9d208cb; a turn-2 globals.css duplicate of the recipe rule never applied. (from run_387319b3-963)
