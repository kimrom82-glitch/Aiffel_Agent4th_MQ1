// 공공 API 정규화 오프라인 테스트 (fixture 사용, 네트워크·DB 없음). 실행: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  parseResponse,
  normalizeItem,
  normalizeItems,
  fetchProtectedAnimals,
  toHttps,
  toSex,
  toDate,
  formatAge,
  PublicApiError,
} from '../src/services/publicApi.js';

const fixtureText = readFileSync(new URL('../fixtures/sample-response.json', import.meta.url), 'utf8');
const fixture = JSON.parse(fixtureText);
const fixtureItems = fixture.response.body.items.item;
const clone = (o) => structuredClone(o);

/** fetch 대역: 주어진 본문을 차례로 돌려주고 요청 URL 을 기록한다. */
function fakeFetch(bodies, status = 200) {
  const calls = [];
  const fn = async (url) => {
    calls.push(String(url));
    const body = bodies[Math.min(calls.length - 1, bodies.length - 1)];
    return { status, text: async () => (typeof body === 'string' ? body : JSON.stringify(body)) };
  };
  fn.calls = calls;
  return fn;
}

function responseWith(item, totalCount = 1) {
  return {
    response: {
      header: { resultCode: '00', resultMsg: 'NORMAL SERVICE.' },
      body: { items: { item }, totalCount },
    },
  };
}

test('fixture 응답(배열)을 파싱하고 5건 모두 정규화된다', () => {
  const { items, totalCount } = parseResponse(fixtureText);
  assert.equal(items.length, 5);
  assert.ok(totalCount > 0);
  const { rows, skipped } = normalizeItems(items);
  assert.equal(rows.length, 5);
  assert.equal(skipped, 0);
});

test('첫 항목: 필드 매핑, https 변환, careAddr trim, 날짜 변환, 설명 문구', () => {
  const row = normalizeItem(fixtureItems[0]);
  assert.equal(row.desertion_no, '444453202601563');
  assert.ok(row.image_url.startsWith('https://openapi.animal.go.kr/'));
  assert.equal(row.kind, '개 / 믹스견');
  assert.equal(row.age, '2024(년생)');
  assert.equal(row.sex, '암컷');
  assert.equal(row.neuter, 'N');
  assert.equal(row.shelter_name, '서산시 동물보호센터');
  assert.equal(row.shelter_tel, '041-660-2040');
  assert.equal(row.shelter_addr, '충청남도 서산시 인지면 무학재1길 99');
  assert.equal(row.process_state, '보호중');
  assert.equal(row.notice_date, '2026-12-16');
  assert.equal(row.description, '개 / 믹스견 · 2024년생 · 암컷 · 경계 심함, 피부질환');
});

test('개인정보 필드는 정규화 결과에 들어가지 않는다', () => {
  const item = { ...clone(fixtureItems[0]), careOwnerNm: '홍길동', chargeNm: '김담당', officetel: '010-0000-0000' };
  const row = normalizeItem(item);
  const text = JSON.stringify(row);
  for (const v of ['홍길동', '김담당', '010-0000-0000']) assert.ok(!text.includes(v), `${v} 가 결과에 있음`);
  assert.deepEqual(
    Object.keys(row).sort(),
    [
      'age', 'description', 'desertion_no', 'image_url', 'kind', 'neuter', 'notice_date',
      'process_state', 'sex', 'shelter_addr', 'shelter_name', 'shelter_tel', 'special_mark',
    ]
  );
});

test('필수값(사진, 보호소 이름·전화, 유기번호)이 없는 항목은 제외된다', () => {
  const base = fixtureItems[0];
  const items = [
    { ...clone(base), desertionNo: 'A1' },
    { ...clone(base), desertionNo: 'A2', popfile1: '' },
    { ...clone(base), desertionNo: 'A3', careNm: '  ' },
    { ...clone(base), desertionNo: 'A4', careTel: undefined },
    { ...clone(base), desertionNo: '' },
    { ...clone(base), desertionNo: 'A6', popfile1: 'ftp://x/y.jpg' },
    null,
  ];
  const { rows, skipped } = normalizeItems(items);
  assert.deepEqual(rows.map((r) => r.desertion_no), ['A1']);
  assert.equal(skipped, 6);
});

test('같은 유기번호가 두 번 오면 처음 것만 남긴다 (upsert 충돌 방지)', () => {
  const a = clone(fixtureItems[0]);
  const { rows, skipped } = normalizeItems([a, clone(a)]);
  assert.equal(rows.length, 1);
  assert.equal(skipped, 1);
});

test('결과가 1건이면 item 이 객체로 와도 배열로 처리한다', () => {
  const { items } = parseResponse(JSON.stringify(responseWith(clone(fixtureItems[1]))));
  assert.equal(items.length, 1);
  assert.equal(normalizeItem(items[0]).desertion_no, fixtureItems[1].desertionNo);
});

test('결과가 0건(items 가 빈 문자열)이면 빈 배열', () => {
  const json = { response: { header: { resultCode: '00' }, body: { items: '', totalCount: 0 } } };
  assert.deepEqual(parseResponse(JSON.stringify(json)).items, []);
});

test('성별 변환: M→수컷, F→암컷, Q·모르는 값·빈 값→미상', () => {
  assert.equal(toSex('M'), '수컷');
  assert.equal(toSex('f'), '암컷');
  assert.equal(toSex('Q'), '미상');
  assert.equal(toSex('X'), '미상');
  assert.equal(toSex(undefined), '미상');
  const row = normalizeItem({ ...clone(fixtureItems[0]), sexCd: 'Q' });
  assert.equal(row.sex, '미상');
  assert.ok(row.description.includes('미상'));
});

test('https 변환: http→https, https 유지, 그 밖은 빈 값', () => {
  assert.equal(toHttps('http://openapi.animal.go.kr/a[1].jpg'), 'https://openapi.animal.go.kr/a[1].jpg');
  assert.equal(toHttps('HTTP://example.com/a.jpg'), 'https://example.com/a.jpg');
  assert.equal(toHttps('https://example.com/a.jpg'), 'https://example.com/a.jpg');
  assert.equal(toHttps('javascript:alert(1)'), '');
  assert.equal(toHttps(''), '');
  for (const it of fixtureItems) assert.ok(normalizeItem(it).image_url.startsWith('https://'));
});

test('날짜 변환: YYYYMMDD → YYYY-MM-DD, 잘못된 값은 null', () => {
  assert.equal(toDate('20261216'), '2026-12-16');
  assert.equal(toDate('20260230'), null);
  assert.equal(toDate('2026-12-16'), null);
  assert.equal(toDate(''), null);
});

test('나이 다듬기', () => {
  assert.equal(formatAge('2024(년생)'), '2024년생');
  assert.equal(formatAge('2026(60일미만)(년생)'), '2026년생(60일미만)');
  assert.equal(formatAge(''), '');
});

test('XML 오류 응답은 PublicApiError (코드·메시지만, 키 없음)', () => {
  const xml =
    '<OpenAPI_ServiceResponse><cmmMsgHeader><errMsg>SERVICE ERROR</errMsg>' +
    '<returnAuthMsg>SERVICE_KEY_IS_NOT_REGISTERED_ERROR</returnAuthMsg>' +
    '<returnReasonCode>30</returnReasonCode></cmmMsgHeader></OpenAPI_ServiceResponse>';
  assert.throws(() => parseResponse(xml, 200), (err) => {
    assert.ok(err instanceof PublicApiError);
    assert.match(err.message, /코드 30/);
    assert.match(err.message, /SERVICE_KEY_IS_NOT_REGISTERED_ERROR/);
    return true;
  });
});

test('resultCode 가 00 이 아니면 PublicApiError', () => {
  const json = { response: { header: { resultCode: '22', resultMsg: 'LIMITED NUMBER OF SERVICE REQUESTS EXCEEDS ERROR' } } };
  assert.throws(() => parseResponse(JSON.stringify(json)), PublicApiError);
});

test('fetchProtectedAnimals: 키를 URLSearchParams 로 인코딩하고 state=protect 로 요청', async () => {
  const fetchImpl = fakeFetch([fixture]);
  const items = await fetchProtectedAnimals({ apiKey: 'ab+c/d==', maxRows: 300, fetchImpl });
  assert.equal(items.length, 5);
  assert.equal(fetchImpl.calls.length, 1); // 5 < 300 이므로 한 페이지로 끝
  const url = new URL(fetchImpl.calls[0]);
  assert.equal(url.searchParams.get('serviceKey'), 'ab+c/d==');
  assert.ok(fetchImpl.calls[0].includes('serviceKey=ab%2Bc%2Fd%3D%3D'));
  assert.equal(url.searchParams.get('state'), 'protect');
  assert.equal(url.searchParams.get('_type'), 'json');
  assert.equal(url.searchParams.get('numOfRows'), '300');
});

test('fetchProtectedAnimals: maxRows 를 넘지 않게 자른다', async () => {
  const items = await fetchProtectedAnimals({ apiKey: 'k', maxRows: 3, fetchImpl: fakeFetch([fixture]) });
  assert.equal(items.length, 3);
});

test('fetchProtectedAnimals: 네트워크 오류 메시지에 URL·키가 없다', async () => {
  const fetchImpl = async (url) => {
    const err = new TypeError(`fetch failed ${url}`);
    err.cause = { code: 'ECONNRESET' };
    throw err;
  };
  await assert.rejects(fetchProtectedAnimals({ apiKey: 'SECRET-KEY', fetchImpl }), (err) => {
    assert.ok(err instanceof PublicApiError);
    assert.ok(!err.message.includes('SECRET-KEY'));
    assert.ok(!err.message.includes('apis.data.go.kr'));
    assert.match(err.message, /ECONNRESET/);
    return true;
  });
});
