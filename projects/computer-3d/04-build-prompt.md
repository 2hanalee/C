# Build Prompt

English build prompt based on `03-plan.md`. Paste the block into a fresh Claude Code session opened on this repository. If the plan changes, update this file too.

```text
<goal>
Build a browser experience in which a visitor operates a see-through, holographic 3D computer and watches its parts work. Its centre is one idea: every key typed on the model's own keyboard visibly travels through the machine until a letter appears on the model's monitor.

Be ambitious. This should feel like a finished piece: real proportions, a coherent look, a working miniature operating system, and explanations a beginner enjoys reading.
</goal>

<context>
Audience: Korean-speaking adults and teenagers with no computer science background, on a desktop or laptop browser.

The visitor can use the model's 3D keyboard and 3D mouse only by pressing and pushing them with the pointer of their real mouse. This is deliberately awkward, for two reasons: typing one key at a time leaves time to watch what one key press causes, and it is funny. Keep that awkwardness. Keep everything else effortless (camera, reading, menus), because awkwardness everywhere would look like poor workmanship.

The author's plan is in projects/computer-3d/03-plan.md. Read it first. Items marked [원안] or [확정] are the author's decisions. Items marked [제안] are defaults: you may improve one if you tell the author what changed and why. This project is separate from the webtoon tool in the same repository.
</context>

<interaction>
One pointer does everything, so what the pointer is over when a press begins decides what the gesture does, until release.

- Empty space: drag orbits the camera, wheel zooms, within limits that never lose the model.
- A part: click opens its explanation. An "펼치기" button separates the parts.
- A key: click types it. Shift and Ctrl latch on click and release after the next key, because one pointer cannot hold two keys. A 한/영 key switches language.
- Mouse body: drag pushes it across the pad and moves the model's cursor by the same relative motion. It stops at the pad's edge, where a "들기" tag appears. Clicking the tag makes the next drag reposition the mouse without moving the cursor.
- Mouse buttons: click clicks. A long press on the left button locks it down so the visitor can push the body to drag a window. Pressing it again releases it.
- Power button: click turns the computer on or shuts it down. A long press cuts the power.

Typing on the real keyboard never reaches the model. The first attempt shows "이 컴퓨터의 키보드를 눌러 주세요". Tab, Enter and Esc on the real keyboard work only in the page's own panels and menus.

Clicked 3D keys bypass the operating system's input method, so Korean needs its own two-set (두벌식) composer: ㅎ, ㅏ, ㄴ becomes 한, typing ㅏ next gives 하나, and Backspace removes one jamo while a syllable is being composed. Cover compound vowels, double final consonants and shifted double consonants.
</interaction>

<model>
Ten parts: power supply, motherboard, CPU, cooler, memory, storage, graphics card, monitor, keyboard, mouse. Build the geometry in code, in real units, from published dimensions such as the ATX board (305 × 244 mm). Give each part the features a person would recognise it by.

Enlarge the keyboard to 1.3 times real size, with a compact layout of roughly 50 to 60 keys. At real size, keys in the desk view are about 22 px tall on a 1440 px wide window, which feels broken instead of playful.

Look: translucent surfaces and luminous edges, like a technical drawing made of light. The case is clear enough to see signals moving inside, and parts stay distinguishable where they overlap. Choose a palette and Korean typeface that suit this subject specifically, and avoid the default neon-cyan-on-black treatment. Show four kinds of flow (power, input, data, picture), each identified by shape and label as well as colour.
</model>

<simulation>
Keep one simulation state that is separate from rendering: power, boot stage, memory contents, stored files, running programs, input queue. The 3D view, the monitor and the explanations all read from it, so they can never disagree.

- Boot: power, firmware on the motherboard, memory check, operating system copied from storage to memory, desktop. The responsible part lights up at each stage.
- Programs: notepad, file list, calculator, in windows that open, move and close.
- Saved files survive a power cycle. Unsaved text is lost when the power is cut, because it existed only in memory.
- Opening the memory or storage panel shows what is in it at that moment.
</simulation>

<explanations>
Write all visitor-facing text in natural Korean. For each part cover what it does, how it works, what it is doing in this model right now, and what would happen without it. Start with one or two plain sentences and an everyday comparison, and put the mechanism behind "더 보기".

The key press journey: keyboard detects the key, USB controller collects it, CPU runs operating system code that decides the character, memory records it, graphics card draws the screen, monitor shows it. Offer three speeds: 바로, 천천히, 한 단계씩. Typing continues while a journey plays, and a newer key press replaces the one being shown.

Accuracy matters because beginners cannot spot mistakes. Check hardware facts against vendor documentation, standards or textbooks, and record them in SOURCES.md. If you cannot confirm a fact, leave it out. A common error to avoid: a USB keyboard does not signal the CPU directly. The computer's USB controller polls the keyboard, then notifies the CPU. Mark simplifications with "실제로는 더 복잡해요".

<examples>
<example part="memory">
메모리는 책상 위 같은 곳이에요. 지금 쓰는 것을 펼쳐 두면 바로 볼 수 있지만, 전원이 꺼지면 책상이 싹 비워져요.
</example>
<example part="storage">
저장장치는 서랍이에요. 꺼내 오는 데는 조금 더 걸리지만, 전원을 꺼도 안에 든 것은 그대로 남아요.
</example>
<example part="milestone message from the model's operating system">
키를 100번 누르셨습니다. 다른 방법도 있었을 텐데요.
</example>
</examples>
</explanations>

<humour>
The first boot asks the visitor to name the computer using the 3D keyboard. The operating system counts key presses and acknowledges milestones in a deadpan tone. The pad edge, latched Shift and lifted mouse get exaggerated sound and motion, with a visible mute button. The controls themselves always behave predictably, because a machine that misbehaves for a joke makes its explanations harder to trust.
</humour>

<scope>
Leave out of this version: removing parts to cause faults, networking, other computer types, phone support, and running a real operating system.

Work in projects/computer-3d/app. Use Three.js and as few other dependencies as you can. The production build should run as static files with no server and no requests to outside hosts.
</scope>

<workflow>
1. Collect dimensions and hardware facts, with sources.
2. Build a grey-box prototype with plain boxes: type on the 3D keyboard, see letters on the monitor, push the mouse, orbit the camera. Then stop, show the author, and wait for approval. Whether the awkwardness is fun or merely annoying can only be judged by using it, and changing it later is expensive.
3. After approval, complete the simulation, the detailed model, the explanations and signal journey, then sound and polish. Continue through these without stopping unless a decision would change something marked [원안] or [확정].

Commit at each working milestone and keep a short PROGRESS.md so that a new session can continue.
</workflow>

<checks>
Write automated browser tests that act through real pointer events on the 3D objects, so that they prove what a visitor can do. Add unit tests for the Korean composer. Implement behaviour generally instead of fitting it to these examples.

1. Typing on the 3D keyboard alone produces "안녕 Hello" in the notepad.
2. A saved file is still there after a power cycle, and unsaved text is gone after a power cut.
3. The 3D mouse alone can open the notepad, move its window and close it, including one pad-edge lift.
4. Real keyboard typing leaves the model's text unchanged.
5. A drag that starts on a key or on the mouse leaves the camera unchanged.
6. In the default view at 1280 × 800, every key's projected bounds are at least 24 × 24 px.
7. All ten parts have the four explanation items, and SOURCES.md covers the hardware facts.
8. The default view stays under 150 draw calls and 300,000 triangles, with no console errors.

Also take screenshots of the default view, the separated view, a signal journey in progress and an open explanation. Look at each one and fix overlaps, unreadable text and muddy transparency.
</checks>

<report>
Finish with a short report in Korean: what works, the check results with the command that produced them, the screenshots, and anything not verified. The target is 60 frames per second on an ordinary laptop. A cloud machine without a graphics card cannot measure that, so if you are on one, ask the author to check it and say how.
</report>
```

## Where each choice comes from

| Choice in the prompt | Official guidance |
|---|---|
| "Be ambitious" and what that means here | [Write a specific prompt](https://code.claude.com/docs/en/best-practices): Claude otherwise builds the smallest version |
| Explicit request for a polished, specific look | [Ask for more polished visual work](https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/prompting-claude-opus-5-6), and "Frontend design" in [Prompting best practices](https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices) |
| Reasons beside the rules | Add context to improve performance, Prompting best practices |
| Three examples of the writing voice | Use examples effectively, same page |
| Numbered checks, tests through real input, evidence in the report | [Give Claude a check to run](https://code.claude.com/docs/en/best-practices) |
| "Implement behaviour generally" | Avoid focusing on passing tests and hardcoding, Prompting best practices |
| PROGRESS.md and milestone commits | State management best practices, same page |
| Explicit exclusions | Overeagerness, same page |
| One approval point, then continue | [Reduce unnecessary check-ins](https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/prompting-claude-opus-5-6) |
| Run in a fresh session | Brainstorm with Claude first, Claude Code best practices |
