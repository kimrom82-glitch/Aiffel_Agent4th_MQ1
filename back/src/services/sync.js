// 공공 API → DB 동기화 (TECH_SPEC 5.3).
// 1) 보호중·최근 공고순 최대 maxRows 건 조회  2) 필수값 없는 항목 제외
// 3) desertion_no 기준 upsert (synced_at = 이번 동기화 시작 시각)
// 4) 성공했을 때만 이번에 갱신되지 않은 행 삭제  5) 하나의 트랜잭션
// SQL 은 고정 문자열 + 파라미터 배열만 사용한다 (S4). 문자열 이어붙이기 금지.
import { fetchProtectedAnimals, normalizeItems } from './publicApi.js';

// 트랜잭션 안의 now() 는 트랜잭션 시작 시각으로 고정된다.
const SELECT_STARTED_AT = 'select now() as started_at';

// 여러 행을 배열 파라미터 + unnest 로 한 번에 upsert
const UPSERT_SQL = `
insert into public.rescue_animals (
  desertion_no, image_url, description, kind, age, sex, neuter, special_mark,
  shelter_name, shelter_tel, shelter_addr, process_state, notice_date, synced_at
)
select t.*, $14::timestamptz
from unnest(
  $1::text[], $2::text[], $3::text[], $4::text[], $5::text[], $6::text[], $7::text[],
  $8::text[], $9::text[], $10::text[], $11::text[], $12::text[], $13::date[]
) as t(
  desertion_no, image_url, description, kind, age, sex, neuter, special_mark,
  shelter_name, shelter_tel, shelter_addr, process_state, notice_date
)
on conflict (desertion_no) do update set
  image_url     = excluded.image_url,
  description   = excluded.description,
  kind          = excluded.kind,
  age           = excluded.age,
  sex           = excluded.sex,
  neuter        = excluded.neuter,
  special_mark  = excluded.special_mark,
  shelter_name  = excluded.shelter_name,
  shelter_tel   = excluded.shelter_tel,
  shelter_addr  = excluded.shelter_addr,
  process_state = excluded.process_state,
  notice_date   = excluded.notice_date,
  synced_at     = excluded.synced_at
`;

const DELETE_STALE_SQL = 'delete from public.rescue_animals where synced_at < $1';

const COLUMNS = [
  'desertion_no', 'image_url', 'description', 'kind', 'age', 'sex', 'neuter', 'special_mark',
  'shelter_name', 'shelter_tel', 'shelter_addr', 'process_state', 'notice_date',
];

/** 행 객체 배열 → 컬럼별 배열 13개 (UPSERT_SQL 의 $1~$13). */
export function toColumnArrays(rows) {
  return COLUMNS.map((col) => rows.map((r) => r[col] ?? null));
}

/** 정규화된 행을 트랜잭션 하나로 upsert + 오래된 행 삭제. */
export async function writeRows(pool, rows) {
  if (rows.length === 0) {
    // 0건으로 "성공" 처리하면 전체 행이 삭제되므로 아무것도 바꾸지 않고 실패로 본다
    throw new Error('저장할 유효한 동물 데이터가 0건이라 동기화를 중단했습니다 (DB 변경 없음).');
  }
  const client = await pool.connect();
  try {
    await client.query('begin');
    const { rows: [{ started_at: startedAt }] } = await client.query(SELECT_STARTED_AT);
    const upsert = await client.query(UPSERT_SQL, [...toColumnArrays(rows), startedAt]);
    const del = await client.query(DELETE_STALE_SQL, [startedAt]);
    await client.query('commit');
    return { upserted: upsert.rowCount, deleted: del.rowCount };
  } catch (err) {
    try {
      await client.query('rollback');
    } catch {
      // 롤백 실패는 원래 오류를 덮지 않는다
    }
    throw err;
  } finally {
    client.release();
  }
}

/**
 * 동기화 1회 실행.
 * @param {{ pool: import('pg').Pool, apiKey: string, maxRows?: number, fetchImpl?: typeof fetch }} options
 * @returns {Promise<{ fetched: number, skipped: number, upserted: number, deleted: number }>}
 */
export async function runSync({ pool, apiKey, maxRows = 300, fetchImpl }) {
  const items = await fetchProtectedAnimals({ apiKey, maxRows, fetchImpl });
  const { rows, skipped } = normalizeItems(items);
  const { upserted, deleted } = await writeRows(pool, rows);
  return { fetched: items.length, skipped, upserted, deleted };
}
