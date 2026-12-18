-- 002_enable_rls.sql
-- RLS 활성 + 공개 역할 정책 없음 → Supabase Data API(REST)로 읽기·쓰기 모두 차단 (TECH_SPEC 5.2, 결정 C1)
-- 읽기·쓰기는 back 서버의 pg 직접 접속으로만 한다.

alter table public.rescue_animals enable row level security;

-- anon, authenticated 에는 정책을 만들지 않는다 (의도된 설정).
-- 정책이 없어 이미 막히지만, 이중 방어로 권한도 회수한다.
revoke all on public.rescue_animals from anon, authenticated;
