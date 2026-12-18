// 프론트 설정 — 공개 값만 둔다 (TECH 7장 S8).
// 비밀 값·Supabase 키를 절대 넣지 않는다. 백엔드 주소만.
window.APP_CONFIG = Object.freeze({
  // 백엔드 주소 — 운영(Render) back. 로컬 테스트 때는 'http://localhost:3000'(back/.env 의 PORT)으로 바꿔 쓰고 커밋하지 않는다
  API_BASE: 'https://rescue-xmas-back.onrender.com',
  // true 면 front/mock/animals.json 으로 동작 (백엔드 없이 오프라인 테스트)
  USE_MOCK: false,
});
