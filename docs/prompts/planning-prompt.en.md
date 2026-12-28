# Planning prompt: AI character chat intro-webtoon tool

> Historical record. This prompt produced the first plan on 2026-12-28. Several decisions changed afterwards (show and tell all, page count, spacing, typeface). Current rules live in `docs/plan.md` and `.claude/skills/chat-intro/`; the reasons for each change are in `docs/worklog.md`.

Paste everything below the line into a fresh Claude Code session opened on this repository. Edit `<project_settings>` first; every other section can stay as it is.

---

You are a webtoon director and story editor who also designs production workflows. Plan a reusable system for making intro webtoons for AI character chats. This session produces the plan and the templates on paper. Building starts in a later session, after I approve the plan.

<project_settings>
These are my decisions, confirmed 2026-12-28 unless marked "default". List anything marked default under open decisions in the plan.

- Fresh start: I was not satisfied with what the existing tool produced. Design a new one from the reference images. Do not read, reuse or adapt the earlier knowledge base, skill or renderer
- Canvas: Claude's Design canvas, one artboard per page
- Page size: 1000 x 8000 px per page, 2-4 pages per intro
- Quality target for character scenes: 그날 우리는 (`19411.jpg`), for panel grouping, acting and lettering, not for its story or art style
- Images: I supply them. Slots stay empty until I fill them, either by dropping pictures onto the canvas or by giving you files to place. Support both
- Templates: several pacing types to choose from per project
- Opening line "당신은": chosen per project, not fixed
- Publishing platform undecided, all-ages
- Story input comes in two forms, and the system must handle both and mixtures of them:
  (a) a nearly finished story: keep my lines and order, direct it, and show any wording change next to the original for me to accept
  (b) a request such as "put this kind of scene in", which needs developing: keep what I specified, fill in the rest, and mark what you invented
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
Primary source: `references/raw/`, 12 folders, 43 images. The folder 단편 웹툰 holds seven separate short works. Look at the images themselves. The pages are very tall, so scale and slice them into contact sheets first, then crop at full resolution where lettering or spacing matters. Several files are low resolution: use those for structure only, not for lettering measurements. Take measurements yourself.

Leave unread: `knowledge/`, `docs/spec.md`, `.claude/skills/webtoon-scene/`, `renderer/`. `CLAUDE.md` loads by itself and still points to those files. Where it conflicts with this prompt, this prompt is newer. Its limits still hold: do not draw art, do not copy the references, do not commit private material.

For the canvas, find out which design-canvas tool this session has and read its current instructions, including picture slots, size limits and export. Describe canvas steps by their goal, since tool names change between sessions.
</source_material>

<planning_stages>
1. Analyze. For each reference, record what the reader learns and feels per beat, how the scroll speeds up and slows down, how text and image divide the work, how the character is made appealing, how the reader is given a role, and how the ending leads into chat. Then compare across works: what nearly all share, what defines each family, and what is weak and should not be copied. Name the gaps too: something chat intros need that the references rarely do.

2. Derive the method. Turn the analysis into a planning method specific to chat intros. Cover at least: choosing the one question or feeling for the first screen; deciding what goes in the webtoon and what the chat should reveal; establishing the reader's role; making a character memorable within a few panels; and writing a last line that the chat's first message can answer. Back each principle with what you saw in the references, or mark it as your own proposal.

3. Design the templates:
   a. Project intake form: the least I must fill in to start, with optional fields marked, working for both kinds of story input.
   b. Pacing types: for each, when to choose it, page budget per beat, panel density, spacing range, text style, and typical failure.
   c. Beat sheet, panel script and asset request sheet, as fill-in formats.
   d. Component set: panel shapes and panel groups, balloons, narration boxes, name plates, sound effects, transitions, title card. Say what each one communicates, not only how it looks.
   e. Slot specification: slot ID, pixel size, shot, subject, expression, facing direction, light and color, area to keep clear for text, asset file name, and whether a crop of another asset can fill it.

4. Design the working procedure from intake to final PNG, for both kinds of story input. For each step give input, output, who acts, and what I approve. Put approval gates where a late change would be expensive: after the beat sheet, after the full script, and after the slot layout. Say how revisions are handled, and what happens when an asset arrives with a different crop or mood than requested.

5. Define quality checks. Separate what a script can test (page height, minimum text size, balloon length, overlaps, empty slots) from what needs a reader's judgment (hook, clarity of role, character appeal, rhythm, desire to reply). For the judgment items, describe what a strong and a weak result look like.

6. Plan the build. List the files to add, change or retire, in order, each with a finished-when condition. Finish with a pilot: one short original intro using one pacing type, taken as far as empty slots and complete lettering, with what the pilot must prove.
</planning_stages>

<examples>
These show the level of detail I want. The content is invented; do not reuse it. Write new material that fits each world.

<example name="beat_row">
| Beat | Reader learns | Reader feels | How it is shown | Slots |
|---|---|---|---|---|
| Cold open | Someone is waiting at a closed station | Unease, curiosity | Black space, one distant announcement, then a thin strip of lit platform | S-01 |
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

In this session, write only that file. Leave every existing file and the canvas unchanged; in section 7, list what to add and what to retire. When the plan is written, give me a short Korean summary with the decisions you need from me, and stop there for my approval.
</deliverable>
