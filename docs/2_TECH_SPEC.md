# 2. 기술명세서 (TECH SPEC)

> 상태: **확정 v1.0** (2026-12-18) · 결정 내역은 문서 끝 [10. 결정 사항](#10-결정-사항) 참고
> 관련 문서: [1_PRD.md](1_PRD.md)

---

## 1. 전체 구조

```
[브라우저]
   │  HTTPS (fetch)
   ▼
[front]  Render Static Site  ── 정적 HTML/CSS/JS, 비밀 값 없음
   │  HTTPS  GET /api/animals   (CORS: front 주소만 허용)
   ▼
[back]   Render Web Service (Node.js + Express)
   │  ├─ GET  /api/animals          ← DB에서만 읽음
   │  └─ POST /api/admin/sync       ← 관리자 토큰 필요
   │        │ HTTPS (serviceKey 포함, 서버에서만)
   │        ▼
   │   [공공데이터포털 구조동물 조회 서비스]
   │
   │  PostgreSQL (SSL, 파라미터 바인딩)
   ▼
[DB]     Supabase PostgreSQL  ── RLS 활성화, 공개 역할 직접 접근 차단 (back 만 접근)
```

**원칙**
- 프론트엔드는 **백엔드 API만** 호출한다. 공공 API·Supabase를 직접 호출하지 않는다.
- 화면에 보이는 동물 데이터는 **항상 DB에서** 나온다. 공공 API는 동기화할 때만 호출한다.
- 비밀 값(공공 API 키, DB 접속 문자열, 관리자 토큰)은 **back 서버 환경변수에만** 둔다.

---

## 2. 기술 스택

| 영역 | 선택 | 이유 |
|---|---|---|
| 프론트엔드 | 순수 HTML + CSS + JavaScript (빌드 없음) | 6시간 제약. 빌드 설정·의존성 없이 Render Static Site에 바로 배포 |
| 백엔드 | Node.js 20 이상 + Express | 내장 `fetch` 사용 가능, 가볍고 빠르게 구현 |
| DB 접속 | `pg` (node-postgres) | `$1, $2` **파라미터 바인딩** 명시적 사용 (S4) |
| 보안 미들웨어 | `helmet`, `cors`, `express-rate-limit` | 보안 헤더 / CORS 제한 / 요청 제한 |
| 환경변수 | `dotenv` (로컬 전용) | 배포는 Render 환경변수 |
| DB | Supabase PostgreSQL (무료 플랜) | |
| 호스팅 | Render 무료 플랜 (Static Site + Web Service) | |
| 인프라 작업 도구 | **Supabase MCP, Render MCP 우선**, 불가피할 때만 CLI | 아래 [8. 배포](#8-배포) 참고 |

> 로컬 Node 버전은 v26. Render에는 `package.json`의 `engines`로 Node 20 이상을 지정한다.

---

## 3. 폴더 구조

```
/ (저장소 루트)
├─ CLAUDE.md
├─ docs/                       # 계획 문서
├─ front/                      # 프론트엔드 (Render Static Site 루트)
│  ├─ index.html
│  ├─ styles.css               # 크리스마스 테마 포함
│  ├─ app.js                   # 카드·스와이프·보호소 화면 로직
│  ├─ config.js                # API 기본 주소 (공개 값만)
│  └─ assets/                  # 기본 이미지(사진 없음/로딩 실패용) 등
├─ back/                       # 백엔드 (Render Web Service 루트)
│  ├─ package.json
│  ├─ .env.example             # 키 이름만, 값 없음
│  ├─ src/
│  │  ├─ server.js             # 앱 생성, 미들웨어, 라우트 연결
│  │  ├─ config.js             # 환경변수 읽기·필수값 검증
│  │  ├─ db.js                 # pg Pool (SSL)
│  │  ├─ routes/animals.js     # GET /api/animals
│  │  ├─ routes/admin.js       # POST /api/admin/sync
│  │  ├─ services/publicApi.js # 공공 API 호출·응답 정규화
│  │  └─ services/sync.js      # API → DB upsert
│  └─ scripts/sync.js          # 로컬에서 동기화 1회 실행
└─ DB/                         # DB (SQL 원본, MCP로 적용)
   ├─ migrations/
   │  ├─ 001_create_rescue_animals.sql
   │  └─ 002_enable_rls.sql
   └─ README.md                # 적용 순서·방법
```

---

## 4. 외부 API: 공공데이터포털 구조동물 조회 서비스

> **활용신청 승인 완료** (2026-12-18 확인). **WU-01에서 실제 응답으로 키 방식·필드명·사진 주소를 확인했다** (`back/scripts/probe-api.js`, 결과는 `docs/handoff/WU-01.md`).

| 항목 | 값 |
|---|---|
| 요청 주소 (확인됨) | `https://apis.data.go.kr/1543061/abandonmentPublicService_v2/abandonmentPublic_v2` (포털 안내는 `http://`지만 **`https://`로 호출**) |
| 데이터 형식 | JSON + XML |
| 일일 트래픽 | **10,000건** (상세기능별). 동기화 1회 = 1~3회 호출이라 여유 충분 |
| 인증 (확인됨) | `serviceKey` 쿼리 파라미터. **`.env`에는 Decoding 키를 넣고, 코드는 `URLSearchParams`로 인코딩해서 보낸다** (WU-01 확인: 이 방식으로 `resultCode 00`). 키 값은 `back/.env`의 `PUBLIC_DATA_API_KEY`에만 둔다 |
| 같은 서비스의 다른 기능 | `sido_v2`, `sigungu_v2`, `shelter_v2`, `kind_v2` (MVP에서는 사용 안 함) |
| 주요 파라미터 | `_type=json`, `pageNo`, `numOfRows`(최대 1000), `state=protect`(보호중), `bgnde`/`endde`(YYYYMMDD) |
| 응답 위치 (확인됨) | `response.header.resultCode` 가 `"00"` 이면 정상. 목록은 `response.body.items.item` (10건 요청 시 배열 확인), `response.body.totalCount` (확인 시점 보호중 2,119건). **결과가 1건이면 객체일 수 있으므로** 항상 배열로 바꿔 처리 |
| 정렬 (확인됨) | 별도 정렬 파라미터 없이 **최근 공고·최근 번호순**으로 내려옴 (`noticeSdt` 내림차순). DB 조회 정렬은 6.2 기준 그대로 |
| 오류 주의 | 키 오류 등은 `_type=json`이어도 **XML로 응답**할 수 있음 → JSON 파싱 실패를 오류로 처리 |

### 4.1 필드 매핑 (API → DB)

> WU-01에서 **실제 응답으로 확인한 필드명** (응답 필드 40개 중 사용하는 것만). 원본 예시는 `back/fixtures/sample-response.json`.

| API 필드 (확인됨) | 실제 값 예 | DB 컬럼 | 비고 |
|---|---|---|---|
| `desertionNo` | `444453202601563` (문자열) | `desertion_no` | 유기번호, 기본키 (upsert 기준) |
| `popfile1` | `http://openapi.animal.go.kr/openapi/service/rest/fileDownloadSrvc/files/shelter/2026/12/....jpg` | `image_url` | `http://` → `https://` 로 바꿔 저장 (T4). **WU-01 확인: https로 200, JPEG 정상** (단 `content-type`은 `application/octet-stream` — `<img>` 표시는 문제없음). 파일명에 `[1]` 같은 대괄호가 들어감. 사진 도메인은 `openapi.animal.go.kr` (CSP `img-src`에 사용). `popfile2`(두 번째 사진)는 사용 안 함 |
| `upKindNm`, `kindNm` | `개`, `믹스견` | `kind` | "개 / 믹스견" 형태로 조합. (`kindFullNm` = `[개] 믹스견` 도 있음) |
| `age` | `2024(년생)`, `2026(60일미만)(년생)` | `age` | 원문 저장. 설명 문구에서는 `(년생)`→`년생` 정도로 다듬기 |
| `sexCd` | `M` / `F` (응답에서 확인), `Q` | `sex` | 수컷/암컷/미상 (`Q`는 이번 응답에 없었음 — 모르는 값은 미상 처리) |
| `neuterYn` | `Y` / `N` / `U` | `neuter` | |
| `specialMark` | `경계 심함, 피부질환` | `special_mark` | 특징 |
| (위 필드 조합) | | `description` | 동기화 때 카드용 짧은 설명 생성 |
| `careNm` | `서산시 동물보호센터` | `shelter_name` | 보호소 이름 |
| `careTel` | `041-660-2040` | `shelter_tel` | 보호소 전화 |
| `careAddr` | `충청남도 서산시 ...  ` | `shelter_addr` | **끝에 공백이 붙어 옴 → trim** |
| `processState` | `보호중` | `process_state` | |
| `noticeSdt` | `20261216` (YYYYMMDD 문자열) | `notice_date` | 공고 시작일, 정렬 기준. `date`로 변환 |

저장하지 않는 필드: `careOwnerNm`(보호소 대표자 이름 — **개인정보**), `chargeNm`·`officetel`(담당자 이름·연락처 — 이번 응답에는 없었지만 나오면 제외), `happenPlace`(발견 장소), `adptn*`·`srvc*`(입양·봉사 안내, 확인 시 빈 값) 등.

> 보호소 **담당자 개인 이름 등 개인정보 필드는 저장하지 않는다.**

---

## 5. DB 설계 (Supabase PostgreSQL)

### 5.1 테이블: `public.rescue_animals`

| 컬럼 | 타입 | 제약 |
|---|---|---|
| `desertion_no` | `text` | **PK** |
| `image_url` | `text` | NOT NULL |
| `description` | `text` | NOT NULL |
| `kind` | `text` | |
| `age` | `text` | |
| `sex` | `text` | |
| `neuter` | `text` | |
| `special_mark` | `text` | |
| `shelter_name` | `text` | NOT NULL |
| `shelter_tel` | `text` | NOT NULL |
| `shelter_addr` | `text` | |
| `process_state` | `text` | |
| `notice_date` | `date` | |
| `synced_at` | `timestamptz` | NOT NULL, 기본값 `now()` |

인덱스: `(notice_date DESC)`

### 5.2 RLS (S6)

```sql
alter table public.rescue_animals enable row level security;

-- 공개 역할(anon, authenticated)에는 정책을 만들지 않는다 → Supabase Data API(REST)로 읽기·쓰기 모두 차단 (결정 C1)
-- 권한도 회수 (정책이 없어 이미 막히지만, 이중 방어)
revoke all on public.rescue_animals from anon, authenticated;
```

- 읽기·쓰기 모두 **back 서버의 DB 접속**으로만 한다. 프론트와 외부는 Supabase에 직접 접근할 수 없다.
- Supabase advisor가 "RLS 활성 + 정책 없음"(`rls_enabled_no_policy`)을 **INFO** 로 알릴 수 있다. 이는 **의도한 설정**이므로 결과에 "의도됨"으로 기록한다. WARN·ERROR 는 0건이어야 한다.
- 서버 권한(`security definer`) 함수는 **만들지 않는다**.
- 마이그레이션 적용 후 Supabase **advisor(보안)** 를 실행해 경고 0건을 확인한다.

### 5.3 동기화 규칙
1. 공공 API에서 `state=protect`, 최근 공고순으로 최대 `SYNC_MAX_ROWS`(기본 300)건을 가져온다.
2. 필수값(사진, 보호소 이름·전화)이 없는 항목은 건너뛴다.
   - 2a. **사진이 실제로 열리지 않는 항목(원본 서버 404·오류 페이지·10초 초과)도 건너뛴다** — 화면에서 브라우저 콘솔 에러가 나는 데이터는 넣지 않는다. 사진 서버는 `application/octet-stream` 으로 응답하므로 "200 이면서 `text/*`·`application/json` 이 아님"을 통과 기준으로 한다. 동시 10개씩 확인. **절반 넘게 실패하면 사진 서버 장애로 보고 동기화를 중단**(DB 변경 없음 → 전체 삭제 방지). (2026-12-18 사용자 결정, WU-07)
3. `desertion_no` 기준으로 **upsert** 한다 (`synced_at = 이번 동기화 시작 시각`).
4. 전체 동기화가 **성공했을 때만**, 이번에 갱신되지 않은 행(`synced_at < 시작 시각`)을 삭제한다 → 입양·반환된 동물 정리.
5. 하나의 트랜잭션으로 처리한다.

### 5.4 하루마다 자동 갱신 (방문 시)
- 공공데이터는 **하루마다 새로 가져와 리셋**한다 (5.3 동기화 = 덮어쓰기 + 없어진 동물 삭제). (2026-12-20 사용자 결정)
- Render 무료 서버는 15분 미사용 시 잠들어 정해진 시각에 도는 타이머를 쓸 수 없으므로 **방문 시 확인**한다: 서버가 깨어날 때와 `GET /api/animals` 요청 때 `max(synced_at)` 이 `SYNC_MAX_AGE_HOURS`(기본 24) 보다 오래됐으면 **응답을 기다리게 하지 않고 뒤에서** 동기화 (`back/src/services/autoSync.js`).
- DB 확인은 10분에 한 번만, 동기화 실패 시 1시간 뒤 재시도(공공 API 를 두드리지 않음). 자동 갱신과 관리 API 는 같은 동기화를 함께 써서 겹쳐 실행되지 않는다.
- 한계: 그날 첫 방문자는 갱신 전 데이터를 볼 수 있고(약 15초 뒤 요청부터 새 데이터), 아무도 방문하지 않으면 갱신하지 않는다. 관리 API·로컬 스크립트로 직접 동기화하는 것도 그대로 가능.
- 비밀 값 보관 장소는 늘지 않는다 (서버 안에서 직접 동기화).

---

## 6. 백엔드 API 명세

### 6.1 `GET /api/health`
- 응답 `200 { "ok": true }` — Render 헬스체크·서버 깨우기 용도

### 6.2 `GET /api/animals?limit=20&offset=0`
- `limit`: 정수 1~50 (기본 20), `offset`: 정수 0 이상 (기본 0). 범위 밖이면 `400`
- 정렬: `notice_date DESC, desertion_no`
- 응답 `200`
```json
{
  "items": [
    {
      "id": "448548202400001",
      "imageUrl": "https://...",
      "description": "개 / 믹스견 · 2023년생 · 암컷 · 사람을 잘 따름",
      "shelter": { "name": "○○동물보호센터", "tel": "02-000-0000", "addr": "..." }
    }
  ],
  "nextOffset": 20
}
```
- 보호소 정보는 공개 기관 정보이므로 목록 응답에 함께 포함하고, **화면에서는 선택했을 때만 보여준다** (요청 한 번으로 처리).

### 6.3 `POST /api/admin/sync`
- 헤더 `Authorization: Bearer <ADMIN_SYNC_TOKEN>` 필수. 비교는 `crypto.timingSafeEqual`
- 토큰 없음·불일치 → `401` (이유 상세 노출 안 함)
- 성공 `200 { "upserted": 287, "deleted": 12 }`
- 별도로 엄격한 rate limit (예: 15분에 3회)

### 6.4 공통
- 에러 응답은 `{ "error": "메시지" }` 만. 스택·SQL·외부 API 응답 원문은 **서버 로그에만** (단, 공공 API **요청 URL은 로그 금지** — 키 포함, S10)
- 존재하지 않는 경로 `404`

---

## 7. 보안 구현 명세

| ID | 구현 방법 |
|---|---|
| S1 | `back/.env` (gitignore 처리됨), `back/.env.example` 에 키 이름만. **키 값은 문서·코드·커밋 메시지·이미지 어디에도 적지 않는다.** 커밋 전 `git status`·`git diff --cached`로 `.env`와 키 값 미포함 확인 |
| S2 | Render Web Service 환경변수에 비밀 값 입력. **비밀 값은 사용자가 대시보드에서 직접 입력** (T2) |
| S3 | 공공 API 호출 코드는 `back/src/services/publicApi.js` 에만 존재 |
| S4 | `pool.query('... where x = $1', [x])` 형식만 사용. 템플릿 문자열로 SQL 조립 금지. upsert도 파라미터 배열로 |
| S5 | `cors({ origin: CORS_ORIGINS 목록 })`, `methods: ['GET','POST']`. 목록 밖 출처는 거부 |
| S6 | [5.2 RLS](#52-rls-s6) |
| S7 | Render·Supabase 기본 HTTPS. DB 접속은 SSL. `helmet`의 HSTS 사용 |
| S8 | 프론트 `config.js` 에는 **백엔드 주소만**. Supabase 키는 프론트에 두지 않음 |
| S9 | `helmet()`, `express.json({ limit: '10kb' })`, 쿼리 파라미터 정수 검증, 공통 에러 핸들러 |
| S10 | 외부 API 오류 로그에는 상태코드·메시지만 기록 |
| S11 | [6.3](#63-post-apiadminsync) |
| S12 | `express-rate-limit`: `/api/animals` IP당 1분 60회 (Q5). Render 요청 경로가 클라이언트 → Cloudflare → Render 내부 LB → 컨테이너 안 로컬 프록시 → 앱 이므로 `app.set('trust proxy', 3)` 설정 (WU-09: 1·2 이면 요청마다 바뀌는 Cloudflare IP 로 세어져 제한이 안 걸림을 운영에서 확인, `X-Forwarded-For` 를 재서 3으로 수정) |
| 프론트 XSS | API 데이터는 `textContent`로만 넣고 `innerHTML` 사용 금지. `imageUrl`은 `https:` 인지 확인, 전화번호는 숫자·`-`만 남겨 `tel:` 링크 생성 |
| 프론트 CSP | Static Site 헤더로 `Content-Security-Policy` 설정 (`connect-src`는 백엔드 주소, `img-src`는 동물 사진 도메인, `media-src 'self'`(배경음악)) |

### 7.1 환경변수 (back)

| 이름 | 비밀 | 설명 |
|---|---|---|
| `PORT` | | Render가 자동 지정 |
| `NODE_ENV` | | `production` |
| `DATABASE_URL` | **예** | Supabase 접속 문자열 (pooler, SSL) |
| `PUBLIC_DATA_API_KEY` | **예** | 공공데이터포털 Decoding 키 |
| `ADMIN_SYNC_TOKEN` | **예** | 32바이트 이상 무작위 문자열 |
| `CORS_ORIGINS` | | 쉼표 구분. 예: `https://<front>.onrender.com,http://localhost:5500` |
| `SYNC_MAX_ROWS` | | 기본 300 |
| `SYNC_MAX_AGE_HOURS` | | 기본 24. 마지막 동기화가 이보다 오래되면 방문 시 자동 갱신 (5.4) |

> `SUPABASE_SERVICE_ROLE_KEY` 는 **사용하지 않는다** (pg 직접 접속). 필요 없는 비밀 키는 만들지도, 두지도 않는다.

---

## 8. 배포

### 8.1 도구 사용 원칙
- **MCP 우선**: Supabase MCP (`apply_migration`, `list_tables`, `execute_sql`(확인용), `get_advisors`, `get_project_url`), Render MCP (`create_static_site`, `create_web_service`, `update_environment_variables`, `list_deploys`, `list_logs`)
- **CLI는 MCP로 불가능할 때만** 사용하고, 사용 이유를 작업 기록에 남긴다.
- 비밀 값이 대화·로그·커밋에 노출되지 않도록 한다. 비밀 환경변수는 **사용자가 Render 대시보드에서 직접 입력**하고, MCP로는 비밀 아닌 값만 설정한다 (T2).

### 8.2 Supabase
- **새 프로젝트**를 서울 (`ap-northeast-2`) 리전에 무료 플랜으로 생성 (T6). 기존 "ToDo Project"는 사용하지 않는다
- DB 비밀번호는 대시보드에서 무작위 생성 → 사용자가 직접 보관·`back/.env` 에 입력
- `DB/migrations/*.sql` 을 순서대로 MCP `apply_migration` 으로 적용 → `list_tables`로 확인 → `get_advisors(security)` 경고 0건 확인

### 8.3 Render
| 서비스 | 종류 | 루트 | 빌드 | 시작/게시 |
|---|---|---|---|---|
| back | Web Service (Node, 무료) | `back` | `npm ci` | `node src/server.js` |
| front | Static Site (무료) | `front` | 없음 | 게시 폴더 `.` |

- 리전: 싱가포르 (한국과 가장 가까움)
- 소스: GitHub `kimrom82-glitch/Aiffel_Agent4th_MQ1` 의 `main` 브랜치 (Render MCP는 Git 저장소 기반으로 생성)
- 배포 순서: back 생성 → 주소 확인 → front `config.js` 에 back 주소 기입 → front 생성 → back `CORS_ORIGINS` 에 front 주소 입력 → 동기화 1회 실행 → 화면 확인
- **실제 서비스 (WU-08)**: back `rescue-xmas-back` → `https://rescue-xmas-back.onrender.com` (헬스체크 `/api/health`), front `rescue-xmas-front` → `https://rescue-xmas-front.onrender.com` (빌드 명령은 Render 가 필수로 요구해 `echo "no build"`, 게시 폴더 `.`). 둘 다 `main` 자동 배포, 루트 폴더 안 변경만 배포됨
- **front 보안 헤더**: Render MCP 의 `create_static_site` 에 헤더 설정이 없어 **사용자가 대시보드(Static Site → Headers)에서 직접 입력** (경로 `/*`). 비밀 값 아님:
  - `Content-Security-Policy: default-src self; script-src self; style-src self; img-src self https://openapi.animal.go.kr data:; font-src self; media-src self; connect-src self https://rescue-xmas-back.onrender.com; object-src none; base-uri self; form-action none; frame-ancestors none` (`data:` 는 index.html 의 빈 파비콘 `data:,` 용)
  - `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy: camera=(), microphone=(), geolocation=()` (HSTS·`nosniff` 는 Render 기본)
  - back 주소가 바뀌면 CSP `connect-src` 와 `front/config.js` 를 같이 고칠 것

### 8.4 무료 티어 대응
- Render 무료 Web Service는 15분 미사용 시 잠듦 → 첫 요청 최대 약 1분 지연. 프론트는 3초 이상 걸리면 "산타가 썰매를 준비 중이에요…" 같은 대기 안내, 요청 제한시간 60초.
- Supabase 무료 프로젝트는 장기간 미사용 시 일시정지될 수 있음 → 운영 전 체크리스트에 기록.

---

## 9. 프론트엔드 상세

- **카드 스택**: 한 번에 1장 표시 + 뒤에 1장 미리 깔아둠(자연스러운 전환). 남은 카드가 5장 이하가 되면 다음 20장을 미리 불러옴.
- **스와이프**: Pointer Events (터치·마우스 공통). 드래그에 따라 카드 이동·회전, 가로 100px 이상이면 결정, 아니면 제자리로.
  - 왼쪽 = 넘기기, 오른쪽 = 선택
  - 버튼: "다음" / "이 아이 만나기", 키보드 ← / →
- **보호소 정보**: 선택 시 모달(또는 카드 뒤집기)로 보호소 이름, 전화(`tel:` 링크), 주소 표시 + "계속 둘러보기"
- **상태 화면**: 로딩 / 서버 깨우는 중 / 오류(다시 시도 버튼) / 모두 봄
- **이미지 실패**: `onerror` 시 기본 이미지로 대체
- **크리스마스 테마**: 빨강·초록·금색 팔레트, 따뜻하고 포근한 분위기. **실사 배경 이미지 `front/assets/christmas-bg.webp`**(사용자 제공, 트리·선물·산타옷 고양이·강아지와 가운데 빈 액자) 위에, 카드를 **액자 안쪽 칸에 겹쳐** 놓는다(화면 높이 기준 배치). 카드에 🎀 장식. CSS 눈 효과(`pointer-events: none`, `prefers-reduced-motion` 이면 끔). 배경은 같은 출처 파일이라 CSP 추가 출처 없음 (2026-12-18 사용자 결정, WU-06)
- **배경음악**: `front/assets/bgm.mp3`(사용자가 만든 곡, **ID3 태그를 모두 지운 사본** — 계정명·생성 기록·가사·표지 제거). 자동 재생 없음: 화면 오른쪽 아래 🔈 버튼(`aria-pressed`, 폭 600px 이하 화면에서는 버튼과 겹치지 않게 액자 위 오른쪽 — WU-09 E-10)을 눌러야 재생, 볼륨 0.2·반복, 다시 누르면 정지. `preload="none"` 이라 버튼을 누르기 전에는 내려받지 않음. 로직은 `front/music.js`(카드 로직 `app.js` 와 분리). 같은 출처 파일 → WU-08 CSP 에 **`media-src 'self'`** 필요 (2026-12-18 사용자 결정, WU-06)
- **글씨체**: 개구(Gaegu Bold, OFL) — `front/assets/fonts/gaegu/`(구글 폰트 woff2 조각 89개 ≈1.15MB + `gaegu.css` + `OFL.txt`) **자체 호스팅**. `unicode-range` 라 화면에 쓰인 글자 조각만 받음(첫 화면 약 12조각 ≈360KB), `font-display: swap`. 같은 출처 → CSP 추가 출처 없음 (2026-12-18 사용자 결정, WU-06)
- **브랜드**: "Goose Meoseum"(구스 머슴) — `front/assets/goose.png`(사용자 제공 거위 픽셀아트 92×106, 메타데이터 없음) 아래에 문구. 배경 도형 없음, 문구는 영문 기본 글꼴·검정 50% 투명. PC 는 왼쪽 위, 폭 600px 이하는 왼쪽 아래(높이 620px 이하면 더 작게), `pointer-events: none`. 같은 출처 파일이라 CSP 추가 출처 없음 (2026-12-20 사용자 결정)
- **접근성**: 버튼 조작만으로 전체 기능 사용 가능, 이미지 `alt` 에 설명 문구.

---

## 10. 결정 사항

| ID | 질문 | 결정 (2026-12-18) |
|---|---|---|
| T1 | 프론트 구현 방식 | **빌드 없는 순수 HTML/CSS/JS** |
| T2 | Render 비밀 환경변수 입력 주체 | **비밀 값은 사용자가 Render 대시보드에서 직접 입력**, 비밀 아닌 값만 MCP |
| T3 | DB 접속 계정 | Supabase 기본 `postgres` 계정 (pooler). 시간이 남으면 최소 권한 전용 계정으로 교체 |
| T4 | 사진 주소가 `http` 인 경우 | `https` 로 바꿔 쓰기. **WU-01 확인 완료: https 로 정상 응답(200, JPEG)** |
| T5 | DB 폴더 이름 | `DB/` |
| T6 | Supabase 프로젝트 | **서울 리전(`ap-northeast-2`)에 새 프로젝트 생성** (기존 "ToDo Project"는 건드리지 않음) |
| T7 | 공공데이터포털 API 키 | 승인 완료, 요청 주소 확인 (4장) |
| T8 | 원본 서버에서 사진이 안 열리는(404) 동물 | **동기화 때 사진을 확인해 제외** (5.3-2a). 콘솔 에러가 나는 데이터는 넣지 않는다 (WU-07) |
| T9 | 공공데이터 갱신 주기 | **하루마다 자동 갱신 — 방문 시 확인 방식** (5.4). GitHub Actions(비밀 값 보관처 추가)·Render Cron Job(유료) 대신 선택 (2026-12-20) |
| C1 | Supabase 공개 키로 직접 읽기 | **차단** — 공개 역할 정책 없음, 권한 회수 (5.2) |
