# 10. Design Quality Benchmark — Work Plan (2026-11-30)

Language: the benchmark itself (rubric, judge prompts, scores, report) is written in English. Chat with 참치 stays in Korean.

## 1. Goal
Rank the overall design quality of **our two sites** against every reference site used so far, using explicit, anchored criteria, and turn the gaps into a prioritized improvement list for each of our sites.

- Our sites (assumed, to confirm in Q1): **BLACKOUT** (repo root) and **Raeon** (`raeon/`).
- Reference sites (from `docs/01-analysis.md` and earlier BLACKOUT work): Reise 여명의 시작, 별을 삼킨 헌터, 왕립 루미아 아카데미 총람, INFERNO, 탐정아카데미19th, plus the six sites captured for BLACKOUT (`scratchpad/refs`: bac, gram, kr1, kr2, mand, pink) if 참치 wants them in (Q2).

## 2. What the prompt-engineering research says, and how this plan uses it
| Finding | Source | Applied here |
|---|---|---|
| Define success criteria and an empirical test before writing prompts | Anthropic, *Prompting best practices* | Rubric with anchored levels and a calibration round with 참치 (step 3) comes before any scoring |
| Separate instructions, context, examples and inputs with XML tags; be explicit, use direct verbs | Anthropic docs and *Best practices for prompt engineering for 2026* | Judge prompt uses `<rubric>`, `<site>`, `<screenshots>`, `<output_format>` blocks |
| 3–5 examples improve consistency | Anthropic docs (multishot) | Each criterion gets short anchor examples taken from real screenshots (one low, one mid, one high) |
| Direct (pointwise) scoring suits specific criteria; pairwise suits subjective, overall judgments | *Am I More Pointwise or Pairwise?* (arXiv 2602.02219), 2024 study (arXiv 2410.00873) | Criterion scores are pointwise; the final overall rank also uses pairwise comparisons |
| Judges prefer the first option shown; mitigate by swapping order and averaging | same papers | Every pairwise comparison runs twice with A/B swapped |
| Rubric option order itself biases scores; balanced permutations reduce it | arXiv 2602.02219 | Score scale is presented in two orders (1→5 and 5→1) across passes |
| Length and concreteness bias | *A Survey on LLM-as-a-Judge* (arXiv 2411.15594) | Judges must cite visible evidence before scoring; word count of evidence is capped |
| Design quality has no single standard; use weighted dimensions with anchored levels; aesthetics splits into visual clarity and visual richness | UCF thesis (2005), Smashing Magazine heuristic reviews, UICrit, frontend benchmarks | Rubric below mixes clarity and richness criteria, with explicit weights |

## 3. Process
1. **Capture (Haiku).** Same viewports for every site: desktop 1440×900, mobile iPhone 13. Same view set per site where it exists: landing/entrance, home, a list page, a detail page, map, the site's signature feature, one transition mid-frame. Record console errors, overflow, load time. Store under `scratchpad/bench/<site>/`.
2. **Rubric draft (main session).** The draft in §4.
3. **Calibration with 참치.** 참치 scores 3 criteria for 2 sites (about 5 minutes). If the judges disagree with 참치 by more than 1 point, rewrite that criterion's anchors. Repeat once.
4. **Pointwise scoring.** Two independent judge passes per site (different models: Opus and Sonnet), scale order permuted between passes. Each criterion: evidence first (≤40 words, pointing to a screenshot), then the score. If the two passes differ by ≥2, a third pass (Fable advisor if available) breaks the tie.
5. **Pairwise ranking.** Overall "Which site is the better-designed fantasy world-introduction site?" for every pair that includes one of our sites, run twice with order swapped. Combine with weighted pointwise totals into one rank.
6. **Improvement list.** For each of our two sites: the criteria where a reference beats us by ≥1 point, what that reference does (screenshot), and a concrete change, tagged impact (H/M/L) × effort (S/M/L). Top 10 per site.
7. **Report.** English artifact page: ranking table, radar-style per-criterion comparison, evidence thumbnails, improvement lists. Korean summary in chat.

## 4. Rubric v2 (genre-neutral, 2026-12-01)
Scale 1–5; weights sum to 100. v1 anchors restated our own Raeon spec (book UI, palette from cards, skippable entrance), so a site could score 5 just by being Raeon. v2 anchors describe outcomes any genre can reach: a phone OS, a school register or an SNS clone can earn a 5 on immersion. Two criteria came from 참치's notes on 자료1/자료2 (generic "AI-looking" finish; empty desktop margins on interior pages).

| # | Criterion | W | 1 | 3 | 5 |
|---|---|---|---|---|---|
| C1 | Entrance and first impression | 10 | Lands on a generic header or a blank gate | A styled landing that hints at the world | The first 5 seconds establish the world's tone and premise; the visitor knows what this world is and wants to go in |
| C2 | Color coherence | 12 | Site colors clash with the artwork; many unrelated hues | Mostly consistent, a few clashing accents | One controlled palette; UI colors and artwork look like they belong together on every screen |
| C3 | Hierarchy and layout (incl. wide screens) | 10 | No focal point; desktop interior pages are a narrow column in empty space | Clear headings; some clutter or dead space | Every screen has one focal point and clean grouping; the full desktop width is used intentionally on interior pages too |
| C4 | Typography | 8 | Default or mismatched fonts, flat size scale | Decent pairing, uneven scale | A distinctive, readable pairing that fits the genre, with a consistent scale and deliberate display type |
| C5 | Asset quality and consistency | 12 | Stock icons or mixed styles; obvious placeholders | Good key art, uneven UI assets | Key art and UI assets share one style and finish |
| C6 | World immersion | 10 | Reads as a web template | Some themed touches | The interface itself reads as an object from the world (any form: documents, devices, books, apps) |
| C7 | Motion and transitions | 8 | Abrupt changes or noisy, distracting motion | Some transitions, inconsistent | Few, consistent transitions that carry meaning; nothing blocks reading |
| C8 | Information architecture | 6 | Lost after two clicks | Navigable with effort | Any entity reachable in ≤3 steps; clear cross-links |
| C9 | Readability and accessibility | 6 | Low contrast, tiny targets | Mostly fine | Comfortable body text, good contrast, ≥44 px targets |
| C10 | Mobile experience | 3 | Broken or desktop-only | Works but cramped | Feels designed for the phone |
| C11 | Polish | 3 | Visible bugs, broken images, overflow | Minor glitches | No visible defects (load time is not scored) |
| C12 | Distinctiveness (not generic) | 12 | Looks like a default AI/template build: stock gradients, glassy cards, Tailwind defaults, Lucide icons used as decoration, generic sparkle | Some original choices, some template residue | A visual identity you would recognize from one cropped screenshot |

Weight change vs. v1 (참치 asked for visual emphasis, then for more weight on distinctiveness, 2026-12-01): entrance 12→10, palette 14→12, assets 14→12, immersion 12→10, IA 8→6, mobile 5→3, +C12 distinctiveness 12. Readability 6 and polish 3 are unchanged.

### Calibration test (before any real scoring)
The judge must reproduce 참치's verdicts on two items without seeing them:
- 자료1, BLACKOUT wireframe v0: structure (C3, C8) high; typography (C4), assets (C5) and distinctiveness (C12) low.
- 자료2, 그렇다 해도 마법소녀다!: entrance (C1), typography (C4) and color (C2) high; desktop interior layout (C3) low.
If it does not, rewrite those anchors and rerun.

### Calibration log
- Round 1 (rubric v2): misses on C4 (both judges rated the wireframe's plain typography 4), C3 for S06 (both 3, 참치 says poor), C1 for S06 (capture gap: the post-gate dialogue sequence was not in the pack), C8 for S11 (a static board cannot be navigated; target dropped as an artifact of the test item). Sonnet's S11 pass was void (viewed 11 of 41 files).
- Fixes: real-time video capture (screenshots drifted by seconds on heavy pages); `film-gate/` frames from the same video; image hosts allowed so references show real art; rubric v3 (`bench/rubric-v3-table.md`): C1 covers the whole entrance, a defined level 2 for C3 (bare desktop margins) and C4 (common fonts set plainly), C4 judged on treatment not font names, C2–C8 and C12 judged from screenshots only, tokens only for C9–C11; explicit file list and `viewed` array per judge.
- 참치's reference scores for S06 (2026-12-01): typography 5, desktop interior layout 2, distinctiveness 4. S11 numbers were not given; its targets stay qualitative (structure good, typography and decoration generic).
- Stop rule: one revision, one rerun, then the rubric is frozen; remaining one-point misses are reported as low-confidence.

## 5. Model split and blinding
- Capture (filmstrips, interior pages, post-gate token extraction): a Sonnet subagent. Gate handling needs judgment, so not Haiku.
- Judging: **fresh subagents only**, given a pack of neutral site IDs (S01…S10), full-resolution screenshots, filmstrips and token data. They get no repo access and no hint which sites are ours. Pass A: Opus subagent. Pass B: Sonnet subagent. Tie-break when A and B differ by ≥2: a fresh Fable subagent.
- The main session only assembles the packs, aggregates the scores and writes the report. It does not score, because it built one of the sites.
- Third-party screenshots and art stay in the scratchpad or the private report artifact, never in git (public repo).

## 6. Questions for 참치 (asked when they come up)
- Q1 — answered: BLACKOUT (repo-root site) and Raeon. The BLACKOUT wireframe v0 (자료1) is a calibration item only, not ranked.
- Q2b — answered: eight references: Reise, 별을 삼킨 헌터, 왕립 루미아 아카데미 총람, INFERNO, 탐정아카데미19th, 그렇다 해도 마법소녀다!, MANDATUM, GRAM.
- Q2 — answered: 참치 will resend URLs for every reference; all are captured fresh under the same conditions.
- Q3 — answered: emphasize visual design (weights updated in §4).
- Q4 (step 3): Calibration scores for 3 criteria × 2 sites.
- Q5 (step 6): Which improvements to actually build, and in what order.

## 7. Sources
- Anthropic, Prompting best practices — https://platform.claude.com/en/docs/build-with-claude/prompt-engineering/claude-prompting-best-practices
- Anthropic, Best practices for prompt engineering for 2026 — https://claude.com/resources/articles/best-practices-for-prompt-engineering
- Am I More Pointwise or Pairwise? — https://arxiv.org/html/2602.02219
- Pointwise vs. pairwise user study — https://arxiv.org/pdf/2410.00873v2
- A Survey on LLM-as-a-Judge — https://arxiv.org/pdf/2411.15594
- Autorubric — https://arxiv.org/html/2603.00077
- UICrit — https://arxiv.org/pdf/2407.08850
- A Guide To Heuristic Website Reviews — https://smashingmagazine.com/2011/12/a-guide-to-heuristic-website-reviews
- Heuristics for informational websites (UCF) — https://stars.library.ucf.edu/etd/278
