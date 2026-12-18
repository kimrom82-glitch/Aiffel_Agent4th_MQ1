// 로컬에서 동기화 1회 실행 (WU-03, 결정 Q4).
// 사용: node scripts/sync.js
// 결과 건수만 출력한다. 접속 문자열·키·요청 URL 은 출력하지 않는다.
import { loadConfig } from '../src/config.js';
import { getPool, closePool, safeErrorMessage } from '../src/db.js';
import { runSync } from '../src/services/sync.js';

let exitCode = 0;
try {
  const config = loadConfig({ require: ['DATABASE_URL', 'PUBLIC_DATA_API_KEY'] });
  const started = Date.now();
  const result = await runSync({
    pool: getPool(config.databaseUrl),
    apiKey: config.publicDataApiKey,
    maxRows: config.syncMaxRows,
  });
  const sec = ((Date.now() - started) / 1000).toFixed(1);
  console.log(
    `동기화 완료 (${sec}초): 받은 항목 ${result.fetched}건, 제외 ${result.skipped}건, ` +
      `사진 안 열림 제외 ${result.brokenImages}건, ` +
      `upsert ${result.upserted}건, 삭제 ${result.deleted}건`
  );
} catch (err) {
  console.error(`동기화 실패: ${safeErrorMessage(err)}`);
  exitCode = 1;
} finally {
  await closePool().catch(() => {});
}
process.exitCode = exitCode;
