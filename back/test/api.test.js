// WU-04 API 서버 오프라인 테스트 — 가짜 pool·runSync 로 DB·공공 API 없이 실행한다.
import { test, describe, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/server.js';
import { parseIntParam } from '../src/routes/animals.js';
import { isAuthorized } from '../src/routes/admin.js';

const TOKEN = 'test-token-0123456789abcdef0123456789abcdef'; // 테스트 전용 가짜 값
const ALLOWED = 'http://localhost:5500';
const silentLog = { info() {}, error() {} };

function fakeRows(n) {
  return Array.from({ length: n }, (_, i) => ({
    desertion_no: `ID${String(i).padStart(4, '0')}`,
    image_url: `https://example.org/${i}.jpg`,
    description: `개 / 믹스견 · ${i}`,
    shelter_name: '테스트보호소',
    shelter_tel: '02-000-0000',
    shelter_addr: i % 2 ? null : '서울',
  }));
}

/** 앱을 임의 포트에 띄우고 base URL 을 돌려준다. */
async function start(overrides = {}) {
  const calls = { query: [], sync: 0 };
  const total = overrides.total ?? 12;
  const pool = overrides.pool ?? {
    async query(sql, params) {
      calls.query.push({ sql, params });
      const [lim, off] = params;
      return { rows: fakeRows(total).slice(off, off + lim) };
    },
  };
  const runSync =
    overrides.runSync ??
    (async () => {
      calls.sync += 1;
      return { fetched: 300, skipped: 0, upserted: 300, deleted: 2 };
    });
  const app = createApp({
    corsOrigins: [ALLOWED],
    pool,
    adminToken: TOKEN,
    runSync,
    limits: overrides.limits ?? {
      animals: { windowMs: 60_000, limit: 1000 },
      admin: { windowMs: 60_000, limit: 1000 },
    },
    log: silentLog,
  });
  const server = await new Promise((r) => {
    const s = app.listen(0, '127.0.0.1', () => r(s));
  });
  const base = `http://127.0.0.1:${server.address().port}`;
  return { base, calls, close: () => new Promise((r) => server.close(r)) };
}

const noStack = (text) => !/(at |\.js:\d|node_modules|select |stack)/i.test(text);

describe('parseIntParam', () => {
  const opt = { fallback: 20, min: 1, max: 50 };
  test('기본값·정상값', () => {
    assert.equal(parseIntParam(undefined, opt), 20);
    assert.equal(parseIntParam('1', opt), 1);
    assert.equal(parseIntParam('50', opt), 50);
  });
  test('범위 밖·형식 오류·배열은 null', () => {
    for (const v of ['0', '51', '999', '-1', '1.5', 'abc', '', ' 5', '5;DROP', "1' OR '1'='1", '1e2', ['5', '10'], { a: 1 }]) {
      assert.equal(parseIntParam(v, opt), null, JSON.stringify(v));
    }
  });
});

describe('isAuthorized', () => {
  test('맞는 토큰만 true, 길이가 달라도 예외 없음', () => {
    assert.equal(isAuthorized(`Bearer ${TOKEN}`, TOKEN), true);
    assert.equal(isAuthorized(undefined, TOKEN), false);
    assert.equal(isAuthorized('', TOKEN), false);
    assert.equal(isAuthorized('Bearer ', TOKEN), false);
    assert.equal(isAuthorized('Bearer x', TOKEN), false);
    assert.equal(isAuthorized(`bearer ${TOKEN}`, TOKEN), false);
    assert.equal(isAuthorized(`Bearer ${TOKEN}x`, TOKEN), false);
    assert.equal(isAuthorized(TOKEN, TOKEN), false);
    assert.equal(isAuthorized(`Bearer ${TOKEN}`, ''), false); // 서버 토큰 미설정 시 항상 거부
  });
});

describe('API (가짜 DB)', () => {
  let ctx;
  before(async () => {
    ctx = await start();
  });
  after(() => ctx.close());

  test('GET /api/health → 200 {ok:true}', async () => {
    const r = await fetch(`${ctx.base}/api/health`);
    assert.equal(r.status, 200);
    assert.deepEqual(await r.json(), { ok: true });
  });

  test('GET /api/animals?limit=5 → 5건 + nextOffset, 형식 6.2', async () => {
    const r = await fetch(`${ctx.base}/api/animals?limit=5`);
    assert.equal(r.status, 200);
    const body = await r.json();
    assert.equal(body.items.length, 5);
    assert.equal(body.nextOffset, 5);
    assert.deepEqual(Object.keys(body.items[0]).sort(), ['description', 'id', 'imageUrl', 'shelter']);
    assert.deepEqual(Object.keys(body.items[0].shelter).sort(), ['addr', 'name', 'tel']);
    const q = ctx.calls.query.at(-1);
    assert.deepEqual(q.params, [6, 0]); // limit+1, offset 을 바인딩으로 전달
    assert.ok(!q.sql.includes('${'));
  });

  test('기본 limit 20, 마지막 페이지면 nextOffset null', async () => {
    const a = await (await fetch(`${ctx.base}/api/animals`)).json();
    assert.equal(a.items.length, 12);
    assert.equal(a.nextOffset, null);
    const b = await (await fetch(`${ctx.base}/api/animals?limit=5&offset=10`)).json();
    assert.equal(b.items.length, 2);
    assert.equal(b.nextOffset, null);
    const c = await (await fetch(`${ctx.base}/api/animals?limit=5&offset=99999999`)).json();
    assert.deepEqual(c, { items: [], nextOffset: null });
  });

  test('잘못된 limit/offset → 400 {error}', async () => {
    const qs = [
      'limit=999', 'limit=abc', 'limit=0', 'limit=-1', 'offset=-5', 'offset=1.5',
      'limit=5&limit=10', 'limit=1;DROP TABLE rescue_animals', "offset=1' OR '1'='1", 'limit[a]=1',
    ];
    for (const q of qs) {
      const r = await fetch(`${ctx.base}/api/animals?${encodeURI(q)}`);
      assert.equal(r.status, 400, q);
      const body = await r.json();
      assert.deepEqual(Object.keys(body), ['error'], q);
    }
  });

  test('CORS: 허용 출처만 헤더, 다른 출처·와일드카드 없음', async () => {
    const ok = await fetch(`${ctx.base}/api/health`, { headers: { Origin: ALLOWED } });
    assert.equal(ok.headers.get('access-control-allow-origin'), ALLOWED);
    const bad = await fetch(`${ctx.base}/api/health`, { headers: { Origin: 'https://evil.example' } });
    assert.equal(bad.headers.get('access-control-allow-origin'), null);
    const pre = await fetch(`${ctx.base}/api/animals`, {
      method: 'OPTIONS',
      headers: { Origin: 'https://evil.example', 'Access-Control-Request-Method': 'GET' },
    });
    assert.equal(pre.headers.get('access-control-allow-origin'), null);
  });

  test('helmet 헤더 존재, X-Powered-By 없음', async () => {
    const r = await fetch(`${ctx.base}/api/health`);
    assert.ok(r.headers.get('strict-transport-security'));
    assert.equal(r.headers.get('x-content-type-options'), 'nosniff');
    assert.ok(r.headers.get('content-security-policy'));
    assert.equal(r.headers.get('x-powered-by'), null);
  });

  test('없는 경로·메서드 → 404, 동기화 실행 안 됨', async () => {
    const before = ctx.calls.sync;
    for (const [method, path] of [
      ['GET', '/api/없는경로'], ['POST', '/api/animals'], ['DELETE', '/api/animals'], ['GET', '/api/admin/sync'], ['GET', '/'],
    ]) {
      const r = await fetch(`${ctx.base}${encodeURI(path)}`, { method });
      assert.equal(r.status, 404, `${method} ${path}`);
      assert.deepEqual(await r.json(), { error: '찾을 수 없습니다.' });
    }
    assert.equal(ctx.calls.sync, before);
  });

  test('깨진 JSON → 400, 큰 본문(100KB) → 413, 스택 없음', async () => {
    const bad = await fetch(`${ctx.base}/api/admin/sync`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"a":',
    });
    assert.equal(bad.status, 400);
    assert.ok(noStack(await bad.text()));
    const big = await fetch(`${ctx.base}/api/animals`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ a: 'x'.repeat(100_000) }),
    });
    assert.equal(big.status, 413);
    assert.ok(noStack(await big.text()));
  });

  test('관리 API: 토큰 없음·틀림·Bearer 만 → 401, 맞음 → 200 건수', async () => {
    const before = ctx.calls.sync;
    for (const h of [undefined, 'Bearer wrong', 'Bearer ', `Basic ${TOKEN}`]) {
      const r = await fetch(`${ctx.base}/api/admin/sync`, {
        method: 'POST', headers: h === undefined ? {} : { Authorization: h },
      });
      assert.equal(r.status, 401, String(h));
      assert.deepEqual(await r.json(), { error: '인증이 필요합니다.' });
    }
    assert.equal(ctx.calls.sync, before);
    const ok = await fetch(`${ctx.base}/api/admin/sync`, {
      method: 'POST', headers: { Authorization: `Bearer ${TOKEN}` },
    });
    assert.equal(ok.status, 200);
    assert.deepEqual(await ok.json(), { upserted: 300, deleted: 2 });
    assert.equal(ctx.calls.sync, before + 1);
  });
});

describe('오류 상황', () => {
  test('DB 오류 → 500 {error} 만, SQL·접속 문자열·스택 없음', async () => {
    const ctx = await start({
      pool: {
        async query() {
          const e = new Error('connect failed postgresql://user:pw@host/db relation "rescue_animals"');
          e.code = 'ECONNREFUSED';
          throw e;
        },
      },
    });
    try {
      const r = await fetch(`${ctx.base}/api/animals`);
      assert.equal(r.status, 500);
      const text = await r.text();
      assert.deepEqual(Object.keys(JSON.parse(text)), ['error']);
      assert.ok(noStack(text));
      assert.ok(!text.includes('postgresql') && !text.includes('rescue_animals'));
    } finally {
      await ctx.close();
    }
  });

  test('동기화 실패 → 502 {error}, 원인 노출 없음', async () => {
    const ctx = await start({
      runSync: async () => {
        throw new Error('PublicApiError: resultCode 30 SERVICE KEY IS NOT REGISTERED');
      },
    });
    try {
      const r = await fetch(`${ctx.base}/api/admin/sync`, { method: 'POST', headers: { Authorization: `Bearer ${TOKEN}` } });
      assert.equal(r.status, 502);
      const text = await r.text();
      assert.deepEqual(Object.keys(JSON.parse(text)), ['error']);
      assert.ok(!text.includes('SERVICE KEY'));
    } finally {
      await ctx.close();
    }
  });
});

describe('rate limit', () => {
  test('/api/animals 한도 초과 → 429 {error}', async () => {
    const ctx = await start({ limits: { animals: { windowMs: 60_000, limit: 3 }, admin: { windowMs: 60_000, limit: 3 } } });
    try {
      const codes = [];
      for (let i = 0; i < 5; i++) codes.push((await fetch(`${ctx.base}/api/animals?limit=1`)).status);
      assert.deepEqual(codes, [200, 200, 200, 429, 429]);
      const r = await fetch(`${ctx.base}/api/animals`);
      assert.deepEqual(Object.keys(await r.json()), ['error']);
      assert.equal((await fetch(`${ctx.base}/api/health`)).status, 200); // 헬스체크는 제한 없음
    } finally {
      await ctx.close();
    }
  });

  test('Render 프록시 3단계 뒤: Cloudflare IP 가 바뀌어도, 앞에 가짜 IP 를 넣어도 같은 클라이언트로 센다 (WU-09)', async () => {
    const ctx = await start({ limits: { animals: { windowMs: 60_000, limit: 3 }, admin: { windowMs: 60_000, limit: 3 } } });
    try {
      const codes = [];
      for (let i = 0; i < 5; i++) {
        // 운영에서 잰 형식: [클라이언트가 넣은 가짜 값, ] 실제 클라이언트, Cloudflare(요청마다 다름), Render 내부 LB
        // (테스트의 소켓 127.0.0.1 이 운영의 컨테이너 안 로컬 프록시 ::1 자리)
        const xff = i % 2 ? `10.0.0.${i}, 203.0.113.7, 198.51.100.${i}, 10.28.52.${i}` : `203.0.113.7, 198.51.100.${i}, 10.27.142.${i}`;
        codes.push((await fetch(`${ctx.base}/api/animals?limit=1`, { headers: { 'X-Forwarded-For': xff } })).status);
      }
      assert.deepEqual(codes, [200, 200, 200, 429, 429]);
      // 다른 실제 클라이언트는 따로 센다
      const other = await fetch(`${ctx.base}/api/animals?limit=1`, { headers: { 'X-Forwarded-For': '203.0.113.99, 198.51.100.1, 10.28.52.1' } });
      assert.equal(other.status, 200);
    } finally {
      await ctx.close();
    }
  });

  test('관리 API 는 틀린 토큰도 횟수에 포함 → 한도 넘으면 429 (기본 15분 3회)', async () => {
    const ctx = await start({ limits: { animals: { windowMs: 60_000, limit: 100 }, admin: { windowMs: 15 * 60_000, limit: 3 } } });
    try {
      const codes = [];
      for (let i = 0; i < 4; i++) {
        codes.push((await fetch(`${ctx.base}/api/admin/sync`, { method: 'POST', headers: { Authorization: 'Bearer wrong' } })).status);
      }
      assert.deepEqual(codes, [401, 401, 401, 429]);
      assert.equal(ctx.calls.sync, 0);
    } finally {
      await ctx.close();
    }
  });
});
