// 앱 생성, 보안 미들웨어, 라우트 연결 — TECH_SPEC 6·7장 (S5·S7·S9·S12).
// 실행: npm start (node src/server.js). 테스트는 createApp 에 가짜 pool·runSync 를 넣어 쓴다.
import { pathToFileURL } from 'node:url';
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import { loadConfig } from './config.js';
import { getPool, closePool, safeErrorMessage } from './db.js';
import { runSync as runSyncService } from './services/sync.js';
import { createAnimalsRouter } from './routes/animals.js';
import { createAdminRouter } from './routes/admin.js';

export const DEFAULT_LIMITS = Object.freeze({
  animals: { windowMs: 60_000, limit: 60 }, // Q5: IP당 1분 60회
  admin: { windowMs: 15 * 60_000, limit: 3 }, // 6.3: 15분에 3회
});

function makeLimiter({ windowMs, limit }) {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    handler: (req, res) => {
      res.status(429).json({ error: '요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.' });
    },
  });
}

/**
 * @param {{
 *   corsOrigins: string[],
 *   pool: { query: Function },
 *   adminToken: string,
 *   runSync: () => Promise<{ upserted: number, deleted: number }>,
 *   limits?: typeof DEFAULT_LIMITS,
 *   log?: { info: Function, error: Function },
 * }} deps
 */
export function createApp({ corsOrigins, pool, adminToken, runSync, limits = DEFAULT_LIMITS, log = console }) {
  const app = express();
  const allowed = new Set(corsOrigins);

  app.disable('x-powered-by');
  // Render 앞단 프록시 2단계(가장자리 프록시 → Render 로드밸런서) 뒤 — 실제 클라이언트 IP 로 rate limit (S12).
  // 1 이면 요청마다 바뀌는 가장자리 프록시 IP 로 세어져 제한이 걸리지 않았다 (WU-09 운영 점검에서 발견).
  // 숫자로 고정해야 클라이언트가 X-Forwarded-For 앞쪽에 가짜 IP 를 넣어도 우회할 수 없다.
  app.set('trust proxy', 2);

  app.use(helmet()); // HSTS, nosniff, frame 차단 등 (S7·S9)
  app.use(
    cors({
      // 목록에 있는 출처만 허용. 목록 밖이면 CORS 헤더를 붙이지 않는다 (S5)
      origin: (origin, cb) => cb(null, origin !== undefined && allowed.has(origin)),
      methods: ['GET', 'POST'],
    })
  );
  app.use(express.json({ limit: '10kb' }));

  // [임시 진단 — WU-09, 측정 후 바로 제거] 호출한 사람에게 자기 요청의 프록시 관련 헤더만 돌려준다.
  app.get('/api/_diag-proxy', (req, res) => {
    const pick = ['x-forwarded-for', 'x-real-ip', 'true-client-ip', 'cf-connecting-ip', 'x-forwarded-proto', 'via', 'forwarded'];
    res.json({
      ip: req.ip,
      ips: req.ips,
      remote: req.socket.remoteAddress,
      headers: Object.fromEntries(pick.filter((h) => req.headers[h] !== undefined).map((h) => [h, req.headers[h]])),
    });
  });

  app.use('/api', createAnimalsRouter({ pool, limiter: makeLimiter(limits.animals) }));
  app.use('/api/admin', createAdminRouter({ adminToken, runSync, limiter: makeLimiter(limits.admin), log }));

  // 404 — 없는 경로·허용하지 않는 메서드 (E-24·E-25·E-26)
  app.use((req, res) => {
    res.status(404).json({ error: '찾을 수 없습니다.' });
  });

  // 공통 에러 핸들러 — 응답엔 일반 문구만, 원인은 가려서 서버 로그에만 (6.4, S9·S10)
  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    if (err?.type === 'entity.parse.failed') {
      return res.status(400).json({ error: '요청 본문 형식이 올바르지 않습니다.' });
    }
    if (err?.type === 'entity.too.large') {
      return res.status(413).json({ error: '요청 본문이 너무 큽니다.' });
    }
    if (typeof err?.status === 'number' && err.status >= 400 && err.status < 500) {
      return res.status(err.status).json({ error: '잘못된 요청입니다.' });
    }
    log.error(`[server] ${req.method} ${req.path} 처리 오류: ${safeErrorMessage(err)}`);
    res.status(500).json({ error: '일시적인 서버 오류입니다. 잠시 후 다시 시도해 주세요.' });
  });

  return app;
}

async function main() {
  const config = loadConfig();
  const pool = getPool(config.databaseUrl);
  const app = createApp({
    corsOrigins: config.corsOrigins,
    pool,
    adminToken: config.adminSyncToken,
    runSync: () => runSyncService({ pool, apiKey: config.publicDataApiKey, maxRows: config.syncMaxRows }),
  });

  const server = app.listen(config.port, () => {
    console.log(`[server] ${config.nodeEnv} 모드, 포트 ${config.port} 에서 시작 (허용 출처 ${config.corsOrigins.length}개)`);
  });

  const shutdown = (signal) => {
    console.log(`[server] ${signal} 수신, 종료합니다.`);
    server.close(() => {
      closePool()
        .catch(() => {})
        .finally(() => process.exit(0));
    });
    setTimeout(() => process.exit(1), 10_000).unref();
  };
  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

// 직접 실행했을 때만 서버를 띄운다 (테스트에서 import 할 때는 띄우지 않음)
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((err) => {
    console.error(`[server] 시작 실패: ${safeErrorMessage(err)}`);
    process.exit(1);
  });
}
