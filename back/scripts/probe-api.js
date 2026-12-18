// 공공데이터포털 구조동물 조회 서비스 v2 응답 확인용 스크립트 (WU-01).
// - 요청 URL·키 값은 절대 출력하지 않는다 (S1, S10).
// - 키 전달 방식 두 가지(디코딩 키로 보고 인코딩해서 보냄 / 받은 그대로 보냄)를 차례로 시도해 어느 쪽이 동작하는지 알려준다.
// - 첫 사진 주소를 https:// 로 바꿔 열리는지 확인한다 (T4).
// - --save 를 주면 개인 이름 필드를 지운 5건을 fixtures/sample-response.json 에 저장한다.
//
// 사용: node scripts/probe-api.js [--save]

import { writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { loadConfig } from '../src/config.js';

const ENDPOINT = 'https://apis.data.go.kr/1543061/abandonmentPublicService_v2/abandonmentPublic_v2';
const FIXTURE_PATH = fileURLToPath(new URL('../fixtures/sample-response.json', import.meta.url));
// 개인 이름 등 개인정보 필드 (fixture 저장 시 제거)
const PERSONAL_FIELDS = ['chargeNm', 'careOwnerNm', 'officetel'];

const config = loadConfig({ require: ['PUBLIC_DATA_API_KEY'] });
const save = process.argv.includes('--save');

function buildUrl(mode) {
  const params = new URLSearchParams({
    _type: 'json',
    pageNo: '1',
    numOfRows: '10',
    state: 'protect',
  });
  if (mode === 'decoded') {
    // 키를 디코딩 키로 보고 URLSearchParams 가 퍼센트 인코딩하게 둔다
    params.set('serviceKey', config.publicDataApiKey);
    return `${ENDPOINT}?${params}`;
  }
  // 'raw': 키를 이미 인코딩된 문자열로 보고 그대로 붙인다
  return `${ENDPOINT}?${params}&serviceKey=${config.publicDataApiKey}`;
}

async function tryCall(mode) {
  let res;
  try {
    res = await fetch(buildUrl(mode), { signal: AbortSignal.timeout(30_000) });
  } catch (err) {
    // 오류 객체에 URL 이 섞일 수 있으므로 이름·코드만 출력
    return { ok: false, reason: `네트워크 오류 (${err.name}${err.cause?.code ? ` / ${err.cause.code}` : ''})` };
  }
  const text = await res.text();
  let json;
  try {
    json = JSON.parse(text);
  } catch {
    // 키 오류 등은 XML 로 온다. 오류 코드·메시지 태그만 뽑아 보여준다.
    const pick = (tag) => text.match(new RegExp(`<${tag}>([^<]*)</${tag}>`))?.[1];
    const code = pick('returnReasonCode') || pick('resultCode') || '?';
    const msg = pick('returnAuthMsg') || pick('errMsg') || pick('resultMsg') || '(본문 JSON 아님)';
    return { ok: false, reason: `HTTP ${res.status}, JSON 아님 → 코드 ${code}, ${msg}` };
  }
  const header = json?.response?.header;
  if (header?.resultCode !== '00') {
    return { ok: false, reason: `HTTP ${res.status}, resultCode ${header?.resultCode} ${header?.resultMsg}` };
  }
  return { ok: true, json };
}

function toArray(item) {
  if (!item) return [];
  return Array.isArray(item) ? item : [item];
}

async function checkHttpsImage(url) {
  if (!url) return '사진 주소 없음';
  const httpsUrl = url.replace(/^http:\/\//i, 'https://');
  try {
    const res = await fetch(httpsUrl, { signal: AbortSignal.timeout(20_000) });
    const type = res.headers.get('content-type');
    const size = (await res.arrayBuffer()).byteLength;
    return `HTTP ${res.status}, content-type=${type}, ${size} bytes`;
  } catch (err) {
    return `실패 (${err.name}${err.cause?.code ? ` / ${err.cause.code}` : ''})`;
  }
}

// ---- 실행 ----
let result;
let usedMode;
for (const mode of ['decoded', 'raw']) {
  const r = await tryCall(mode);
  console.log(`[키 방식 ${mode === 'decoded' ? 'A: 디코딩 키 → 인코딩해서 전송' : 'B: 받은 문자열 그대로 전송'}] ${r.ok ? '성공' : `실패 — ${r.reason}`}`);
  if (r.ok) {
    result = r.json;
    usedMode = mode;
    break;
  }
}
if (!result) {
  console.error('두 방식 모두 실패했습니다. 키가 정확히 들어갔는지, 활용신청 승인 후 반영까지 시간이 지났는지 확인하세요.');
  process.exit(1);
}

const body = result.response.body;
const items = toArray(body?.items?.item);
console.log(`\n동작한 방식: ${usedMode}`);
console.log(`totalCount=${body.totalCount}, pageNo=${body.pageNo}, numOfRows=${body.numOfRows}, 받은 건수=${items.length}`);
console.log(`items.item 형태: ${Array.isArray(body?.items?.item) ? '배열' : typeof body?.items?.item}`);

const fieldSet = new Set();
items.forEach((it) => Object.keys(it).forEach((k) => fieldSet.add(k)));
console.log(`\n필드 목록 (${fieldSet.size}개): ${[...fieldSet].join(', ')}`);

console.log('\n동물 목록 (개인 이름 필드 제외):');
for (const it of items) {
  console.log(
    `- ${it.desertionNo} | ${it.upKindNm ?? ''} ${it.kindNm ?? ''} | ${it.age} | ${it.sexCd} | 중성화 ${it.neuterYn} | ${it.processState} | 공고 ${it.noticeSdt} | ${it.careNm} ${it.careTel}`
  );
}

const firstImg = items.find((it) => it.popfile1)?.popfile1;
console.log(`\n사진 주소 예시 앞부분: ${firstImg ? firstImg.slice(0, 40) + '…' : '없음'}`);
console.log(`https 로 바꿔 요청: ${await checkHttpsImage(firstImg)}`);

if (save) {
  const cleaned = items.slice(0, 5).map((it) => {
    const copy = { ...it };
    for (const f of PERSONAL_FIELDS) delete copy[f];
    return copy;
  });
  const fixture = {
    response: {
      header: result.response.header,
      body: { items: { item: cleaned }, numOfRows: cleaned.length, pageNo: 1, totalCount: body.totalCount },
    },
  };
  await writeFile(FIXTURE_PATH, JSON.stringify(fixture, null, 2) + '\n', 'utf8');
  console.log(`\nfixture 저장: fixtures/sample-response.json (${cleaned.length}건, 제거 필드: ${PERSONAL_FIELDS.join(', ')})`);
}
