// 카드·스와이프·보호소 화면 로직 (WU-05 목업, WU-07 실제 API 연동)
// 보안 규칙 (TECH 7장 프론트 XSS):
//  - 데이터는 textContent / 속성 대입으로만 출력한다. innerHTML 사용 금지.
//  - imageUrl 은 https: 만 허용 (목업 모드에서만 같은 출처의 로컬 assets 허용).
//  - 전화번호는 숫자와 '-' 만 남겨 tel: 링크를 만든다.
(function () {
  'use strict';

  const CONFIG = window.APP_CONFIG || { USE_MOCK: true, API_BASE: '' };
  const DEFAULT_IMAGE = 'assets/default-animal.svg';
  const SWIPE_THRESHOLD = 100; // px — 이 이상 밀면 결정 (TECH 9장)
  const FLY_MS = 280;
  const PAGE_SIZE = 20; // 한 번에 불러올 장 수
  const PREFETCH_AT = 5; // 남은 카드가 이 이하이면 다음 묶음을 미리 불러옴
  const REQUEST_TIMEOUT_MS = 60000; // 요청 제한시간 60초 (TECH 8.4)
  const WAKE_NOTICE_MS = 3000; // 3초 넘으면 "서버 깨우는 중" 안내

  const el = {
    status: document.getElementById('status'),
    statusMsg: document.getElementById('status-message'),
    statusRetry: document.getElementById('status-retry'),
    deck: document.getElementById('deck'),
    top: document.getElementById('card-top'),
    next: document.getElementById('card-next'),
    actions: document.getElementById('actions'),
    btnSkip: document.getElementById('btn-skip'),
    btnPick: document.getElementById('btn-pick'),
    dialog: document.getElementById('shelter-dialog'),
    shelterName: document.getElementById('shelter-name'),
    shelterTel: document.getElementById('shelter-tel'),
    shelterTelNone: document.getElementById('shelter-tel-none'),
    shelterAddr: document.getElementById('shelter-addr'),
    shelterClose: document.getElementById('shelter-close'),
  };

  const state = {
    animals: [],
    index: 0,
    nextOffset: 0,
    busy: false, // 카드가 날아가는 중이거나 모달이 열려 있음
    loadingMore: false, // 다음 묶음 불러오는 중
    moreError: false, // 다음 묶음 불러오기 실패 (다시 시도 대기)
    gen: 0, // 처음부터 다시 불러올 때마다 증가 — 늦게 온 이전 응답 무시
  };

  // ---------- 데이터 ----------

  function toText(v) {
    return typeof v === 'string' ? v : (v == null ? '' : String(v));
  }

  // 응답 형식(TECH 6.2)을 검증하고 필요한 값만 꺼낸다.
  function normalizePage(json) {
    if (!json || !Array.isArray(json.items)) throw new Error('잘못된 응답 형식');
    const items = json.items
      .filter((it) => it && typeof it === 'object')
      .map((it) => {
        const s = it.shelter && typeof it.shelter === 'object' ? it.shelter : {};
        return {
          id: toText(it.id),
          imageUrl: toText(it.imageUrl),
          description: toText(it.description),
          shelter: { name: toText(s.name), tel: toText(s.tel), addr: toText(s.addr) },
        };
      });
    const n = json.nextOffset;
    return { items, nextOffset: Number.isInteger(n) && n >= 0 ? n : null };
  }

  async function fetchPage(offset) {
    if (CONFIG.USE_MOCK) {
      // 목업은 한 묶음뿐 (nextOffset: null)
      const res = await fetch('mock/animals.json', { cache: 'no-store' });
      if (!res.ok) throw new Error('목업 데이터를 읽지 못함');
      return normalizePage(await res.json());
    }
    // 실제 API (TECH 6.2). 잠든 무료 서버를 고려해 제한시간 60초 (TECH 8.4)
    const base = String(CONFIG.API_BASE || '').replace(/\/+$/, '');
    const url = base + '/api/animals?limit=' + PAGE_SIZE + '&offset=' + offset;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
    try {
      const res = await fetch(url, {
        signal: controller.signal,
        headers: { Accept: 'application/json' },
        credentials: 'omit',
        cache: 'no-store',
      });
      if (!res.ok) throw new Error('서버 응답 ' + res.status);
      return normalizePage(await res.json());
    } catch (err) {
      if (err && err.name === 'AbortError') throw new Error('요청 제한시간 초과');
      throw err;
    } finally {
      clearTimeout(timer);
    }
  }

  // 3초가 넘게 걸리면 "서버 깨우는 중" 안내로 바꾼다. 반환 함수로 취소.
  function wakeNotice() {
    const t = setTimeout(() => {
      showStatus('산타가 썰매를 준비 중이에요 🛷 잠든 서버를 깨우는 중이라 1분 정도 걸릴 수 있어요.', false);
    }, WAKE_NOTICE_MS);
    return () => clearTimeout(t);
  }

  // 남은 카드가 적으면 다음 묶음을 미리 불러온다 (TECH 9장: 5장 이하 → 다음 20장)
  function maybePrefetch() {
    const remaining = state.animals.length - state.index;
    if (remaining <= PREFETCH_AT && state.nextOffset !== null && !state.loadingMore && !state.moreError) {
      loadMore();
    }
  }

  async function loadMore() {
    if (state.loadingMore || state.nextOffset === null) return;
    const gen = state.gen;
    state.loadingMore = true;
    state.moreError = false;
    let cancelWake = null;
    if (waitingForMore()) {
      showStatus('다음 친구들을 불러오는 중이에요…', false);
      cancelWake = wakeNotice();
    }
    try {
      const page = await fetchPage(state.nextOffset);
      if (gen !== state.gen) return; // 그 사이 처음부터 다시 시작함
      const seen = new Set(state.animals.map((a) => a.id));
      page.items.forEach((a) => {
        if (!seen.has(a.id)) { seen.add(a.id); state.animals.push(a); }
      });
      state.nextOffset = page.nextOffset;
    } catch (err) {
      if (gen !== state.gen) return;
      console.warn('다음 묶음 불러오기 실패:', err && err.message);
      state.moreError = true;
    } finally {
      if (cancelWake) cancelWake();
      if (gen === state.gen) state.loadingMore = false;
    }
    if (gen !== state.gen) return;
    afterMoreLoaded();
  }

  // 카드를 다 넘겨서 다음 묶음을 기다리는 중인가
  function waitingForMore() {
    return !state.busy && !el.dialog.open && !state.animals[state.index];
  }

  function afterMoreLoaded() {
    if (state.busy || el.dialog.open) return; // 동작이 끝나면 render() 가 다시 그림
    // 상태 화면(기다리는 중·오류)을 보고 있었거나 카드가 없으면 다시 그린다
    if (el.deck.hidden || !state.animals[state.index]) { render(); return; }
    // 보고 있는 카드는 건드리지 않고, 비어 있던 뒤 카드만 채운다 (드래그 중이어도 안전)
    if (el.next.hidden) fillCard(el.next, state.animals[state.index + 1]);
    maybePrefetch();
  }

  // ---------- 안전한 출력 ----------

  function safeImageUrl(raw) {
    if (!raw) return DEFAULT_IMAGE;
    let url;
    try {
      url = new URL(raw, window.location.href);
    } catch (_) {
      return DEFAULT_IMAGE;
    }
    if (url.protocol === 'https:') return url.href;
    // 목업 모드에서만 같은 출처의 로컬 이미지 허용 (front/assets)
    if (CONFIG.USE_MOCK && url.origin === window.location.origin) return url.href;
    return DEFAULT_IMAGE;
  }

  // 숫자와 '-' 만 남긴다. 숫자가 7자리 미만이면 전화번호로 보지 않는다.
  function safeTel(raw) {
    const cleaned = toText(raw).replace(/[^0-9-]/g, '');
    const digits = cleaned.replace(/-/g, '');
    return digits.length >= 7 ? cleaned : '';
  }

  function setImage(img, rawUrl, description) {
    img.onerror = function () {
      img.onerror = null; // 기본 이미지도 실패하면 반복하지 않음
      img.src = DEFAULT_IMAGE;
    };
    img.src = safeImageUrl(rawUrl);
    img.alt = description ? '보호 중인 동물 사진: ' + description : '보호 중인 동물 사진';
  }

  function fillCard(card, animal) {
    const img = card.querySelector('.card-image');
    const desc = card.querySelector('.card-desc');
    if (!animal) {
      card.hidden = true;
      img.removeAttribute('src');
      img.alt = '';
      desc.textContent = '';
      return;
    }
    card.hidden = false;
    setImage(img, animal.imageUrl, animal.description);
    desc.textContent = animal.description || '설명이 없어요';
  }

  // ---------- 화면 상태 ----------

  function showStatus(message, withRetry) {
    el.statusMsg.textContent = message;
    el.statusRetry.hidden = !withRetry;
    el.status.hidden = false;
    el.deck.hidden = true;
    el.actions.hidden = true;
  }

  function showDeck() {
    el.status.hidden = true;
    el.deck.hidden = false;
    el.actions.hidden = false;
  }

  function setButtonsDisabled(disabled) {
    el.btnSkip.disabled = disabled;
    el.btnPick.disabled = disabled;
  }

  function render() {
    const current = state.animals[state.index];
    if (!current) {
      if (state.moreError) {
        showStatus('다음 친구들을 불러오지 못했어요. 연결을 확인하고 다시 시도해 주세요.', true);
      } else if (state.loadingMore) {
        showStatus('다음 친구들을 불러오는 중이에요…', false);
      } else if (state.nextOffset !== null && state.animals.length > 0) {
        loadMore(); // 아직 안 불러온 묶음이 있음
      } else if (state.animals.length === 0) {
        showStatus('지금은 소개할 친구가 없어요. 잠시 후 다시 와 주세요.', false);
      } else {
        showStatus('오늘 소개할 친구를 모두 만났어요 🐾', false);
      }
      return;
    }
    showDeck();
    resetTopCard();
    fillCard(el.top, current);
    fillCard(el.next, state.animals[state.index + 1]);
    setButtonsDisabled(false);
    maybePrefetch();
  }

  // ---------- 카드 움직임 ----------

  function setBadges(dx) {
    const p = Math.min(Math.abs(dx) / SWIPE_THRESHOLD, 1);
    el.top.style.setProperty('--skip-opacity', dx < 0 ? p : 0);
    el.top.style.setProperty('--pick-opacity', dx > 0 ? p : 0);
    el.next.style.setProperty('--next-scale', 0.95 + 0.05 * p);
  }

  function moveTopCard(dx) {
    el.top.style.transform = 'translateX(' + dx + 'px) rotate(' + dx / 15 + 'deg)';
    setBadges(dx);
  }

  function resetTopCard() {
    el.top.classList.remove('is-animating');
    el.top.style.transform = '';
    setBadges(0);
    void el.top.offsetWidth; // 리플로우: 다음 전환이 처음부터 시작되도록
  }

  function snapBack() {
    el.top.classList.add('is-animating');
    el.top.style.transform = '';
    setBadges(0);
    setTimeout(() => el.top.classList.remove('is-animating'), FLY_MS);
  }

  function flyOut(direction, done) {
    el.top.classList.add('is-animating');
    const x = direction * (window.innerWidth + el.top.offsetWidth);
    el.top.style.transform = 'translateX(' + x + 'px) rotate(' + direction * 30 + 'deg)';
    setBadges(direction * SWIPE_THRESHOLD);
    setTimeout(done, FLY_MS);
  }

  // ---------- 동작: 넘기기 / 선택 ----------

  function skip() {
    if (state.busy || !state.animals[state.index]) return;
    state.busy = true;
    setButtonsDisabled(true);
    flyOut(-1, () => {
      state.index += 1;
      state.busy = false;
      render();
    });
  }

  function pick() {
    if (state.busy || !state.animals[state.index]) return;
    state.busy = true;
    setButtonsDisabled(true);
    const animal = state.animals[state.index];
    flyOut(1, () => openShelter(animal));
  }

  function openShelter(animal) {
    const s = animal.shelter;
    el.shelterName.textContent = s.name || '보호소 이름 정보가 없어요';
    el.shelterAddr.textContent = s.addr || '주소 정보가 없어요';
    const tel = safeTel(s.tel);
    if (tel) {
      el.shelterTel.href = 'tel:' + tel;
      el.shelterTel.textContent = tel;
      el.shelterTel.hidden = false;
      el.shelterTelNone.hidden = true;
    } else {
      el.shelterTel.removeAttribute('href');
      el.shelterTel.textContent = '';
      el.shelterTel.hidden = true;
      el.shelterTelNone.hidden = false;
    }
    el.dialog.showModal();
    el.shelterClose.focus();
  }

  // 모달이 닫히면(버튼·Esc 모두) 다음 카드로
  el.dialog.addEventListener('close', () => {
    state.index += 1;
    state.busy = false;
    render();
    if (!el.deck.hidden) el.top.focus();
  });
  el.shelterClose.addEventListener('click', () => el.dialog.close());

  el.btnSkip.addEventListener('click', skip);
  el.btnPick.addEventListener('click', pick);

  // 키보드 ← / →
  document.addEventListener('keydown', (e) => {
    if (el.dialog.open || el.deck.hidden) return;
    if (e.key === 'ArrowLeft') { e.preventDefault(); skip(); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); pick(); }
  });

  // ---------- 스와이프 (Pointer Events: 터치·마우스 공통) ----------

  const drag = { active: false, id: null, startX: 0, startY: 0, dx: 0 };

  el.top.addEventListener('pointerdown', (e) => {
    if (state.busy) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    drag.active = true;
    drag.id = e.pointerId;
    drag.startX = e.clientX;
    drag.startY = e.clientY;
    drag.dx = 0;
    el.top.classList.remove('is-animating');
    try {
      el.top.setPointerCapture(e.pointerId); // 카드 밖으로 나가도 계속 추적
    } catch (_) {
      // 이미 끝난 포인터 등 — 캡처 없이도 드래그는 동작한다
    }
  });

  el.top.addEventListener('pointermove', (e) => {
    if (!drag.active || e.pointerId !== drag.id) return;
    drag.dx = e.clientX - drag.startX;
    moveTopCard(drag.dx);
  });

  function endDrag(e) {
    if (!drag.active || e.pointerId !== drag.id) return;
    drag.active = false;
    const dx = drag.dx;
    if (dx <= -SWIPE_THRESHOLD) skip();
    else if (dx >= SWIPE_THRESHOLD) pick();
    else snapBack();
  }
  el.top.addEventListener('pointerup', endDrag);
  el.top.addEventListener('pointercancel', (e) => {
    if (!drag.active || e.pointerId !== drag.id) return;
    drag.active = false;
    snapBack();
  });

  // ---------- 시작 ----------

  async function start() {
    const gen = ++state.gen;
    state.loadingMore = false;
    state.moreError = false;
    showStatus('친구들을 불러오는 중이에요…', false);
    const cancelWake = wakeNotice();
    try {
      const page = await fetchPage(0);
      if (gen !== state.gen) return;
      state.animals = page.items;
      state.nextOffset = page.nextOffset;
      state.index = 0;
      cancelWake();
      render();
    } catch (err) {
      cancelWake();
      if (gen !== state.gen) return;
      console.warn('불러오기 실패:', err && err.message);
      showStatus('친구들 정보를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.', true);
    }
  }

  // 다시 시도: 첫 묶음부터 실패했으면 처음부터, 다음 묶음에서 실패했으면 이어서
  el.statusRetry.addEventListener('click', () => {
    if (state.animals.length > 0 && state.moreError) {
      state.moreError = false;
      loadMore();
    } else {
      start();
    }
  });
  start();
})();
