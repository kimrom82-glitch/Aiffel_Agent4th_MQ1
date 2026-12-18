// pg Pool (Supabase pooler, SSL) — TECH_SPEC 3장, S7.
// 접속 문자열(비밀번호 포함)은 절대 로그·오류 메시지에 넣지 않는다.
import pg from 'pg';

/**
 * 오류를 로그용 문자열로 바꾼다. 접속 문자열이 섞여 있으면 가린다.
 * 스택·SQL 은 서버 로그에만 쓰고, 이 문자열도 사용자 응답에는 쓰지 않는다.
 */
export function safeErrorMessage(err) {
  const raw = `${err?.name ?? 'Error'}${err?.code ? ` [${err.code}]` : ''}: ${err?.message ?? String(err)}`;
  return raw
    .replace(/postgres(ql)?:\/\/[^\s'"]+/gi, 'postgresql://***')
    .replace(/password=[^\s'"&]+/gi, 'password=***');
}

/** 새 Pool 을 만든다. Supabase 인증서 체인 때문에 rejectUnauthorized: false (WU-02 확인, 전송은 SSL 암호화). */
export function createPool(databaseUrl, { max = 5 } = {}) {
  if (!databaseUrl) throw new Error('DATABASE_URL 이 비어 있습니다.');
  const pool = new pg.Pool({
    connectionString: databaseUrl,
    ssl: { rejectUnauthorized: false },
    max,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 10_000,
  });
  // 유휴 연결 오류로 프로세스가 죽지 않게 하고, 메시지만 기록한다
  pool.on('error', (err) => {
    console.error(`[db] 유휴 연결 오류: ${safeErrorMessage(err)}`);
  });
  return pool;
}

let sharedPool = null;

/** 서버·스크립트가 함께 쓰는 Pool (처음 호출 시 생성). */
export function getPool(databaseUrl) {
  if (!sharedPool) sharedPool = createPool(databaseUrl);
  return sharedPool;
}

/** 공유 Pool 을 닫는다 (스크립트 종료 시). */
export async function closePool() {
  if (sharedPool) {
    const p = sharedPool;
    sharedPool = null;
    await p.end();
  }
}
