# DB — Supabase 스키마·RLS

- 프로젝트: `xmas-pet-match` (ref `ndzgsijbktisruxedlaw`), 리전 서울 `ap-northeast-2`, 무료 플랜
- 기존 "ToDo Project" 는 이 서비스에 쓰지 않는다.
- 설계 근거: `docs/2_TECH_SPEC.md` 5장 (테이블·RLS·동기화), 8.2장

> 비밀 값(DB 비밀번호, 접속 문자열)은 이 파일에 적지 않는다. `back/.env`·Render 환경변수에만 둔다.

## 1. 마이그레이션 (적용 순서)

| 순서 | 파일 | 내용 |
|---|---|---|
| 1 | `migrations/001_create_rescue_animals.sql` | `public.rescue_animals` 테이블 + `notice_date DESC` 인덱스 |
| 2 | `migrations/002_enable_rls.sql` | RLS 활성, 공개 역할 정책 없음, `anon`·`authenticated` 권한 회수 (C1) |

## 2. 적용 방법

**MCP 우선** (TECH_SPEC 8.1): 파일 내용을 순서대로 Supabase MCP `apply_migration` 으로 적용한다 (이름은 파일명에서 `.sql` 을 뺀 것).
MCP를 쓸 수 없을 때만 대시보드 SQL Editor 또는 CLI 를 쓰고, 이유를 인계 문서에 남긴다.

두 파일 모두 `if not exists` / 반복 실행해도 같은 결과가 나오는 문장이라 다시 적용해도 안전하다.

## 3. 확인 쿼리

```sql
-- RLS 활성 여부 (true 여야 함)
select relname, relrowsecurity from pg_class where relname = 'rescue_animals';

-- 공개 역할 권한 (0행이어야 함)
select grantee, privilege_type from information_schema.role_table_grants
where table_schema = 'public' and table_name = 'rescue_animals'
  and grantee in ('anon', 'authenticated');

-- 정책 (0행이어야 함 — 의도된 설정)
select * from pg_policies where tablename = 'rescue_animals';

-- 우리가 만든 security definer 함수 (0행이어야 함)
select p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where p.prosecdef and n.nspname = 'public';

-- 공개 역할 차단 확인 (각각 따로 실행, 모두 permission denied 여야 함)
set role anon; select * from public.rescue_animals;   -- 이후 reset role;
```

보안 점검: MCP `get_advisors(type: security)` → WARN·ERROR 0건.
`rls_enabled_no_policy` (INFO) 는 **의도된 설정**이다 (공개 역할 직접 접근 차단).

## 4. 백엔드 접속 (`back/.env` 의 `DATABASE_URL`)

사용자가 직접 입력한다. 값을 대화창·문서·커밋에 붙여넣지 않는다.

1. Supabase 대시보드 → `xmas-pet-match` → 상단 **Connect** 버튼
2. **Session pooler** (포트 5432) 접속 문자열을 복사한다 (Render·일반 가정 회선은 IPv4 라 Direct 대신 pooler 사용. Express 서버는 상시 실행이므로 Session 모드)
3. `[YOUR-PASSWORD]` 자리에 DB 비밀번호를 넣어 `back/.env` 의 `DATABASE_URL=` 뒤에 붙여 넣는다
4. DB 비밀번호를 모르면: **Project Settings → Database → Reset database password** 에서 무작위 생성 → 직접 보관 (다른 곳에 재사용 금지, CHECK S-36)
