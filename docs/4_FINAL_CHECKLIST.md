# 4. 최종 프로젝트 체크리스트 (FINAL CHECKLIST)

> 상태: **확정 v1.0** (2026-12-18) · 결정 내역은 문서 끝 [8. 결정 사항](#8-결정-사항) 참고
> 기준 문서: [1_PRD.md](1_PRD.md), [2_TECH_SPEC.md](2_TECH_SPEC.md), [3_WORK_UNITS.md](3_WORK_UNITS.md)
> 사용 시점: **WU-09 (최종 점검)**. 단위별 체크리스트는 3_WORK_UNITS.md, 이 문서는 **배포된 전체 서비스**를 대상으로 한다.

---

## 0. 사용 방법

- 모든 점검은 **배포된 운영 주소**에서 한다 (명시된 경우만 로컬).
- 표의 `결과` 칸에 `✅ 통과` / `❌ 실패` / `➖ 해당 없음`과 짧은 근거(명령 결과, 스크린샷 위치 등)를 적는다.
- 등급
  - 🔴 **필수**: 하나라도 실패하면 "MVP 완료"가 아니다. **보안 항목은 전부 🔴**
  - 🟡 **권장**: 실패하면 "알려진 문제"(7장)에 기록하고 넘어갈 수 있다
- 실패 항목은 작은 수정이면 WU-09에서 고치고 **그 항목을 다시 점검**한다. 큰 수정은 새 단위로 분리한다.
- **비밀 값은 이 문서에 적지 않는다.** 결과에는 "0건", "401 확인"처럼 결과만 적는다.

### 점검에 쓰는 표기
| 표기 | 뜻 |
|---|---|
| `<FRONT>` | front 배포 주소 (예: `https://xxx.onrender.com`) |
| `<BACK>` | back 배포 주소 |
| `<SUPABASE_URL>` | Supabase 프로젝트 주소 |
| `<ANON_KEY>` | Supabase 공개(anon/publishable) 키 — 공개 키라 점검에 써도 됨 |

---

## 1. 기능 정상 동작 (오작동 없이 잘 돌아가는가)

| ID | 등급 | 확인 방법 | 기대 결과 | 결과 |
|---|---|---|---|---|
| F-01 | 🔴 | PC 브라우저로 `<FRONT>` 접속 | 크리스마스 테마 화면 + 첫 동물 카드 표시 | ✅ 통과 (WU-09, 내장 Chromium 1211×908) 실사 배경·액자 + 첫 카드 표시, 스크린샷 확인 |
| F-02 | 🔴 | 카드 내용 확인 | 실제 공공 데이터 사진 + 설명(축종·나이·성별·특징) | ✅ 통과 — 공공데이터 사진(`openapi.animal.go.kr`, 2000×1500 로드) + "개 / 시츄 · 2009년생 · 수컷 · …" 설명 |
| F-03 | 🔴 | "다음" 버튼 10회 | 매번 다음 카드, 같은 카드 반복 없음 | ✅ 통과 — "다음" 실제 클릭 25회: 26장 모두 서로 다름(사진+설명 기준) |
| F-04 | 🔴 | 마우스 드래그 왼쪽/오른쪽 | 왼쪽=다음, 오른쪽=보호소 정보 | ✅ 통과 — 실제 마우스 드래그 왼쪽 250px → 다음 카드, 오른쪽 250px → 보호소 창(pointerdown/move/up 확인) |
| F-05 | 🔴 | 모바일(실기기 또는 375px)에서 손가락 스와이프 | F-04와 같음, 화면 잘림 없음 | ✅ 통과 (375×812 모바일 흉내, 터치포인트 5) 드래그 왼쪽 → 다음 카드, 문서 폭 375(가로 넘침 없음). 사용자 실제 휴대폰에서도 스와이프·화면 정상 (2026-12-20) |
| F-06 | 🔴 | "이 아이 만나기" 선택 | 보호소 이름·전화번호 표시 | ✅ 통과 — 인제군동물보호센터 / `tel:033-460-2473` / 주소 표시 |
| F-07 | 🔴 | 선택한 동물의 보호소 정보를 DB 값과 대조 (MCP `execute_sql`로 해당 `desertion_no` 조회) | 화면 값 = DB 값 | ✅ 통과 — MCP `execute_sql`(desertion_no 442433202600810): 이름·전화·주소 3개 값 화면과 일치 |
| F-08 | 🔴 | 모바일에서 전화번호 누르기 | 전화 앱으로 번호가 넘어감 | ✅ 통과 (사용자 실제 휴대폰, 2026-12-20) 전화번호 누르면 전화 앱에 번호 표시 |
| F-09 | 🔴 | 보호소 창 닫기 / "계속 둘러보기" | 카드 화면으로 돌아와 계속 진행 | ✅ 통과 — "계속 둘러보기" 클릭 → 창 닫힘, 같은 카드에서 계속 (이후 → 키로 다시 열고 닫기도 정상) |
| F-10 | 🔴 | 20장 넘게 넘기기 | 다음 묶음이 끊김 없이 이어짐 | ✅ 통과 — 25장 넘기는 동안 `offset=0`(598ms)·`offset=20`(792ms) 요청, 끊김·중복 없음 |
| F-11 | 🔴 | 끝까지 넘기기 (또는 DB를 소량으로 두고 확인) | "모두 만났어요" 안내 화면 | ✅ 통과 — 끝까지 254번 더 넘김(254장 모두 다름, `/api/animals` 총 11회) → "오늘 소개할 친구를 모두 만났어요 🐾", 다시 시도 버튼 없음 |
| F-12 | 🔴 | 동기화 실행 (관리 API 또는 로컬 스크립트) | 성공 건수 응답, 이후 화면에 반영 | ✅ 통과 — 운영 `POST /api/admin/sync`(토큰은 셸이 `back/.env` 에서 읽음, 출력 안 함) → 200 `{"upserted":292,"deleted":0}`, 이후 화면·DB 292행. 2026-12-20 재실행 → 200 `{"upserted":289,"deleted":141}`(15초), 최신 공고일 12-17 → 12-19, API 첫 카드가 12-19 공고로 바뀜 |
| F-13 | 🟡 | 키보드 ← / → | 다음 / 선택 동작 | ✅ 통과 — ← 키 → 다음 카드, → 키 → 보호소 창 |
| F-14 | 🟡 | Chrome·Edge·Safari(가능하면) | 모두 동일하게 동작 | ➖ 부분 — 내장 브라우저(Chromium)에서만 확인. Edge·Safari 미확인 (7장) |
| F-15 | 🟡 | 브라우저 콘솔 | 에러·경고 0건 | ✅ 통과 — 운영 페이지에서 전체 흐름(F-03~F-13) 후 콘솔 **0건**. (점검 중 일부러 주입한 인라인 스타일을 CSP 가 막은 1건은 점검 도구 기록) |

---

## 2. 예외 상황 대응 (의도와 다르게 써도 오류 없이 대응하는가)

> 로그인 기능이 없으므로 "없는 아이디로 로그인", "비밀번호 없이 로그인"은 **해당 없음**.
> 대신 이 서비스에서 같은 성격인 **"정해진 길이 아닌 접근"**과 **"잘못된 입력"**을 점검한다.
> (예: "로그인 없이 즐겨찾기한 페이지로 바로 접근" → "없는 주소·관리 기능에 바로 접근")

### 2.1 사용자 화면

| ID | 등급 | 상황 | 기대 결과 | 결과 |
|---|---|---|---|---|
| E-01 | 🔴 | 서버가 잠든 상태(15분 이상 미사용)에서 첫 접속 | "서버 깨우는 중" 안내 후 정상 표시. 빈 화면·멈춤 없음 | ✅ 통과 (2026-12-20, 마지막 요청 후 약 2일) 첫 `/api/animals` **14.5초** → 1초에 "불러오는 중", 4.1초에 "산타가 썰매를 준비 중이에요 🛷 …", 15.7초에 카드 표시. 빈 화면·멈춤 없음, 콘솔 0건 |
| E-02 | 🔴 | back 이 응답하지 않음 (로컬에서 back 끄고 front 접속) | 오류 안내 + "다시 시도" 버튼, 누르면 재시도 | ✅ 통과 (WU-07 로컬 실행) back 끔 → "불러오지 못했어요" + "다시 시도", 서버 켠 뒤 재시도 → 카드 표시 |
| E-03 | 🔴 | DB에 동물이 0건 (로컬 또는 테스트용 확인) | "소개할 친구가 없어요" 안내, 오류 없음 | ✅ 통과 (WU-07 로컬 실행) 빈 목록만 주는 임시 서버 → "지금은 소개할 친구가 없어요" |
| E-04 | 🔴 | 사진 주소가 깨진 동물 | 기본 이미지로 대체, 카드 깨짐 없음 | ✅ 통과 (WU-05 목업·WU-07) 깨진 사진 → 기본 이미지. 운영은 동기화 때 사진 404 동물을 제외(WU-07), WU-09 전체 넘김 중 기본 이미지 0건·콘솔 0건 |
| E-05 | 🔴 | "다음"·"선택" 버튼을 빠르게 연타 / 스와이프 도중 버튼 클릭 | 카드 건너뜀·중복·화면 멈춤 없음 | ✅ 통과 — 같은 순간 "다음" 5번 + "선택" 1번 ×3회: 매번 정확히 미리 깔린 다음 카드 1장으로만 이동, 선택은 무시, 이후 버튼 정상 |
| E-06 | 🔴 | 보호소 창이 열린 상태에서 스와이프·버튼 조작 | 뒤 카드가 움직이지 않음 | ✅ 통과 — 보호소 창 열린 채 ←/→ 키·카드 영역 드래그: 뒤 카드 그대로, 창 유지 |
| E-07 | 🔴 | `<FRONT>/없는주소`, `<FRONT>/admin` 직접 입력 | 404 또는 첫 화면. 내부 정보·디렉터리 목록 노출 없음 | ✅ 통과 — `/없는주소`(인코딩)·`/nonexistent`·`/admin` → 404 `Not Found`(10바이트), `/assets/` 디렉터리 목록 404 |
| E-08 | 🟡 | 새로고침, 뒤로 가기 | 오류 없이 처음부터 다시 표시 | ✅ 통과 — 새로고침 → 첫 카드부터 다시, 오류 없음 |
| E-09 | 🟡 | 네트워크 끊김(개발자도구 Offline) 상태에서 다음 묶음 불러오기 | 오류 안내, 복구 후 재시도 가능 | ✅ 통과 (WU-07 로컬 실행) 20장 받은 뒤 서버 끔 → 오류 안내 + 다시 시도 → `offset=20` 부터 이어서 |
| E-10 | 🟡 | 아주 작은 화면(320px)·가로 모드·큰 화면(1920px) | 버튼이 가려지거나 겹치지 않음 | ✅ 통과 (수정 후) — 처음엔 ❌: 320×568·375×667 에서 🔈 버튼이 "이 아이 만나기" 를 덮고, 812×375 에서 버튼이 화면 밖으로 31px. `front/styles.css` 수정·배포 후 320×568·375×667·375×812·812×375·768×1024·1920×1080 모두 겹침·넘침 0 |
| E-11 | 🟡 | 설명·보호소명이 매우 긴 데이터 | 말줄임 또는 줄바꿈, 레이아웃 유지 | ✅ 통과 — 실제 긴 설명(시츄, 약 70자) 320px 에서 줄바꿈, 카드·버튼 위치 유지 |
| E-12 | 🟡 | 보호소 전화번호가 비정상 형식 | 링크가 깨지지 않음 (숫자·`-`만 사용) | ✅ 통과 (WU-05 목업) `tel: "javascript:…"` → 링크 없이 "전화번호 정보가 없어요", 숫자·`-` 만 사용 |

### 2.2 API 직접 호출

| ID | 등급 | 요청 | 기대 결과 | 결과 |
|---|---|---|---|---|
| E-20 | 🔴 | `GET <BACK>/api/animals?limit=abc` | 400, `{"error": ...}` | ✅ 통과 — 400 `{"error":…}` |
| E-21 | 🔴 | `GET <BACK>/api/animals?limit=-1`, `limit=0`, `limit=999` | 400 | ✅ 통과 — `-1`·`0`·`999` 모두 400 |
| E-22 | 🔴 | `GET <BACK>/api/animals?offset=-5`, `offset=1.5`, `offset=99999999` | 음수·소수는 400, 큰 값은 200 + 빈 목록 | ✅ 통과 — `-5`·`1.5` → 400, `99999999` → 200 `{"items":[],"nextOffset":null}` |
| E-23 | 🔴 | `GET <BACK>/api/animals?limit=5&limit=10` (같은 파라미터 중복) | 400 또는 하나만 적용. 500 아님 | ✅ 통과 — 400 |
| E-24 | 🔴 | `GET <BACK>/api/없는경로` | 404, 내부 정보 없음 | ✅ 통과 — `/api/nope`·`/api/없는경로` → 404 `{"error":"찾을 수 없습니다."}` |
| E-25 | 🔴 | `POST <BACK>/api/animals`, `DELETE <BACK>/api/animals` | 404 또는 405. 데이터 변화 없음 | ✅ 통과 — POST·DELETE `/api/animals` → 404, DB 292행 그대로 |
| E-26 | 🔴 | `GET <BACK>/api/admin/sync` (POST가 아닌 GET) | 404/405, 동기화 실행 안 됨 | ✅ 통과 — GET·PUT `/api/admin/sync` → 404, 동기화 로그 없음 |
| E-27 | 🔴 | 깨진 JSON 본문으로 POST | 400, 스택 노출 없음 | ✅ 통과 — `{"a":` → 400 `{"error":"요청 본문 형식이 올바르지 않습니다."}`, 스택 없음 |
| E-28 | 🟡 | 공공 API가 오류를 줄 때 동기화 (키를 일부러 틀리게 한 **로컬** 환경) | 동기화 실패 응답, **기존 DB 데이터는 그대로** (삭제되지 않음) | ✅ 통과 (오프라인 단위 테스트로 대체) `npm test` 의 "runSync: 공공 API 오류면 DB 를 건드리지 않는다"·"사진 서버 장애면 DB 를 건드리지 않는다" 통과. 운영 관리 API 도 실패 시 502 + "기존 데이터는 그대로" (WU-04). 로컬에서 키를 틀리게 한 실행은 안 함 |

---

## 3. 보안 점검 (가장 중요 — 전부 🔴)

### 3.1 비밀 값 관리

| ID | 확인 방법 | 기대 결과 | 결과 |
|---|---|---|---|
| S-01 | `git ls-files` 에 `.env` 계열 파일 검색 | `.env.example` 외 0건 | ✅ 통과 — `back/.env.example` 1건뿐 |
| S-02 | **git 전체 이력**에서 비밀 값 검색: `git log --all -p` 에 API 키 일부, DB 비밀번호 일부, 토큰 일부, `service_role`, `postgres://`, `postgresql://` 검색 | 0건 | ✅ 통과 — `git log --all -p`(커밋 메시지 포함)에서 `back/.env` 비밀 값 3종 전체·앞 12자·뒤 12자·DB 비밀번호·DB 호스트 일치 **0건**(값은 출력하지 않고 개수만 셈). `service_role`·`postgres(ql)://`·`serviceKey=` 일치 줄은 문서 문구·테스트 가짜 문자열(`user:pw@host`)·가림 정규식·코드 템플릿뿐 |
| S-03 | 저장소의 이미지 파일 목록 확인 (`git ls-files` 에서 png/jpg/webp) | 포털·대시보드 스크린샷 0건 (front 기본 이미지 등 의도한 것만) | ✅ 통과 — webp 1(배경)·svg 5(기본·목업 그림)뿐, 스크린샷 0 |
| S-04 | `<FRONT>` 의 모든 JS·HTML 소스, 개발자도구 Network 응답 검색 | 비밀 값·Supabase 키·DB 주소 0건. 백엔드 주소만 존재 | ✅ 통과 — 배포된 `index.html`·`app.js`·`config.js`·`music.js` 에 비밀 값·Supabase 키·DB 주소 0, `config.js` 는 백엔드 주소만(저장소와 동일). API 응답 필드는 id·imageUrl·description·shelter 뿐 |
| S-05 | `back/.env.example` 내용 | 키 이름만, 값 없음 | ✅ 통과 — 비밀 3종 값 비어 있음 (`PORT`·`NODE_ENV`·`CORS_ORIGINS`·`SYNC_MAX_ROWS` 는 비밀 아닌 예시값) |
| S-06 | Render 대시보드 back 환경변수 | 비밀 값 3개(`DATABASE_URL`, `PUBLIC_DATA_API_KEY`, `ADMIN_SYNC_TOKEN`)가 환경변수에만 있음. front 서비스에는 비밀 환경변수 없음 | ✅ 통과 (MCP `list_environment_variables`, 이름만) back: 비밀 3개 + `CORS_ORIGINS`·`NODE_ENV`·`SYNC_MAX_ROWS` / front: 0개 |
| S-07 | Render 로그(MCP `list_logs`) 검색 | API 키·`serviceKey=`·DB 접속 문자열·토큰 0건 | ✅ 통과 — 12-17 이후 back·front 로그에서 `serviceKey`·`postgres`·`Bearer`·`apis.data.go.kr`·`supabase.com` 등 검색: 일치는 첫 배포 때 "필수 환경변수가 비어 있습니다: DATABASE_URL, …" (이름만) 2건뿐 |
| S-08 | `docs/` 전체, 인계 문서, 커밋 메시지 | 비밀 값 0건 | ✅ 통과 — S-02 검색이 `docs/`·인계 문서·커밋 메시지 전체를 포함, 0건 |
| S-09 | `ADMIN_SYNC_TOKEN` 길이 | 32바이트 이상 무작위 값 (값 자체는 적지 않음) | ✅ 통과 — 43자 base64url(=32바이트), 고유 문자 33종 (값은 출력 안 함) |
| S-10 | 코드에 `SUPABASE_SERVICE_ROLE_KEY` 사용 여부 | 사용 안 함 (TECH_SPEC 7.1) | ✅ 통과 — `back`·`front`·`DB` 코드에 `service_role` 0건 |

### 3.2 전송 구간 (HTTPS)

| ID | 확인 방법 | 기대 결과 | 결과 |
|---|---|---|---|
| S-11 | `http://` 로 `<FRONT>`, `<BACK>` 접속 | `https://` 로 이동 | ✅ 통과 — `http://` front·back 모두 301 → `https://` |
| S-12 | 화면의 모든 요청(API, 이미지, 폰트) 주소 | 전부 `https://`, 혼합 콘텐츠 경고 0건 | ✅ 통과 — 전체 흐름 중 요청 250개 모두 `https://`, 출처 3개(front·back·`openapi.animal.go.kr`), 혼합 콘텐츠 경고 0 |
| S-13 | back 응답 헤더 | `Strict-Transport-Security` 존재 | ✅ 통과 — `strict-transport-security: max-age=31536000; includeSubDomains` |
| S-14 | back → DB 접속 | SSL 사용 (`db.js` 설정 확인) | ✅ 통과 — `db.js` `ssl: { rejectUnauthorized: false }` (암호화 사용, 인증서 체인 검증은 안 함 — 7장) |

### 3.3 접근 제어 (CORS·관리 기능)

| ID | 확인 방법 | 기대 결과 | 결과 |
|---|---|---|---|
| S-20 | `curl -H "Origin: https://evil.example" <BACK>/api/animals -I` | `Access-Control-Allow-Origin` 없음 | ✅ 통과 — 일반 요청·preflight 모두 `Access-Control-Allow-Origin` 없음 (WU-08 브라우저에서도 CORS 차단 확인) |
| S-21 | `curl -H "Origin: <FRONT>" <BACK>/api/animals -I` | `Access-Control-Allow-Origin: <FRONT>` (와일드카드 `*` 아님) | ✅ 통과 — `access-control-allow-origin: https://rescue-xmas-front.onrender.com` |
| S-22 | 운영 `CORS_ORIGINS` 값 | 운영 front 주소만, `localhost` 없음 (C3) | ✅ 통과 — `Origin: http://localhost:5500` → 허용 헤더 없음 (값은 WU-08 에서 MCP 로 운영 front 주소 1개만 설정) |
| S-23 | `POST <BACK>/api/admin/sync` 토큰 없음 / 틀린 토큰 / `Bearer ` 만 | 모두 401, 이유 상세 없음, 동기화 실행 안 됨 | ✅ 통과 — 헤더 없음·틀린 토큰·`Bearer ` 만 → 모두 401 `{"error":"인증이 필요합니다."}`, 동기화 로그 없음 |
| S-24 | 관리 API 반복 호출 | 정해진 횟수 넘으면 429 | ✅ 통과 (수정 후) — 처음엔 ❌: 4번째 호출도 통과. `trust proxy` 를 3으로 고친 뒤 401·401·401 → 4번째 429 |
| S-25 | 토큰 비교 코드 | `timingSafeEqual` 사용, 길이 다를 때 예외 없이 401 | ✅ 통과 — `admin.js` SHA-256 으로 같은 길이로 만든 뒤 `timingSafeEqual`, 단위 테스트 통과 |

### 3.4 DB 보안 (Supabase)

| ID | 확인 방법 | 기대 결과 | 결과 |
|---|---|---|---|
| S-30 | MCP `list_tables` | **모든** 테이블 RLS 활성 | ✅ 통과 — `public.rescue_animals` 1개, `rls_enabled: true` |
| S-31 | MCP `get_advisors(security)` | WARN·ERROR 0건 (`rls_enabled_no_policy` INFO는 의도됨으로 기록) | ✅ 통과 — security: `rls_enabled_no_policy` **INFO 1건**(의도됨, C1)뿐, WARN·ERROR 0 / performance: 0건 |
| S-32 | 공개 키로 직접 조회: `curl "<SUPABASE_URL>/rest/v1/rescue_animals?limit=1" -H "apikey: <ANON_KEY>"` | **차단** — 401/403 또는 빈 배열 `[]` (C1: 공개 역할 직접 접근 차단) | ✅ 통과 — legacy anon 키·publishable 키 모두 `42501 permission denied for table rescue_animals` |
| S-33 | 공개 키로 직접 쓰기: 같은 주소에 `POST`(INSERT), `PATCH`(UPDATE), `DELETE` | 전부 거부 (401/403 또는 0건 변경). **DB 행 수 변화 없음** 확인 | ✅ 통과 — 두 키로 POST·PATCH·DELETE 모두 `42501` 거부, 전후 292행·테스트 행 0·변경 행 0 (anon·authenticated 테이블 권한 0, 정책 0) |
| S-34 | MCP `execute_sql` 로 `security definer` 함수 존재 여부 | 우리가 만든 것 0건 | ✅ 통과 — 사용자 스키마 `security definer` 함수 0 |
| S-35 | 저장된 컬럼 확인 | 개인 이름 등 개인정보 컬럼 없음 | ✅ 통과 — 컬럼 14개(동물·보호소 기관 정보·날짜), 개인 이름 컬럼 없음 (`careOwnerNm` 저장 안 함, WU-01·03) |
| S-36 | DB 비밀번호 | 대시보드 생성 무작위 값, 다른 곳에서 재사용 안 함 | ✅ 통과 (사용자 확인, 2026-12-18) WU-02 에서 대시보드로 재설정한 무작위 값, 다른 곳에서 재사용 안 함 |

### 3.5 입력값·인젝션

| ID | 확인 방법 | 기대 결과 | 결과 |
|---|---|---|---|
| S-40 | 코드 검색: SQL 문자열에 `${` 또는 `+` 로 값 이어붙이기 | 0건, 모든 쿼리가 `$1` 바인딩 | ✅ 통과 — SQL 은 고정 문자열 3개(`LIST_SQL`·`UPSERT_SQL`·`DELETE_STALE_SQL`) + `$1` 바인딩, SQL 안 `${` 0건 |
| S-41 | `GET <BACK>/api/animals?limit=1;DROP TABLE rescue_animals` 와 `offset=1' OR '1'='1` | 400, 테이블 그대로 | ✅ 통과 — `limit=1;DROP` → 400, `offset=1' OR '1'='1` → 400, `limit=1;DROP TABLE …` 원문은 Render 앞단(Cloudflare)이 403 으로 먼저 차단. 테이블 292행 그대로 |
| S-42 | 큰 요청 본문(100KB) POST | 413 또는 400, 서버 정상 | ✅ 통과 — 100KB JSON → 413 `{"error":"요청 본문이 너무 큽니다."}`, 이후 health 200 |
| S-43 | DB에 `<img src=x onerror=alert(1)>` 이 든 설명을 **로컬**에서 1건 넣고 화면 확인 후 삭제 | 글자 그대로 보이고 스크립트 실행 안 됨 | ✅ 통과 (WU-05 목업 실행) `<img src=x onerror=…>` 보호소 이름 → 글자 그대로(자식 요소 0), 스크립트 실행 없음 |
| S-44 | 코드 검색: front 에서 `innerHTML`, `insertAdjacentHTML`, `eval` 에 API 데이터 사용 | 0건 | ✅ 통과 — `innerHTML`·`outerHTML`·`insertAdjacentHTML`·`eval(`·`new Function`·`document.write` 코드 사용 0 (주석 1줄) |
| S-45 | 이미지 주소가 `javascript:` 또는 `data:` 인 데이터 (로컬 테스트) | 표시하지 않고 기본 이미지 | ✅ 통과 (WU-05 목업 실행) `javascript:` → 기본 이미지. 코드: `https:` 만 허용(`app.js` safeImageUrl) |

### 3.6 응답 헤더·정보 노출

| ID | 확인 방법 | 기대 결과 | 결과 |
|---|---|---|---|
| S-50 | back 응답 헤더 | helmet 헤더 존재, `X-Powered-By` 없음 | ✅ 통과 — CSP·HSTS·nosniff·`X-Frame-Options`·COOP·CORP 등 helmet 헤더, `X-Powered-By` 없음 |
| S-51 | front 응답 헤더 | `Content-Security-Policy` 존재, `frame-ancestors` 로 다른 사이트 삽입(클릭재킹) 차단 | ✅ 통과 — CSP 존재, `frame-ancestors 'none'` + `X-Frame-Options: DENY` (점검 중 인라인 스타일 주입도 CSP 가 막음) |
| S-52 | front 응답 헤더 | `X-Content-Type-Options: nosniff`, `Referrer-Policy` 존재 | ✅ 통과 — `x-content-type-options: nosniff`, `referrer-policy: strict-origin-when-cross-origin` |
| S-53 | 일부러 500 상황 유도 (로컬, DB 주소 틀리게) | 응답은 `{"error": ...}` 만. 스택·SQL·파일 경로 없음 | ✅ 통과 (WU-04 로컬 실행) DB 주소를 닿지 않게 → 500 `{"error":…}` 만, 로그엔 `ECONNREFUSED` 만 |
| S-54 | front 에 소스맵·`.env`·`mock/` 외 불필요 파일 배포 여부 (`<FRONT>/.env`, `<FRONT>/.git/config`) | 404 | ✅ 통과 — `/.env`·`/back/.env`·`/.git/config`·`/app.js.map` → 404. `mock/animals.json` 은 배포됨(가짜 목업 9장, 비밀 없음 — 7장) |

### 3.7 남용 방어·의존성

| ID | 확인 방법 | 기대 결과 | 결과 |
|---|---|---|---|
| S-60 | `/api/animals` 1분에 61회 이상 호출 | 429 | ✅ 통과 (수정 후) — 처음엔 ❌: 65회 모두 200. 원인: Render 앞단 프록시가 3단계인데 `trust proxy 1` 이라 Cloudflare IP(요청마다 다름)로 셈. 3으로 고친 뒤 64회 중 **61번째부터 429**(짝수번째에 가짜 `X-Forwarded-For` 를 넣어도 우회 안 됨), `/api/health` 는 제한 없음 |
| S-61 | `cd back && npm audit --omit=dev` | High·Critical 0건 | ✅ 통과 — `found 0 vulnerabilities` |
| S-62 | `package-lock.json` 커밋 여부 | 커밋됨 (배포 시 같은 버전 설치) | ✅ 통과 — `back/package-lock.json` 추적됨 |
| S-63 | GitHub 저장소 공개(PUBLIC) 유지 (C4) | S-01~S-03, S-08 결과를 push 직전에 한 번 더 확인 | ✅ 통과 — WU-09 커밋·push 마다 staged diff 에서 비밀 값 3종 일치 0, S-01~S-03·S-08 위 결과 |

---

## 4. 운영 전 점검 (PRD 5.2)

| ID | 등급 | 항목 | 확인 | 결과 |
|---|---|---|---|---|
| O-01 | 🔴 | 비밀 키·토큰 서버 전용 보관 | 3.1 전부 통과 | ✅ 통과 — 3.1 전부 통과 |
| O-02 | 🔴 | 접근 제어 재점검 | 3.3·3.4 전부 통과, advisor 0건 | ✅ 통과 — 3.3·3.4 전부 통과(S-24 는 수정 후), advisor WARN·ERROR 0 |
| O-03 | 🔴 | 도메인·주소 설정 | 운영 front 주소 = `CORS_ORIGINS` = CSP `connect-src` 대상과 일치, `front/config.js` 의 API 주소 = 운영 back 주소 | ✅ 통과 — 운영 front `https://rescue-xmas-front.onrender.com` = CORS 허용 출처(S-21) / CSP `connect-src` = `https://rescue-xmas-back.onrender.com` = `front/config.js` `API_BASE` |
| O-04 | 🟡 | 운영 기본기 | Supabase 무료 플랜 백업 범위 확인·기록, Render 로그 확인 방법 기록, 개인정보 미수집 확인 | ✅ 통과 — 루트 README 에 무료 플랜 백업 한계(원본은 공공 API 라 재동기화 가능) 기록, Render 로그는 MCP `list_logs`(서비스 ID 는 WU-08 인계), 개인정보 수집 없음(S-35) |
| O-05 | 🟡 | 무료 티어 한계 | 잠듦·일시정지 동작을 README에 기록, E-01 통과 | ✅ 통과 — 루트 README 에 Render 잠듦·Supabase 일시정지 기록, E-01 통과 |
| O-06 | 🔴 | 남용 방어 | S-24, S-60 통과 (CAPTCHA는 가입 기능이 없어 해당 없음) | ✅ 통과 (수정 후) — S-24·S-60 통과. CAPTCHA 는 가입 기능이 없어 해당 없음 |

---

## 5. 성공 기준 (PRD 6장)

| ID | 기준 | 근거 항목 | 결과 |
|---|---|---|---|
| G-01 | 배포 주소(HTTPS)에서 실제 공공 데이터 카드가 보인다 | F-01, F-02, S-11 | ✅ 충족 — F-01·F-02·S-11 |
| G-02 | 스와이프·버튼으로 넘기기·선택 (모바일·PC) | F-03~F-05 | ✅ 충족 — F-03~F-05 (PC 마우스·버튼·키보드, 375px 흉내 + 사용자 실제 휴대폰 스와이프) |
| G-03 | 보호소 이름·연락처가 정확하다 | F-06, F-07 | ✅ 충족 — F-06·F-07 |
| G-04 | 프론트 어디에도 비밀 키가 없다 | S-04 | ✅ 충족 — S-04 |
| G-05 | 허용 안 된 출처의 호출이 CORS로 차단된다 | S-20 | ✅ 충족 — S-20 |
| G-06 | Supabase advisor 보안 WARN·ERROR 0건 | S-31 | ✅ 충족 — S-31 |
| G-07 | 동기화는 관리자 토큰 없이 실패한다 | S-23 | ✅ 충족 — S-23 |

---

## 6. 문서 정리

| ID | 등급 | 확인 | 결과 |
|---|---|---|---|
| D-01 | 🔴 | 기술명세서가 실제 구현과 일치 (필드명, 환경변수, API) | ✅ 통과 — 엔드포인트 3개·응답 필드·환경변수 7개·보안 구현이 코드와 일치. WU-09 에서 S12(`trust proxy 3`)·9장(🔈 위치) 갱신 |
| D-02 | 🔴 | 모든 단위의 인계 문서 존재, `docs/README.md` 인덱스 상태 최신 | ✅ 통과 — `handoff/WU-00`~`WU-09` 존재, `docs/README.md` 상태 갱신 |
| D-03 | 🟡 | 루트 `README.md` 에 서비스 소개·배포 주소·로컬 실행 방법·무료 티어 주의사항 | ✅ 통과 — 임시 README 를 서비스 소개·배포 주소·사용법·로컬 실행·무료 티어 주의·보안으로 새로 씀 (WU-09) |
| D-04 | 🟡 | 이 체크리스트의 결과 칸이 모두 채워짐 | ✅ 통과 — 결과 칸 전부 채움 (F-14 는 ➖ 부분, 7장 기록) |

---

## 7. 알려진 문제 (점검 후 기록)

| 항목 ID | 내용 | 영향 | 처리 계획 |
|---|---|---|---|
| S-24·S-60·O-06 | (**해결됨**) 운영에서 요청 제한이 걸리지 않았음. Render 요청 경로(클라이언트 → Cloudflare → Render LB → 로컬 프록시)가 3단계인데 `trust proxy 1` 이라 요청마다 바뀌는 Cloudflare IP 로 셈. 2로도 안 되어 임시 진단 경로로 `X-Forwarded-For` 를 재서 3으로 확정 | 남용 방어 무력화 | WU-09 에서 수정·배포·재점검 완료 (`2aeefc9`), 진단 경로 제거 확인(404). Render 가 프록시 구성을 바꾸면 다시 어긋날 수 있음 → 배포 후 S-60 재점검 권장 |
| E-10 | (**해결됨**) 320×568·375×667 에서 🔈 버튼이 "이 아이 만나기" 를 덮음, 812×375 가로 모드에서 버튼이 화면 밖으로 넘침 | 작은 폰에서 선택 버튼 일부 가림 | WU-09 에서 CSS 수정·배포·재측정 완료 |
| F-14 | Edge·Safari 에서는 확인하지 않음 (Chromium 만) | 낮음 — 표준 Pointer Events·dialog 만 사용 | 사용자 기기에서 확인 가능할 때 점검 |
| S-14 | DB 접속이 SSL 암호화는 하지만 인증서 체인 검증은 끔 (`rejectUnauthorized: false`, WU-02 결정) | 이론상 중간자 공격에 약함 (Render↔Supabase 구간) | 필요하면 Supabase CA 인증서를 받아 `ssl.ca` 로 검증 — 새 단위 |
| S-54 | `mock/animals.json`·목업 그림이 운영 front 에 배포됨 | 없음 — 가짜 데이터, 비밀 없음 | 그대로 둠 (목업 모드 로컬 테스트용) |
| E-28 | 로컬에서 키를 틀리게 한 실제 동기화는 하지 않고 단위 테스트로 대체 | 낮음 | 필요 시 로컬에서 실행 |
| (운영) | (**해결됨, 2026-12-20**: 하루마다 방문 시 자동 갱신 추가, TECH 5.4) 공공데이터는 **자동으로 갱신되지 않음** — 관리 API·로컬 스크립트로 직접 동기화해야 함(Q4). 12-18→12-20 사이 동기화 안 하면 그대로였고, 재동기화 시 141마리 빠지고 새 공고 반영 | 오래 두면 이미 입양·반환된 동물이 보일 수 있음 | 주기적으로 수동 동기화. 자동화(예: Render Cron Job)는 새 단위 |
| (운영) | Supabase 무료 프로젝트는 장기 미사용 시 일시정지 | 서비스 오류 화면 | 루트 README 에 재개 방법 기록 |

---

## 8. 결정 사항

| ID | 질문 | 결정 (2026-12-18) |
|---|---|---|
| C1 | Supabase 공개 키로 테이블 직접 읽기 | **차단** — 공개 역할 정책 없음 (S-32·S-33으로 확인) |
| C2 | 점검 주체 | Claude: curl·코드 검색·MCP·브라우저 창. **사용자: 실제 휴대폰 확인(F-05, F-08), Render 대시보드 환경변수 확인(S-06)** |
| C3 | 운영 `CORS_ORIGINS` 의 localhost | **제거** (운영 front 주소만) |
| C4 | GitHub 저장소 공개 여부 | **공개 유지**. 커밋·push 할 때마다 비밀 값 검사 |
| C5 | "MVP 완료" 판정 기준 | 🔴 전부 통과. 🟡 실패는 7장에 기록하면 완료로 인정 |
| C6 | WU-09 점검 시간 | **45분** (WU-06 테마를 15분으로 줄여 충당) |
