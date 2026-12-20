// 방문 시 자동 갱신 (TECH_SPEC 5.4) — 2026-12-20 사용자 결정.
// Render 무료 서버는 15분 미사용 시 잠들어 정해진 시각에 실행되는 타이머를 쓸 수 없다.
// 그래서 서버가 깨어나거나 /api/animals 요청이 올 때 "마지막 동기화가 maxAgeMs 보다 오래됐는지" 확인하고,
// 오래됐으면 응답을 기다리게 하지 않고 뒤에서 동기화한다 (공공데이터를 하루마다 새로 가져오기).
// 비밀 값이 새로 필요하지 않다 (서버 안에서 runSync 를 직접 호출).

// 마지막 성공 동기화 시각 = 남아 있는 행의 가장 늦은 synced_at (동기화는 성공 시 모든 행의 synced_at 을 갱신)
const LAST_SYNC_SQL = 'select max(synced_at) as last_synced from public.rescue_animals';

/**
 * 같은 작업이 겹쳐 실행되지 않게 한다. 실행 중에 또 부르면 진행 중인 Promise 를 그대로 돌려준다.
 * 자동 갱신과 관리 API 가 동시에 동기화하지 않도록 둘 다 이것으로 감싼다.
 */
export function singleFlight(fn) {
  let current = null;
  return function run() {
    if (!current) {
      current = Promise.resolve()
        .then(fn)
        .finally(() => {
          current = null;
        });
    }
    return current;
  };
}

/**
 * @param {{
 *   pool: { query: Function },
 *   runSync: () => Promise<{ upserted: number, deleted: number }>,  // singleFlight 로 감싼 것
 *   maxAgeMs?: number,        // 이보다 오래되면 동기화 (기본 24시간)
 *   checkEveryMs?: number,    // DB 확인 간격 — 요청마다 DB 를 보지 않게 (기본 10분)
 *   retryAfterMs?: number,    // 실패하면 이만큼 뒤에 다시 시도 (기본 1시간, 공공 API 를 두드리지 않게)
 *   now?: () => number,
 *   log?: { info: Function, error: Function },
 *   formatError?: (err: unknown) => string,
 * }} deps
 * @returns {{ maybeRefresh: () => Promise<'skipped' | 'fresh' | 'synced' | 'failed'> }}
 */
export function createAutoSync({
  pool,
  runSync,
  maxAgeMs = 24 * 60 * 60 * 1000,
  checkEveryMs = 10 * 60 * 1000,
  retryAfterMs = 60 * 60 * 1000,
  now = Date.now,
  log = console,
  formatError = (err) => String(err?.message ?? err),
}) {
  let nextCheckAt = 0; // 이 시각 전에는 DB 도 보지 않는다
  let inFlight = null;

  async function check() {
    const { rows } = await pool.query(LAST_SYNC_SQL);
    const last = rows[0]?.last_synced ? new Date(rows[0].last_synced).getTime() : 0;
    const age = now() - last;
    if (age < maxAgeMs) {
      // 다음 확인은 "오래되는 시각"과 "기본 확인 간격" 중 빠른 쪽
      nextCheckAt = now() + Math.min(checkEveryMs, maxAgeMs - age);
      return 'fresh';
    }
    log.info(`[auto-sync] 마지막 동기화가 ${last ? Math.round(age / 3_600_000) + '시간 전' : '없음'} → 뒤에서 동기화 시작`);
    const started = now();
    try {
      const { upserted, deleted } = await runSync();
      log.info(`[auto-sync] 동기화 완료 (${now() - started}ms): upsert ${upserted}건, 삭제 ${deleted}건`);
      nextCheckAt = now() + checkEveryMs;
      return 'synced';
    } catch (err) {
      log.error(`[auto-sync] 동기화 실패, ${Math.round(retryAfterMs / 60_000)}분 뒤 다시 시도: ${formatError(err)}`);
      nextCheckAt = now() + retryAfterMs;
      return 'failed';
    }
  }

  /** 응답을 막지 않도록 호출하는 쪽은 await 하지 않는다. 오류를 밖으로 던지지 않는다. */
  function maybeRefresh() {
    if (inFlight) return inFlight;
    if (now() < nextCheckAt) return Promise.resolve('skipped');
    inFlight = check()
      .catch((err) => {
        // DB 확인 자체가 실패 (예: Supabase 일시정지) — 잠시 뒤 다시
        log.error(`[auto-sync] 마지막 동기화 시각 확인 실패: ${formatError(err)}`);
        nextCheckAt = now() + checkEveryMs;
        return 'failed';
      })
      .finally(() => {
        inFlight = null;
      });
    return inFlight;
  }

  return { maybeRefresh };
}
