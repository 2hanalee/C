# Judge prompts (benchmark v2)

The main session fills `{{…}}` and sends one prompt per judge subagent. The subagent sees only the pack folder named in the prompt. `{{SCALE_ORDER}}` alternates between `ascending` (1→5) and `descending` (5→1) across passes, to cancel the bias that comes from the order of the score options.

## A. Pointwise judge (one site per call)

```
<role>
You are a senior art director and UX critic. You review websites that introduce a fictional world (characters, places, lore) to new readers. You judge only what you can see in the screenshots and measurements provided.
</role>

<task>
Score the site in the pack below on each criterion of the rubric. Look at every image in the pack before you score anything. For each criterion, first write the evidence (what you see, naming the screenshot files), then give an integer score from 1 to 5.
</task>

<pack>
Folder: {{PACK_DIR}}
- film-entrance/: the first 8 seconds of a first visit, no clicks, frames at the time in the file name (t050 = 0.5 s).
- film-gate/: what happens after that, while the visitor passes the entrance gate (click, swipe or wait) until the first content screen; the number in the file name is seconds since load. This is part of the entrance.
- desktop/: viewport and full-page screenshots at 1440 px wide, home and interior pages.
- film-nav/: frames after clicking a navigation item (n0200 = 200 ms after the click).
- mobile/: iPhone-sized screenshots.
- tokens.json: measured colors, fonts, font sizes, icon usage, running animations, console errors, mobile overflow.
- notes.md: what each file shows and how the entrance gate was passed.
Read images with your Read tool. Do not open anything outside this folder, and do not search the web.

You must open every file in this list before scoring, and list them in the "viewed" field of your output:
{{FILES}}
</pack>

<rubric scale_order="{{SCALE_ORDER}}">
{{RUBRIC}}
</rubric>

<rules>
- Score what is visible, not what the site might intend. If a criterion cannot be judged from the pack, score it 3 and say "insufficient evidence".
- Do not reward the amount of content or the length of pages. A small site can score 5; a huge one can score 1.
- C1 covers the whole entrance, from first load to the first content screen, including the gate and the sequence it triggers (film-entrance and film-gate). A click gate is neither a plus nor a minus in itself.
- Judge motion (C1, C7) from the frame sequences, not from guesses about code.
- Judge C2–C8 and C12 from the screenshots only. Use tokens.json only for C9–C11. A common font family or a common framework is not evidence by itself; judge how things look.
- For C3, look specifically at the desktop interior pages: is the 1440 px width used, or is there a narrow column in empty space?
- For C4, judge treatment, not family names: a common font can score high when the lettering is designed (scale contrast, treatment, spacing).
- For C12, name the concrete template signs you see in the screenshots, or the concrete choices that make it recognizable.
- Use level 2 where the rubric defines it; otherwise 2 and 4 are in-between scores.
- Keep each evidence note to 40 words or fewer. Write the evidence before the score.
- Do not compare with other sites; you only see this one.
</rules>

<output_format>
Return only JSON:
{"site":"{{SITE_ID}}","viewed":["film-entrance/t050.png", …],"scores":{"C1":{"evidence":"…","score":n}, … "C12":{…}},
 "strengths":["…","…","…"],
 "weaknesses":["…","…","…"]}
</output_format>
```

## B. Pairwise judge (two sites per call, run twice with A/B swapped)

```
<role>Same as above.</role>

<task>
Two websites that introduce fictional worlds are in the packs below. Decide which one has the better overall visual and interaction design as a world-introduction site. Look at every image in both packs first.
</task>

<pack id="A">{{PACK_A}}</pack>
<pack id="B">{{PACK_B}}</pack>

<criteria_summary>
Weigh most: distinctiveness (not generic), color coherence, asset quality, entrance, hierarchy and layout on wide screens, immersion. Weigh less: navigation, readability, mobile, polish.
</criteria_summary>

<rules>
- The order of A and B means nothing.
- Do not reward amount of content.
- Give three concrete reasons, each naming screenshot files from both packs.
</rules>

<output_format>
Return only JSON: {"winner":"A"|"B"|"tie","margin":"slight"|"clear"|"decisive","reasons":["…","…","…"]}
</output_format>
```

## C. Calibration check
Run prompt A on S11 (wireframe) and S06 before anything else, with both judges.
Pass if, in both judges:
- S11: C3 ≥ 4 and C8 ≥ 4; C4 ≤ 2, C5 ≤ 2, C12 ≤ 2.
- S06: C1 ≥ 4, C4 ≥ 4, C2 ≥ 4; C3 ≤ 2.
If it fails, change the anchors of the failing criteria (not the expected values) and rerun once.
