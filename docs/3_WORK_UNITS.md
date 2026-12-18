# 3. 단위 작업 명세서 (WORK UNITS)

> 상태: **확정 v1.0** (2026-12-18) · 결정 내역은 문서 끝 [6. 결정 사항](#6-결정-사항) 참고
> 기준 문서: [1_PRD.md](1_PRD.md), [2_TECH_SPEC.md](2_TECH_SPEC.md)

---

## 1. 작업 방식 (모든 단위 공통)

### 1.1 원칙
- **1 단위 = 1 세션(대화창)**. 한 세션에서 다음 단위로 넘어가지 않는다.
- 각 단위는 **끝나면 그 자리에서 테스트할 수 있어야 한다.** 아직 없는 부분은 목업·샘플 데이터로 대신한다.
- 단위의 **범위 밖 파일은 고치지 않는다.** 꼭 고쳐야 하면 인계 문서에 이유를 적는다.
- 기술명세서와 다르게 구현해야 하면 **먼저 사용자에게 묻고**, 결정되면 기술명세서를 고친 뒤 구현한다.
- 비밀 값(API 키, DB 접속 문자열, 관리자 토큰)은 `back/.env`·Render 환경변수에만 둔다. **문서·코드·커밋·인계 문서에 값을 적지 않는다.**

### 1.2 세션 시작 순서
1. `CLAUDE.md` 읽기
2. `docs/README.md` 에서 **현재 진행할 단위** 확인
3. 이 문서에서 해당 단위 절 읽기 + 그 단위의 "읽을 문서"
4. **직전 단위의 인계 문서** `docs/handoff/WU-XX.md` 읽기
5. 작업 → 완료 조건 테스트

### 1.3 세션 종료 순서
1. 완료 조건 테스트를 모두 통과했는지 확인 (결과를 인계 문서에 기록)
2. 인계 문서 `docs/handoff/WU-XX.md` 작성 (아래 양식, **짧게**)
3. `docs/README.md` 작업 인덱스의 상태 갱신
4. 커밋 (커밋 전 `git diff --cached` 로 비밀 값·이미지 없음 확인)

### 1.4 인계 문서 양식 (`docs/handoff/WU-XX.md`)

```markdown
# WU-XX 인계
- 상태: 완료 / 부분 완료
- 만든·고친 파일:
- 테스트 결과: (실행한 명령과 결과 한 줄씩)
- 기술명세서와 달라진 점: (없으면 "없음". 있으면 기술명세서도 고쳤는지)
- 다음 단위가 알아야 할 것:
- 남은 문제·미해결:
```

---

## 2. 전체 순서와 시간

> 총 6시간 중 계획 문서 1시간 사용 → 구현·배포·점검 **5시간**

| 순서 | ID | 단위 | 영역 | 선행 | 예상 |
|---|---|---|---|---|---|
| 0 | WU-00 | 계획 문서 + CLAUDE.md | docs | — | 60분 |
| 1 | WU-01 | 백엔드 골격 + 공공 API 응답 확인 | back | WU-00 | 30분 |
| 2 | WU-02 | Supabase 프로젝트 + 스키마·RLS | DB | WU-00 | 30분 |
| 3 | WU-03 | API 응답 정규화 + DB 동기화 | back | WU-01, WU-02 | 40분 |
| 4 | WU-04 | 조회·관리 API 서버 + 보안 미들웨어 | back | WU-03 | 40분 |
| 5 | WU-05 | 카드·스와이프·보호소 화면 (목업 데이터) | front | WU-00 | 50분 |
| 6 | WU-06 | 크리스마스 테마 | front | WU-05 | 15분 |
| 7 | WU-07 | 프론트–백엔드 연동 + 상태 화면 | front | WU-04, WU-06 | 30분 |
| 8 | WU-08 | Render 배포 + 운영 설정 | 배포 | WU-07 | 40분 |
| 9 | WU-09 | 최종 점검 | 전체 | WU-08 | 45분 |
| | | | | **합계(WU-01~09)** | **320분** |

> 합계가 5시간(300분)을 20분 넘는다. 시간이 모자라면 줄일 순서: ① WU-05의 키보드 조작 제외 ② WU-07의 다음 묶음 미리 불러오기를 "끝에 도달하면 불러오기"로 단순화 ③ WU-04의 관리 API 대신 로컬 스크립트만 사용 (Q4 결정의 예외로, 사용자에게 알리고 진행).

```
WU-00 ─┬─ WU-01 ─┐
       ├─ WU-02 ─┴─ WU-03 ── WU-04 ─┐
       └─ WU-05 ── WU-06 ───────────┴─ WU-07 ── WU-08 ── WU-09
```
(세 갈래는 서로 독립적이라 순서를 바꿔도 된다. 기본은 표의 순서)

---

## 3. 단위별 명세

### WU-00 · 계획 문서 + CLAUDE.md
- **목표**: 이후 모든 세션이 따를 계획 문서 5개와 `CLAUDE.md` 완성
- **산출물**: `docs/1_PRD.md`, `docs/2_TECH_SPEC.md`, `docs/3_WORK_UNITS.md`, `docs/4_FINAL_CHECKLIST.md`, `docs/README.md`, `/CLAUDE.md`
- **완료 조건**: 미결 사항 모두 결정 (✅ 2026-12-18), 사용자 확인
- **인계**: `docs/handoff/WU-00.md`

---

### WU-01 · 백엔드 골격 + 공공 API 응답 확인
- **목표**: back 프로젝트를 만들고, **실제 공공 API 응답**을 받아 기술명세서 4장의 예상값(필드명·키 인코딩·이미지 주소)을 확정
- **읽을 문서**: TECH_SPEC 2·3·4·7.1장
- **작업 범위**
  - `back/package.json` (Node ≥20, `type: module` 여부 결정, 의존성: express, pg, helmet, cors, express-rate-limit, dotenv)
  - `back/.env.example` (키 이름만), `back/.env` (사용자가 키 입력 — **값은 대화에 다시 붙여넣지 않도록 안내**)
  - `back/src/config.js` (환경변수 읽기, 필수값 없으면 시작 실패)
  - `back/scripts/probe-api.js` (공공 API 1회 호출 → 응답 요약 출력. **요청 URL은 출력하지 않음**)
  - `back/fixtures/sample-response.json` (실제 응답 5건 정도. **개인 이름 필드는 제거**)
- **범위 밖**: DB 연결, 서버 라우트
- **테스트(완료 조건)**
  - [ ] `npm install` 성공
  - [ ] `node scripts/probe-api.js` 로 동물 목록이 출력됨
  - [ ] 키를 인코딩/디코딩 중 어느 방식으로 보내야 하는지 확인됨
  - [ ] 이미지 주소를 `https://` 로 바꿔 열리는지 확인됨 (T4)
  - [ ] TECH_SPEC 4.1 필드 매핑을 실제 필드명으로 수정함
  - [ ] `git status` 에 `back/.env` 가 나타나지 않음
- **도구**: 로컬 Node

---

### WU-02 · Supabase 프로젝트 + 스키마·RLS
- **목표**: DB 테이블과 RLS를 만들고 보안 점검 경고 0건
- **읽을 문서**: TECH_SPEC 5장, 8.1·8.2장
- **작업 범위**
  - Supabase **새 프로젝트를 서울 리전에 생성** (T6, MCP `create_project` — 생성 전 무료 플랜 비용 확인 후 사용자 승인)
  - `DB/migrations/001_create_rescue_animals.sql`, `DB/migrations/002_enable_rls.sql`
  - `DB/README.md` (적용 순서·방법·확인 쿼리)
  - `back/.env` 의 `DATABASE_URL` 은 **사용자가 대시보드에서 복사해 직접 입력**
- **범위 밖**: 백엔드 코드
- **테스트(완료 조건)**
  - [ ] MCP `apply_migration` 으로 두 파일 적용, `list_tables` 에 `rescue_animals` 와 RLS 활성 표시
  - [ ] MCP `execute_sql`: 테스트 행 1개 넣고 → `set role anon` 상태에서 **SELECT·INSERT·UPDATE·DELETE 모두 실패**(C1) → `reset role` → 테스트 행 삭제
  - [ ] MCP `get_advisors(security)` WARN·ERROR 0건 (`rls_enabled_no_policy` INFO는 의도됨으로 기록)
- **도구**: Supabase MCP (CLI는 MCP 불가 시에만)

---

### WU-03 · API 응답 정규화 + DB 동기화
- **목표**: 공공 API 데이터를 DB에 upsert하는 동기화 로직 완성
- **읽을 문서**: TECH_SPEC 4·5.3장, `docs/handoff/WU-01.md`, `docs/handoff/WU-02.md`
- **작업 범위**
  - `back/src/services/publicApi.js` (호출, 1건=객체 처리, XML 오류 처리, 정규화·설명 문구 생성, `http→https`)
  - `back/src/db.js` (pg Pool, SSL)
  - `back/src/services/sync.js` (트랜잭션, 파라미터 바인딩 upsert, 오래된 행 삭제)
  - `back/scripts/sync.js` (로컬 1회 실행)
  - `back/test/publicApi.test.js` (Node 내장 `node:test`, **fixture로 오프라인 테스트**)
- **범위 밖**: Express 서버, 라우트
- **테스트(완료 조건)**
  - [ ] `npm test` — 정규화 테스트 통과 (필수값 없는 항목 제외, 단일 객체 응답, 성별 변환, https 변환)
  - [ ] `node scripts/sync.js` 실행 → 결과 건수 출력
  - [ ] MCP `execute_sql` 로 행 수·샘플 확인
  - [ ] 한 번 더 실행해도 행 수가 중복으로 늘지 않음
  - [ ] 코드에 SQL 문자열 이어붙이기 없음 (검색으로 확인)

---

### WU-04 · 조회·관리 API 서버 + 보안 미들웨어
- **목표**: 프론트가 쓸 API를 보안 설정과 함께 완성
- **읽을 문서**: TECH_SPEC 6·7장, `docs/handoff/WU-03.md`
- **작업 범위**
  - `back/src/server.js` (helmet, cors(허용 목록), json 크기 제한, rate limit, 404·에러 핸들러)
  - `back/src/routes/animals.js` (`GET /api/health`, `GET /api/animals`)
  - `back/src/routes/admin.js` (`POST /api/admin/sync`, `timingSafeEqual`)
  - `back/test/api.test.js` (가능한 범위에서 입력 검증·인증 실패 테스트)
- **범위 밖**: 프론트
- **테스트(완료 조건)** — 로컬 서버 띄운 뒤 `curl`
  - [ ] `/api/health` → 200
  - [ ] `/api/animals?limit=5` → 5건, `nextOffset` 포함
  - [ ] `/api/animals?limit=999`, `limit=abc` → 400
  - [ ] 허용되지 않은 `Origin` 헤더 → CORS 헤더 없음
  - [ ] `/api/admin/sync` 토큰 없음·틀림 → 401, 맞음 → 200 과 건수
  - [ ] 응답 헤더에 helmet 보안 헤더 존재, 에러 응답에 스택 없음
  - [ ] 짧은 시간 반복 요청 시 429

---

### WU-05 · 카드·스와이프·보호소 화면 (목업 데이터)
- **목표**: 백엔드 없이 **목업 데이터로** 핵심 화면 흐름 완성
- **읽을 문서**: PRD 3·4장, TECH_SPEC 6.2(응답 형식)·9장
- **작업 범위**
  - `front/index.html`, `front/app.js`, `front/styles.css`(기본 레이아웃만)
  - `front/config.js` (`API_BASE`, `USE_MOCK` 설정)
  - `front/mock/animals.json` — **TECH_SPEC 6.2와 같은 형식**, 8~10건. 보호소는 "예시보호소", 전화 `000-0000-0000` 처럼 **가짜임이 분명한 값**, 사진은 `front/assets/` 의 로컬 이미지
  - 카드 1장 표시·다음 카드 미리 깔기, 스와이프(Pointer Events), 버튼, 보호소 모달(`tel:` 링크), 모두 봄 화면, 이미지 실패 시 기본 이미지
  - API 데이터는 `textContent` 로만 출력 (innerHTML 금지)
- **범위 밖**: 크리스마스 장식, 실제 API 호출
- **테스트(완료 조건)** — `npx serve front -l 5500` 로 띄워 브라우저 확인 (W5)
  - [ ] 카드가 한 장씩 보이고 버튼으로 넘기기·선택 동작
  - [ ] 마우스 드래그·모바일 크기(375px)에서 스와이프 동작
  - [ ] 선택 시 보호소 이름·전화 표시, 닫으면 다음 카드
  - [ ] 마지막 카드 뒤 "모두 봄" 화면
  - [ ] 깨진 이미지 주소 1건을 넣어 기본 이미지로 대체되는지 확인
  - [ ] 브라우저 콘솔 에러 0건

---

### WU-06 · 크리스마스 테마
- **목표**: 기능 변경 없이 **디자인만** 크리스마스 테마 적용 (**시간 15분 제한**, C6)
- **읽을 문서**: PRD F5, TECH_SPEC 9장
- **작업 범위**: `front/styles.css`, 필요 시 `front/index.html` 의 장식 요소, `front/assets/`, (사용자 요청 추가) 배경음악 버튼용 `front/music.js`
  - 필수: 빨강·초록·금색 팔레트, 제목 폰트, 카드 리본(또는 이모지) 장식
  - 선택(시간이 남을 때만): CSS 눈 효과 (`prefers-reduced-motion` 시 끔)
- **범위 밖**: `app.js` 로직 변경
- **테스트(완료 조건)**
  - [ ] WU-05 테스트 항목 전부 다시 통과 (테마가 기능을 깨지 않음)
  - [ ] 모바일 375px·PC 1280px 화면에서 겹침·잘림 없음
  - [ ] (눈 효과를 넣었다면) 버튼 클릭을 막지 않음 (`pointer-events: none`)
  - [ ] 외부 폰트·이미지를 쓴다면 CSP 허용 목록에 기록 (WU-08에서 사용)

---

### WU-07 · 프론트–백엔드 연동 + 상태 화면
- **목표**: 목업을 끄고 **로컬 백엔드의 실제 데이터**로 동작
- **읽을 문서**: TECH_SPEC 6.2·8.4·9장, `docs/handoff/WU-04.md`, `docs/handoff/WU-06.md`
- **작업 범위**: `front/app.js`, `front/config.js`
  - `fetch` 로 `/api/animals` 호출, 남은 카드 5장 이하에서 다음 20장 불러오기
  - 로딩 / "서버 깨우는 중"(3초 초과) / 오류+다시 시도 / 데이터 없음 화면
  - 요청 제한시간 60초 (`AbortController`)
  - `back` 의 `CORS_ORIGINS` 에 `http://localhost:5500` 포함 확인
- **테스트(완료 조건)**
  - [ ] 로컬 back + front 동시 실행 → 실제 동물 사진·보호소 정보 표시
  - [ ] 20장 넘게 넘겨도 다음 묶음이 이어서 나옴
  - [ ] back 을 끄고 새로고침 → 오류 화면과 "다시 시도" 동작
  - [ ] `USE_MOCK=true` 로 바꾸면 여전히 목업으로 동작 (오프라인 테스트용)
  - [ ] 개발자도구 Network·소스에 비밀 값 없음

---

### WU-08 · Render 배포 + 운영 설정
- **목표**: 실제 HTTPS 주소에서 서비스 동작
- **읽을 문서**: TECH_SPEC 7.1·8장, `docs/handoff/WU-07.md`
- **작업 범위**
  - GitHub `main` 에 push (Render가 Git에서 배포)
  - Render MCP로 back Web Service 생성(싱가포르, 무료, 루트 `back`) → 비밀 환경변수는 **사용자가 대시보드에서 입력**(T2), 비밀 아닌 값은 MCP
  - `front/config.js` 의 운영 API 주소 기입 → push
  - Render MCP로 front Static Site 생성(루트 `front`), 보안 헤더(CSP 등) 설정
  - back `CORS_ORIGINS` 에 front 주소 추가
  - 운영 DB에 동기화 1회 실행 (`POST /api/admin/sync`, 토큰은 사용자가 실행하거나 로컬 스크립트 사용)
- **테스트(완료 조건)**
  - [ ] Render MCP `list_deploys` 둘 다 성공, `list_logs` 에 에러 없음
  - [ ] front 주소(HTTPS)에서 실제 카드·보호소 정보 동작 (모바일 포함)
  - [ ] 다른 출처에서 back API 호출 시 CORS 차단
  - [ ] front 응답 헤더에 CSP 존재, 콘솔에 CSP 위반 없음

---

### WU-09 · 최종 점검
- **목표**: `4_FINAL_CHECKLIST.md` 전 항목 확인, 운영 전 점검 결과 기록
- **읽을 문서**: `docs/4_FINAL_CHECKLIST.md`, PRD 5·6장
- **작업 범위**: 점검·기록 위주. 발견된 문제는 **작은 수정만** 이 세션에서, 큰 수정은 새 단위로 분리
- **테스트(완료 조건)**
  - [ ] 체크리스트 전 항목 결과 기록
  - [ ] Supabase advisor WARN·ERROR 0건 재확인
  - [ ] 저장소 전체·git 이력에서 비밀 값 검색 0건
  - [ ] PRD 6장 성공 기준 전부 충족

---

## 4. 목업·샘플 데이터 규칙
- 프론트 목업(`front/mock/animals.json`)은 **실제 응답 형식(TECH_SPEC 6.2)과 똑같이** 만든다. 형식이 바뀌면 목업도 같이 고친다.
- 목업의 보호소·전화번호는 **가짜임이 분명한 값**만 쓴다 (실제 기관 번호 금지).
- 백엔드 fixture(`back/fixtures/sample-response.json`)는 실제 공공 데이터이지만 **개인 이름 등 개인정보 필드는 지우고** 저장한다.

## 5. 단위가 너무 커졌을 때
- 세션이 길어지거나 완료 조건을 시간 안에 못 채우면, **그 시점까지 테스트된 부분만** 인계 문서에 "부분 완료"로 적고 남은 일을 `WU-XXb` 로 나눈다. `docs/README.md` 인덱스에도 추가한다.

---

## 6. 결정 사항

| ID | 질문 | 결정 (2026-12-18) |
|---|---|---|
| W1 | 단위 개수 | 구현 단위 9개(WU-01~09) 유지 |
| W2 | 인계 문서 | **모든 단위**에서 작성 (짧게) |
| W3 | 자동 테스트 범위 | 백엔드 정규화·입력검증만 `node:test`(추가 의존성 없음). 프론트는 브라우저 수동 확인 |
| W4 | 커밋·브랜치 방식 | 단위마다 `main` 에 직접 커밋, push는 WU-08에서. **저장소가 공개이므로 커밋마다 비밀 값 검사** |
| W5 | 프론트 로컬 실행 방법 | `npx serve front -l 5500` |
| W6 | 실제 공공 데이터 fixture 커밋 | 개인 이름 필드 제거 후 커밋 |
| C6 | 시간 배분 | WU-09 최종 점검 30→**45분**, WU-06 테마 30→**15분** |
