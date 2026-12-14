# BLACKOUT 배경 그림 기획 (ChatGPT 외 생성기)

작성 2026-12-14. 프롬프트는 영어, 설명은 한국어.

## 1. 왜 바꾸나

- 지금 배경 그림은 메인 표지의 `hero/reina-cover.webp` 한 장뿐이다. 나머지 표지 3장과 하위 쪽 4개는 SVG 균사 무늬와 잡티로만 채워져 있다.
- 레퍼런스 사이트들(INFERNO, Reise, 마법소녀 사이트)의 고급스러운 인상은 대부분 **붓질이 보이는 회화풍 배경**에서 나온다. 인물보다 공간이 화면을 채운다.
- ChatGPT 이미지는 매끈하고 고르게 밝아 "AI 같은" 인상이 강하다. 원하는 느낌은 애니메이션 미술 배경(가쿠쇼 배경화)에 가깝다. 그런 그림은 Midjourney 계열이 가장 잘 낸다.

## 2. 생성기 선택

| 순위 | 생성기 | 쓰는 곳 | 이유 |
|---|---|---|---|
| **1 (추천)** | **Midjourney, Niji 모드** | 표지·쪽 배경 전부 | 애니 배경화 질감과 빛 처리가 가장 좋다. `--sref`(화풍 기준 그림)로 여러 장의 톤을 하나로 묶을 수 있다. 유료 요금제는 상업 이용 가능 |
| 2 | Midjourney 일반 모드(v7 이상) | Niji가 너무 만화 같을 때 | 더 회화적이고 사실적이다 |
| 3 | Flux (Black Forest Labs) | 구도를 정확히 지켜야 하는 장면 | 긴 문장 지시를 잘 따른다. 붓질 질감은 약하다 |
| 4 | Google Gemini 이미지 편집 | 다 만든 그림의 부분 수정 | "왼쪽을 더 어둡게" 같은 편집에 강하다 |

결론: **Midjourney Niji로 전부 뽑고, 구도가 안 맞는 1~2장만 Flux로 보충한다.** 생성기를 섞으면 화풍이 갈라지므로 섞는 것은 최소로 한다.

## 3. 화풍을 하나로 묶는 규칙

1. **화풍 기준 그림**: 첫 번째로 BG-01을 뽑아 가장 좋은 것을 고른다. 이후 모든 프롬프트에 그 그림을 `--sref`로 넣는다. 이렇게 하면 12장이 한 작가 그림처럼 보인다.
2. **색**: 그림 자체는 청회색 단색조로 뽑는다(#0A1118~#E8E6DC). 색은 장면마다 **한 점만** 둔다(장미금빛 마법 빛, 또는 균열의 빛). 사이트 쪽에서 그레이스케일→컬러 효과(V3)를 쓰므로 단색 배경과 잘 맞는다.
3. **글씨 자리**: 화면의 한쪽(대개 왼쪽 55%, 휴대폰판은 아래 45%)을 어둡고 단순하게 비운다.
4. **금지**: 글자, 간판 글씨, 로고, 테두리, 실제 도시 스카이라인, 얼굴 정면 클로즈업.
5. **인물**: 배경에는 사람을 넣지 않거나, 뒷모습 실루엣 하나만 넣는다. 캐릭터 얼굴은 인물 사진(dossier)의 몫이다.
6. **고정 매개변수**: `--niji 7 --style raw --stylize 250 --sref <BG-01 URL> --no text, letters, logo, watermark, frame, border`
   (버전 번호는 쓰는 시점의 최신 Niji로 바꾼다.)

## 4. 그림 목록 (12장 + 선택 9장)

가로판 16:9와 세로판 9:16을 **따로** 뽑는다. 갤럭시 화면에서는 가로판을 잘라 쓰면 핵심이 잘리기 때문이다. 같은 프롬프트에 `--ar`만 바꾸고, 세로판에는 `vertical composition, subject in upper half`를 덧붙인다.

### 1순위: 메인 표지 4장 (`assets/img/bg/`)

| ID | 파일 | 자리 | 장면 |
|---|---|---|---|
| BG-01 | `cv-archive` | 표지 01 세계관 | 정전된 하란의 항구 전경. 크레인과 컨테이너, 땅을 덮은 회색 균사. **화풍 기준 그림** |
| BG-02 | `cv-dossier` | 표지 02 인물 | 지금의 reina-cover를 유지한다. 바꾼다면: 서류철이 쌓인 기록 보관실, 손전등 빛 한 줄 |
| BG-03 | `cv-seats` | 표지 03 칠왕정 | 어둠 속 원형 회의장에 놓인 일곱 개의 빈 왕좌. 위에서 내려다본 구도 |
| BG-04 | `cv-chronicle` | 표지 04 연표 | 무너진 시계탑과 멈춘 시계, 균열에서 새는 푸른 빛 |

### 2순위: 쪽 머리 배경 4장 + 입장 화면 1장

| ID | 파일 | 자리 | 장면 |
|---|---|---|---|
| BG-05 | `pg-world` | world.html | 하란 아카데미 본관을 멀리서. 불 꺼진 캠퍼스, 탑 하나에만 불빛 |
| BG-06 | `pg-characters` | characters.html | 사물함이 늘어선 긴 복도, 문 하나가 열려 빛이 새어 나옴 |
| BG-07 | `pg-timeline` | timeline.html | 비 오는 밤 항구 둑길이 화면 깊이로 길게 이어짐(시간의 축) |
| BG-08 | `pg-webtoon` | webtoon.html | 옥상 위 빨래줄과 펄럭이는 천, 먼 도시 |
| BG-09 | `gate` | 입장 화면 | 완전한 어둠 속 전등 하나, 아래로 퍼지는 균사 |

### 3순위(선택): 세계관 장 띠 그림 9장, 21:9

academy, chronicle, fallen, throne, conflict, border, idol, consortium, mercenary 각 장의 제목 띠. 1·2순위가 자리 잡은 뒤 결정한다.

## 5. 프롬프트

모든 프롬프트 끝에 §3-6의 고정 매개변수를 붙인다. `[AR]`은 가로판 `--ar 16:9`, 세로판 `--ar 9:16`.

**BG-01 정전된 항구 (기준 그림, 이것만 `--sref` 없이)**
```text
anime background art, painted matte, night over a fictional port city during a total blackout, no lit windows, gantry cranes and stacked shipping containers, long piers, still black water, pale grey fungal growth covering the ground like frost, overcast moonless sky, monochrome cool blue-grey palette, a single faint rose-gold glow on a distant rooftop, visible gouache brushwork, fine film grain, left half dark and empty, wide establishing shot [AR]
```

**BG-02 기록 보관실 (선택)**
```text
anime background art, painted matte, abandoned archive room in darkness, tall metal shelves of folders and boxes, papers scattered on the floor, one narrow beam of flashlight cutting across the dust, monochrome blue-grey, the beam is the only warm light, left half in deep shadow [AR]
```

**BG-03 일곱 개의 빈 왕좌**
```text
anime background art, painted matte, a circular council chamber in near darkness seen from high above, seven empty tall thrones arranged in a ring, cracked marble floor, thin cold light from a single opening in the dome, monochrome blue-grey, solemn and empty, lower third dark for text [AR]
```

**BG-04 멈춘 시계탑**
```text
anime background art, painted matte, a collapsed clock tower in a ruined city square at night, clock hands stopped, a jagged rift in the sky leaking soft blue light, rubble and fungal growth, monochrome blue-grey with only the rift in blue, left half calm and dark [AR]
```

**BG-05 불 꺼진 아카데미**
```text
anime background art, painted matte, a large modern academy campus on a hill seen from far away at night, all buildings dark except one window high in a tower glowing rose-gold, empty sports field, wire fences, overcast sky, monochrome blue-grey, upper sky area empty for a title [AR]
```

**BG-06 사물함 복도**
```text
anime background art, painted matte, a long school corridor lined with metal lockers in a blackout, one locker door hanging open with soft light spilling out onto the floor, strong one-point perspective, monochrome blue-grey, quiet and tense, left side dark [AR]
```

**BG-07 비 오는 둑길**
```text
anime background art, painted matte, a long seawall walkway stretching far into the distance on a rainy night, puddles reflecting faint sky, broken street lamps, deep perspective toward a vanishing point, monochrome blue-grey, one tiny warm light at the far end [AR]
```

**BG-08 옥상 빨래줄**
```text
anime background art, painted matte, a rooftop at dusk with laundry lines and white sheets blowing in the wind, water tanks, a distant dark city skyline that is entirely fictional, monochrome blue-grey with a faint rose-gold edge on the clouds, airy and lonely [AR]
```

**BG-09 입장 화면**
```text
anime background art, painted matte, total darkness with a single hanging bare light bulb, a small pool of light on a concrete floor, pale fungal threads spreading outward from the light into the dark, almost entirely black, minimal, centered [AR]
```

## 6. 뽑은 뒤 처리 (Claude 담당)

1. **고르기**: 장마다 4장 중 1장. 참치가 고르거나, 참치가 4장을 다 올리면 Claude가 §3 기준표로 점수를 매겨 추천한다.
2. **변환**: `assets/img/bg/<파일>-{1920,1280,828}.webp`(가로판), `<파일>-m-{1080,720}.webp`(세로판). 품질 80, 한 장 250KB 이하.
3. **넣기**: `<picture>`의 `media`로 가로·세로판을 나눈다. 첫 표지만 즉시 불러오고 나머지는 `loading="lazy"`.
4. **톤 맞춤**: CSS로 밝기 0.6~0.7, 채도 0.9, 위아래 어둠 그라데이션. 생성기마다 달라지는 톤 차이를 여기서 흡수한다.
5. **확인**: 글씨 대비 4.5:1 이상, 레이아웃 밀림 0.05 이하, 휴대폰 첫 화면 2.5초 이내(LCP). 녹화 프레임을 참치에게 보낸다.

## 7. 순서와 모델 분담

| 단계 | 누가 | 할 일 |
|---|---|---|
| 1 | 참치 | BG-01을 뽑아 기준 그림 확정 |
| 2 | 참치 | BG-03·04·05~09를 `--sref`로 뽑아 압축 파일로 올림 |
| 3 | Opus | 고르기 추천, 배치 설계 |
| 4 | Sonnet | 변환·삽입·CSS |
| 5 | Haiku | 대비·밀림·속도·콘솔 확인 |

## 8. 참치에게 확인할 것

1. Midjourney 요금제가 있는가? 없으면 Flux(무료 체험이 있는 웹 서비스)로 전부 뽑는 판으로 바꾼다.
2. BG-02: 지금의 레이나 표지를 유지할까, 기록 보관실로 바꿀까?
3. 3순위 세계관 띠 그림 9장도 할까?
4. Raeon도 같은 방식으로 다시 뽑을까? Raeon의 지역 그림 17장은 이미 ChatGPT로 뽑아 들어가 있다.
