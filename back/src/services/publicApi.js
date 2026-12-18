// 공공데이터포털 구조동물 조회 서비스 v2 호출·응답 정규화 (TECH_SPEC 4장, S3).
// - 공공 API 호출 코드는 이 파일에만 둔다 (S3).
// - 요청 URL·키 값은 절대 로그·오류 메시지에 넣지 않는다 (S1, S10).
// - 개인정보 필드(careOwnerNm, chargeNm, officetel 등)는 정규화 결과에 넣지 않는다.

export const ENDPOINT =
  'https://apis.data.go.kr/1543061/abandonmentPublicService_v2/abandonmentPublic_v2';

const MAX_PAGE_SIZE = 1000; // API 의 numOfRows 최대값
const MAX_PAGES = 10; // 무한 반복 방지
const REQUEST_TIMEOUT_MS = 30_000;
const DESCRIPTION_MARK_MAX = 60; // 설명 문구에 넣을 특징의 최대 글자 수

/** 공공 API 오류. message 에는 상태코드·결과코드·메시지만 담는다 (URL·키 없음). */
export class PublicApiError extends Error {
  constructor(message) {
    super(message);
    this.name = 'PublicApiError';
  }
}

/** items.item 은 결과가 1건이면 객체, 0건이면 빈 문자열/undefined 일 수 있다 → 항상 배열로. */
export function toArray(item) {
  if (item === undefined || item === null || item === '') return [];
  return Array.isArray(item) ? item : [item];
}

/**
 * 응답 본문 문자열을 검사해 { items, totalCount } 를 돌려준다.
 * JSON 이 아니면(키 오류 등은 XML 로 옴) 또는 resultCode 가 "00" 이 아니면 PublicApiError.
 */
export function parseResponse(text, status = 200) {
  let json;
  try {
    json = JSON.parse(text);
  } catch {
    const pick = (tag) => String(text).match(new RegExp(`<${tag}>([^<]*)</${tag}>`))?.[1];
    const code = pick('returnReasonCode') || pick('resultCode') || '?';
    const msg = pick('returnAuthMsg') || pick('errMsg') || pick('resultMsg') || '본문이 JSON 아님';
    throw new PublicApiError(`공공 API 오류: HTTP ${status}, 코드 ${code}, ${msg}`);
  }
  const header = json?.response?.header;
  if (header?.resultCode !== '00') {
    throw new PublicApiError(
      `공공 API 오류: HTTP ${status}, resultCode ${header?.resultCode ?? '?'} ${header?.resultMsg ?? ''}`.trim()
    );
  }
  const body = json.response.body ?? {};
  return {
    items: toArray(body.items?.item),
    totalCount: Number(body.totalCount) || 0,
  };
}

const clean = (v) => (typeof v === 'string' ? v.trim() : v == null ? '' : String(v).trim());

/** http:// → https:// (T4). https 가 아닌 주소는 '' (사용 불가). */
export function toHttps(url) {
  const u = clean(url).replace(/^http:\/\//i, 'https://');
  return /^https:\/\/\S+$/i.test(u) ? u : '';
}

/** sexCd → 수컷/암컷/미상. 모르는 값은 미상. */
export function toSex(sexCd) {
  const c = clean(sexCd).toUpperCase();
  if (c === 'M') return '수컷';
  if (c === 'F') return '암컷';
  return '미상';
}

/** neuterYn → Y/N/U. 모르는 값은 U. */
export function toNeuter(neuterYn) {
  const c = clean(neuterYn).toUpperCase();
  return ['Y', 'N', 'U'].includes(c) ? c : 'U';
}

/** "20261216" → "2026-12-16". 형식이 틀리거나 없는 날짜면 null. */
export function toDate(yyyymmdd) {
  const m = clean(yyyymmdd).match(/^(\d{4})(\d{2})(\d{2})$/);
  if (!m) return null;
  const [, y, mo, d] = m;
  const dt = new Date(Date.UTC(+y, +mo - 1, +d));
  if (dt.getUTCFullYear() !== +y || dt.getUTCMonth() !== +mo - 1 || dt.getUTCDate() !== +d) return null;
  return `${y}-${mo}-${d}`;
}

/** 설명 문구용 나이: "2024(년생)" → "2024년생", "2026(60일미만)(년생)" → "2026년생(60일미만)". */
export function formatAge(age) {
  const a = clean(age);
  if (!a) return '';
  const withExtra = a.match(/^(\d{4})\((.+?)\)\(년생\)$/);
  if (withExtra) return `${withExtra[1]}년생(${withExtra[2]})`;
  return a.replace(/\(년생\)/g, '년생');
}

/** 카드용 짧은 설명: "개 / 믹스견 · 2024년생 · 암컷 · 경계 심함, 피부질환" */
export function buildDescription({ kind, age, sex, specialMark }) {
  let mark = clean(specialMark);
  if (mark.length > DESCRIPTION_MARK_MAX) mark = `${mark.slice(0, DESCRIPTION_MARK_MAX)}…`;
  const parts = [kind, formatAge(age), sex, mark].filter(Boolean);
  return parts.length > 0 ? parts.join(' · ') : '보호 중인 아이';
}

/**
 * API 항목 1건 → DB 행 객체. 필수값(유기번호, 사진, 보호소 이름·전화)이 없으면 null.
 * 개인정보 필드는 읽지 않는다.
 */
export function normalizeItem(item) {
  if (!item || typeof item !== 'object') return null;

  const desertionNo = clean(item.desertionNo);
  const imageUrl = toHttps(item.popfile1);
  const shelterName = clean(item.careNm);
  const shelterTel = clean(item.careTel);
  if (!desertionNo || !imageUrl || !shelterName || !shelterTel) return null;

  const kind = [clean(item.upKindNm), clean(item.kindNm)].filter(Boolean).join(' / ');
  const age = clean(item.age);
  const sex = toSex(item.sexCd);
  const specialMark = clean(item.specialMark);

  return {
    desertion_no: desertionNo,
    image_url: imageUrl,
    description: buildDescription({ kind, age, sex, specialMark }),
    kind: kind || null,
    age: age || null,
    sex,
    neuter: toNeuter(item.neuterYn),
    special_mark: specialMark || null,
    shelter_name: shelterName,
    shelter_tel: shelterTel,
    shelter_addr: clean(item.careAddr) || null,
    process_state: clean(item.processState) || null,
    notice_date: toDate(item.noticeSdt),
  };
}

/**
 * 항목 배열 정규화. 필수값 없는 항목은 건너뛰고, 같은 유기번호가 또 나오면 처음 것만 쓴다.
 * @returns {{ rows: object[], skipped: number }}
 */
export function normalizeItems(items) {
  const rows = [];
  const seen = new Set();
  let skipped = 0;
  for (const item of items) {
    const row = normalizeItem(item);
    if (!row || seen.has(row.desertion_no)) {
      skipped += 1;
      continue;
    }
    seen.add(row.desertion_no);
    rows.push(row);
  }
  return { rows, skipped };
}

function buildUrl(apiKey, pageNo, numOfRows) {
  const params = new URLSearchParams({
    _type: 'json',
    pageNo: String(pageNo),
    numOfRows: String(numOfRows),
    state: 'protect',
  });
  // Decoding 키를 URLSearchParams 가 인코딩하게 둔다 (WU-01 확인 방식). 직접 문자열로 붙이지 않는다.
  params.set('serviceKey', apiKey);
  return `${ENDPOINT}?${params}`;
}

async function fetchPage({ apiKey, pageNo, numOfRows, fetchImpl }) {
  let res;
  try {
    res = await fetchImpl(buildUrl(apiKey, pageNo, numOfRows), {
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch (err) {
    // 오류 객체에 요청 URL(키 포함)이 섞일 수 있으므로 이름·코드만 남긴다 (S10)
    throw new PublicApiError(
      `공공 API 네트워크 오류 (${err?.name ?? 'Error'}${err?.cause?.code ? ` / ${err.cause.code}` : ''})`
    );
  }
  const text = await res.text();
  return parseResponse(text, res.status);
}

/**
 * 보호중 동물을 최근 공고순으로 최대 maxRows 건 가져온다 (원본 항목 배열).
 * @param {{ apiKey: string, maxRows?: number, fetchImpl?: typeof fetch }} options
 */
export async function fetchProtectedAnimals({ apiKey, maxRows = 300, fetchImpl = fetch }) {
  if (!apiKey) throw new PublicApiError('공공 API 키가 설정되지 않았습니다.');
  const pageSize = Math.min(maxRows, MAX_PAGE_SIZE);
  const all = [];
  for (let pageNo = 1; pageNo <= MAX_PAGES && all.length < maxRows; pageNo += 1) {
    const { items, totalCount } = await fetchPage({ apiKey, pageNo, numOfRows: pageSize, fetchImpl });
    all.push(...items);
    if (items.length < pageSize || all.length >= totalCount) break;
  }
  return all.slice(0, maxRows);
}
