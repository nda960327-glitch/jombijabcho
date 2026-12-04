/* 노씨 남매 프로젝트 — together.js
   🏠 오늘 · 🔥 다짐 · 💰 돈 프로젝트 · ✍️ 명언 탭과, 어디서나 쓰는 💬 댓글 · ❤️ 하트 · 💌 응원 · 📣 새 소식.
   데이터는 MI.db(js/app.js) — state.sib_0… 에 담겨 시트로 같이 동기화되고, 둘이 동시에 고쳐도 기록(id)마다 합쳐진다.
   기록 종류(t):
     pl 다짐       {who, icon, title, freq:'d'|'wd'|'w1'…'w6', why, arch}
     ck 체크       {id:'ck|다짐id|날짜|누구', p, d, w, v:1|0}
     rv 한 주 돌아보기 {id:'rv|월요일|누구', d, w, good, bad, next}
     mo 우리의 한 문장 {id:'motto', text}
     gl 우리 돈 목표   {id:'goal', title, amount, due}
     pj 돈 프로젝트  {name, icon, status:'idea'|'doing'|'pause'|'done', who, goal, due, desc, next}
     mn 돈 기록     {p(프로젝트 id), d, w, amt(+수입 −지출), memo}
     qt 명언       {text, src, note}
     cm 댓글       {ref(무엇에 단 댓글인지 — 다른 기록 id·플래너 항목 id, 'u:진혁' 은 진혁에게 보내는 응원), text}
     rx 하트       {id:'rx|ref|누구', ref, w, e:'❤️'|''}
   모든 기록: c 만든 때 · a 만든 사람 · u 고친 때 · b 고친 사람 (app.js 가 채움).
   클릭은 data-t* 속성만 쓴다 — planner.js 가 #ops 전체에서 data-a·data-id·data-st 등을 잡기 때문. data-v(탭 이동)는 일부러 쓴다. */
(function () {
  'use strict';
  const W = window.MI, E = W.esc, db = W.db, J = W.josa, $ = id => document.getElementById(id);
  const SIBS = W.SIBS, BOTH = W.BOTH;
  const SEEN_KEY = 'myhome.seen';

  /* ---------- 잔손 ---------- */
  const p2 = n => (n < 10 ? '0' : '') + n;
  const ymd = d => d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate());
  const pd = s => new Date(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10));
  const addD = (s, n) => { const d = pd(s); d.setDate(d.getDate() + n); return ymd(d); };
  const monOf = s => { const d = pd(s); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return ymd(d); };
  const dayDiff = (a, b) => Math.round((pd(b) - pd(a)) / 86400000);
  const WD = ['일', '월', '화', '수', '목', '금', '토'], KO = ['월', '화', '수', '목', '금', '토', '일'];
  const lab = s => { const d = pd(s); return (d.getMonth() + 1) + '/' + d.getDate() + ' (' + WD[d.getDay()] + ')'; };
  const today = () => W.today();
  const me = () => W.me();
  const sib = n => W.sib(n);
  // 사람별 색: c 채움 · ci 글자(흰 바탕에서 읽히게) · s 옅은 바탕. '같이'는 둘의 털색(갈색)
  const colorOf = n => { const s = sib(n); return s ? s.color : n === BOTH ? '#8b5a3c' : '#a89c92'; };
  const inkOf = n => { const s = sib(n); return s ? s.ink : n === BOTH ? '#7a4a2c' : '#8b7f76'; };
  const softOf = n => { const s = sib(n); return s ? s.soft : n === BOTH ? '#f4e8dc' : '#f3ede6'; };
  const cv = n => `--c:${colorOf(n)};--ci:${inkOf(n)};--s:${softOf(n)}`;
  const charOf = n => { const s = sib(n); return s ? s.char : n === BOTH ? '노씨 남매' : ''; };
  const tsDay = t => ymd(new Date(t));
  /** 캐릭터 얼굴 그림 — mood: base·happy·great·idea·plan·cool·money·moved·oops·angry·sad */
  function face(w, mood, cls) {
    return `<img class="fc${cls ? ' ' + cls : ''}" src="${W.faceSrc(w, mood)}" alt="${E(charOf(w))}" loading="lazy" decoding="async">`;
  }
  /** 동그란 얼굴 — 작은 '같이'는 글자로(얼굴 둘이 너무 작아져서) */
  function av(w, size, mood) {
    const s = sib(w), cls = 'av' + (size ? ' ' + size : '');
    if (s) return `<i class="${cls} pic" style="--c:${s.color}" title="${s.name} · ${s.char}"><img src="${W.faceSrc(w, mood || 'base')}" alt="" loading="lazy" decoding="async"></i>`;
    if (w === BOTH) return size === 'm' || size === 'l' ? `<i class="${cls} pic both" title="같이"><img src="img/chars/both.webp" alt="" loading="lazy" decoding="async"></i>` : `<i class="${cls} both" title="같이">같</i>`;
    return '';
  }
  /** 캐릭터 말풍선 — 진혁(노돌콩)은 실행파, 도아(노돈이)는 전략가 (캐릭터 시트 성격). 키는 그림 파일 이름 */
  const LINES = {
    don: { base: '오늘도 일단 GO! 🔥', happy: '좋았어, 이대로 쭉!', great: '대박! 오늘 다 끝냈다 🎉', money: '돈 발견! 오늘 벌었다 💰', moved: '누나 응원 받았다… 감동 🥹', oops: '헉, 밀린 일! 지금 바로 GO!', idea: '아이디어 폭격 준비 완료 💡', sad: '아직 0개… 딱 하나만 하자!' },
    ra: { base: '계획대로 가 보자 📋', happy: '음, 아주 좋아 ☺️', great: '완벽해! 오늘도 해냈다 💕', money: '돈 냄새가 나는데? 💸', moved: '동생 응원에 힘난다 🥹', oops: '밀린 일… 정리부터 하자 😤', idea: '큰 그림부터 그려 볼까? 🤔', sad: '오늘은 좀 아쉽네… 내일은 꼭!' }
  };
  /** 크게 터지는 축하 — 오늘 다짐을 다 했을 때 */
  function celebrate(w, text) {
    const el = document.createElement('div'); el.className = 'cele';
    el.innerHTML = `<img src="${W.faceSrc(w, 'great')}" alt=""><b>${E(text)}</b>`;
    document.body.appendChild(el);
    setTimeout(() => el.classList.add('out'), 1800); setTimeout(() => el.remove(), 2300);
  }
  let nextToast = null;   // 저장 창이 닫힐 때 띄울 알림 [글, 얼굴]
  function ago(t) {
    const d = (Date.now() - t) / 1000;
    if (d < 60) return '방금';
    if (d < 3600) return Math.floor(d / 60) + '분 전';
    if (d < 86400) return Math.floor(d / 3600) + '시간 전';
    if (tsDay(t) === addD(today(), -1)) return '어제';
    if (d < 86400 * 7) return Math.ceil(d / 86400) + '일 전';
    const x = new Date(t); return (x.getMonth() + 1) + '/' + x.getDate();
  }
  const won = n => (n < 0 ? '−' : '') + Math.abs(Math.round(n)).toLocaleString('ko-KR') + '원';
  function wonS(n) {
    const a = Math.abs(n), sg = n < 0 ? '−' : '';
    if (a >= 1e8) return sg + (+(a / 1e8).toFixed(a >= 1e9 ? 0 : 1)) + '억';
    if (a >= 1e4) { const v = a / 1e4; return sg + (v < 100 ? String(+v.toFixed(1)) : Math.round(v).toLocaleString('ko-KR')) + '만'; }
    return sg + a.toLocaleString('ko-KR');
  }
  /** '5만', '1.5억', '3만5천', '12,000' → 숫자 */
  function parseWon(v) {
    const s = String(v || '').replace(/[,\s원]/g, '');
    if (!s) return NaN;
    if (/^\d+(\.\d+)?$/.test(s)) return Math.round(+s);
    const U = { '억': 1e8, '만': 1e4, '천': 1e3 }, re = /(\d+(?:\.\d+)?)(억|만|천)/g;
    let tot = 0, m; while ((m = re.exec(s))) tot += +m[1] * U[m[2]];
    const rest = s.replace(re, '');
    if (rest && !/^\d+$/.test(rest)) return NaN;
    return tot || rest ? Math.round(tot + (rest ? +rest : 0)) : NaN;
  }
  const nl = t => E(t).replace(/\n/g, '<br>');
  function dday(d) { const n = dayDiff(today(), d); return n === 0 ? 'D-DAY' : n > 0 ? 'D-' + n : 'D+' + (-n); }
  function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function needMe() { if (me()) return false; W.toast('먼저 누구인지 골라 주세요 🙂'); W.askMe(); return true; }
  const byC = (a, b) => (a.c || 0) - (b.c || 0);
  function seen(v) { try { if (v === undefined) return Number(localStorage.getItem(SEEN_KEY)) || 0; localStorage.setItem(SEEN_KEY, String(v)); } catch (e) {} return v; }
  if (!seen()) seen(Date.now());

  const ICON_PL = ['💪', '🏃', '🧘', '📚', '✍️', '💧', '🛌', '🌅', '🥗', '🚭', '📵', '🙏', '🧹', '💰', '🎯', '🎸'];
  const ICON_PJ = ['💡', '🛍️', '📦', '🏠', '☕', '🎨', '📱', '💻', '🎬', '📚', '🚗', '🌱', '🎁', '🐶', '🍰', '📈'];
  const FREQ = { d: '매일', wd: '평일', w1: '주 1회', w2: '주 2회', w3: '주 3회', w4: '주 4회', w5: '주 5회', w6: '주 6회' };
  const PJS = { idea: ['💡', '아이디어'], doing: ['🏃', '진행 중'], pause: ['⏸️', '잠깐 멈춤'], done: ['🏁', '끝'] };
  const KIND = { event: '일정', task: '할 일', memo: '메모', wmemo: '주간 메모' };
  const PROVERBS = [
    '백지장도 맞들면 낫다', '천 리 길도 한 걸음부터', '티끌 모아 태산', '시작이 반이다', '구슬이 서 말이라도 꿰어야 보배',
    '낙숫물이 댓돌을 뚫는다', '뜻이 있는 곳에 길이 있다', '하늘은 스스로 돕는 자를 돕는다', '고생 끝에 낙이 온다',
    '우물을 파도 한 우물을 파라', '피는 물보다 진하다', '열 번 찍어 안 넘어가는 나무 없다'
  ];

  /* ---------- 색인 (댓글·하트) — 기록이 바뀔 때만 다시 ---------- */
  let IX = null, IXv = -1;
  function ix() {
    if (IX && IXv === db.ver) return IX;
    const cm = {}, rx = {};
    db.all('cm').forEach(c => { (cm[c.ref] = cm[c.ref] || []).push(c); });
    Object.keys(cm).forEach(k => cm[k].sort(byC));
    db.all('rx').forEach(r => { if (r.e) (rx[r.ref] = rx[r.ref] || []).push(r); });
    IX = { cm, rx }; IXv = db.ver; return IX;
  }
  const comments = ref => ix().cm[ref] || [];
  const hearts = ref => ix().rx[ref] || [];
  function cc(ref) { const n = comments(ref).length; return n ? `<i class="cc" title="댓글 ${n}개">💬${n}</i>` : ''; }

  /* ---------- 💬 댓글 ---------- */
  function cmHtml(c) {
    const mine = c.a === me();
    return `<div class="cm${mine ? ' mine' : ''}" style="${cv(c.a)}">${av(c.a, 'm', 'happy')}<div class="cm-b"><div class="cm-m"><b>${E(c.a)}</b><span>${ago(c.c)}</span>${mine ? `<button type="button" class="lk" data-tcm-del="${E(c.id)}">지우기</button>` : ''}</div><div class="cm-t">${nl(c.text)}</div>${heart(c.id, 1)}</div></div>`;
  }
  function threadHtml(ref) {
    const cs = comments(ref), m = me();
    return `<div class="thr" data-tthr="${E(ref)}"><div class="thr-h">💬 댓글 <b>${cs.length || ''}</b></div>
      ${cs.map(cmHtml).join('') || '<p class="thr-0">첫 댓글을 남겨 보세요 ✨</p>'}
      <div class="thr-in">${m ? av(m, 'm') : '<i class="av m q">?</i>'}<textarea class="thr-tx" rows="1" maxlength="1000" placeholder="${m ? '댓글 달기…' : '먼저 누구인지 골라 주세요'}" aria-label="댓글"></textarea><button type="button" class="ib dk" data-tcm-send>등록</button></div></div>`;
  }
  function rethreads() {
    document.querySelectorAll('[data-tthr]').forEach(el => { el.outerHTML = threadHtml(el.getAttribute('data-tthr')); });
  }
  function sendComment(thr) {
    if (!thr || needMe()) return;
    const ta = thr.querySelector('.thr-tx'), text = ta.value.trim();
    if (!text) { ta.focus(); return; }
    db.put({ id: db.uid('cm'), t: 'cm', ref: thr.getAttribute('data-tthr'), text: text.slice(0, 1000) });
    rethreads(); viewRedraw();
  }
  /* ---------- ❤️ 하트 ---------- */
  function heart(ref, small) {
    const rs = hearts(ref), mine = rs.some(r => r.w === me());
    return `<button type="button" class="hrt${mine ? ' on' : ''}${small ? ' sm' : ''}" data-thrt="${E(ref)}" title="${mine ? '하트 빼기' : '하트'}">${mine ? '❤️' : '🤍'}${rs.length ? `<span>${rs.map(r => av(r.w, 'xs')).join('')}</span>` : ''}</button>`;
  }
  function toggleHeart(btn, x, y) {
    if (needMe()) return;
    const ref = btn.getAttribute('data-thrt'), id = 'rx|' + ref + '|' + me(), r = db.get(id), on = !(r && r.e);
    db.put({ id, t: 'rx', ref, w: me(), e: on ? '❤️' : '' });
    if (on) burst(x, y, ['❤️', '💖', '💕', '💗']);
    document.querySelectorAll('[data-thrt="' + CSS.escape(ref) + '"]').forEach(el => { el.outerHTML = heart(ref, el.classList.contains('sm')); });
    viewRedraw();
  }
  /* ---------- 🎉 터지는 그림 ---------- */
  function burst(x, y, set) {
    set = set || ['🎉', '✨', '💖', '⭐', '🔥', '👏'];
    if (!x && !y) { x = innerWidth / 2; y = innerHeight / 2; }
    const n = 14, box = document.createElement('div');
    box.className = 'burst'; box.style.left = x + 'px'; box.style.top = y + 'px';
    for (let i = 0; i < n; i++) {
      const s = document.createElement('i'); s.textContent = set[i % set.length];
      const a = Math.PI * 2 * i / n + Math.random() * .5, r = 55 + Math.random() * 75;
      s.style.setProperty('--dx', (Math.cos(a) * r).toFixed(0) + 'px');
      s.style.setProperty('--dy', (Math.sin(a) * r - 35).toFixed(0) + 'px');
      s.style.animationDelay = Math.round(Math.random() * 70) + 'ms';
      box.appendChild(s);
    }
    document.body.appendChild(box); setTimeout(() => box.remove(), 1200);
  }

  /* ---------- 다짐 셈 ---------- */
  const isCk = (pid, d, w) => { const r = db.get('ck|' + pid + '|' + d + '|' + w); return !!(r && r.v); };
  const dueDay = (pl, d) => { if (pl.freq !== 'wd') return true; const k = pd(d).getDay(); return k !== 0 && k !== 6; };
  const weekly = pl => /^w\d$/.test(pl.freq) ? +pl.freq[1] : 0;
  const pledgesOf = (w, exact) => db.all('pl').filter(p => !p.arch && (exact ? p.who === w : (p.who === w || p.who === BOTH))).sort(byC);
  const ckWeek = (pl, mon, w) => { let c = 0; for (let i = 0; i < 7; i++) if (isCk(pl.id, addD(mon, i), w)) c++; return c; };
  /** 연속 — 매일·평일은 날, 주 N회는 주. 오늘(이번 주)이 아직이면 어제(지난주)부터 센다 */
  function streak(pl, w) {
    const t = today(), n = weekly(pl);
    if (n) {
      let mon = monOf(t), k = 0;
      if (ckWeek(pl, mon, w) >= n) k++;
      mon = addD(mon, -7);
      while (k < 520 && ckWeek(pl, mon, w) >= n) { k++; mon = addD(mon, -7); }
      return { n: k, u: '주' };
    }
    let d = t, k = 0;
    if (!isCk(pl.id, d, w)) d = addD(d, -1);
    for (let i = 0; i < 3650; i++) {
      if (!dueDay(pl, d)) { d = addD(d, -1); continue; }
      if (!isCk(pl.id, d, w)) break;
      k++; d = addD(d, -1);
    }
    return { n: k, u: '일' };
  }
  /** 최근 28일 달성률(%) — 다짐을 만든 날부터 */
  function rate(pl, w) {
    const t = today(), start = tsDay(pl.c || Date.now()), n = weekly(pl);
    let due = 0, done = 0, days = 0;
    for (let i = 0; i < 28; i++) {
      const d = addD(t, -i); if (d < start) break;
      days++; if (isCk(pl.id, d, w)) done++;
      if (!n && dueDay(pl, d)) due++;
    }
    if (n) due = Math.max(1, Math.round(days / 7 * n));
    return due ? Math.min(100, Math.round(done / due * 100)) : 0;
  }
  function stTxt(st) { return st.n ? `🔥 ${st.n}${st.u}째` : '🌱 시작!'; }

  /* ---------- 오늘 할 일 (플래너 항목에서 — 반복 일정도 오늘에 걸리면) ---------- */
  function occursOn(r, d) {
    if (!r.repeat) return r.day === d;
    if (r.day > d || (r.until && r.until < d) || (r.skips || []).indexOf(d) >= 0) return false;
    if (r.repeat === 'weekly') return dayDiff(r.day, d) % 7 === 0;
    if (r.repeat === 'monthly') return pd(r.day).getDate() === pd(d).getDate();
    return false;
  }
  const mineOrBoth = (r, w) => r.who === w || r.who === BOTH;
  function todayOf(w) {
    const t = today();
    return W.opsAll().filter(r => (r.kind === 'task' || r.kind === 'event') && mineOrBoth(r, w) && occursOn(r, t))
      .sort((a, b) => (a.kind === b.kind ? 0 : a.kind === 'event' ? -1 : 1) || (a.start || '').localeCompare(b.start || '') || a.created - b.created);
  }
  const lateOf = w => W.opsAll().filter(r => r.kind === 'task' && r.status !== 'done' && !r.repeat && r.day < today() && mineOrBoth(r, w));

  /* ---------- 우리 점수판 (이번 주) ---------- */
  function score(w, mon) {
    const sun = addD(mon, 6), inW = d => d >= mon && d <= sun, tIn = t => t && inW(tsDay(t));
    const done = W.opsAll().filter(r => r.kind === 'task' && r.status === 'done' && mineOrBoth(r, w) && tIn(r.doneAt)).length;
    const cks = db.all('ck').filter(r => r.v && r.w === w && inW(r.d)).length;
    const talk = db.all('cm').filter(r => r.a === w && tIn(r.c)).length;
    const qts = db.all('qt').filter(r => r.a === w && tIn(r.c)).length;
    const mny = db.all('mn').filter(r => r.a === w && tIn(r.c)).length;
    return { done, cks, talk, qts, mny, total: done * 2 + cks * 2 + talk + qts * 2 + mny };
  }

  /* ---------- 📣 새 소식 ---------- */
  let EVc = null, EVv = -1;
  function refInfo(ref) {
    if (/^u:/.test(ref)) { const n = ref.slice(2); return { ico: '💌', title: n + '에게 응원', go: ['pledge'] }; }
    const r = db.get(ref);
    if (r) {
      if (r.t === 'qt') return { ico: '✍️', title: '명언 “' + r.text.slice(0, 24) + (r.text.length > 24 ? '…' : '') + '”', go: ['quote'], q: r.id };
      if (r.t === 'pj') return { ico: r.icon || '💡', title: r.name, go: ['money'], pj: r.id };
      if (r.t === 'pl') return { ico: r.icon || '🔥', title: '다짐 ‘' + r.title + '’', go: ['pledge'] };
      if (r.t === 'mn') return { ico: '💰', title: (r.amt >= 0 ? '+' : '') + won(r.amt) + (r.memo ? ' · ' + r.memo : ''), go: ['money'], mn: r.id };
      if (r.t === 'rv') return { ico: '📝', title: r.w + '의 한 주 돌아보기 (' + lab(r.d) + '~)', go: ['pledge', r.d] };
      if (r.t === 'cm') return { ico: '💬', title: '댓글 “' + r.text.slice(0, 20) + '”', go: [] };
      if (r.t === 'mo') return { ico: '🌟', title: '우리의 한 문장', go: ['pledge'] };
      if (r.t === 'gl') return { ico: '🎯', title: '우리 돈 목표', go: ['money'] };
    }
    const o = W.opsAll().find(x => x.id === ref);
    if (o) return { ico: o.kind === 'task' ? '📝' : o.kind === 'event' ? '🗓️' : '🗒️', title: (o.title || o.memo || KIND[o.kind]).slice(0, 40), go: ['week', o.day], op: o };
    return { ico: '💬', title: '지워진 것', go: [] };
  }
  function events() {
    if (EVc && EVv === db.ver) return EVc;
    const ev = [], add = (t, by, ico, html, go, ref, mood) => { if (W.isSib(by) && t) ev.push({ t, by, ico, html, go: go || [], ref, mood: mood || 'base' }); };
    W.opsAll().forEach(r => {
      const tt = `‘${E((r.title || r.memo || '').slice(0, 36))}’`;
      if (r.kind === 'task' && r.status === 'done' && r.doneAt && Math.abs(r.doneAt - r.updated) < 3000) add(r.updated, r.updatedBy, '✅', `${tt} 끝냈어요!`, ['week', r.day], r.id, 'great');
      else if (Math.abs(r.updated - r.created) < 3000) add(r.created, r.createdBy, r.kind === 'event' ? '🗓️' : r.kind === 'task' ? '📝' : '🗒️', `${KIND[r.kind]} ${tt} 추가`, ['week', r.day], r.id, 'plan');
      else if (r.updatedBy !== '월요일 자동 이월') add(r.updated, r.updatedBy, '✏️', `${tt} 고침`, ['week', r.day], r.id, 'base');
    });
    db.all().forEach(r => {
      if (r.t === 'ck') { if (r.v) { const pl = db.get(r.p); if (pl) add(r.u, r.b, '🔥', `${E(pl.icon || '')} ‘${E(pl.title)}’ 체크${r.d !== tsDay(r.u) ? ` <small>(${lab(r.d)})</small>` : ''}`, ['pledge', r.d], r.p, 'happy'); } }
      else if (r.t === 'cm') {
        if (/^u:/.test(r.ref)) add(r.c, r.a, '💌', `${E(r.ref.slice(2))}에게 응원: “${E(r.text.slice(0, 50))}”`, ['pledge'], '', 'cool');
        else { const ri = refInfo(r.ref); add(r.c, r.a, '💬', `${E(ri.title)}에 댓글: “${E(r.text.slice(0, 50))}”`, ri.go, r.ref, 'happy'); }
      }
      else if (r.t === 'rx') { if (r.e) { const ri = refInfo(r.ref); add(r.u, r.b, '❤️', `${E(ri.title)}에 하트`, ri.go, r.ref, 'great'); } }
      else if (r.t === 'qt') add(r.c, r.a, '✍️', `명언을 남겼어요: “${E(r.text.slice(0, 50))}”`, ['quote'], r.id, 'idea');
      else if (r.t === 'mn') { const pj = r.p && db.get(r.p); add(r.c, r.a, '💰', `${r.amt >= 0 ? '+' : ''}${won(r.amt)} 기록${pj ? ' · ' + E(pj.name) : ''}${r.memo ? ' · ' + E(r.memo.slice(0, 30)) : ''}`, ['money'], r.id, r.amt >= 0 ? 'money' : 'oops'); }
      else if (r.t === 'pj') add(r.u, r.b, r.icon || '💡', `프로젝트 ‘${E(r.name)}’ ${Math.abs(r.u - r.c) < 3000 ? '새로 만듦' : '고침'} <small>${PJS[r.status] ? PJS[r.status].join(' ') : ''}</small>`, ['money'], r.id, 'idea');
      else if (r.t === 'pl') add(r.u, r.b, r.icon || '🔥', `다짐 ‘${E(r.title)}’ ${Math.abs(r.u - r.c) < 3000 ? '새로 세움' : '고침'}`, ['pledge'], r.id, 'plan');
      else if (r.t === 'rv') add(r.u, r.b, '📝', `한 주 돌아보기를 썼어요 <small>(${lab(r.d)}~)</small>`, ['pledge', r.d], r.id, 'moved');
      else if (r.t === 'mo') add(r.u, r.b, '🌟', `우리의 한 문장: “${E((r.text || '').slice(0, 40))}”`, ['pledge'], '', 'cool');
      else if (r.t === 'gl') add(r.u, r.b, '🎯', `우리 돈 목표: ${E(r.title || '')} ${r.amount ? wonS(r.amount) + '원' : ''}`, ['money'], '', 'money');
    });
    ev.sort((a, b) => b.t - a.t);
    EVc = ev.slice(0, 200); EVv = db.ver; return EVc;
  }
  function unseenN() { const m = me(), s = seen(); return m ? events().filter(e => e.by !== m && e.t > s).length : 0; }
  function badges() { const b = $('bd-home'); if (!b) return; const n = unseenN(); b.textContent = n > 9 ? '9+' : String(n); b.hidden = !n; }

  /* =========================================================
     🏠 오늘
     ========================================================= */
  let homeSeen = 0;
  function greet() {
    const h = new Date().getHours();
    return h < 5 ? '늦은 밤이에요 🌌' : h < 11 ? '좋은 아침! ☀️' : h < 17 ? '좋은 오후예요 🌤️' : h < 22 ? '오늘도 수고했어요 🌙' : '늦은 밤이에요 🌌';
  }
  function mottoHtml(small) {
    const mo = db.get('motto');
    return `<div class="motto${small ? ' sm' : ''}"><small>우리의 한 문장</small><b>“${E(mo && mo.text ? mo.text : '백지장도 맞들면 낫다')}”</b><button type="button" class="lk" data-tedit="mo">고치기</button></div>`;
  }
  function quoteOfDay() {
    const qs = db.all('qt').sort(byC), t = today();
    if (qs.length) return qs[hash(t + 'q') % qs.length];
    return { proverb: 1, text: PROVERBS[hash(t) % PROVERBS.length], src: '속담' };
  }
  function qdayHtml() {
    const q = quoteOfDay();
    return `<div class="card qday"${q.id ? ` data-tq="${E(q.id)}"` : ''}><div class="qd-k">오늘의 명언 <span>✍️</span></div>
      <p class="qd-t">${nl(q.text)}</p><div class="qd-f">${q.src ? '— ' + E(q.src) : ''}${q.a ? ` <span class="by">${av(q.a, 'xs')} ${E(J(q.a, '이가'))} 적음</span>` : ''}${q.id ? heart(q.id) + cc(q.id) : `<button type="button" class="lk" data-tadd="qt">+ 우리 명언 적기</button>`}</div></div>`;
  }
  /** 오늘 이 사람의 기분 — 캐릭터 표정과 말풍선을 고른다 */
  function moodOf(w) {
    const t = today(), pls = pledgesOf(w), ck = pls.filter(p => isCk(p.id, t, w)).length;
    const tasks = todayOf(w).filter(r => r.kind === 'task'), done = tasks.filter(r => r.status === 'done').length;
    if ((pls.length || tasks.length) && ck === pls.length && done === tasks.length) return 'great';
    if (db.all('mn').some(r => r.w === w && r.d === t && r.amt > 0)) return 'money';
    if (comments('u:' + w).some(c => tsDay(c.c) === t)) return 'moved';
    if (lateOf(w).length >= 3) return 'oops';
    if (ck || done) return 'happy';
    if (!pls.length) return 'idea';
    return new Date().getHours() >= 21 ? 'sad' : 'base';
  }
  function duoCard(w) {
    const s = sib(w), t = today(), m = me(), mine = m === w;
    const pls = pledgesOf(w);
    const ckN = pls.filter(p => isCk(p.id, t, w)).length;
    const best = pls.reduce((x, p) => Math.max(x, streak(p, w).n), 0);
    const tdo = todayOf(w), tasks = tdo.filter(r => r.kind === 'task'), late = lateOf(w);
    const cheer = comments('u:' + w).slice(-1)[0];
    const mood = moodOf(w);
    return `<div class="duo-c${mine ? ' me' : ''}" style="${cv(w)}">
      <div class="duo-h"><span class="duo-f">${face(w, mood)}</span><div class="duo-n"><b>${w}${mine ? ' <i class="me-t">나</i>' : ''}</b><small>${s.char} · ${s.role}</small><p class="bubble">${E(LINES[s.key][mood] || LINES[s.key].base)}</p></div>${best ? `<span class="fire" title="가장 긴 연속">🔥${best}</span>` : ''}</div>
      <h4>오늘의 다짐 <small>${pls.length ? ckN + '/' + pls.length : ''}</small></h4>
      ${pls.length ? `<ul class="tpl">${pls.map(p => { const on = isCk(p.id, t, w), st = streak(p, w); return `<li><button type="button" class="pck${on ? ' on' : ''}" data-tck="${E(p.id)}|${t}|${w}" ${mine ? '' : 'disabled'} aria-label="${E(p.title)} 체크">${on ? '✓' : ''}</button><span class="pt">${E(p.icon || '')} ${E(p.title)}${p.who === BOTH ? ' ' + av(BOTH, 'xs') : ''}</span><i class="st">${st.n ? '🔥' + st.n : ''}</i></li>`; }).join('')}</ul>`
        : `<p class="nm">아직 다짐이 없어요. ${mine ? '<button type="button" class="lk" data-tadd="pl">+ 다짐 세우기</button>' : ''}</p>`}
      <h4>오늘 할 일 <small>${tasks.length ? tasks.filter(r => r.status === 'done').length + '/' + tasks.length : ''}</small>${late.length ? `<button type="button" class="late" data-v="week">밀린 일 ${late.length}</button>` : ''}</h4>
      ${tdo.length ? `<ul class="ttk">${tdo.map(r => r.kind === 'event'
        ? `<li class="ev" data-topen="${E(r.id)}|${t}"><i class="tm">${r.start ? E(r.start) : '종일'}</i><span>${E(r.title)}</span>${r.who === BOTH ? av(BOTH, 'xs') : ''}${cc(r.id)}</li>`
        : `<li class="${E(r.status || 'todo')}"><button type="button" class="ck ${E(r.status || '')}" data-ttk="${E(r.id)}" aria-label="상태 바꾸기"></button><span data-topen="${E(r.id)}|${t}">${E(r.title)}</span>${r.who === BOTH ? av(BOTH, 'xs') : ''}${cc(r.id)}</li>`).join('')}</ul>`
        : '<p class="nm">오늘 잡힌 일이 없어요.</p>'}
      <button type="button" class="lk add1" data-tnew="${w}">+ ${w} 할 일</button>
      <div class="cheer">${cheer ? `<div class="cb-last">${av(cheer.a, 'm', 'cool')}<p>“${E(cheer.text)}”</p><small>${ago(cheer.c)}</small></div>` : `<p class="nm">${mine ? '아직 받은 응원이 없어요.' : '응원 한마디 보내 볼까요?'}</p>`}
        ${!mine && m ? `<div class="cheer-in"><input type="text" maxlength="200" placeholder="${w}에게 응원 한마디 💌" data-tcheer-in="${w}" aria-label="${w}에게 응원"><button type="button" class="ib dk" data-tcheer="${w}">보내기</button></div>` : ''}</div>
    </div>`;
  }
  function moneyMini() {
    const logs = db.all('mn'), t = today(), m0 = t.slice(0, 7);
    const month = logs.filter(r => (r.d || '').slice(0, 7) === m0).reduce((x, r) => x + (Number(r.amt) || 0), 0);
    const all = logs.reduce((x, r) => x + (Number(r.amt) || 0), 0), gl = db.get('goal');
    const pct = gl && gl.amount ? Math.max(0, Math.min(100, all / gl.amount * 100)) : 0;
    return `<div class="card mm-mini" data-v="money"><img class="mm-art" src="img/chars/duo-money.webp" alt="" loading="lazy" decoding="async"><div class="ck-k">💰 우리 돈 프로젝트</div>
      <div class="mm-n"><small>이번 달</small><b class="${month < 0 ? 'neg' : ''}">${month >= 0 ? '+' : ''}${wonS(month)}원</b></div>
      ${gl && gl.amount ? `<div class="bar-p"><i style="width:${pct.toFixed(1)}%"></i></div><p class="m">${E(gl.title || '우리 목표')} · ${wonS(all)} / ${wonS(gl.amount)}원 (${Math.floor(pct)}%)${gl.due ? ' · ' + dday(gl.due) : ''}</p>` : '<p class="m">우리 돈 목표를 정해 볼까요? →</p>'}</div>`;
  }
  function scoreHtml(mon) {
    const sc = SIBS.map(s => ({ s, v: score(s.name, mon) })), mx = Math.max(1, ...sc.map(x => x.v.total));
    const top = sc[0].v.total === sc[1].v.total ? null : (sc[0].v.total > sc[1].v.total ? sc[0] : sc[1]);
    // 앞선 사람은 대박 얼굴, 뒤진 사람은 집중(노돌콩)·계획 중(노돈이), 같으면 둘 다 신남, 둘 다 0이면 기본
    const md = x => !sc[0].v.total && !sc[1].v.total ? 'base' : !top ? 'happy' : top === x ? 'great' : 'plan';
    return `<div class="card score"><div class="ck-k">🏆 이번 주 남매 점수판 <small>할 일 2 · 다짐 2 · 명언 2 · 댓글 1 · 돈 기록 1</small></div>
      ${sc.map(x => `<div class="sc-r" style="${cv(x.s.name)}">${av(x.s.name, 'l', md(x))}<div class="sc-b"><div class="sc-l"><b>${x.s.name}</b>${top && top === x && x.v.total ? ' <span class="mvp">👑 MVP</span>' : ''}<span>✅${x.v.done} 🔥${x.v.cks} ✍️${x.v.qts} 💬${x.v.talk} 💰${x.v.mny}</span></div><div class="bar-p"><i style="width:${(x.v.total / mx * 100).toFixed(1)}%"></i></div></div><b class="sc-n">${x.v.total}<small>점</small></b></div>`).join('')}
    </div>`;
  }
  function feedHtml(limit) {
    const ev = events().slice(0, limit || 20), m = me();
    return `<div class="card feed"><div class="ck-k">📣 새 소식 <small>둘이 한 일이 여기 모여요</small></div>
      ${ev.length ? `<ul>${ev.map(e => `<li class="${e.by !== m && e.t > homeSeen ? 'new' : ''}" data-tgo="${E(e.go.join('|'))}" style="${cv(e.by)}">${av(e.by, 'm', e.mood)}<span class="fi">${e.ico}</span><span class="fx"><b>${E(e.by)}</b> ${e.html}</span><small>${ago(e.t)}</small></li>`).join('')}</ul>` : `<div class="empty">${face('진혁', 'idea')}${face('도아', 'think')}<p>아직 소식이 없어요. 할 일을 끝내거나 명언을 남겨 보세요!</p></div>`}</div>`;
  }
  function homeHtml() {
    const t = today(), d = pd(t), m = me();
    homeSeen = seen();
    return `<section class="tg home">
      <div class="hello"><div class="hello-t"><small>${d.getFullYear()}년 ${d.getMonth() + 1}월 ${d.getDate()}일 ${WD[d.getDay()]}요일</small><h2>${m ? J(m, '아야') + ', ' : ''}${greet()}</h2>${mottoHtml()}
          <ul class="tagline"><li>돈을 벌고, 키우고, 불리고!</li><li>함께 성장하는 사업 파트너!</li><li>의좋은 남매, 돈도 의리도 둘 다!</li></ul></div>
        <figure class="hero"><img src="img/chars/hero.webp" alt="${SIBS.map(s => s.char + '(' + s.role + ')').join(', ')}" width="958" height="504" decoding="async"><figcaption>${SIBS.map(s => `<span style="${cv(s.name)}">${s.char} · ${s.name}</span>`).join('')}</figcaption></figure></div>
      ${W.app ? W.app.card() : ''}
      ${qdayHtml()}
      <div class="duo">${SIBS.map(s => duoCard(s.name)).join('')}</div>
      <div class="row2">${moneyMini()}${scoreHtml(monOf(t))}</div>
      ${feedHtml(20)}
    </section>`;
  }

  /* =========================================================
     🔥 다짐
     ========================================================= */
  function cellsRow(pl, w, mon) {
    const t = today(), mine = me() === w;
    let h = '';
    for (let i = 0; i < 7; i++) {
      const d = addD(mon, i), on = isCk(pl.id, d, w), fut = d > t, na = !dueDay(pl, d) && !on;
      const cls = on ? 'on' : fut ? 'fut' : na ? 'na' : d === t ? 'now' : 'off';
      h += `<button type="button" class="dc ${cls}${d === t ? ' td' : ''}" data-tck="${E(pl.id)}|${d}|${w}" ${!mine || fut ? 'disabled' : ''} title="${lab(d)}${on ? ' ✓' : ''}"><small>${KO[i]}</small>${on ? '✓' : pd(d).getDate()}</button>`;
    }
    return h;
  }
  function plRow(pl, mon) {
    const both = pl.who === BOTH, ws = both ? SIBS.map(s => s.name) : [pl.who];
    const n = weekly(pl);
    return `<div class="pl" style="${cv(pl.who)}">
      <div class="pl-h"><span class="pl-i">${E(pl.icon || '🔥')}</span><div class="pl-tt"><b>${E(pl.title)}</b><small>${FREQ[pl.freq] || '매일'}${pl.why ? ' · ' + E(pl.why.slice(0, 60)) : ''}</small></div>
        <button type="button" class="lk" data-tthread="${E(pl.id)}">💬${comments(pl.id).length || ''}</button><button type="button" class="lk" data-tedit="pl|${E(pl.id)}" aria-label="고치기">✎</button></div>
      ${ws.map(w => { const st = streak(pl, w), wk = ckWeek(pl, mon, w); return `<div class="pl-w">${both ? av(w, 'm', isCk(pl.id, today(), w) ? 'happy' : 'base') : ''}<div class="dcs">${cellsRow(pl, w, mon)}</div><div class="pl-s"><b>${stTxt(st)}</b><small>${n ? `이번 주 ${wk}/${n}` : `28일 ${rate(pl, w)}%`}</small></div></div>`; }).join('')}
    </div>`;
  }
  function pcol(w, mon) {
    const m = me(), pls = pledgesOf(w, true), canAdd = w === BOTH ? !!m : m === w;
    const title = w === BOTH ? '같이 하는 다짐' : w + '의 다짐', s = sib(w);
    const md = w === BOTH ? 'base' : pls.length && pls.every(p => isCk(p.id, today(), w)) ? 'great' : pls.some(p => isCk(p.id, today(), w)) ? 'happy' : 'plan';
    return `<div class="pcol" style="${cv(w)}"><div class="pcol-h">${av(w, 'l', md)}<h3>${title}${s ? `<small>${s.char}</small>` : '<small>' + SIBS.map(x => x.char).join(' & ') + '</small>'}</h3>${canAdd ? `<button type="button" class="ib sm" data-tadd="pl|${w}">+ 다짐</button>` : ''}</div>
      ${pls.map(p => plRow(p, mon)).join('') || `<div class="empty">${w === BOTH ? face('진혁', 'idea') + face('도아', 'plan') : face(w, canAdd ? 'idea' : 'base')}<p>${w === BOTH ? '둘이 같이 지킬 약속을 세워 봐요. 예: 일요일 저녁 돈 회의' : canAdd ? '첫 다짐을 세워 볼까요?' : '아직 세운 다짐이 없어요. 응원으로 꼬셔 보세요 😉'}</p></div>`}</div>`;
  }
  function rvCard(w, mon) {
    const r = db.get('rv|' + mon + '|' + w), mine = me() === w, s = sib(w);
    const f = (k, l) => r && r[k] ? `<div class="rv-f"><small>${l}</small><p>${nl(r[k])}</p></div>` : '';
    return `<div class="rv" style="${cv(w)}"><div class="rv-h">${av(w, 'l', r ? 'moved' : 'plan')}<b>${w}의 한 주</b>${mine ? `<button type="button" class="ib sm" data-tedit="rv|${w}|${mon}">${r ? '고치기' : '쓰기'}</button>` : ''}</div>
      ${r ? f('good', '👍 잘한 것') + f('bad', '🤔 아쉬운 것') + f('next', '🎯 다음 주엔') + `<div class="rv-x">${heart(r.id)}<button type="button" class="lk" data-tthread="${E(r.id)}">💬 댓글 ${comments(r.id).length || ''}</button></div>`
        : `<p class="nm">${mine ? '이번 주를 세 줄로 돌아봐요.' : '아직 안 썼어요.'}</p>`}</div>`;
  }
  function cheersHtml() {
    const m = me(), o = W.other();
    const list = db.all('cm').filter(c => /^u:/.test(c.ref)).sort(byC).slice(-40);
    return `<div class="card cheers"><div class="ck-k">💌 응원 주고받기 <small>힘 빠질 때 한마디</small></div>
      <div class="bbs">${list.map(c => `<div class="bb${c.a === m ? ' me' : ''}" style="${cv(c.a)}">${av(c.a, 'm', 'cool')}<div class="bb-b"><p>${nl(c.text)}</p><small>→ ${E(c.ref.slice(2))} · ${ago(c.c)}${c.a === m ? ` · <button type="button" class="lk" data-tcm-del="${E(c.id)}">지우기</button>` : ''}</small></div>${heart(c.id, 1)}</div>`).join('') || `<div class="empty">${face('진혁', 'cool')}${face('도아', 'cool')}<p>아직 주고받은 응원이 없어요. 먼저 보내 볼까요?</p></div>`}</div>
      ${m ? `<div class="cheer-in"><input type="text" maxlength="200" placeholder="${o}에게 응원 한마디 💌" data-tcheer-in="${o}" aria-label="${o}에게 응원"><button type="button" class="ib dk" data-tcheer="${o}">보내기</button></div>` : ''}</div>`;
  }
  function pledgeHtml(mon) {
    const arch = db.all('pl').filter(p => p.arch);
    return `<section class="tg pledge">
      ${mottoHtml(1)}
      <div class="pgrid">${SIBS.map(s => pcol(s.name, mon)).join('')}</div>
      ${pcol(BOTH, mon)}
      <h3 class="sec-t">📝 이번 주 돌아보기 <small>${lab(mon)} ~ ${lab(addD(mon, 6))}</small></h3>
      <div class="pgrid">${SIBS.map(s => rvCard(s.name, mon)).join('')}</div>
      ${cheersHtml()}
      ${arch.length ? `<details class="arch"><summary>보관한 다짐 ${arch.length}개</summary>${arch.map(p => `<div class="arch-r">${av(p.who, 's')} ${E(p.icon || '')} ${E(p.title)} <button type="button" class="lk" data-tunarch="${E(p.id)}">다시 꺼내기</button></div>`).join('')}</details>` : ''}
    </section>`;
  }

  /* =========================================================
     💰 돈 프로젝트
     ========================================================= */
  const sum = arr => arr.reduce((x, r) => x + (Number(r.amt) || 0), 0);
  function pjCard(p, logs) {
    const mine = logs.filter(r => r.p === p.id), net = sum(mine), inc = sum(mine.filter(r => r.amt > 0)), out = sum(mine.filter(r => r.amt < 0));
    const pct = p.goal ? Math.max(0, Math.min(100, net / p.goal * 100)) : 0, st = PJS[p.status] || PJS.idea;
    return `<div class="pj st-${E(p.status)}" data-tpj="${E(p.id)}" style="${cv(p.who)}">
      <div class="pj-h"><span class="pj-i">${E(p.icon || '💡')}</span><div class="pj-tt"><b>${E(p.name)}</b><small>${st.join(' ')}${p.due ? ' · ' + dday(p.due) : ''}</small></div>${av(p.who, 's')}</div>
      ${p.desc ? `<p class="pj-d">${E(p.desc.slice(0, 120))}</p>` : ''}
      ${p.status !== 'idea' ? `<div class="pj-n"><b class="${net < 0 ? 'neg' : ''}">${net >= 0 ? '+' : ''}${wonS(net)}원</b>${p.goal ? `<small>/ ${wonS(p.goal)}원 (${Math.floor(pct)}%)</small>` : ''}</div>
        ${p.goal ? `<div class="bar-p"><i style="width:${pct.toFixed(1)}%"></i></div>` : ''}
        <p class="pj-io"><span class="pos">수입 ${wonS(inc)}</span> · <span class="neg">지출 ${wonS(-out)}</span> · 기록 ${mine.length}</p>` : ''}
      ${p.next ? `<div class="pj-next"><small>다음 할 일</small><span>${E(p.next)}</span><button type="button" class="lk" data-ttodo="${E(p.id)}" title="플래너 오늘 할 일로">🗓 할 일로</button></div>` : ''}
      <div class="pj-f">${heart(p.id)}${cc(p.id)}<span class="sp"></span>${p.status === 'idea' ? `<button type="button" class="ib sm" data-tstart="${E(p.id)}">🚀 시작하기</button>` : `<button type="button" class="ib sm" data-tadd="mn|${E(p.id)}">+ 돈 기록</button>`}</div>
    </div>`;
  }
  function moneyHtml() {
    const F = W.whoF(), t = today(), m0 = t.slice(0, 7), y0 = t.slice(0, 4);
    const logs = db.all('mn').sort((a, b) => (b.d || '').localeCompare(a.d || '') || b.c - a.c);
    const pjs = db.all('pj').sort(byC), fit = r => !F || r.who === F || r.w === F || r.who === BOTH || r.w === BOTH;
    const month = logs.filter(r => (r.d || '').slice(0, 7) === m0), year = logs.filter(r => (r.d || '').slice(0, 4) === y0);
    const all = sum(logs), gl = db.get('goal'), pct = gl && gl.amount ? Math.max(0, Math.min(100, all / gl.amount * 100)) : 0;
    const doing = pjs.filter(p => (p.status === 'doing' || p.status === 'pause') && fit(p)), ideas = pjs.filter(p => p.status === 'idea' && fit(p)), done = pjs.filter(p => p.status === 'done' && fit(p));
    const per = SIBS.map(s => ({ s, v: sum(month.filter(r => r.w === s.name)) }));
    const pjName = id => { const p = id && db.get(id); return p ? `${E(p.icon || '')} ${E(p.name)}` : ''; };
    const ledger = logs.filter(fit).slice(0, 80);
    return `<section class="tg money">
      <div class="goal" data-tedit="gl"><img class="goal-art" src="img/chars/duo-money.webp" alt="" decoding="async"><div class="gl-t"><small>🎯 우리 목표</small><b>${gl && gl.title ? E(gl.title) : '같이 정해 볼까요? 예: 2027년까지 둘이 1억 모으기'}</b>${gl && gl.due ? `<span class="dd">${dday(gl.due)}</span>` : ''}</div>
        ${gl && gl.amount ? `<div class="bar-p big"><i style="width:${pct.toFixed(1)}%"></i><span>${Math.floor(pct)}%</span></div><p class="gl-n"><b>${won(all)}</b> / ${won(gl.amount)}</p>` : '<p class="m">눌러서 목표 금액과 날짜를 적어요.</p>'}</div>
      <div class="tiles">
        <div class="tile"><small>이번 달 순수익</small><b class="${sum(month) < 0 ? 'neg' : ''}">${sum(month) >= 0 ? '+' : ''}${wonS(sum(month))}</b><span>${per.map(x => `${av(x.s.name, 'xs')} ${x.v >= 0 ? '+' : ''}${wonS(x.v)}`).join(' &nbsp;')}</span></div>
        <div class="tile"><small>올해 순수익</small><b class="${sum(year) < 0 ? 'neg' : ''}">${sum(year) >= 0 ? '+' : ''}${wonS(sum(year))}</b><span>기록 ${year.length}개</span></div>
        <div class="tile"><small>진행 중</small><b>${pjs.filter(p => p.status === 'doing').length}</b><span>프로젝트</span></div>
        <div class="tile"><small>아이디어</small><b>${pjs.filter(p => p.status === 'idea').length}</b><span>창고에</span></div>
      </div>
      <div class="sec-h"><h3>🏃 진행 중인 프로젝트</h3><span class="sp"></span><button type="button" class="ib sm" data-tadd="pj|doing">+ 프로젝트</button><button type="button" class="ib sm dk" data-tadd="mn">+ 돈 기록</button></div>
      <div class="pjs">${doing.map(p => pjCard(p, logs)).join('') || `<div class="empty">${face('진혁', 'cool')}<p>진행 중인 프로젝트가 없어요. 아이디어 창고에서 하나 시작해 볼까요?</p></div>`}</div>
      <div class="sec-h"><h3>💡 아이디어 창고 <small>떠오르면 일단 적고, 하트로 투표</small></h3><span class="sp"></span><button type="button" class="ib sm" data-tadd="pj|idea">+ 아이디어</button></div>
      <div class="pjs ideas">${ideas.map(p => pjCard(p, logs)).join('') || `<div class="empty">${face('진혁', 'idea')}<p>“이거 팔아 보면 어때?” 같은 생각을 적어 두세요. ${J(sib('진혁').char, '은는')} 아이디어 폭격기!</p></div>`}</div>
      ${done.length ? `<details class="arch"><summary>🏁 끝난 프로젝트 ${done.length}개</summary><div class="pjs">${done.map(p => pjCard(p, logs)).join('')}</div></details>` : ''}
      <div class="sec-h"><h3>🧾 돈 기록</h3><span class="sp"></span><button type="button" class="ib sm dk" data-tadd="mn">+ 돈 기록</button></div>
      <div class="ledger">${ledger.map(r => `<div class="lg-r" data-tmn="${E(r.id)}">${av(r.w, 'm', r.amt < 0 ? 'oops' : 'money')}<span class="lg-d">${E(lab(r.d))}</span><span class="lg-x">${r.memo ? E(r.memo) : '<i class="m">메모 없음</i>'}${pjName(r.p) ? `<small>${pjName(r.p)}</small>` : ''}</span>${cc(r.id)}<b class="${r.amt < 0 ? 'neg' : 'pos'}">${r.amt >= 0 ? '+' : ''}${won(r.amt)}</b></div>`).join('') || `<div class="empty">${face('도아', 'money')}<p>번 돈·쓴 돈을 적으면 목표까지 얼마 남았는지 보여요. ${J(sib('도아').char, '이가')} 돈 냄새를 맡고 있어요.</p></div>`}</div>
    </section>`;
  }

  /* =========================================================
     ✍️ 명언
     ========================================================= */
  let qBoth = false;
  function qCard(q, big) {
    return `<div class="qc${big ? ' big' : ''}" data-tq="${E(q.id)}" style="${cv(q.a)}">
      <p class="qc-t">${nl(q.text)}</p>${q.src ? `<p class="qc-s">— ${E(q.src)}</p>` : ''}${q.note ? `<p class="qc-n">${av(q.a, 'xs')} ${E(q.note.slice(0, 140))}</p>` : ''}
      <div class="qc-f">${av(q.a, 's')}<small>${E(q.a)} · ${ago(q.c)}</small><span class="sp"></span>${heart(q.id)}${cc(q.id)}</div></div>`;
  }
  function quoteHtml() {
    const F = W.whoF(), m = me();
    let qs = db.all('qt').sort((a, b) => b.c - a.c);
    if (F) qs = qs.filter(q => q.a === F);
    if (qBoth) qs = qs.filter(q => { const h = hearts(q.id).map(r => r.w); return h.indexOf('진혁') >= 0 && h.indexOf('도아') >= 0; });
    const total = db.all('qt').length;
    return `<section class="tg quote">
      ${qdayHtml()}
      <div class="sec-h">${av('도아', 'l', 'think')}<h3>우리 명언집 <small>${total}개</small></h3><span class="sp"></span>
        <button type="button" class="ib sm${qBoth ? ' on' : ''}" data-tqboth>❤️❤️ 둘 다 좋아한 것</button><button type="button" class="ib sm" data-trand>🔀 아무거나</button><button type="button" class="ib sm dk" data-tadd="qt">+ 명언 적기</button></div>
      <div class="qgrid">${qs.map(q => qCard(q)).join('') || `<div class="empty">${face('도아', 'think')}${face('진혁', 'idea')}<p>${total ? '조건에 맞는 명언이 없어요.' : '마음에 남은 문장, 책 한 줄, 서로에게 하고 싶은 말을 적어요. 하트와 댓글로 같이 나눠요.'}</p></div>`}</div>
      ${!m ? '' : `<p class="m" style="margin-top:.8rem">💡 오늘의 명언은 우리 명언집에서 날마다 하나씩 골라 보여 줘요.</p>`}
    </section>`;
  }

  /* =========================================================
     창 (하나의 #dlg-t 를 돌려 쓴다)
     ========================================================= */
  function openDlg(html) { $('t-box').innerHTML = html; $('dlg-t').hidden = false; const f = $('t-box').querySelector('[autofocus]'); if (f) setTimeout(() => f.focus(), 60); }
  function closeT() { $('dlg-t').hidden = true; }
  function whoPick(cur, opts) {
    opts = opts || [SIBS[0].name, SIBS[1].name, BOTH];
    return `<span class="seg wpick" data-tpick="who">${opts.map(w => `<button type="button" class="ib${w === cur ? ' on' : ''}" data-pv="${w}">${av(w, 's')} ${w}</button>`).join('')}</span><input type="hidden" name="who" value="${E(cur || '')}">`;
  }
  function emoPick(name, list, cur) {
    return `<div class="emo" data-tpick="${name}">${list.map(e => `<button type="button" class="${e === cur ? 'on' : ''}" data-pv="${e}">${e}</button>`).join('')}</div><input type="hidden" name="${name}" value="${E(cur || list[0])}">`;
  }
  function segPick(name, pairs, cur) {
    return `<span class="seg" data-tpick="${name}">${pairs.map(([v, l]) => `<button type="button" class="ib${v === cur ? ' on' : ''}" data-pv="${E(v)}">${l}</button>`).join('')}</span><input type="hidden" name="${name}" value="${E(cur || '')}">`;
  }
  const acts = (delAttr, extra) => `<p class="ops-err" hidden></p><div class="dacts">${delAttr ? `<button type="button" class="ib del" ${delAttr}>지우기</button>` : ''}${extra || ''}<span class="sp"></span><button type="button" class="ib" data-close>취소</button><button type="submit" class="ib dk">저장</button></div>`;

  function pledgeForm(pl, who) {
    const isNew = !pl; pl = pl || { who: who || me() || '', icon: '💪', title: '', freq: 'd', why: '' };
    openDlg(`<form class="tf" data-tform="pl" data-tid="${isNew ? '' : E(pl.id)}"><h3>${isNew ? '🔥 새 다짐' : '다짐 고치기'}</h3>
      <label>누구의 다짐?</label>${whoPick(pl.who)}
      <label>아이콘</label>${emoPick('icon', ICON_PL, pl.icon)}
      <label for="t-title">다짐</label><input type="text" id="t-title" name="title" maxlength="60" value="${E(pl.title)}" placeholder="예: 아침 7시 전에 일어나기" autofocus>
      <label for="t-freq">얼마나 자주?</label><select id="t-freq" name="freq">${Object.keys(FREQ).map(k => `<option value="${k}"${k === pl.freq ? ' selected' : ''}>${FREQ[k]}</option>`).join('')}</select>
      <label for="t-why">왜 하고 싶어요? <span class="hint">— 힘들 때 다시 볼 이유</span></label><textarea id="t-why" name="why" maxlength="300">${E(pl.why || '')}</textarea>
      ${acts(isNew ? '' : `data-tdel="${E(pl.id)}"`, isNew ? '' : `<button type="button" class="ib" data-tarch="${E(pl.id)}">보관함으로</button>`)}</form>
      ${isNew ? '' : threadHtml(pl.id)}`);
  }
  function rvForm(w, mon) {
    const id = 'rv|' + mon + '|' + w, r = db.get(id) || {};
    openDlg(`<form class="tf" data-tform="rv" data-tid="${E(id)}" data-tw="${w}" data-tmon="${mon}"><h3>📝 ${w}의 한 주 <small>${lab(mon)} ~ ${lab(addD(mon, 6))}</small></h3>
      <label for="t-good">👍 잘한 것</label><textarea id="t-good" name="good" maxlength="1000" autofocus>${E(r.good || '')}</textarea>
      <label for="t-bad">🤔 아쉬운 것</label><textarea id="t-bad" name="bad" maxlength="1000">${E(r.bad || '')}</textarea>
      <label for="t-next">🎯 다음 주엔</label><textarea id="t-next" name="next" maxlength="1000">${E(r.next || '')}</textarea>
      ${acts(r.id ? `data-tdel="${E(id)}"` : '')}</form>${r.id ? threadHtml(id) : ''}`);
  }
  function mottoForm() {
    const mo = db.get('motto') || {};
    openDlg(`<form class="tf" data-tform="mo"><h3>🌟 우리의 한 문장</h3><p class="m">둘이 같이 붙잡을 한 문장이에요. 오늘 화면 맨 위에 늘 보여요.</p>
      <label for="t-motto">문장</label><input type="text" id="t-motto" name="text" maxlength="80" value="${E(mo.text || '')}" placeholder="예: 백지장도 맞들면 낫다" autofocus>
      ${acts('')}</form>${mo.id ? threadHtml('motto') : ''}`);
  }
  function goalForm() {
    const gl = db.get('goal') || {};
    openDlg(`<form class="tf" data-tform="gl"><h3>🎯 우리 돈 목표</h3>
      <label for="t-gt">목표</label><input type="text" id="t-gt" name="title" maxlength="60" value="${E(gl.title || '')}" placeholder="예: 2027년까지 둘이 1억 모으기" autofocus>
      <div class="tr"><div><label for="t-ga">목표 금액</label><input type="text" id="t-ga" name="amount" inputmode="numeric" value="${gl.amount ? gl.amount : ''}" placeholder="예: 1억, 5000만" data-twon><p class="wonpv"></p></div><div><label for="t-gd">언제까지</label><input type="date" id="t-gd" name="due" value="${E(gl.due || '')}"></div></div>
      <p class="m">돈 기록에 적은 순수익(수입 − 지출)을 모두 더해서 얼마나 왔는지 보여 줘요.</p>
      ${acts('')}</form>${gl.id ? threadHtml('goal') : ''}`);
  }
  function projectForm(p, status) {
    const isNew = !p; p = p || { name: '', icon: '💡', status: status || 'idea', who: BOTH, goal: 0, due: '', desc: '', next: '' };
    const logs = isNew ? [] : db.all('mn').filter(r => r.p === p.id).sort((a, b) => (b.d || '').localeCompare(a.d || ''));
    openDlg(`<form class="tf" data-tform="pj" data-tid="${isNew ? '' : E(p.id)}"><h3>${isNew ? (p.status === 'idea' ? '💡 새 아이디어' : '💰 새 프로젝트') : E(p.icon || '') + ' ' + E(p.name)}</h3>
      <label for="t-pn">이름</label><input type="text" id="t-pn" name="name" maxlength="50" value="${E(p.name)}" placeholder="예: 스마트스토어 굿즈, 주말 플리마켓" autofocus>
      <label>아이콘</label>${emoPick('icon', ICON_PJ, p.icon)}
      <label>상태</label>${segPick('status', Object.keys(PJS).map(k => [k, PJS[k].join(' ')]), p.status)}
      <label>누가</label>${whoPick(p.who)}
      <div class="tr"><div><label for="t-pg">목표 순수익</label><input type="text" id="t-pg" name="goal" inputmode="numeric" value="${p.goal || ''}" placeholder="예: 300만" data-twon><p class="wonpv"></p></div><div><label for="t-pd">목표 날짜</label><input type="date" id="t-pd" name="due" value="${E(p.due || '')}"></div></div>
      <label for="t-pdesc">어떤 거예요?</label><textarea id="t-pdesc" name="desc" maxlength="1500" placeholder="무엇을, 누구에게, 어떻게 팔지">${E(p.desc || '')}</textarea>
      <label for="t-pnext">다음 할 일 <span class="hint">— 🗓 단추로 플래너 할 일이 돼요</span></label><input type="text" id="t-pnext" name="next" maxlength="100" value="${E(p.next || '')}" placeholder="예: 샘플 3개 만들어 보기">
      ${acts(isNew ? '' : `data-tdel="${E(p.id)}"`, isNew ? '' : `<button type="button" class="ib" data-tadd="mn|${E(p.id)}">+ 돈 기록</button>`)}</form>
      ${logs.length ? `<div class="ledger in-dlg"><div class="thr-h">🧾 이 프로젝트 돈 기록 <b>${logs.length}</b> · 합계 <b class="${sum(logs) < 0 ? 'neg' : 'pos'}">${won(sum(logs))}</b></div>${logs.slice(0, 30).map(r => `<div class="lg-r" data-tmn="${E(r.id)}">${av(r.w, 'm', r.amt < 0 ? 'oops' : 'money')}<span class="lg-d">${E(lab(r.d))}</span><span class="lg-x">${E(r.memo || '')}</span><b class="${r.amt < 0 ? 'neg' : 'pos'}">${r.amt >= 0 ? '+' : ''}${won(r.amt)}</b></div>`).join('')}</div>` : ''}
      ${isNew ? '' : threadHtml(p.id)}`);
  }
  function moneyForm(r, pid) {
    const isNew = !r; r = r || { amt: 0, d: today(), p: pid || '', w: me() || BOTH, memo: '' };
    const pjs = db.all('pj').filter(p => p.status !== 'done' || p.id === r.p).sort(byC);
    const sign = r.amt < 0 ? '-' : '+';
    openDlg(`<form class="tf" data-tform="mn" data-tid="${isNew ? '' : E(r.id)}"><h3>${isNew ? '💰 돈 기록' : '돈 기록 고치기'}</h3>
      ${segPick('sign', [['+', '➕ 번 돈 (수입)'], ['-', '➖ 쓴 돈 (지출)']], sign)}
      <label for="t-ma">금액</label><input type="text" id="t-ma" name="amt" inputmode="numeric" value="${r.amt ? Math.abs(r.amt) : ''}" placeholder="예: 35000, 5만, 1.2억" data-twon autofocus><p class="wonpv"></p>
      <div class="tr"><div><label for="t-md">날짜</label><input type="date" id="t-md" name="d" value="${E(r.d)}"></div><div><label for="t-mp">프로젝트</label><select id="t-mp" name="p"><option value="">프로젝트 없음</option>${pjs.map(p => `<option value="${E(p.id)}"${p.id === r.p ? ' selected' : ''}>${E(p.icon || '')} ${E(p.name)}</option>`).join('')}</select></div></div>
      <label>누가</label>${whoPick(r.w)}
      <label for="t-mm">메모</label><input type="text" id="t-mm" name="memo" maxlength="120" value="${E(r.memo || '')}" placeholder="예: 플리마켓 첫 판매 🎉">
      ${acts(isNew ? '' : `data-tdel="${E(r.id)}"`)}</form>${isNew ? '' : threadHtml(r.id)}`);
  }
  function quoteForm(q) {
    const isNew = !q; q = q || { text: '', src: '', note: '' };
    openDlg(`<form class="tf" data-tform="qt" data-tid="${isNew ? '' : E(q.id)}"><h3>${isNew ? '✍️ 명언 적기' : '명언 고치기'}</h3>
      <label for="t-qt">문장</label><textarea id="t-qt" name="text" maxlength="500" placeholder="마음에 남은 문장" autofocus>${E(q.text)}</textarea>
      <label for="t-qs">누가 한 말 · 어디서</label><input type="text" id="t-qs" name="src" maxlength="80" value="${E(q.src || '')}" placeholder="예: 『아주 작은 습관의 힘』, 엄마">
      <label for="t-qn">내 생각 <span class="hint">(선택) — 왜 좋았는지</span></label><textarea id="t-qn" name="note" maxlength="500">${E(q.note || '')}</textarea>
      ${acts(isNew ? '' : `data-tdel="${E(q.id)}"`)}</form>`);
  }
  function openQuote(id) {
    const q = db.get(id); if (!q) return;
    openDlg(`<div class="qview" style="${cv(q.a)}">${qCard(q, 1)}</div>
      ${threadHtml(q.id)}
      <div class="dacts">${q.a === me() ? `<button type="button" class="ib" data-tedit="qt|${E(q.id)}">고치기</button>` : ''}<button type="button" class="ib" data-trand>🔀 다른 거</button><span class="sp"></span><button type="button" class="ib dk" data-close>닫기</button></div>`);
  }
  function openThread(ref) {
    const ri = refInfo(ref);
    openDlg(`<h3>${ri.ico} ${E(ri.title)}</h3>${threadHtml(ref)}<div class="dacts"><span class="sp"></span><button type="button" class="ib dk" data-close>닫기</button></div>`);
  }

  /* ---------- 저장 ---------- */
  const SAVE = {
    pl(f, v, id) {
      if (!v.title) return '다짐을 적어 주세요.';
      if (!v.who) return '누구의 다짐인지 골라 주세요.';
      const r = db.put({ id: id || db.uid('pl'), t: 'pl', who: v.who, icon: v.icon || '🔥', title: v.title, freq: FREQ[v.freq] ? v.freq : 'd', why: v.why, arch: 0 });
      if (!id) { burst(null, null, ['🔥', '💪', '✨']); nextToast = ['새 다짐을 세웠어요! 💪', W.faceSrc(v.who === BOTH ? (me() || '진혁') : v.who, 'plan')]; }
      return r ? '' : '저장하지 못했어요.';
    },
    rv(f, v, id) {
      if (!v.good && !v.bad && !v.next) return '한 칸이라도 적어 주세요.';
      db.put({ id, t: 'rv', d: f.getAttribute('data-tmon'), w: f.getAttribute('data-tw'), good: v.good, bad: v.bad, next: v.next });
    },
    mo(f, v) { if (!v.text) return '문장을 적어 주세요.'; db.put({ id: 'motto', t: 'mo', text: v.text }); },
    gl(f, v) {
      const amount = v.amount ? parseWon(v.amount) : 0;
      if (v.amount && !(amount > 0)) return '목표 금액을 숫자로 적어 주세요. 예: 1억, 5000만';
      db.put({ id: 'goal', t: 'gl', title: v.title, amount: amount || 0, due: v.due || '' });
    },
    pj(f, v, id) {
      if (!v.name) return '이름을 적어 주세요.';
      const goal = v.goal ? parseWon(v.goal) : 0;
      if (v.goal && !(goal > 0)) return '목표 금액을 숫자로 적어 주세요. 예: 300만';
      db.put({ id: id || db.uid('pj'), t: 'pj', name: v.name, icon: v.icon || '💡', status: PJS[v.status] ? v.status : 'idea', who: v.who || BOTH, goal: goal || 0, due: v.due || '', desc: v.desc, next: v.next });
    },
    mn(f, v, id) {
      const a = parseWon(v.amt);
      if (!(a > 0)) return '금액을 숫자로 적어 주세요. 예: 35000, 5만';
      if (!v.d) return '날짜를 골라 주세요.';
      const amt = v.sign === '-' ? -a : a;
      db.put({ id: id || db.uid('mn'), t: 'mn', amt, d: v.d, p: v.p || '', w: v.who || me() || BOTH, memo: v.memo });
      const who = W.isSib(v.who) ? v.who : (me() || '진혁');
      if (!id && amt > 0) { burst(null, null, ['💰', '💸', '🪙', '✨']); nextToast = [`+${won(amt)} 벌었다! 💰`, W.faceSrc(who, 'money')]; }
      else if (!id) nextToast = [`${won(amt)} 썼어요 — 기록 완료`, W.faceSrc(who, 'oops')];
    },
    qt(f, v, id) {
      if (!v.text) return '문장을 적어 주세요.';
      db.put({ id: id || db.uid('qt'), t: 'qt', text: v.text, src: v.src, note: v.note });
      if (!id) { burst(null, null, ['✍️', '✨', '📖', '💡']); nextToast = ['명언을 남겼어요 ✍️', W.faceSrc(me() || '도아', 'idea')]; }
    }
  };

  /* ---------- 다시 그리기 ---------- */
  function viewRedraw() { if (W.redraw) W.redraw(); }
  function draw(view, anchor) {
    const v = $('ops-view'); if (!v) return;
    if (view === 'home') { v.innerHTML = homeHtml(); seen(Date.now()); }
    else if (view === 'pledge') v.innerHTML = pledgeHtml(monOf(anchor || today()));
    else if (view === 'money') v.innerHTML = moneyHtml();
    else if (view === 'quote') v.innerHTML = quoteHtml();
    badges();
  }
  function add(view) {
    if (needMe()) return;
    if (view === 'pledge') pledgeForm(null);
    else if (view === 'money') moneyForm(null);
    else if (view === 'quote') quoteForm(null);
  }

  /* ---------- 클릭 ---------- */
  function toggleCheck(b, e) {
    if (needMe()) return;
    const [pid, d, w] = b.getAttribute('data-tck').split('|');
    if (w !== me()) { W.toast(`${J(w, '이가')} 체크해야 해요 — 대신 응원을 보내 봐요 💌`); return; }
    if (d > today()) { W.toast('아직 오지 않은 날이에요'); return; }
    const id = 'ck|' + pid + '|' + d + '|' + w, r = db.get(id), on = !(r && r.v);
    db.put({ id, t: 'ck', p: pid, d, w, v: on ? 1 : 0 });
    if (on) {
      const pl = db.get(pid), st = pl ? streak(pl, w).n : 0;
      burst(e.clientX, e.clientY, st && st % 7 === 0 ? ['🏆', '🔥', '🎉', '👑'] : null);
      const pls = pledgesOf(w), allDone = d === today() && pls.length > 0 && pls.every(p => isCk(p.id, d, w));
      if (allDone) celebrate(w, `${sib(w).char}, 오늘 다짐 완료! 🎉`);
      else if (pl) W.toast(st >= 2 ? `${pl.title} ${st}${weekly(pl) ? '주' : '일'} 연속! 🔥` : `${pl.title} 체크! 🔥`, W.faceSrc(w, st >= 7 ? 'great' : 'happy'));
    }
    viewRedraw();
  }
  function toggleTask(id, e) {
    const r = W.opsAll().find(x => x.id === id); if (!r) return;
    const nx = r.status === 'done' ? 'todo' : r.status === 'doing' ? 'done' : 'doing';
    W.post('/admin/opscal/status', { id, status: nx }).then(j => {
      if (!j.ok) { W.toast(j.message || '바꾸지 못했어요'); return; }
      if (nx === 'done') { burst(e.clientX, e.clientY); W.toast(`‘${r.title}’ 끝! ✓`, W.faceSrc(W.isSib(r.who) ? r.who : (me() || '진혁'), 'great')); }
      viewRedraw();
    });
  }
  function sendCheer(w, input) {
    if (needMe()) return;
    const text = (input && input.value || '').trim();
    if (!text) { if (input) input.focus(); W.toast('응원 한마디를 적어 주세요'); return; }
    db.put({ id: db.uid('cm'), t: 'cm', ref: 'u:' + w, text: text.slice(0, 200) });
    input.value = '';
    burst(null, null, ['💌', '💖', '✨', '🙌']);
    W.toast(`${w}(${sib(w).char})에게 응원을 보냈어요 💌`, W.faceSrc(me(), 'cool'));
    viewRedraw();
  }
  function edit(spec) {
    const [k, a, b] = spec.split('|');
    if (k === 'mo') return mottoForm();
    if (k === 'gl') return goalForm();
    if (needMe()) return;
    if (k === 'pl') { const r = db.get(a); if (r) pledgeForm(r); }
    else if (k === 'rv') rvForm(a, b);
    else if (k === 'qt') { const r = db.get(a); if (r) quoteForm(r); }
  }
  function addSpec(spec) {
    if (needMe()) return;
    const [k, a] = spec.split('|');
    if (k === 'pl') pledgeForm(null, a);
    else if (k === 'pj') projectForm(null, a);
    else if (k === 'mn') moneyForm(null, a);
    else if (k === 'qt') quoteForm(null);
  }
  function randomQuote() {
    const qs = db.all('qt'); if (!qs.length) { W.toast('아직 적은 명언이 없어요'); return; }
    openQuote(qs[Math.floor(Math.random() * qs.length)].id);
  }

  document.addEventListener('click', e => {
    const q = s => e.target.closest(s); let b;
    if ((b = q('[data-tpick] [data-pv]'))) {
      const g = b.closest('[data-tpick]'), name = g.getAttribute('data-tpick'), f = g.closest('form');
      g.querySelectorAll('[data-pv]').forEach(x => x.classList.toggle('on', x === b));
      const inp = f && f.querySelector('input[type=hidden][name="' + name + '"]'); if (inp) inp.value = b.getAttribute('data-pv');
      return;
    }
    if ((b = q('[data-tcm-send]'))) { sendComment(b.closest('[data-tthr]')); return; }
    if ((b = q('[data-tcm-del]'))) { if (confirm('이 댓글을 지울까요?')) { db.del(b.getAttribute('data-tcm-del')); rethreads(); viewRedraw(); } return; }
    if ((b = q('[data-thrt]'))) { e.stopPropagation(); toggleHeart(b, e.clientX, e.clientY); return; }
    if ((b = q('[data-tck]'))) { toggleCheck(b, e); return; }
    if ((b = q('[data-ttk]'))) { toggleTask(b.getAttribute('data-ttk'), e); return; }
    if ((b = q('[data-tcheer]'))) { const w = b.getAttribute('data-tcheer'); sendCheer(w, b.parentNode.querySelector('[data-tcheer-in]')); return; }
    if ((b = q('[data-tthread]'))) { openThread(b.getAttribute('data-tthread')); return; }
    if ((b = q('[data-ttodo]'))) {
      const p = db.get(b.getAttribute('data-ttodo')); if (!p || !p.next) return;
      W.post('/admin/opscal/save', { kind: 'task', day: today(), title: `[${p.name}] ${p.next}`, who: p.who || me() || '', status: 'todo' }).then(j => { W.toast(j.ok ? '오늘 할 일로 넣었어요 🗓' : (j.message || '넣지 못했어요')); viewRedraw(); });
      return;
    }
    if ((b = q('[data-tstart]'))) { const p = db.get(b.getAttribute('data-tstart')); if (p && !needMe()) { db.put({ id: p.id, status: 'doing' }); burst(e.clientX, e.clientY, ['🚀', '✨', '💪']); W.toast(`‘${p.name}’ 시작! 🚀`); viewRedraw(); } return; }
    if ((b = q('[data-tdel]'))) {
      const id = b.getAttribute('data-tdel'), r = db.get(id); if (!r) return;
      const extra = r.t === 'pj' ? '\n(이 프로젝트의 돈 기록은 남고, 프로젝트 없음으로 바뀌어요)' : r.t === 'pl' ? '\n(체크 기록도 같이 안 보이게 돼요. 잠깐 쉬려면 "보관함으로"를 쓰세요)' : '';
      if (!confirm('지울까요? 되돌릴 수 없어요.' + extra)) return;
      if (r.t === 'pj') db.all('mn').filter(x => x.p === id).forEach(x => db.put({ id: x.id, p: '' }));
      db.del(id); closeT(); W.toast('지웠어요'); viewRedraw(); return;
    }
    if ((b = q('[data-tarch]'))) { db.put({ id: b.getAttribute('data-tarch'), arch: 1 }); closeT(); W.toast('보관함에 넣었어요'); viewRedraw(); return; }
    if ((b = q('[data-tunarch]'))) { db.put({ id: b.getAttribute('data-tunarch'), arch: 0 }); W.toast('다시 꺼냈어요'); viewRedraw(); return; }
    if ((b = q('[data-tedit]'))) { edit(b.getAttribute('data-tedit')); return; }
    if ((b = q('[data-tadd]'))) { addSpec(b.getAttribute('data-tadd')); return; }
    if ((b = q('[data-tnew]'))) { if (!needMe()) W.openNew(today(), 'task', b.getAttribute('data-tnew')); return; }
    if ((b = q('[data-topen]'))) { const [id, d] = b.getAttribute('data-topen').split('|'); W.openById(id, d); return; }
    if ((b = q('[data-tmn]'))) { const r = db.get(b.getAttribute('data-tmn')); if (r) moneyForm(r); return; }
    if ((b = q('[data-tpj]'))) { if (q('button, a, input')) return; const r = db.get(b.getAttribute('data-tpj')); if (r) projectForm(r); return; }
    if ((b = q('[data-tq]'))) { if (q('button, a')) return; openQuote(b.getAttribute('data-tq')); return; }
    if ((b = q('[data-tqboth]'))) { qBoth = !qBoth; viewRedraw(); return; }
    if ((b = q('[data-trand]'))) { randomQuote(); return; }
    if ((b = q('[data-tgo]'))) { const g = b.getAttribute('data-tgo').split('|'); if (g[0]) W.go(g[0], g[1]); return; }
  });
  document.addEventListener('keydown', e => {
    const t = e.target;
    if (e.key !== 'Enter' || e.isComposing || e.keyCode === 229) return;
    if (t.matches && t.matches('[data-tcheer-in]')) { e.preventDefault(); sendCheer(t.getAttribute('data-tcheer-in'), t); }
    else if (t.matches && t.matches('.thr-tx') && !e.shiftKey && innerWidth > 820) { e.preventDefault(); sendComment(t.closest('[data-tthr]')); }
  });
  document.addEventListener('input', e => {
    const t = e.target;
    if (t.matches && t.matches('.thr-tx')) { t.style.height = 'auto'; t.style.height = Math.min(200, t.scrollHeight + 4) + 'px'; t.style.overflowY = t.scrollHeight > 200 ? 'auto' : 'hidden'; }
    if (t.matches && t.matches('[data-twon]')) { const pv = t.parentNode.querySelector('.wonpv'), n = parseWon(t.value); if (pv) pv.textContent = t.value ? (n > 0 ? '= ' + won(n) : '숫자로 적어 주세요') : ''; }
  });
  $('dlg-t').addEventListener('submit', e => {
    e.preventDefault();
    const f = e.target, k = f.getAttribute('data-tform'), fn = SAVE[k]; if (!fn) return;
    if (k !== 'mo' && k !== 'gl' && needMe()) return;
    const v = {}; new FormData(f).forEach((x, key) => { v[key] = String(x).trim(); });
    const err = fn(f, v, f.getAttribute('data-tid') || '');
    const box = f.querySelector('.ops-err');
    if (err) { box.textContent = err; box.hidden = false; return; }
    closeT(); W.toast(nextToast ? nextToast[0] : '저장했어요', nextToast && nextToast[1]); nextToast = null; viewRedraw();
  });

  W.T = { draw, add, badges, thread: threadHtml, cc, av, burst };
})();
