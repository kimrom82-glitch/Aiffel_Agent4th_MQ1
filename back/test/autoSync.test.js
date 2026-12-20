// 방문 시 자동 갱신 오프라인 테스트 (가짜 pool·runSync·시계). 실행: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createAutoSync, singleFlight } from '../src/services/autoSync.js';
import { createApp } from '../src/server.js';

const HOUR = 60 * 60 * 1000;
const silentLog = { info() {}, error() {} };

/** lastSynced(ms 또는 null)를 돌려주는 가짜 pool. 조회 횟수를 센다. */
function fakePool(state) {
  return {
    queries: 0,
    async query(sql) {
      this.queries += 1;
      assert.match(sql, /max\(synced_at\)/);
      if (state.dbError) throw new Error('db down');
      return { rows: [{ last_synced: state.lastSynced == null ? null : new Date(state.lastSynced) }] };
    },
  };
}

function setup({ lastSyncedAgo = 25 * HOUR, syncFails = false } = {}) {
  const clock = { t: 1_000 * HOUR };
  const state = { lastSynced: lastSyncedAgo == null ? null : clock.t - lastSyncedAgo, dbError: false };
  const pool = fakePool(state);
  const calls = { sync: 0 };
  const runSync = singleFlight(async () => {
    calls.sync += 1;
    await new Promise((r) => setTimeout(r, 5));
    if (syncFails) throw new Error('public api down');
    state.lastSynced = clock.t; // 성공하면 synced_at 갱신
    return { upserted: 280, deleted: 20 };
  });
  const auto = createAutoSync({ pool, runSync, now: () => clock.t, log: silentLog });
  return { clock, state, pool, calls, runSync, auto };
}

test('마지막 동기화가 24시간 넘었으면 동기화한다', async () => {
  const { auto, calls } = setup({ lastSyncedAgo: 25 * HOUR });
  assert.equal(await auto.maybeRefresh(), 'synced');
  assert.equal(calls.sync, 1);
});

test('24시간 안이면 동기화하지 않고, 10분 동안은 DB 도 다시 보지 않는다', async () => {
  const { auto, calls, pool, clock } = setup({ lastSyncedAgo: 2 * HOUR });
  assert.equal(await auto.maybeRefresh(), 'fresh');
  assert.equal(await auto.maybeRefresh(), 'skipped');
  assert.equal(pool.queries, 1);
  clock.t += 11 * 60 * 1000;
  assert.equal(await auto.maybeRefresh(), 'fresh');
  assert.equal(pool.queries, 2);
  assert.equal(calls.sync, 0);
});

test('24시간이 지나는 순간 다음 확인에서 동기화한다', async () => {
  const { auto, calls, clock } = setup({ lastSyncedAgo: 24 * HOUR - 60_000 }); // 1분 남음
  assert.equal(await auto.maybeRefresh(), 'fresh');
  clock.t += 61_000;
  assert.equal(await auto.maybeRefresh(), 'synced');
  assert.equal(calls.sync, 1);
});

test('데이터가 한 번도 동기화되지 않았으면(행 0개) 동기화한다', async () => {
  const { auto, calls } = setup({ lastSyncedAgo: null });
  assert.equal(await auto.maybeRefresh(), 'synced');
  assert.equal(calls.sync, 1);
});

test('동시에 여러 요청이 와도 동기화는 한 번만', async () => {
  const { auto, calls } = setup();
  const results = await Promise.all([auto.maybeRefresh(), auto.maybeRefresh(), auto.maybeRefresh()]);
  assert.deepEqual(results, ['synced', 'synced', 'synced']);
  assert.equal(calls.sync, 1);
});

test('자동 갱신 중에 관리 API 가 불러도 같은 동기화를 함께 쓴다 (singleFlight)', async () => {
  const { auto, calls, runSync } = setup();
  const [a, b] = await Promise.all([auto.maybeRefresh(), runSync()]);
  assert.equal(a, 'synced');
  assert.deepEqual(b, { upserted: 280, deleted: 20 });
  assert.equal(calls.sync, 1);
});

test('동기화가 실패하면 1시간 동안 다시 시도하지 않는다 (공공 API 를 두드리지 않음)', async () => {
  const { auto, calls, clock } = setup({ syncFails: true });
  assert.equal(await auto.maybeRefresh(), 'failed');
  clock.t += 30 * 60 * 1000;
  assert.equal(await auto.maybeRefresh(), 'skipped');
  clock.t += 31 * 60 * 1000;
  assert.equal(await auto.maybeRefresh(), 'failed');
  assert.equal(calls.sync, 2);
});

test('DB 확인이 실패해도 오류를 던지지 않는다', async () => {
  const { auto, state, calls } = setup();
  state.dbError = true;
  assert.equal(await auto.maybeRefresh(), 'failed');
  assert.equal(calls.sync, 0);
});

test('GET /api/animals 는 자동 갱신을 기다리지 않고 바로 응답한다', async () => {
  let refreshCalls = 0;
  const slowAuto = {
    maybeRefresh() {
      refreshCalls += 1;
      return new Promise(() => {}); // 끝나지 않는 동기화
    },
  };
  const pool = { async query(sql, params) { return { rows: [] }; } };
  const app = createApp({ corsOrigins: [], pool, adminToken: 'x'.repeat(40), runSync: async () => ({}), log: silentLog, autoSync: slowAuto });
  const server = app.listen(0);
  try {
    const { port } = server.address();
    const r = await fetch(`http://127.0.0.1:${port}/api/animals?limit=1`);
    assert.equal(r.status, 200);
    assert.deepEqual(await r.json(), { items: [], nextOffset: null });
    await fetch(`http://127.0.0.1:${port}/api/health`);
    assert.equal(refreshCalls, 1); // health 는 확인하지 않음
  } finally {
    server.close();
  }
});
