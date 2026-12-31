# 웹툰 연출·시각화 툴 (AI 캐릭터 채팅 도입부용)

## 프로젝트 목적
AI 캐릭터 채팅의 **세계관 소개 + 도입부 웹툰**을 만든다.
사용자가 장면을 글로 설명하면 Claude가 연출을 설계하고, 사용자 에셋을 합성해 세로 스크롤 웹툰 시안(HTML → PNG)을 만든다.
상세 명세: `docs/spec.md`

## 작업 규칙
- 사고는 영어로, 답변과 문서는 한국어로 쓴다. **대사·나레이션·효과음은 처음부터 한국어로 쓴다.**
- 웹툰을 만들거나 고치기 전과 보여주기 전에 `knowledge/user-requirements.md`(사용자가 실제로 요구한 것과 근거)를 읽는다. 다른 문서와 충돌하면 이 문서를 따른다.
- 연출 판단은 `knowledge/directing-rules.md`(규칙 ID)와 `knowledge/reference-analysis.md`를 근거로 하고, 콘티에 근거 규칙 ID를 적는다.
- 출처 신뢰도 기준과 원문 확인 여부는 `knowledge/sources.md`를 따른다. 확인되지 않은 내용은 "추정"으로 표시한다.
- 각 단계의 ▶ 승인 지점에서 멈추고 사용자 확인을 받는다(`docs/spec.md` 4절).

## 완성도 목표 (사용자 지정, 2026-12-26)
- 모든 웹툰 작업은 `references/raw/그날 우리는/19411.jpg` 수준의 연출 완성도를 목표로 한다. 기준은 `knowledge/reference-analysis.md` 5.2-d와 규칙 T-07, P-08~10, B-12, V-08~09다.
- 소재·줄거리·그림체가 아니라 기법만 따른다. 콘티와 완성본을 보여주기 전에 `knowledge/directing-rules.md` 10절로 확인한다.

## Claude가 하지 않는 것
- 캐릭터·배경을 새로 그리지 않는다(SVG/CSS로 인물 묘사 금지).
- 에셋은 자르기, 확대, 반전, 배치, 마스크, 투명도, 색 보정, 효과선 정도로만 가공한다.
- 레퍼런스(`references/raw/`)의 그림, 구도, 대사, 로고를 복제하지 않는다. 연출 기법만 참고한다.
- 사용자 에셋 원본, `knowledge/private/`, `episodes/*/`는 커밋하지 않는다(.gitignore 참고). `references/raw/`는 사용자 결정(2026-11-14)으로 장기 보관용으로 커밋한다.

## 출력 규격 (기본값)
- 캔버스 가로 1000px, PNG 1장당 세로 최대 8000px로 분할한다. 레퍼런스 대부분이 1000×8000 규격이다.
- 기본 대사 크기 34px 내외, 나레이션 30~36px, 강조 타이포 60~110px로 한다.

## 폴더
- `knowledge/`: 연출 규칙집, 레퍼런스 분석, 출처, 사용자 요구사항 모음
- `references/raw/`: 사용자 제공 레퍼런스 웹툰(장기 보관용으로 커밋됨, 분석·연출 참고 전용)
- `assets/`: 사용자 제공 캐릭터·배경 에셋(규격은 `assets/README.md`)
- `renderer/`: 콘티 캔버스 HTML → 1000×8000 PNG 렌더러 + 자동 검사(`renderer/README.md`)
- `.claude/skills/webtoon-scene/`: 장면 → 콘티 → 검사 → 에셋 요청서 → 합성 작업 절차(`/webtoon-scene`)
- `episodes/<작품>/`: 장면 해석(brief.md), 캔버스 원본(canvas/), 에셋 요청서 — 커밋 제외
- `output/`: 렌더링 결과(커밋 제외)
