// 동기화 트랜잭션 로직 오프라인 테스트 (가짜 pg Pool 사용). 실행: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { writeRows, runSync, toColumnArrays } from '../src/services/sync.js';
import { normalizeItems } from '../src/services/publicApi.js';
import { safeErrorMessage } from '../src/db.js';

const fixture = JSON.parse(readFileSync(new URL('../fixtures/sample-response.json', import.meta.url), 'utf8'));
const { rows } = normalizeItems(fixture.response.body.items.item);

/** 가짜 Pool: 쿼리를 기록하고, failOn 에 걸린 쿼리에서 오류를 던진다. */
function fakePool({ failOn } = {}) {
  const log = [];
  let released = 0;
  const client = {
    async query(sql, params) {
      log.push({ sql: sql.trim().split(/\s+/).slice(0, 2).join(' ').toLowerCase(), params });
      if (failOn && sql.toLowerCase().includes(failOn)) throw new Error('boom');
      if (sql.includes('now()')) return { rows: [{ started_at: new Date('2026-12-18T00:00:00Z') }] };
      if (sql.includes('insert')) return { rowCount: params[0].length };
      if (sql.includes('delete')) return { rowCount: 2 };
      return { rows: [], rowCount: 0 };
    },
    release() {
      released += 1;
    },
  };
  return { log, get released() { return released; }, connect: async () => client };
}

test('writeRows: begin → 시작시각 → upsert → 삭제 → commit, 파라미터 바인딩', async () => {
  const pool = fakePool();
  const result = await writeRows(pool, rows);
  assert.deepEqual(result, { upserted: 5, deleted: 2 });
  assert.deepEqual(pool.log.map((q) => q.sql), ['begin', 'select now()', 'insert into', 'delete from', 'commit']);
  const upsert = pool.log[2];
  assert.equal(upsert.params.length, 14); // 컬럼 배열 13개 + 시작 시각
  assert.deepEqual(upsert.params[0], rows.map((r) => r.desertion_no));
  assert.equal(upsert.params[13], pool.log[3].params[0]); // upsert 시각 = 삭제 기준 시각
  assert.equal(pool.released, 1);
});

test('writeRows: upsert 실패 시 rollback, 삭제·commit 없음', async () => {
  const pool = fakePool({ failOn: 'insert' });
  await assert.rejects(writeRows(pool, rows), /boom/);
  const sqls = pool.log.map((q) => q.sql);
  assert.ok(sqls.includes('rollback'));
  assert.ok(!sqls.includes('delete from'));
  assert.ok(!sqls.includes('commit'));
  assert.equal(pool.released, 1);
});

test('writeRows: 유효 행 0건이면 DB 를 건드리지 않고 실패', async () => {
  const pool = fakePool();
  await assert.rejects(writeRows(pool, []), /0건/);
  assert.equal(pool.log.length, 0);
});

test('runSync: 공공 API 오류면 DB 를 건드리지 않는다', async () => {
  const pool = fakePool();
  const fetchImpl = async () => ({ status: 200, text: async () => '<xml><returnReasonCode>30</returnReasonCode></xml>' });
  await assert.rejects(runSync({ pool, apiKey: 'k', fetchImpl }), /코드 30/);
  assert.equal(pool.log.length, 0);
});

test('runSync: fixture 로 끝까지 실행하면 건수를 돌려준다', async () => {
  const pool = fakePool();
  const fetchImpl = async () => ({ status: 200, text: async () => JSON.stringify(fixture) });
  const result = await runSync({ pool, apiKey: 'k', fetchImpl });
  assert.deepEqual(result, { fetched: 5, skipped: 0, upserted: 5, deleted: 2 });
});

test('toColumnArrays: 빈 값은 null', () => {
  const cols = toColumnArrays([{ desertion_no: 'X' }]);
  assert.equal(cols.length, 13);
  assert.equal(cols[0][0], 'X');
  assert.equal(cols[12][0], null);
});

test('safeErrorMessage: 접속 문자열을 가린다', () => {
  const msg = safeErrorMessage(new Error('connect failed postgresql://user:pw@host:5432/db'));
  assert.ok(!msg.includes('pw@host'));
  assert.match(msg, /postgresql:\/\/\*\*\*/);
});
