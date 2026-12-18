// POST /api/admin/sync — TECH_SPEC 6.3, S11.
// 토큰 값은 로그·응답 어디에도 쓰지 않는다.
import { createHash, timingSafeEqual } from 'node:crypto';
import { Router } from 'express';
import { safeErrorMessage } from '../db.js';

const sha256 = (s) => createHash('sha256').update(s, 'utf8').digest();

/**
 * Authorization 헤더의 Bearer 토큰이 기대값과 같은지 확인한다.
 * 양쪽을 SHA-256 으로 같은 길이(32바이트)로 만든 뒤 timingSafeEqual 로 비교하므로
 * 길이가 달라도 예외 없이 false 를 돌려준다 (S-25).
 */
export function isAuthorized(header, expectedToken) {
  if (typeof expectedToken !== 'string' || expectedToken.length === 0) return false;
  if (typeof header !== 'string') return false;
  const m = /^Bearer (.+)$/.exec(header);
  if (!m) return false;
  return timingSafeEqual(sha256(m[1]), sha256(expectedToken));
}

/**
 * @param {{
 *   adminToken: string,
 *   runSync: () => Promise<{ upserted: number, deleted: number }>,
 *   limiter?: Function,
 *   log?: { info: Function, error: Function },
 * }} deps
 */
export function createAdminRouter({ adminToken, runSync, limiter, log = console }) {
  const router = Router();
  let running = false;

  const handlers = [];
  if (limiter) handlers.push(limiter); // 인증 전에 횟수부터 센다 (토큰 대입 방지)
  handlers.push(async (req, res) => {
    if (!isAuthorized(req.get('authorization'), adminToken)) {
      return res.status(401).json({ error: '인증이 필요합니다.' });
    }
    if (running) {
      return res.status(409).json({ error: '동기화가 이미 진행 중입니다.' });
    }

    running = true;
    const started = Date.now();
    try {
      const { upserted, deleted } = await runSync();
      log.info(`[admin] 동기화 완료 (${Date.now() - started}ms): upsert ${upserted}건, 삭제 ${deleted}건`);
      res.json({ upserted, deleted });
    } catch (err) {
      // 원인은 서버 로그에만 (URL·키·접속 문자열은 safeErrorMessage·PublicApiError 에서 이미 제외)
      log.error(`[admin] 동기화 실패: ${safeErrorMessage(err)}`);
      res.status(502).json({ error: '동기화에 실패했습니다. 기존 데이터는 그대로 유지됩니다.' });
    } finally {
      running = false;
    }
  });
  router.post('/sync', ...handlers);

  return router;
}
