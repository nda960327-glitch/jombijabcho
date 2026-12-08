/* 노씨 남매 프로젝트 — 서비스 워커 (앱으로 설치 · 인터넷이 잠깐 끊겨도 열리게)
   · 첫 화면(index.html)은 늘 인터넷 먼저 — 새 버전을 바로 받는다. 4초 안에 안 오거나 끊겼으면 저장해 둔 것
   · ?v= 가 붙은 css·js·그림은 한 번 받으면 저장본(주소가 버전마다 바뀌니까), 안 붙은 그림은 저장본을 먼저 보이고 뒤에서 새로 받기
   · 글꼴(구글 폰트·jsdelivr 의 Pretendard)은 한 번 받으면 저장본
   · /ar(AR 얼굴 필터) 같은 다른 화면은 그 화면 자체는 손대지 않고, 그 안의 같은 사이트 그림만 저장본을 먼저 보인다
   · 저장 서버(script.google.com)와 GET 이 아닌 요청은 손대지 않는다 — 데이터는 늘 인터넷으로
   VER 는 js/app.js 의 APP_VER 과 같이 올린다. 바뀌면 새 워커가 들어오면서 예전 저장본을 지운다 */
const VER = '20261208b';
const SHELL = 'nd-shell-' + VER, RUN = 'nd-run-' + VER, FONT = 'nd-font-v1';
const ROOT = new URL('./', self.registration.scope).pathname;          // 보통 '/'
const DEV = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname); // 미리보기에서는 늘 새로 받기

self.addEventListener('install', e => {
  e.waitUntil((async () => {
    const c = await caches.open(SHELL);
    try {
      const res = await fetch(ROOT, { cache: 'no-cache' });
      if (res.ok) {
        await c.put(ROOT, res.clone());
        // 첫 화면이 부르는 css·js·그림(상대 주소만)을 같이 챙겨 둔다
        const html = await res.text(), urls = new Set();
        for (const m of html.matchAll(/(?:href|src)="([^"#:]+\.(?:css|js|json|svg|png|webp|jpg)(?:\?v=[\w.-]+)?)"/g)) urls.add(m[1]);
        await Promise.all([...urls].map(u => c.add(new URL(u, self.registration.scope).href).catch(() => {})));
      }
    } catch (err) { /* 인터넷이 없으면 다음에 */ }
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const keep = [SHELL, RUN, FONT];
    for (const k of await caches.keys()) if (!keep.includes(k)) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET') return;
  const u = new URL(r.url);
  if (u.origin === location.origin) {
    if (r.mode === 'navigate') {
      if (u.pathname === ROOT || u.pathname === ROOT + 'index.html') e.respondWith(page(r));
      return;
    }
    if (u.pathname.startsWith(ROOT + 'fake/') || u.pathname === ROOT + 'sw.js') return;
    e.respondWith(DEV ? fresh(r) : u.searchParams.has('v') ? kept(r) : swr(r));
    return;
  }
  // 글꼴만 — AR 필터(/ar)가 jsdelivr 에서 받는 MediaPipe 같은 큰 파일은 브라우저에 맡긴다
  if (/^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname) || (u.hostname === 'cdn.jsdelivr.net' && u.pathname.includes('/pretendard'))) e.respondWith(font(r));
});

const wait = ms => new Promise(ok => setTimeout(ok, ms));
async function page(r) {
  const c = await caches.open(SHELL);
  const net = fetch(r.url, { cache: 'no-cache', credentials: 'same-origin' }).then(res => {
    if (res.ok && !res.redirected) c.put(ROOT, res.clone());
    return res;
  });
  const slow = wait(4000).then(() => c.match(ROOT)).then(x => x || net);
  try { return await Promise.race([net, slow]); }
  catch (err) { return (await c.match(ROOT)) || new Response('<meta charset="utf-8"><p style="font:16px sans-serif;padding:2rem">인터넷이 끊겼어요. 연결되면 다시 열어 주세요.</p>', { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } }); }
}
async function put(name, r, res) {
  if (res && (res.ok || res.type === 'opaque')) { const c = await caches.open(name); await c.put(r, res.clone()); }
  return res;
}
// ?v= 붙은 것 — 저장본이 있으면 그것, 없으면 받아서 저장
async function kept(r) {
  const hit = await caches.match(r);
  return hit || put(RUN, r, await fetch(r));
}
// 안 붙은 것 — 저장본 먼저 보이고 뒤에서 새로 받아 바꿔 둔다
async function swr(r) {
  const hit = await caches.match(r);
  const net = fetch(r).then(res => put(RUN, r, res)).catch(() => hit);
  return hit || net;
}
// 미리보기 — 늘 새로, 안 되면 저장본
async function fresh(r) {
  try { return await put(RUN, r, await fetch(r, { cache: 'no-cache' })); }
  catch (err) { return (await caches.match(r)) || Response.error(); }
}
async function font(r) {
  const hit = await caches.match(r);
  if (hit) return hit;
  return put(FONT, r, await fetch(r));
}
