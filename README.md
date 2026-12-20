# 🎄 새 가족을 기다리는 친구들 — 크리스마스 입양 매칭

전국 보호소의 유기·구조동물을 **카드로 한 장씩** 넘겨 보고, 마음에 드는 아이를 고르면 그 아이를 보호 중인 **보호소 이름·전화번호·주소**를 바로 보여 주는 크리스마스 테마 웹 서비스 MVP입니다. (Aiffel Agent 4기 MQ1 프로젝트 · 브랜드 **Goose Meoseum** 🪿)

![PC 첫 화면](docs/images/pc-1-card.jpg)

---

## 1. 배포 URL

| 구분 | 주소 | 비고 |
|---|---|---|
| **서비스 (프론트)** | **https://rescue-xmas-front.onrender.com** | 여기로 접속하면 됩니다 |
| 백엔드 API | https://rescue-xmas-back.onrender.com | `GET /api/health`, `GET /api/animals` |

- 로그인 없이 누구나 바로 쓸 수 있습니다. PC·모바일 브라우저 모두 지원합니다.
- 무료 서버라 한동안 아무도 접속하지 않았다면 **첫 화면이 뜨기까지 15초~1분** 걸릴 수 있습니다. 이때 "산타가 썰매를 준비 중이에요…" 안내가 나옵니다 ([5장](#5-무료-티어-주의사항) 참고).

---

## 2. APP 소개

### 2.1 왜 만들었나

- 유기·구조동물 정보는 공공 시스템에 있지만 **목록형 화면**이라 한 마리 한 마리에 관심을 갖기 어렵습니다.
- 마음에 드는 아이를 찾아도 **어디에 연락해야 하는지** 바로 알기 어렵습니다.

그래서 데이트 매칭 앱처럼 **프로필 카드를 한 장씩** 보여 주어 한 마리에 집중하게 하고, "이 아이 만나기"를 누르는 순간 **보호소 연락처**를 보여 주어 전화로 바로 이어지게 했습니다.

### 2.2 주요 기능

| 기능 | 설명 |
|---|---|
| 동물 카드 | 사진 + 축종/품종 · 나이 · 성별 · 특징을 카드 한 장에 표시 |
| 넘기기 / 만나기 | 스와이프(터치·마우스), 버튼, 키보드(← / →) 세 가지 방법 모두 지원 |
| 보호소 정보 | 보호소 이름 · 전화(모바일에서 누르면 바로 전화) · 주소 |
| 상태 화면 | 불러오는 중 / 서버 깨우는 중 / 오류(다시 시도) / 모두 봄 안내 |
| 크리스마스 테마 | 실사 배경 액자 속 카드, 🎀 장식, 눈 내리는 효과, 손글씨 글꼴(개구) |
| 배경음악 | 🔈 버튼을 눌러야 재생(자동 재생 없음), 낮은 볼륨 · 반복 · 다시 누르면 정지 |
| 데이터 자동 갱신 | 공공데이터를 하루마다 자동으로 새로 가져옴(방문 시 확인 방식) |

- 데이터: 농림축산식품부 공공데이터포털 **구조동물 조회 서비스** — 전국 · 보호 중 · 최근 공고순 최대 약 300마리. 사진이 열리지 않는 동물은 동기화 때 제외합니다.
- **만들지 않은 것**: 로그인·회원가입, 입양 신청, 결제, 찜하기, 검색·필터, 관리자 화면. 입양 상담은 보호소에 직접 연락합니다.

### 2.3 기술 구성

```
[브라우저] ──▶ front (Render Static Site, 순수 HTML/CSS/JS)
                 │  fetch /api/animals
                 ▼
             back (Render Web Service, Node + Express)
                 │  ▲ 하루마다 동기화
                 ▼  │
       Supabase Postgres (서울)   공공데이터포털 구조동물 API
```

| 영역 | 사용 기술 |
|---|---|
| 프론트 | 빌드 없는 HTML / CSS / JavaScript, Pointer Events 스와이프, `<dialog>` 모달 |
| 백엔드 | Node 20+, Express, helmet(보안 헤더·CSP), cors, express-rate-limit, pg |
| DB | Supabase Postgres — RLS 활성, 공개 역할 접근 차단 (백엔드만 접근) |
| 배포 | Render (프론트 Static Site + 백엔드 Web Service, 싱가포르), `main` 에 push 하면 자동 배포 |

---

## 3. APP 사용 방법

### ① 접속하면 첫 번째 친구 카드가 보입니다

카드에는 사진과 **축종 / 품종 · 나이 · 성별 · 특징**이 적혀 있습니다.

| PC | 모바일 |
|---|---|
| <img src="docs/images/pc-1-card.jpg" alt="PC 첫 화면: 액자 속 동물 카드와 다음·이 아이 만나기 버튼" width="520"> | <img src="docs/images/mobile-1-card.jpg" alt="모바일 첫 화면: 동물 카드와 아래쪽 버튼 두 개" width="220"> |

### ② 다음 친구를 보려면 — 왼쪽으로 넘기기

- 카드를 **왼쪽으로 밀거나**, **"다음"** 버튼, 또는 키보드 **←** 를 누릅니다.
- 밀고 있는 동안 카드에 "다음" 표시가 나오고, 충분히(가로 100px 이상) 밀었다가 놓으면 넘어갑니다. 조금만 밀었다 놓으면 제자리로 돌아옵니다.

| 왼쪽으로 미는 중 (모바일) | 다음 카드 (PC) |
|---|---|
| <img src="docs/images/mobile-2-swipe-left.jpg" alt="모바일에서 카드를 왼쪽으로 미는 중, 다음 표시가 보임" width="220"> | <img src="docs/images/pc-3-next-card.jpg" alt="PC에서 다음 동물 카드로 넘어간 화면" width="520"> |

### ③ 마음에 드는 아이를 만나려면 — "이 아이 만나기"

- **"이 아이 만나기"** 버튼, 카드를 **오른쪽으로 밀기**, 또는 키보드 **→** 를 누릅니다.
- **보호소 이름 · 전화번호 · 주소** 창이 뜹니다. 모바일에서는 **전화번호를 누르면 바로 전화**가 연결됩니다.
- **"계속 둘러보기"** 를 누르면 카드 화면으로 돌아갑니다.

| PC | 모바일 |
|---|---|
| <img src="docs/images/pc-4-shelter.jpg" alt="PC 보호소 정보 창: 보호소 이름, 전화, 주소, 계속 둘러보기 버튼" width="520"> | <img src="docs/images/mobile-4-shelter.jpg" alt="모바일 보호소 정보 창" width="220"> |

### ④ 모든 친구를 다 보면

카드를 끝까지 넘기면 "오늘 소개할 친구를 모두 만났어요" 안내가 나옵니다. 데이터는 하루마다 새로 갱신됩니다.

<img src="docs/images/pc-5-end.jpg" alt="PC 끝 화면: 오늘 소개할 친구를 모두 만났어요 안내" width="520">

### ⑤ 그 밖에

- 오른쪽 아래(모바일은 액자 위 오른쪽) **🔈 버튼**으로 배경음악을 켜고 끕니다. 누르기 전에는 음악 파일을 내려받지 않습니다.
- 서버가 잠들어 있으면 "산타가 썰매를 준비 중이에요…" 안내 후 카드가 뜹니다. 오류가 나면 **"다시 시도"** 버튼이 나옵니다.
- 마우스·터치 없이 **버튼과 키보드만으로도** 모든 기능을 쓸 수 있습니다.

---

## 4. github 폴더 구조

```
.
├── README.md                     # 이 문서
├── CLAUDE.md                     # AI 작업 세션 공통 규칙 (문서 먼저 읽기, 보안 규칙)
├── .gitignore                    # node_modules, .env 등 커밋 제외 목록
├── .mcp.json                     # Supabase·Render MCP 서버 연결 설정 (키는 환경변수로만 참조)
├── package.json                  # 루트: Supabase CLI(개발 도구)만 설치
│
├── front/                        # 프론트엔드 — 빌드 없는 순수 HTML/CSS/JS (Render Static Site)
│   ├── index.html                # 화면 뼈대: 카드 덱, 버튼, 보호소 정보 모달, 배경음악 버튼
│   ├── styles.css                # 크리스마스 테마, 액자 위 카드 배치, 눈 효과, 모바일 대응
│   ├── app.js                    # 카드 불러오기(20장씩), 스와이프·버튼·키보드, 상태 화면, 보호소 모달
│   ├── music.js                  # 배경음악 켜기/끄기 (자동 재생 없음)
│   ├── config.js                 # 백엔드 주소(API_BASE), 목업 모드 스위치 — 비밀 값 없음
│   ├── mock/animals.json         # 백엔드 없이 화면을 볼 때 쓰는 목업 데이터
│   └── assets/
│       ├── christmas-bg.webp     # 실사 배경 (가운데 빈 액자에 카드가 겹쳐짐)
│       ├── goose.png             # 브랜드 "Goose Meoseum" 거위 그림
│       ├── bgm.mp3               # 배경음악 (메타데이터 제거본)
│       ├── default-animal.svg    # 사진을 못 불러올 때 대체 이미지
│       ├── mock-*.svg            # 목업용 동물 그림
│       └── fonts/gaegu/          # 개구(Gaegu) 글꼴 자체 호스팅 (woff2 조각 + gaegu.css + OFL.txt)
│
├── back/                         # 백엔드 — Node + Express (Render Web Service)
│   ├── package.json              # 의존성·실행 스크립트 (start, test, probe)
│   ├── .env.example              # 환경변수 이름 목록 (값은 비어 있음, 실제 .env 는 커밋 안 함)
│   ├── src/
│   │   ├── server.js             # Express 앱: helmet·CSP, CORS, 요청 제한, 라우트 연결, 서버 시작
│   │   ├── config.js             # 환경변수 읽기·검사
│   │   ├── db.js                 # Postgres(Supabase) 연결 풀
│   │   ├── routes/
│   │   │   ├── animals.js        # GET /api/animals — 카드 목록 (페이지 단위)
│   │   │   └── admin.js          # POST /api/admin/sync — 관리자 토큰으로 보호된 수동 동기화
│   │   └── services/
│   │       ├── publicApi.js      # 공공데이터포털 구조동물 API 호출
│   │       ├── sync.js           # 응답 정규화 + 사진 확인 + DB upsert
│   │       └── autoSync.js       # 하루마다 자동 갱신 (방문 시 24시간 지났으면 뒤에서 동기화)
│   ├── scripts/
│   │   ├── sync.js               # 로컬에서 동기화 실행
│   │   └── probe-api.js          # 공공 API 응답 형태 확인용
│   ├── test/                     # node --test 단위 테스트 (API, 정규화, 동기화, 자동 갱신)
│   └── fixtures/sample-response.json  # 테스트용 공공 API 응답 샘플
│
├── DB/                           # Supabase 스키마
│   ├── README.md                 # 마이그레이션 적용 순서·확인 쿼리
│   └── migrations/
│       ├── 001_create_rescue_animals.sql  # rescue_animals 테이블 + 공고일 인덱스
│       └── 002_enable_rls.sql             # RLS 활성, 공개 역할 권한 회수
│
└── docs/                         # 기획·설계 문서
    ├── README.md                 # 문서 목록과 작업 인덱스 (여기서 시작)
    ├── 1_PRD.md                  # 무엇을 만드는가 — 목표, 시나리오, 기능 범위, 보안 요구사항
    ├── 2_TECH_SPEC.md            # 어떻게 만드는가 — 구조, API, DB·RLS, 보안 구현, 배포, 화면
    ├── 3_WORK_UNITS.md           # 작업 단위(WU-00~09)별 범위·완료 조건
    ├── 4_FINAL_CHECKLIST.md      # 배포 후 기능·예외·보안 최종 점검표와 결과
    ├── handoff/WU-00.md ~ WU-09.md  # 단위별 인계 문서 (한 일, 테스트 결과, 남은 문제)
    └── images/                   # 이 README 의 앱 화면 캡처
```

자세한 설계는 [docs/README.md](docs/README.md) 에서 시작합니다.

---

## 5. 무료 티어 주의사항

- **Render 무료 Web Service** 는 15분 동안 요청이 없으면 잠듭니다. 잠든 뒤 첫 접속은 서버가 깨어나는 동안 늦어질 수 있고(최대 약 1분), 3초가 넘으면 화면에 "산타가 썰매를 준비 중이에요…" 안내가 나옵니다. 요청 제한시간은 60초이며, 넘으면 "다시 시도" 버튼이 나옵니다.
- **Supabase 무료 프로젝트** 는 오래 쓰지 않으면 일시정지될 수 있습니다. 그러면 API 가 오류를 돌려주므로 Supabase 대시보드에서 프로젝트를 다시 켭니다. 무료 플랜은 백업 범위가 제한적입니다(원본은 공공 API 라 동기화로 다시 채울 수 있음).
- 공공데이터는 **하루마다 자동으로 새로 가져옵니다**: 서버가 깨어나거나 목록 요청이 올 때 마지막 동기화가 24시간(`SYNC_MAX_AGE_HOURS`) 넘었으면 뒤에서 동기화합니다. 그날 첫 방문자는 이전 데이터를 볼 수 있고, 아무도 방문하지 않은 날은 갱신하지 않습니다.
- 직접 갱신하려면 관리 API(`POST /api/admin/sync`, 관리자 토큰 필요, 15분에 3회) 또는 로컬 `node back/scripts/sync.js` 를 씁니다.
- API 요청 제한: 같은 IP 기준 1분에 60회.

---

## 6. 로컬 실행

필요: Node 20 이상

```bash
# 1) 백엔드
cd back
npm ci
cp .env.example .env      # 값은 직접 입력 (비밀 값은 절대 커밋하지 않음)
npm test                  # 오프라인 단위 테스트
node scripts/sync.js      # 공공 API → DB 동기화 (선택)
npm start                 # http://localhost:3000

# 2) 프론트 (다른 터미널, 저장소 루트에서)
npx serve front -l 5500   # http://localhost:5500
```

- 로컬 back 에 붙이려면 `front/config.js` 의 `API_BASE` 를 `http://localhost:3000` 으로 **잠깐** 바꿉니다 (커밋하지 않음). 백엔드 없이 화면만 보려면 `USE_MOCK: true`.
- `back/.env` 의 `CORS_ORIGINS` 에 프론트 주소(예: `http://localhost:5500`)가 있어야 합니다.

---

## 7. 보안

- 저장소는 **공개**입니다. 공공 API 키·DB 접속 문자열·관리자 토큰은 `back/.env`(git 제외)와 Render 환경변수에만 있습니다.
- 프론트에는 백엔드 주소만 있고, Supabase 키는 두지 않습니다. DB 는 백엔드만 접근합니다 (RLS 활성 + 공개 역할 권한 회수).
- 백엔드: 보안 헤더·CSP(helmet), CORS 허용 목록(운영 프론트 주소만), 요청 제한, 입력값 검사, 관리 API 토큰 보호.
- 점검 결과: [docs/4_FINAL_CHECKLIST.md](docs/4_FINAL_CHECKLIST.md)
