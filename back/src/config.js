// 환경변수 읽기·검증. 비밀 값은 절대 출력하지 않는다 (이름만 출력).
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

// 실행 위치와 관계없이 back/.env 를 읽는다. 파일이 없으면(예: Render) 그냥 넘어간다.
dotenv.config({ path: fileURLToPath(new URL('../.env', import.meta.url)), quiet: true });

const ALL_REQUIRED = ['DATABASE_URL', 'PUBLIC_DATA_API_KEY', 'ADMIN_SYNC_TOKEN'];

function parsePositiveInt(raw, fallback, name) {
  if (raw === undefined || raw === '') return fallback;
  const n = Number(raw);
  if (!Number.isInteger(n) || n <= 0) {
    throw new Error(`환경변수 ${name} 는 양의 정수여야 합니다.`);
  }
  return n;
}

/**
 * 환경변수를 읽어 설정 객체를 만든다.
 * @param {{ require?: string[] }} [options] 반드시 있어야 하는 변수 이름 목록.
 *   기본값은 서버 실행에 필요한 전체 비밀 값. 스크립트는 필요한 것만 지정한다.
 *   하나라도 비어 있으면 Error 를 던져 시작을 멈춘다.
 */
export function loadConfig({ require = ALL_REQUIRED } = {}) {
  const env = process.env;
  const missing = require.filter((name) => !env[name] || env[name].trim() === '');
  if (missing.length > 0) {
    throw new Error(
      `필수 환경변수가 비어 있습니다: ${missing.join(', ')} (back/.env 또는 Render 환경변수를 확인하세요)`
    );
  }

  return Object.freeze({
    port: parsePositiveInt(env.PORT, 3000, 'PORT'),
    nodeEnv: env.NODE_ENV || 'development',
    databaseUrl: env.DATABASE_URL || '',
    publicDataApiKey: (env.PUBLIC_DATA_API_KEY || '').trim(),
    adminSyncToken: env.ADMIN_SYNC_TOKEN || '',
    corsOrigins: (env.CORS_ORIGINS || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
    syncMaxRows: parsePositiveInt(env.SYNC_MAX_ROWS, 300, 'SYNC_MAX_ROWS'),
    // 방문 시 자동 갱신: 마지막 동기화가 이 시간보다 오래되면 뒤에서 동기화 (TECH 5.4)
    syncMaxAgeHours: parsePositiveInt(env.SYNC_MAX_AGE_HOURS, 24, 'SYNC_MAX_AGE_HOURS'),
  });
}
