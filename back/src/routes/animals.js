// GET /api/health, GET /api/animals — TECH_SPEC 6.1·6.2, S4·S9.
import { Router } from 'express';

export const LIMIT_MIN = 1;
export const LIMIT_MAX = 50;
export const LIMIT_DEFAULT = 20;

// 고정 SQL + 파라미터 바인딩만 사용 (S4). 다음 페이지 유무를 알기 위해 limit+1 건을 읽는다.
const LIST_SQL = `
  select desertion_no, image_url, description, shelter_name, shelter_tel, shelter_addr
    from public.rescue_animals
   order by notice_date desc, desertion_no
   limit $1 offset $2`;

/**
 * 쿼리 파라미터 하나를 정수로 검증한다.
 * - 없으면 fallback
 * - 문자열이 아니면(같은 이름 중복 → 배열, 객체 등) null
 * - 숫자만으로 된 문자열이 아니면(음수, 소수, 공백, 기호) null
 * - 안전한 정수 범위를 넘거나 [min, max] 밖이면 null
 * @returns {number|null} null 이면 400
 */
export function parseIntParam(raw, { fallback, min, max = Number.MAX_SAFE_INTEGER }) {
  if (raw === undefined) return fallback;
  if (typeof raw !== 'string' || !/^\d{1,16}$/.test(raw)) return null;
  const n = Number(raw);
  if (!Number.isSafeInteger(n) || n < min || n > max) return null;
  return n;
}

/** DB 행 → 응답 항목 (6.2 형식). */
export function toItem(row) {
  return {
    id: row.desertion_no,
    imageUrl: row.image_url,
    description: row.description,
    shelter: {
      name: row.shelter_name,
      tel: row.shelter_tel,
      addr: row.shelter_addr ?? null,
    },
  };
}

/**
 * @param {{ pool: { query: Function }, limiter?: Function }} deps
 */
export function createAnimalsRouter({ pool, limiter }) {
  const router = Router();

  router.get('/health', (req, res) => {
    res.json({ ok: true });
  });

  const handlers = [];
  if (limiter) handlers.push(limiter);
  handlers.push(async (req, res, next) => {
    const limit = parseIntParam(req.query.limit, {
      fallback: LIMIT_DEFAULT,
      min: LIMIT_MIN,
      max: LIMIT_MAX,
    });
    const offset = parseIntParam(req.query.offset, { fallback: 0, min: 0 });
    if (limit === null || offset === null) {
      return res.status(400).json({
        error: `limit 은 ${LIMIT_MIN}~${LIMIT_MAX} 정수, offset 은 0 이상의 정수여야 합니다.`,
      });
    }

    try {
      const { rows } = await pool.query(LIST_SQL, [limit + 1, offset]);
      const hasMore = rows.length > limit;
      const items = rows.slice(0, limit).map(toItem);
      res.json({ items, nextOffset: hasMore ? offset + limit : null });
    } catch (err) {
      next(err); // 공통 에러 핸들러: 로그엔 가린 메시지, 응답엔 일반 문구만
    }
  });
  router.get('/animals', ...handlers);

  return router;
}
