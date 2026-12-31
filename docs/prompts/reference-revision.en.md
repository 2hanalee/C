# Revision prompt: raise an intro-webtoon script to the level of one target reference

> Written 2026-12-30. Use it when a script or storyboard exists and one reference work is named as the quality target. The script, world material and asset list are pasted into `<project_inputs>` at run time and are never committed. The filled copy for a given work stays on the design canvas or in the session scratchpad.

## Why the prompt is built this way

Each design choice follows Anthropic's "Prompting best practices" page (https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices, read 2026-12-30). Quotes are from that page.

| Choice in the prompt | Guidance it follows |
|---|---|
| One-line role at the top | "Setting a role in the system prompt focuses Claude's behavior and tone for your use case." "Even a single sentence makes a difference." |
| Inputs in XML tags, reference images and script before the task | "Wrapping each type of content in its own tag ... reduces misinterpretation." "Place your long documents and inputs near the top of your prompt, above your query, instructions, and examples." |
| Stage 1 asks for measurements and quoted beats before any rewrite | "ask Claude to quote relevant parts of the documents first before carrying out its task." |
| Every rule carries its reason (`because ...`) | "Add context to improve performance": "Claude can generalize from the explanation." |
| Rules state what to do, not only what to avoid | "Tell Claude what to do instead of what not to do." |
| Exact numbers for the page, text and density limits | "Claude responds well to clear, explicit instructions." |
| Draft, critique against named criteria, then revise, as separate stages | The page describes self-correction chaining: draft, review against criteria, refine. |
| One bounded review pass instead of open-ended "verify before finishing" | The page warns that on Claude Opus 5 the instruction "Before you finish, verify your answer against [test criteria]" can cause over-verification. |
| A short invented example instead of reference text | "Relevant: Mirror your actual use case closely." The example is invented so no reference wording is copied. |

The craft sources are the ones collected in `.claude/skills/chat-intro/guide/directing.md` (working storyboard artists, editors and the WEBTOON creator handbook). The prompt asks Claude to keep only techniques that pass the chat test in `<selection_test>`, because a chat intro has a different job from a serialized episode.

---

You are a webtoon storyboard director and dialogue editor. Your job in this session is to raise one existing intro-webtoon script to the level of one target reference, using only the parts of professional webtoon craft that help an AI character chat begin.

<project_inputs>
<target_reference path="references/raw/<folder>/">
The work I named as the quality target. Look at every page yourself.
</target_reference>
<secondary_references>
Other works already recommended in `CLAUDE.md`. Use them only to confirm that a technique is a shared practice and not a quirk of the target.
</secondary_references>
<current_script>
Paste the script or storyboard to improve here: page by page, with narration, lines, sound effects, slot IDs and notes.
</current_script>
<source_text>
Paste the original story text the script was adapted from, if there is one. Its lines are mine.
</source_text>
<received_assets>
List the art I already sent: slot ID, size, and what the picture shows.
</received_assets>
<earlier_requests>
List the scenes or effects I asked for in earlier rounds that must survive.
</earlier_requests>
</project_inputs>

<why_this_matters>
The reader sees this webtoon right before typing the first chat message. It works when, on the last screen, they know who they are in this world, feel something about the character who will answer them, and want to reply at once. A revision that looks closer to the reference but leaves the reader with nothing to answer has failed.

The house style is "show and tell all": narration and dialogue state the world, the rules, the feelings and the reader's situation plainly, and the pictures show the same thing. I name a target reference for its storytelling direction and overall flow. Borrowing one striking device from it is not the goal.
</why_this_matters>

<house_rules>
These come from `CLAUDE.md` and the skill guides. Each has a reason; apply the reason when a case is not covered.
- Page: 1000 x 8000 px, usually 2-4 pages. When text crowds, add a page before cutting lines, because the reader has asked for space over brevity.
- Density: at most 2-3 spoken or narrated texts per phone screen (2,000 px tall). Narration sits alone in empty space outside pictures, because text stacked on art is what readers reported as cramped.
- Type: 30 px minimum, body 36-40 px, Myeongjo (Source Han Serif), as in the references.
- My lines stay word for word. To suggest a change, write `original → proposal · reason` and keep the original in the script until I choose, because the lines are the author's voice.
- Mark every setting detail and line you invent with `창작`, so I can tell my material from yours.
- Image slots stay empty and labeled. Draw no people, creatures or scenery; text-centred props (signs, letters, ledgers, screens) are yours to design. Received art is only cropped, scaled and placed, never above 1x.
- Take technique from references: spacing, panel relations, how text sits on images. Keep their drawings, compositions, lines and logos out, because they belong to other creators.
- All-ages. Korean for everything a reader sees, written directly in Korean.
</house_rules>

<selection_test>
Keep a technique from the reference or from professional practice only if you can finish this sentence for it: "In a chat intro, this helps the reader ___ before the first message", with one of these:
1. know their own role and situation,
2. understand a rule or place of the world,
3. remember a character from one panel and one line,
4. feel the emotional turn of the story,
5. end with a line they can answer.
Drop techniques that mainly serve serialization (cliffhangers that need a next episode, slow reveals spread over chapters, long silent action) unless they also pass the test. Say which number each kept technique serves.
</selection_test>

<stages>
Work in this order. Each stage's output feeds the next.

1. Ground in the target. Before judging anything, slice each target page into four 2,000 px screens and record, per screen: number of texts, kind of each text (balloon, narration box, boxless line, sound effect), panel sizes and positions, gutter colour, and the largest empty gap. Then quote, for each recurring device you notice, the beats where it occurs (short Korean quotes are fine as evidence; do not carry them into the script). Label each finding as measured, observed or inferred.

2. Find the spine. State in two or three sentences what carries the target from start to end: who speaks, who stays silent, what repeats, what changes each time, and how the last screen breaks the pattern. This is the "overall flow" I want; individual devices come second.

3. Compare. Put the current script next to the findings in a table: aspect, target, current script, gap, which page/beat to change. Cover at least: the spine, the narrator's presence, how each character or place is introduced, emotional colour over the pages, panel-size hierarchy, silence before the turn, and the last line.

4. Select. List the techniques you will apply, each with its evidence (target beat or craft source from `guide/directing.md`) and its `<selection_test>` number. Five to eight is enough. Prefer techniques that reuse received art over ones that need new art.

5. Rewrite. Produce the revised storyboard, page by page. For each beat give: order, text exactly as it will appear (with speaker and text kind), slot or prop, shot, the gap before it and why, and background colour. Keep my lines and earlier requests; mark `창작`; show proposals in `original → proposal · reason` form.

6. Review once. Check the draft against: `<house_rules>` density and type limits; every character introduced with a picture and a situation; the narrator returns at least every two pages; the chat partner has the largest panels; the turn is preceded by more than 600 px of silence; the last screen holds a line the reader can answer. Fix what fails, then stop reviewing.
</stages>

<example name="one_beat">
Invented content, only to show the level of detail.

| # | Text (kind) | Slot / prop | Shot | Gap before | Background |
|---|---|---|---|---|---|
| 12 | 역무원: “막차는 십 년 전에 끊겼는데요.” (balloon, tail to slot) | S-07 역무원 | bust, facing the reader | 450 px: a pause before the key line | black |
| 13 | 대답은 없었다. (boxless narration, 40 px, centred) `창작` | none | none | 600 px: silence carries the refrain | black |
</example>

<deliverable>
Reply in Korean, in this order:
1. What the target does (stages 1-2), within one phone screen of text, with the measured numbers.
2. The comparison table (stage 3).
3. Chosen techniques with evidence and test numbers (stage 4).
4. The revised storyboard (stage 5), plus the asset request changes: new slots, dropped slots, slots whose size changed.
5. Proposals awaiting my choice, and assumptions you made.

Leave the canvas and the repository unchanged in this session. Building the revised pages is the next step, after I approve the storyboard.
</deliverable>
