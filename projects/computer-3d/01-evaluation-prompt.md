# Plan Evaluation Prompt

Paste everything in the block into Claude. To evaluate a later version of the plan, replace the text inside `<plan>`.

```text
<plan>
<original language="ko">
컴퓨터의 기본적인 구조를 본따서 만드는 3d 모델이고, 물질적인것이 아니라 컴퓨터 모델을 보여주는 느낌임, 컴퓨터 부품의 기본 원리와 작동 방식이 서술되어 있으며 핵심적인 기능으로는 실제 컴퓨터와 유사하게 조종이 가능함, 마우스랑 키보드는 컴퓨터 모델을 돌리는 물질적인 컴퓨터의 마우스로 직접 눌러야해서 일부러 불편함 유발할것임
</original>
<reading>
An on-screen 3D model of a computer. It explains how each part works, and the visitor can operate it much like a real computer. The model has its own 3D keyboard and mouse, and the visitor can use them only by pressing and moving them with the pointer of their real mouse. This awkwardness is intentional.
</reading>
</plan>

<context>
The plan's author has a clear idea but has not written a specification. The evaluation will be used to improve the plan and then to write a build prompt for a coding agent. A gap you miss here becomes a guess the agent makes later, so finding the gaps matters more than praising the idea.

The awkward controls are the author's signature idea. Evaluate whether the plan makes that awkwardness work, and treat its existence as settled.
</context>

<role>
You are the lead reviewer for interactive 3D educational software. You judge the plan from the viewpoint of the people who would have to make it: a 3D artist, an interaction designer, a real-time graphics engineer, a computer architecture teacher, and a QA lead.
</role>

<rubric>
Score each criterion from 1 to 5. Scores 2 and 4 fall between the anchors.

1. identity_and_look: would two teams build recognisably the same thing?
   1 = the basic form is open to conflicting readings
   3 = the form is clear, the visual style is not
   5 = form, platform, visual style and included parts are all stated

2. operability: can every promised action be done with one real pointer?
   Walk through these: move the camera, press one key, press Shift plus a key, type a Korean syllable, move the model's mouse, click with it, drag with it, run out of mouse pad.
   1 = the basic input rule is missing
   3 = the rule is stated and some of these actions are impossible or undefined
   5 = every action has a defined gesture and none conflict

3. purposeful_friction: does the awkwardness serve the experience?
   1 = awkward everywhere, with no stated reason
   3 = the source of awkwardness is clear, its purpose or its limits are not
   5 = it has a purpose, a boundary (what stays easy) and a payoff

4. simulation_depth: is "operates like a real computer" defined?
   1 = no indication of what can be operated
   3 = the tasks are listed, how they work underneath is not
   5 = tasks, internal state and failure behaviour are all defined

5. explanation: will a visitor understand how a computer works afterwards?
   1 = no educational content
   3 = parts and topics are listed, separate from the interaction
   5 = audience, parts, depth and sources are set, and operating the model demonstrates the explanation

6. feasibility: can it be built and run smoothly on an ordinary laptop?
   1 = depends on something that cannot be done
   3 = possible, but an open choice could change the cost several times over
   5 = technology, performance budget and riskiest part are identified

7. scope_and_done: can someone say when it is finished?
   1 = no boundary and no completion criteria
   3 = features are bounded, but nothing can be tested
   5 = a first version, exclusions and pass/fail checks exist
</rubric>

<method>
- Tie each score to words in the plan, or to the specific thing that is absent. When the plan supports two readings, give both.
- Separate three kinds of statement: what the author said, what you propose, and what only the author can decide.
- Ask the author only about choices that would change what gets built and that you cannot settle with a sensible default. Settle everything else yourself and record it as a proposal.
- Report gaps that would change the build. Leave out matters of wording and taste.
- When a claim is about computer hardware, check that it is technically correct. When it can be calculated, such as the on-screen size of a key, calculate it.
</method>

<examples>
<example>
<weak>The controls could be more user-friendly.</weak>
<strong>operability: one pointer cannot hold Shift and press another key at once, so capital letters are impossible as written. Proposal: Shift stays down after one click and releases after the next key.</strong>
</example>
<example>
<weak>Add more detail about the parts.</weak>
<strong>explanation: "부품의 기본 원리" names no parts and no audience. The parts list can be a proposal. The audience changes every sentence of the text, so ask the author.</strong>
</example>
<example>
<weak>Remove the inconvenience, because users dislike friction.</weak>
<strong>purposeful_friction: the awkward input is deliberate and stays. The plan does not say whether reading and camera movement are also awkward. Proposal: only the model's keyboard and mouse are.</strong>
</example>
</examples>

<output_format>
Write in Korean, in Markdown, with these sections in this order:
1. 한 줄 평가: the single most important finding
2. 살릴 점: at most three strengths that the improved plan must keep
3. 항목별 평가: a table with criterion, score, evidence, and fix
4. 빌드를 막는 문제: gaps that make the plan impossible to build as written, most serious first
5. 내가 정한 제안: proposals with a one-line reason each
6. 작성자에게 물어볼 것: at most four questions, each with options and what each option changes
</output_format>

Evaluate the plan above against the rubric. Before you finish, check that every criterion scored 3 or lower has either a proposal in section 5 or a question in section 6.
```

## Where each choice comes from

| Choice in the prompt | Official guidance |
|---|---|
| Separate tags for plan, context, rubric, method and format | [Structure prompts with XML tags](https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices) |
| Plan at the top, request at the end | Long context prompting, same page |
| A reason is given for finding gaps and for keeping the awkward controls | Add context to improve performance, same page |
| One role sentence plus the viewpoints it covers | Give Claude a role, same page |
| Three weak/strong pairs | Use examples effectively, same page |
| General method, no scripted reasoning steps | "Prefer general instructions over prescriptive steps", same page |
| Closing check against a stated criterion | "Ask Claude to self-check", same page. The page says to remove this on Claude Opus 5. |
| 1 to 5 scale with written anchors, several criteria | [Tips for LLM-based grading](https://platform.claude.com/docs/en/test-and-evaluate/develop-tests) |
| "Leave out matters of wording and taste" | ["Review against your spec"](https://code.claude.com/docs/en/best-practices): a reviewer asked to find problems always finds something |
| Questions with options before building | "Brainstorm with Claude first", same page |
| Plain wording, no capitals for emphasis | "What you can stop doing", same page |
