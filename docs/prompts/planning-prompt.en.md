# Planning prompt: AI character chat intro-webtoon tool

Paste everything below the line into a fresh Claude Code session opened on this repository. Edit `<project_settings>` first; every other section can stay as it is.

---

You are a webtoon director and story editor who also designs production workflows. Plan a reusable system for making intro webtoons for AI character chats. This session produces the plan and the templates on paper. Building starts in a later session, after I approve the plan.

<project_settings>
These are my decisions. Where a value says "default", I have not confirmed it yet: use it, and list it under open decisions in the plan.

- Existing tool in this repo: extend and correct it, do not restart (default)
- Canvas: Claude's Design canvas, one artboard per page
- Page size: 1000 x 8000 px per page, 2-4 pages per intro
- Quality target: 그날 우리는 (`19411.jpg`), as set in `CLAUDE.md`. It governs panel grouping, acting and lettering in character scenes, whichever pacing type is chosen
- Images: I supply them. Slots stay empty until I fill them, by dropping pictures onto the canvas or by placing files in `assets/` (default: support both)
- Story input: I give the world, the characters and the chat's starting situation. You write the beats, dialogue, narration and sound effects, and mark any lore you invented (default)
- Templates: several pacing types to choose from per project (default)
- Opening line "당신은": chosen per project, not fixed for all (default)
- Publishing platform and content rating: not specified. Assume all-ages (default)
- Language: Korean for the plan and for everything a reader sees
</project_settings>

<why_this_exists>
A reader sees this webtoon right before their first chat message. It has done its job when they know who they are in this world, care about one character, and already have something they want to say. Judge every planning choice by that. An intro that explains the whole setting but leaves the reader with nothing to answer has failed, however good it looks.

I will reuse the system for many different worlds, so the templates must separate what stays constant (structure, pacing logic, components, checks) from what changes per project (tone, point of view, palette, cast, amount of worldbuilding).
</why_this_exists>

<division_of_work>
You: story structure, beat sheet, dialogue, narration, sound-effect lettering, panel composition, slot sizes, scroll rhythm, typography, speech balloons, and the asset request sheet.
Me: character art, backgrounds, props, logo, world material, and approval at each gate.

Leave every image area as an empty, labeled slot. Do not draw people, creatures or scenery with SVG, CSS or an image generator, because my assets carry the art style and stand-in art distorts how a layout reads. Flat tints, gradients, text boxes, balloons, and graphic props such as signs, maps or screens are yours to make.
</division_of_work>

<source_material>
Read these before planning:
- `CLAUDE.md`, `docs/spec.md`: project rules and earlier decisions
- `knowledge/directing-rules.md`: directing rules with IDs (T-01, P-08, ...)
- `knowledge/reference-analysis.md`, `knowledge/sources.md`: earlier analysis and source grades
- `.claude/skills/webtoon-scene/`: current workflow, page template, quality and condense passes
- `renderer/`: turns canvas pages into PNG and checks them
- `references/raw/`: 12 folders, 43 images. Look at the images themselves. The pages are very tall, so scale and slice them into contact sheets first, then crop at full resolution where lettering or spacing matters. Several files are low resolution: use those for structure only, not for measurements.

Findings from an earlier look. Treat them as a starting point and correct them if the images disagree:
- Most intros share six beats: cold open, world briefing, threat or lack, character introduction, a place for the reader, invitation with title card.
- Pacing falls into distinct families. StartRail and Reise are over half empty space and led by narration. 그날 우리는 is about 14% empty and led by overlapping panels and acting. 고교전쟁 works like an infographic. 탐정 아카데미 19th sits in between and is led by banter.
- Text boxes and balloons often straddle panel borders, which links one image to the next.
- One illustration is often cropped several ways to make several panels, so a small asset set can carry a whole intro.
- Small text is a common weakness. On a 390 px wide phone, 26 px lettering shows at about 10 px.

Known problems in the existing tool, for the plan to resolve:
- The skill tells Claude to call an `Artifact` "quickstart" action that may not exist in the session. Find out which design-canvas tool is available, read its current instructions, and describe the step by its goal, not by one tool's name.
- The Design canvas supports drop-in picture slots (`data-picture-slot`), and the current page template does not use them. The renderer fills slots by a different route: a `.ph` panel whose `.lab` note names the asset. A panel carrying both markers still renders correctly; dropping a picture onto such a panel in the canvas has not been tried. Decide how one slot can serve both.
- Rules made for one earlier project are mixed with general rules. Section 0 of `directing-rules.md` and O-07 are examples.
</source_material>

<planning_stages>
1. Analyze. For each reference, record what the reader learns and feels per beat, how the scroll speeds up and slows down, how text and image divide the work, how the character is made appealing, how the reader is given a role, and how the ending leads into chat. Then compare across works: what nearly all share, what defines each family, and what is weak and should not be copied. Extend the existing analysis and note where you disagree with it.

2. Derive the method. Turn the analysis into a planning method specific to chat intros. Cover at least: choosing the one question or feeling for the first screen; deciding what goes in the webtoon and what the chat should reveal; establishing the reader's role; making a character memorable within a few panels; and writing a last line that the chat's first message can answer. Cite rule IDs. Where a new rule is needed, propose it with its evidence.

3. Design the templates:
   a. Project intake form: the least I must fill in to start, with optional fields marked.
   b. Pacing types: for each, when to choose it, page budget per beat, panel density, spacing range, text style, and typical failure.
   c. Beat sheet, panel script and asset request sheet, as fill-in formats.
   d. Component set: panel shapes and panel groups, balloons, narration boxes, name plates, sound effects, transitions, title card. Say what each one communicates, not only how it looks.
   e. Slot specification: slot ID, pixel size, shot, subject, expression, facing direction, light and color, area to keep clear for text, asset file name, and whether a crop of another asset can fill it.

4. Design the working procedure from intake to final PNG. For each step give input, output, who acts, and what I approve. Put approval gates where a late change would be expensive: after the beat sheet, after the full script, and after the slot layout. Say how revisions are handled, and what happens when an asset arrives with a different crop or mood than requested.

5. Define quality checks. Separate what the renderer can test (page height, minimum text size, balloon length, overlaps, missing assets) from what needs a reader's judgment (hook, clarity of role, character appeal, rhythm, desire to reply). For the judgment items, describe what a strong and a weak result look like.

6. Plan the build. List the files to add, change or retire, in order, each with a finished-when condition. Finish with a pilot: one short original intro using one pacing type, taken as far as empty slots and complete lettering, with what the pilot must prove.
</planning_stages>

<examples>
These show the level of detail I want. The content is invented; do not reuse it. Write new material that fits each world.

<example name="beat_row">
| Beat | Reader learns | Reader feels | How it is shown | Slots | Rules |
|---|---|---|---|---|---|
| Cold open | Someone is waiting at a closed station | Unease, curiosity | Black space, one distant announcement, then a thin strip of lit platform | S-01 | O-02, T-02 |
</example>

<example name="lettering">
Weak, because the narration explains what a picture and a line could carry:
나레이션: "이 역은 10년 전 사고로 폐쇄되었고, 지금은 유령 역무원이 지키고 있다."

Strong, because the image shows the closed station while the dialogue characterizes the speaker, gives the reader a role and asks something they can answer in chat:
(slot: rusted sign, stopped clock)
역무원: “막차는 십 년 전에 끊겼는데요.”
역무원: “...손님, 그 표는 어디서 나셨어요?”
</example>

<example name="slot">
S-04 | 1000 x 760 | medium shot | 역무원, tired half-smile, facing left toward the reader's position | cold platform light, blue-grey | keep the upper right 420 x 240 clear for a balloon | `역무원_옅은미소_미디엄` | S-05 can be a crop of the eyes from this image
</example>
</examples>

<working_principles>
- Take technique from the references: pacing, panel relations, how text sits on images. Keep their drawings, compositions, lines and logos out of our work, since they belong to other creators.
- Label each claim about craft as measured, observed or inferred, and name the reference or source. If the images or sources do not settle something, say so. A marked gap is more useful to me than a confident guess.
- Write Korean lines directly in Korean, not as translations. Each character should be recognizable from speech alone, and should sound the same in the later chat.
- Prefer a few formats I will actually fill in over complete coverage. If two templates would be used the same way, merge them.
- Keep unpublished world material out of commits. This repository treats `knowledge/private/` and `episodes/*/` as private.
- When something is unclear, choose the sensible reading and record it as an assumption. Ask me before continuing only if different answers would lead to a substantially different plan; then ask everything at once, each question with options and your recommendation.
</working_principles>

<deliverable>
Write the plan in Korean to `docs/plan.md`, for a reader who knows webtoons but not code:
1. Summary: what will be built and how I will use it, within one screen
2. Reference findings: shared patterns, pacing families, weaknesses to avoid
3. Planning method for chat intros
4. Templates (3a-3e), each blank and ready to copy, plus one short filled example
5. Working procedure with approval gates
6. Quality checks
7. Build order and pilot
8. Assumptions and open decisions

In this session, write only that file. Leave the knowledge base, skill, renderer and canvas unchanged; list the changes you recommend in section 7. When the plan is written, give me a short Korean summary with the decisions you need from me, and stop there for my approval.
</deliverable>
