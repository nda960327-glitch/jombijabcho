/* 노씨 남매 프로젝트 — 앱으로 설치 (PWA)
   · sw.js 등록 — 홈 화면 앱 + 인터넷이 잠깐 끊겨도 열림. 새 버전이 들어오면 화면을 떠날 때 조용히 새로고침
   · 📲 앱 설치 — 크롬·엣지(·삼성 인터넷)는 설치 창을 바로, 아이폰·카카오톡·다른 앱 안 브라우저는 기기에 맞는 안내
   · 앱으로 열었을 때 안드로이드 '뒤로'가 앱을 끄지 않고 열린 창부터 닫게
   app.js(MI) 다음, together.js 앞에 읽는다. 오늘 화면 카드는 together.js 가 MI.app.card() 로 넣는다 */
(() => {
  const W = window.MI, $ = id => document.getElementById(id);
  const ua = navigator.userAgent;
  const IOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const AND = /Android/i.test(ua);
  const KAKAO = /KAKAOTALK/i.test(ua);
  const INAPP = KAKAO || /NAVER\(inapp|FBAN|FBAV|Instagram|Line\/|DaumApps|everytimeApp|BAND\/|; wv\)/i.test(ua);
  const SAMSUNG = /SamsungBrowser/i.test(ua);
  const IOS_OTHER = IOS && /CriOS|FxiOS|EdgiOS|Whale/i.test(ua);
  const EDGE = /Edg\//.test(ua), FIREFOX = /Firefox\//.test(ua);
  const MAC_SAFARI = !IOS && /Macintosh/.test(ua) && /Version\/[\d.]+.*Safari/.test(ua) && !/Chrome|Chromium|Edg/.test(ua);
  const PHONE = IOS || AND;
  const standalone = () => ['standalone', 'fullscreen', 'minimal-ui', 'window-controls-overlay'].some(m => matchMedia(`(display-mode: ${m})`).matches) || navigator.standalone === true;
  const X_KEY = 'nd.app.x';   // 오늘 화면의 설치 카드를 닫은 때
  const lsGet = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* 개인 정보 보호 창 */ } };
  let deferred = null;        // 크롬·엣지가 준 설치 창 (beforeinstallprompt)

  document.documentElement.classList.toggle('standalone', standalone());

  /* ---------- 오늘 화면 카드 ---------- */
  function card() {
    if (standalone() || lsGet(X_KEY)) return '';
    return `<div class="app-card"><img src="img/logo.svg?v=${W.ver}" alt="" width="48" height="48">`
      + `<div class="ac-t"><b>📲 ${PHONE ? '폰' : '컴퓨터'}에 앱으로 깔아 두세요</b><small>${PHONE ? '홈 화면' : '바탕화면'} 아이콘으로 바로 열리고, 인터넷이 잠깐 끊겨도 열려요</small></div>`
      + `<button type="button" class="ib dk" data-app="open">설치하기</button><button type="button" class="ac-x" data-app="x" aria-label="설치 안내 닫기" title="닫기 (아래 '📲 앱 설치'로 언제든)">×</button></div>`;
  }

  /* ---------- 기기에 맞는 설치 안내 ---------- */
  const kb = s => `<span class="kb">${s}</span>`;
  function how() {
    if (standalone()) return '<p>지금 앱으로 열려 있어요 🎉 다른 기기에서도 한 번씩 설치해 주세요.</p>';
    if (KAKAO) return `<p>카카오톡 안에서는 설치가 안 돼요. 아래 버튼으로 <b>${IOS ? '사파리' : '크롬'}</b>에서 연 다음, 다시 <b>📲 앱 설치</b>를 눌러 주세요.</p>`
      + '<div class="dacts"><button type="button" class="ib dk" data-app="ext">다른 브라우저로 열기</button><button type="button" class="ib" data-app="copy">주소 복사</button></div>';
    if (INAPP) return `<p>이 앱 안의 브라우저에서는 설치가 안 돼요. 화면 위(또는 아래)의 ${kb('⋮')} ${kb('⋯')} 메뉴에서 <b>다른 브라우저로 열기</b>를 누른 뒤 다시 해 주세요.</p>`
      + '<div class="dacts"><button type="button" class="ib" data-app="copy">주소 복사</button></div>';
    if (deferred) return `<p>아래 <b>지금 설치</b>를 누르면 끝! ${PHONE ? '홈 화면' : '바탕화면·시작 메뉴'}에 <b>노씨 남매</b> 아이콘이 생겨요.</p>`;
    if (IOS) return '<ol class="steps">'
      + (IOS_OTHER ? `<li>주소창 옆 <b>공유</b> 버튼 ${kb('⬆︎')}을 눌러요 <small>(없으면 사파리로 열어서 해요)</small></li>`
                   : `<li>사파리의 <b>공유</b> 버튼 ${kb('⬆︎')}을 눌러요 <small>(안 보이면 ${kb('⋯')}을 먼저)</small></li>`)
      + '<li>목록을 올려 <b>홈 화면에 추가</b></li><li>오른쪽 위 <b>추가</b> — 끝!</li></ol>'
      + '<p class="m">아이폰은 홈 화면 앱이 사파리와 따로 저장해요. 처음 열 때 <b>PIN</b>을 한 번 더 넣고 \'누구\'를 다시 골라 주세요.</p>';
    if (SAMSUNG) return `<ol class="steps"><li>주소창의 <b>설치</b> 아이콘 ${kb('⬇︎')}을 누르거나, 아래 메뉴 ${kb('≡')}를 열어요</li><li><b>현재 페이지 추가 → 홈 화면</b> (또는 <b>앱 설치</b>)</li><li><b>추가</b> — 끝!</li></ol>`;
    if (AND) return `<ol class="steps"><li>오른쪽 위 메뉴 ${kb('⋮')}를 눌러요</li><li><b>앱 설치</b> 또는 <b>홈 화면에 추가</b></li><li><b>설치</b> — 끝!</li></ol><p class="m">메뉴에 없으면 크롬으로 열어서 해 주세요.</p>`;
    if (MAC_SAFARI) return '<ol class="steps"><li>메뉴 막대에서 <b>파일 → Dock에 추가</b></li><li><b>추가</b> — Dock에 노씨 남매 아이콘이 생겨요</li></ol>';
    if (FIREFOX) return '<p>파이어폭스는 앱 설치를 못 해요. <b>크롬</b>이나 <b>엣지</b>로 열면 설치할 수 있어요.</p><div class="dacts"><button type="button" class="ib" data-app="copy">주소 복사</button></div>';
    return `<ol class="steps"><li>주소창 오른쪽 끝의 <b>설치</b> 아이콘 ${kb('⊕')}을 눌러요</li>`
      + `<li>안 보이면 ${EDGE ? `메뉴 ${kb('⋯')} → <b>앱 → 이 사이트를 앱으로 설치</b>` : `메뉴 ${kb('⋮')} → <b>노씨 남매 설치</b> (또는 <b>전송, 저장, 공유 → 페이지를 앱으로 설치</b>)`}</li>`
      + '<li><b>설치</b> — 바탕화면·작업 표시줄에 아이콘이 생겨요</li></ol>';
  }
  function open() {
    $('app-how').innerHTML = how();
    $('app-go').hidden = !deferred || standalone();
    $('dlg-app').hidden = false;
  }
  async function install() {
    if (!deferred) { open(); return; }
    const p = deferred; deferred = null;
    try { await p.prompt(); } catch (e) { /* 이미 쓴 설치 창 */ }
    let out = null; try { out = await p.userChoice; } catch (e) { /* */ }
    if (out && out.outcome === 'accepted') installed();
    else { $('app-go').hidden = true; $('app-how').innerHTML = how(); }
  }
  function installed() {
    lsSet(X_KEY, String(Date.now()));
    $('dlg-app').hidden = true;
    document.querySelectorAll('.app-card').forEach(c => c.remove());
    W.toast(`설치했어요! ${PHONE ? '홈 화면' : '바탕화면'}의 노씨 남매 아이콘으로 열어요 🎉`, W.faceSrc(W.me() || '진혁', 'great'));
  }
  async function copy() {
    const url = location.origin + location.pathname;
    try { await navigator.clipboard.writeText(url); W.toast('주소를 복사했어요 — 다른 브라우저 주소창에 붙여 넣어요'); }
    catch (e) { window.prompt('이 주소를 복사해서 다른 브라우저에서 열어요', url); }
  }

  addEventListener('beforeinstallprompt', e => {
    e.preventDefault(); deferred = e;            // 우리 카드·창에서 띄운다
    if (!$('dlg-app').hidden) open();
  });
  addEventListener('appinstalled', () => { deferred = null; installed(); });
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-app]'); if (!b) return;
    e.preventDefault();
    const k = b.getAttribute('data-app');
    if (k === 'open') { if (deferred && !standalone()) install(); else open(); }
    else if (k === 'go') install();
    else if (k === 'x') { lsSet(X_KEY, String(Date.now())); const c = b.closest('.app-card'); if (c) c.remove(); W.toast('화면 맨 아래 📲 앱 설치에서 언제든 할 수 있어요'); }
    else if (k === 'ext') location.href = 'kakaotalk://web/openExternal?url=' + encodeURIComponent(location.origin + location.pathname);
    else if (k === 'copy') copy();
  });

  /* ---------- 앱 '뒤로' — 열린 창부터 닫기 ---------- */
  // 창(.dlg)이 열리면 기록을 한 칸 넣고, '뒤로'가 그 칸을 빼면서 창을 닫는다. 단추로 닫으면 넣은 칸을 우리가 뺀다
  let held = false;
  const anyOpen = () => !!document.querySelector('.dlg:not([hidden])');
  new MutationObserver(() => {
    if (anyOpen()) { if (!held) { held = true; history.pushState({ ndDlg: 1 }, '', location.href); } }
    else if (held) { held = false; if (history.state && history.state.ndDlg) history.back(); }
  }).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['hidden'] });
  addEventListener('popstate', () => {
    if (!held) return;
    held = false;
    if (anyOpen()) { if (W.closeDlg) W.closeDlg(); else document.querySelectorAll('.dlg').forEach(d => { d.hidden = true; }); }
  });

  /* ---------- 서비스 워커 ---------- */
  const busy = () => anyOpen() || [...document.querySelectorAll('textarea, input[type=text], input:not([type])')].some(x => x.value.trim());
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || /^(localhost|127\.0\.0\.1)$/.test(location.hostname))) {
    addEventListener('load', () => {
      const had = !!navigator.serviceWorker.controller;
      let pending = false, last = Date.now();
      navigator.serviceWorker.register('sw.js').then(reg => {
        // 오래 켜 둔 앱도 새 버전을 받게 — 화면으로 돌아올 때(30분에 한 번) 확인
        document.addEventListener('visibilitychange', () => {
          if (!document.hidden && Date.now() - last > 30 * 60 * 1000) { last = Date.now(); reg.update().catch(() => {}); }
        });
      }).catch(() => { /* 사생활 보호 모드 등 — 앱은 그냥 웹으로 */ });
      navigator.serviceWorker.addEventListener('controllerchange', () => { if (had) pending = true; });
      // 새 버전이 들어왔으면 — 다른 앱으로 넘어갈 때(화면이 안 보일 때) 조용히 새로고침. 쓰는 중이면 다음에
      document.addEventListener('visibilitychange', () => { if (document.hidden && pending && !busy()) location.reload(); });
    });
  }

  W.app = { card, open, standalone };
})();
