# 🎄 크리스마스 입양 매칭 — 새 가족을 기다리는 친구들

전국 보호소의 유기·구조동물을 카드로 한 장씩 넘겨 보고, 마음에 드는 아이를 고르면 **보호소 이름·연락처**를 보여 주는 크리스마스 테마 웹 서비스 MVP입니다. (Aiffel Agent 4기 MQ1 프로젝트)

- 데이터: 농림축산식품부 공공데이터포털 **구조동물 조회 서비스** (전국·보호 중·최근 공고순 최대 약 300마리)
- 로그인·입양 신청·결제·찜하기는 **없습니다.** 입양 상담은 보호소에 직접 연락합니다.

## 배포 주소

| 구분 | 주소 |
|---|---|
| 서비스(프론트) | https://rescue-xmas-front.onrender.com |
| 백엔드 API | https://rescue-xmas-back.onrender.com (`/api/health`, `/api/animals`) |

## 사용 방법

- 카드를 **왼쪽으로 밀거나 "다음"**(키보드 ←) → 다음 친구
- 카드를 **오른쪽으로 밀거나 "이 아이 만나기"**(키보드 →) → 보호소 이름·전화(누르면 전화 연결)·주소
- 오른쪽 아래 🔈 버튼으로 배경음악 켜기/끄기 (자동 재생 없음)

## 구조

| 폴더 | 내용 | 배포 |
|---|---|---|
| `front/` | 빌드 없는 순수 HTML/CSS/JS | Render Static Site |
| `back/` | Node + Express API, 공공 API 동기화 | Render Web Service (싱가포르, 무료) |
| `DB/` | Supabase(서울) 마이그레이션 — RLS 활성, 공개 역할 접근 차단 | Supabase |
| `docs/` | PRD·기술명세·작업 단위·최종 점검표·단위별 인계 문서 | — |

자세한 설계는 [docs/README.md](docs/README.md) 에서 시작합니다.

## 로컬 실행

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

## 무료 티어 주의사항

- **Render 무료 Web Service** 는 15분 동안 요청이 없으면 잠듭니다. 잠든 뒤 첫 접속은 서버가 깨어나는 동안 늦어질 수 있고(최대 약 1분), 3초가 넘으면 화면에 "산타가 썰매를 준비 중이에요…" 안내가 나옵니다. 요청 제한시간은 60초이며, 넘으면 "다시 시도" 버튼이 나옵니다.
- **Supabase 무료 프로젝트** 는 오래 쓰지 않으면 일시정지될 수 있습니다. 그러면 API 가 오류를 돌려주므로 Supabase 대시보드에서 프로젝트를 다시 켭니다. 무료 플랜은 백업 범위가 제한적입니다(원본은 공공 API 라 동기화로 다시 채울 수 있음).
- 공공데이터는 **하루마다 자동으로 새로 가져옵니다**: 서버가 깨어나거나 목록 요청이 올 때 마지막 동기화가 24시간(`SYNC_MAX_AGE_HOURS`) 넘었으면 뒤에서 동기화합니다. 그날 첫 방문자는 이전 데이터를 볼 수 있고, 아무도 방문하지 않은 날은 갱신하지 않습니다.
- 직접 갱신하려면 관리 API(`POST /api/admin/sync`, 관리자 토큰 필요, 15분에 3회) 또는 로컬 `node back/scripts/sync.js` 를 씁니다.

## 보안

- 저장소는 **공개**입니다. 공공 API 키·DB 접속 문자열·관리자 토큰은 `back/.env`(git 제외)와 Render 환경변수에만 있습니다.
- 프론트에는 백엔드 주소만 있고, Supabase 키는 두지 않습니다. DB 는 백엔드만 접근합니다.
- 점검 결과: [docs/4_FINAL_CHECKLIST.md](docs/4_FINAL_CHECKLIST.md)
