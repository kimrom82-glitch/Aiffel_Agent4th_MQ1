// 프론트 설정 — 공개 값만 둔다 (TECH 7장 S8).
// 비밀 값·Supabase 키를 절대 넣지 않는다. 백엔드 주소만.
window.APP_CONFIG = Object.freeze({
  // 백엔드 주소 — 로컬은 back/.env 의 PORT(3000). WU-08 에서 운영 주소로 교체
  API_BASE: 'http://localhost:3000',
  // true 면 front/mock/animals.json 으로 동작 (백엔드 없이 오프라인 테스트)
  USE_MOCK: false,
});
