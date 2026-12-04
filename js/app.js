/* ============================================
   노씨 남매 프로젝트 — app.js  (저장 · 둘이 같이 쓰는 동기화 · 플래너 로컬 서버)
   화면: js/planner.js(주간·월간 플래너 — 예전 THE WEEKLY Times) + js/together.js(오늘·다짐·돈 프로젝트·명언·댓글)
   저장: localStorage(이 기기) + 구글 Apps Script(PIN — tools/apps-script.gs 그대로). 진혁·도아가 같은 PIN 을 쓴다.

   둘이 동시에 고쳐도 잃지 않게:
     · 시트에 올리기 전에 꼭 시트 것을 먼저 받아, 항목(id)마다 '나중에 고친 쪽'으로 합친 뒤 올린다.
     · 지운 항목은 {id, del:1} 표시를 400일 남겨 다른 기기에서 되살아나지 않게 한다.
     · 플래너 항목은 state.ops_0…, 남매 기능(다짐·체크·돈·명언·댓글…)은 state.sib_0… 에 3만 자씩 나눠 담는다
       (서버가 4만 자 넘는 칸을 다시 못 붙이는 버그가 있어서).
   예전 대시보드·사람 관리(crm)·체중 같은 예전 개인 데이터는 2026-12-03 에 구글 드라이브 사본으로 백업한 뒤 시트에서 지웠다.
   이 기기에 남아 있어도 읽을 때 버리고(dropOld), 다시 올리지 않으며, 시트에서 다시 보이면 깨끗한 상태로 덮어 지운다(hasOld).
   ============================================ */
(function () {
  'use strict';

  const KEY = 'myhome.v1';
  const API_KEY = 'myhome.api2';
  const PIN_KEY = 'myhome.pin';
  const ME_KEY = 'myhome.me';
  const WHOF_KEY = 'myhome.whoF';
  const VIEW_KEY = 'myhome.view';
  const APP_VER = '20261204b';
  /** 저장 서버 주소. 서버가 PIN을 확인하므로 주소가 공개돼도 내용은 열리지 않는다. */
  const DEFAULT_API = 'https://script.google.com/macros/s/AKfycby-lVpo55ltoCZupAziQQrs_OeLUhPMM1h98HfJcZhDEX6ZlvoHQFCGyGaA0F9qmF-YKw/exec';
  const PART_MAX = 30000;
  const KEEP_DEAD = 400 * 86400000;
  /** 시트·이 기기에 남기는 칸 — 플래너(ops)·남매 기능(sib)·저장 시각뿐. 나머지는 예전 개인 데이터라 버린다 */
  const KEEP = /^(ops|sib)(_\d+)?$|^savedAt$/;
  function dropOld(s) { let n = 0; Object.keys(s).forEach(k => { if (!KEEP.test(k)) { delete s[k]; n++; } }); return n; }
  /** 시트에서 받은 것에 예전 데이터가 (빈 값이 아닌 채로) 남아 있나 — 서버는 todos·qty·weight 같은 칸을 비어 있어도 늘 돌려준다 */
  function hasOld(r) {
    return Object.keys(r).some(k => {
      if (KEEP.test(k)) return false;
      const v = r[k];
      if (v == null || v === false || v === '') return false;
      if (Array.isArray(v)) return v.length > 0;
      if (typeof v === 'object') return Object.keys(v).length > 0;
      return true;
    });
  }
  /** 남매 — 이름 · 캐릭터 · 색. 진혁=노돌콩(동생 · 고글 쓴 다람쥐 · 골드), 도아=노돈이(누나 · 리본 단 다람쥐 · 버건디).
      캐릭터 이름은 사용자가 정해 준 것(2026-12-04) — 시트 이름표(노돈이·노라콩)와 다르다. 그림 파일 이름(key: don-* = 진혁, ra-* = 도아)은 시트 때 그대로.
      color 는 채움색, ink 는 흰 바탕 글자색, soft 는 옅은 바탕 */
  const SIBS = [
    { name: '진혁', full: '노진혁', ini: '진', char: '노돌콩', role: '동생', key: 'don', color: '#d4930f', ink: '#9a6400', soft: '#fff1d1',
      traits: ['실행력 200%', '돈 버는 거에 진심', '아이디어 폭격기', '리스크도 일단 GO!', '누나와 함께라면 떼돈도 가능!'] },
    { name: '도아', full: '노도아', ini: '도', char: '노돈이', role: '누나', key: 'ra', color: '#a3243b', ink: '#a3243b', soft: '#fbe5e9',
      traits: ['전략가 & 큰 그림', '사업 기획·운영의 달인', '수익 관리와 리스크 컨트롤', '냉철하지만 동생에겐 한없이 든든', '돈도, 성공도, 동생도 다 챙긴다!'] }
  ];
  /** 기분 → 캐릭터 표정 파일 (img/chars/{key}-{표정}.webp) */
  const MOOD = {
    don: { base: 'base', happy: 'yay', great: 'wow', idea: 'idea', plan: 'focus', cool: 'cool', money: 'money', moved: 'moved', oops: 'oops', angry: 'angry', sad: 'oops' },
    ra: { base: 'base', happy: 'happy', great: 'love', idea: 'think', plan: 'plan', cool: 'wink', money: 'money', moved: 'moved', oops: 'annoyed', angry: 'annoyed', sad: 'sad' }
  };
  const faceSrc = (w, mood) => { const s = SIBS.find(x => x.name === w); return s ? `img/chars/${s.key}-${MOOD[s.key][mood] || 'base'}.webp` : 'img/chars/both.webp'; };
  const BOTH = '같이';
  const WHO = ['진혁', '도아', BOTH];
  const isSib = n => n === '진혁' || n === '도아';
  const HL_COLORS = ['#fff176', '#ffcc80', '#f8bbd0', '#c5e1a5', '#b3e5fc', '#d1c4e9', '#ffab91', '#cfd8dc'];
  const KINDS = ['event', 'task', 'memo', 'wmemo'];
  const STATUS = ['todo', 'doing', 'done'];
  const DAY = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
  const HM = /^([01]\d|2[0-3]):[0-5]\d$/;
  const COLOR = /^#[0-9a-f]{6}$/i;

  function ls(k, v) {
    try {
      if (v === undefined) return localStorage.getItem(k) || '';
      if (v) localStorage.setItem(k, v); else localStorage.removeItem(k);
    } catch (e) { return ''; }
    return v;
  }
  let meName = ls(ME_KEY); if (!isSib(meName)) meName = '';
  const ME = { by: meName || '나', email: '' };
  let whoF = ls(WHOF_KEY); if (WHO.indexOf(whoF) < 0) whoF = '';

  /* ---------- 상태 ---------- */
  let state = loadLocal();
  let OPS = unpackOps(state);
  let SIB = unpackSib(state);
  let dbVer = 1;
  let apiUrl = DEFAULT_API;
  let pin = '';
  try {
    const ov = localStorage.getItem(API_KEY) || '';
    apiUrl = (ov && ov !== DEFAULT_API) ? ov : DEFAULT_API;
    pin = localStorage.getItem(PIN_KEY) || '';
  } catch (e) { apiUrl = DEFAULT_API; pin = ''; }

  function loadLocal() {
    try {
      const s = JSON.parse(localStorage.getItem(KEY) || '{}');
      if (!s || typeof s !== 'object' || Array.isArray(s)) return {};
      if (dropOld(s)) localStorage.setItem(KEY, JSON.stringify(s));   // 이 기기에 남은 예전 데이터도 바로 지운다
      return s;
    } catch (e) { return {}; }
  }
  function fixItem(r) {
    return {
      id: String(r.id), kind: KINDS.indexOf(r.kind) >= 0 ? r.kind : 'event', day: String(r.day),
      start: r.start || '', end: r.end || '', title: r.title || '', memo: r.memo || '', owner: r.owner || '',
      who: WHO.indexOf(r.who) >= 0 ? r.who : '',
      status: r.status || '', doneAt: Number(r.doneAt) || 0, origDay: r.origDay || '', carried: Number(r.carried) || 0,
      repeat: r.repeat || '', until: r.until || '', skips: Array.isArray(r.skips) ? r.skips : [],
      created: Number(r.created) || Date.now(), createdBy: r.createdBy || '', updated: Number(r.updated) || Number(r.created) || Date.now(), updatedBy: r.updatedBy || ''
    };
  }
  function readParts(s, prefix) {
    const m = (s[prefix] && typeof s[prefix] === 'object') ? s[prefix] : {};
    const n = Number(m.parts) || 0;
    let raw = [];
    for (let i = 0; i < n; i++) { const p = s[prefix + '_' + i]; if (Array.isArray(p)) raw = raw.concat(p); }
    return { m, raw };
  }
  /** 플래너 항목 — 살아 있는 것(items)과 지운 표시(dead: id → 지운 때) */
  function unpackOps(s) {
    const { m, raw } = readParts(s, 'ops');
    const live = new Map(), dead = new Map();
    raw.forEach(r => {
      if (!r || !r.id) return;
      const id = String(r.id), t = Number(r.updated) || 0;
      if (r.del) { if (!dead.has(id) || dead.get(id) < t) dead.set(id, t); return; }
      if (!DAY.test(String(r.day))) return;
      const it = fixItem(r), o = live.get(id);
      if (!o || o.updated < it.updated) live.set(id, it);
    });
    dead.forEach((t, id) => { const it = live.get(id); if (it) { if (it.updated <= t) live.delete(id); else dead.delete(id); } });
    return {
      items: Array.from(live.values()), dead,
      people: Array.isArray(m.people) ? m.people.filter(p => p && p.name && COLOR.test(p.color)) : [],
      peopleAt: Number(m.peopleAt) || 0,
      lastCarry: typeof m.lastCarry === 'string' ? m.lastCarry : ''
    };
  }
  /** 남매 기능 기록 — {id, t(종류), …, c 만든 때, a 만든 사람, u 고친 때, b 고친 사람} */
  function unpackSib(s) {
    const { raw } = readParts(s, 'sib');
    const recs = new Map(), dead = new Map();
    raw.forEach(r => {
      if (!r || !r.id) return;
      const id = String(r.id), u = Number(r.u) || 0;
      if (r.del) { if (!dead.has(id) || dead.get(id) < u) dead.set(id, u); return; }
      if (!r.t) return;
      const o = recs.get(id);
      if (!o || (Number(o.u) || 0) < u) recs.set(id, r);
    });
    dead.forEach((t, id) => { const r = recs.get(id); if (r) { if ((Number(r.u) || 0) <= t) recs.delete(id); else dead.delete(id); } });
    return { recs, dead };
  }
  function packList(prefix, list) {
    const re = new RegExp('^' + prefix + '_\\d+$');
    Object.keys(state).forEach(k => { if (re.test(k)) delete state[k]; });
    const parts = []; let cur = [], len = 2;
    list.forEach(it => {
      const l = JSON.stringify(it).length + 1;
      if (cur.length && len + l > PART_MAX) { parts.push(cur); cur = []; len = 2; }
      cur.push(it); len += l;
    });
    if (cur.length) parts.push(cur);
    parts.forEach((p, i) => { state[prefix + '_' + i] = p; });
    return parts.length;
  }
  function pruneDead(dead) { const lim = Date.now() - KEEP_DEAD; dead.forEach((t, id) => { if (t < lim) dead.delete(id); }); }
  function pack() {
    dropOld(state);
    pruneDead(OPS.dead); pruneDead(SIB.dead);
    const ol = OPS.items.slice(); OPS.dead.forEach((t, id) => ol.push({ id, del: 1, updated: t }));
    state.ops = { v: 2, parts: packList('ops', ol), people: OPS.people, peopleAt: OPS.peopleAt, lastCarry: OPS.lastCarry };
    const sl = Array.from(SIB.recs.values()); SIB.dead.forEach((t, id) => sl.push({ id, del: 1, u: t }));
    state.sib = { v: 1, parts: packList('sib', sl) };
  }
  function saveLocal() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) {}
  }
  let pendingSave = null, dirty = false;
  /** 이 기기에 먼저 저장하고, PIN 이 있으면 1.5초 뒤 시트에도(받아서 합친 뒤) */
  function save() {
    pack(); saveLocal(); dbVer++;
    if (!pin) return;
    dirty = true;
    clearTimeout(pendingSave);
    setSync('저장 대기 중…', 'wait');
    pendingSave = setTimeout(() => sync({ silent: true }), 1500);
  }

  /* ---------- 날짜 잔손 (서버 opscal.js 와 같게 'YYYY-MM-DD' 글자, UTC 로 셈) ---------- */
  const p2 = n => (n < 10 ? '0' : '') + n;
  const toD = d => new Date(Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10)));
  const ofD = t => t.getUTCFullYear() + '-' + p2(t.getUTCMonth() + 1) + '-' + p2(t.getUTCDate());
  const addDays = (d, n) => { const t = toD(d); t.setUTCDate(t.getUTCDate() + n); return ofD(t); };
  const mondayOf = d => { const t = toD(d); const w = (t.getUTCDay() + 6) % 7; t.setUTCDate(t.getUTCDate() - w); return ofD(t); };
  const todayStr = () => { const d = new Date(); return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()); };
  const WD = ['일', '월', '화', '수', '목', '금', '토'];
  const dayLabel = d => { const t = toD(d); return (t.getUTCMonth() + 1) + '/' + t.getUTCDate() + ' (' + WD[t.getUTCDay()] + ')'; };
  function weekNo(d) {
    const t = toD(d); const w = (t.getUTCDay() + 6) % 7; t.setUTCDate(t.getUTCDate() - w + 3);
    const y0 = new Date(Date.UTC(t.getUTCFullYear(), 0, 4));
    return 1 + Math.round(((t - y0) / 86400000 - 3 + ((y0.getUTCDay() + 6) % 7)) / 7);
  }
  const s = (v, n) => String(v == null ? '' : v).slice(0, n);
  /** 받침 따라 조사 붙이기 — josa('진혁','이가') → '진혁이', josa('도아','이가') → '도아가'. pair: 이가·은는·을를·과와·으로로·아야 */
  function josa(w, pair) {
    w = String(w || ''); const c = w.charCodeAt(w.length - 1);
    const fin = c >= 0xac00 && c <= 0xd7a3 ? (c - 0xac00) % 28 : 0;
    if (pair === '으로로') return w + (fin && fin !== 8 ? '으로' : '로');
    return w + (fin ? pair[0] : pair.slice(1));
  }
  function esc(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }

  /* ---------- 플래너 로컬 서버 (opscal.js 를 옮긴 것) ---------- */
  const byDay = (a, b) => a.day < b.day ? -1 : a.day > b.day ? 1 : (a.start < b.start ? -1 : a.start > b.start ? 1 : a.created - b.created);
  // 화면에 주는 모양 — 반복 일정은 날짜마다 펼친 것(series 1, baseDay = 처음 날)
  function out(r, day) {
    const o = Object.assign({}, r); delete o.skips;
    o.series = day ? 1 : 0; o.baseDay = r.day; if (day) o.day = day;
    return o;
  }
  // 반복 일정 펼치기 — 기간 안에 드는 날마다 한 줄
  function expand(rows, from, to) {
    const res = [];
    for (const r of rows) {
      if (!r.repeat) { if (r.day >= from && r.day <= to) res.push(out(r)); continue; }
      if (r.day > to || (r.until && r.until < from)) continue;
      const skips = new Set(r.skips);
      const end = r.until && r.until < to ? r.until : to;
      const push = d => { if (d >= from && d <= end && !skips.has(d)) res.push(out(r, d)); };
      if (r.repeat === 'weekly') {
        let d = r.day;
        if (d < from) { const k = Math.floor((toD(from) - toD(d)) / (7 * 86400000)); d = addDays(d, 7 * k); }
        for (let i = 0; i < 120 && d <= end; i++, d = addDays(d, 7)) push(d);
      } else if (r.repeat === 'monthly') {
        const b = toD(r.day), dd = b.getUTCDate();
        for (let k = 0; k < 600; k++) {
          const t = new Date(Date.UTC(b.getUTCFullYear(), b.getUTCMonth() + k, dd));
          if (t.getUTCDate() !== dd) continue;       // 그달에 그 날짜가 없다(31일 등)
          const d = ofD(t); if (d > end) break; push(d);
        }
      }
    }
    return res.sort(byDay);
  }
  const findRow = id => OPS.items.find(r => r.id === id) || null;
  function killRow(id, t) { OPS.items = OPS.items.filter(r => r.id !== id); OPS.dead.set(id, t || Date.now()); }
  // 지난 못 한 일 → 이번 주 월요일로 (몇 번 돌려도 같다)
  function carryOver(toMonday, by) {
    let n = 0; const t = Date.now();
    OPS.items.forEach(r => {
      if (r.kind !== 'task' || r.status === 'done' || r.repeat || r.day >= toMonday) return;
      if (!r.origDay) r.origDay = r.day;
      r.carried += 1; r.day = toMonday; r.updated = t; r.updatedBy = by || '월요일 자동 이월'; n++;
    });
    return n;
  }
  const ok = o => Object.assign({ ok: true, _st: 200 }, o);
  const bad = (st, error, message) => ({ _st: st, error, message });

  function apiGet(path) {
    const u = new URL(path, 'http://x'), q = k => u.searchParams.get(k) || '';
    const act = (u.pathname.match(/^\/admin\/opscal(?:\/(search|done|weekly))?$/) || [])[1];
    if (act === undefined && u.pathname !== '/admin/opscal') return bad(404, 'not-found');
    if (!act) {
      const from = q('from'), to = q('to');
      if (!DAY.test(from) || !DAY.test(to) || to < from) return bad(400, 'range');
      const overdue = OPS.items.filter(r => r.kind === 'task' && r.status !== 'done' && !r.repeat && r.day < from).sort(byDay).slice(-200).map(r => out(r));
      return ok({ me: ME, today: todayStr(), items: expand(OPS.items, from, to), overdue, people: OPS.people, colors: HL_COLORS });
    }
    if (act === 'search') {
      const k = q('q').trim().slice(0, 40).toLowerCase();
      if (!k) return ok({ items: [] });
      const has = v => String(v || '').toLowerCase().indexOf(k) >= 0;
      return ok({ items: OPS.items.filter(r => has(r.title) || has(r.memo) || has(r.owner) || has(r.who)).sort((a, b) => a.day < b.day ? 1 : a.day > b.day ? -1 : 0).slice(0, 100).map(r => out(r)) });
    }
    if (act === 'done') {
      const before = DAY.test(q('before')) ? q('before') : '9999-12-31';
      const all = OPS.items.filter(r => r.kind === 'task' && r.status === 'done');
      const rs = all.filter(r => r.day < before).sort((a, b) => a.day < b.day ? 1 : a.day > b.day ? -1 : b.doneAt - a.doneAt);
      let items = rs.slice(0, 60), more = rs.length > 60;
      // 같은 날짜가 두 쪽에 걸치지 않게 — 다음 쪽은 마지막 날짜 '앞'부터. 마지막 날의 나머지는 이 쪽에 다 싣는다.
      if (more) { const last = items[items.length - 1].day; items = items.filter(r => r.day !== last).concat(rs.filter(r => r.day === last)); }
      return ok({ me: ME, items: items.map(r => out(r)), next: more ? items[items.length - 1].day : '', total: all.length, people: OPS.people });
    }
    if (act === 'weekly') {
      const week = DAY.test(q('week')) ? mondayOf(q('week')) : addDays(mondayOf(todayStr()), -7);
      const w = weeklyMail(week);
      return ok({ week, subject: w.subject, html: w.html });
    }
    return bad(404, 'not-found');
  }

  function apiPost(path, body) {
    const act = (path.match(/^\/admin\/opscal\/(save|delete|status|move|people|carry|endrepeat)$/) || [])[1];
    body = body || {};
    const t = Date.now();
    if (act === 'save') {
      const kind = KINDS.indexOf(body.kind) >= 0 ? body.kind : 'event';
      let day = s(body.day, 10);
      const title = s(body.title, 200).trim(), memo = s(body.memo, 3000).trim(), owner = s(body.owner, 40).trim();
      const who = WHO.indexOf(body.who) >= 0 ? body.who : '';
      const start = kind === 'event' ? s(body.start, 5) : '', end = kind === 'event' ? s(body.end, 5) : '';
      const status = kind === 'task' ? (STATUS.indexOf(body.status) >= 0 ? body.status : 'todo') : '';
      const repeat = kind === 'event' && ['weekly', 'monthly'].indexOf(body.repeat) >= 0 ? body.repeat : '';
      const until = repeat ? s(body.until, 10) : '';
      if (!DAY.test(day)) return bad(400, 'day', '날짜를 골라 주세요.');
      if (kind === 'wmemo') day = mondayOf(day);
      if (until && (!DAY.test(until) || until < day)) return bad(400, 'until', '반복 끝 날짜가 시작보다 빨라요.');
      if ((start && !HM.test(start)) || (end && !HM.test(end))) return bad(400, 'time', '시간을 다시 골라 주세요.');
      if (end && !start) return bad(400, 'time', '시작 시간을 먼저 적어 주세요.');
      if (start && end && end < start) return bad(400, 'time', '끝나는 시간이 시작보다 빨라요.');
      const isMemo = kind === 'memo' || kind === 'wmemo';
      if (!isMemo && !title) return bad(400, 'title', '제목을 적어 주세요.');
      if (isMemo && !title && !memo) return bad(400, 'title', '메모를 적어 주세요.');
      let id = s(body.id, 40), r;
      if (id) {
        r = findRow(id);
        if (!r) return bad(404, 'gone', '이미 지워진 항목이에요.');
        // 반복 일정의 한 날을 열어 고쳐도 시작 날짜는 그대로(화면이 baseDay 를 보낸다). 반복 방식이 바뀌면 빼 둔 날(skips)은 지운다.
        const doneAt = status === 'done' ? (r.status === 'done' && r.doneAt ? r.doneAt : t) : 0;
        const skips = repeat && repeat === r.repeat ? r.skips : [];
        Object.assign(r, { kind, day, start, end, title, memo, owner, who, status, doneAt, repeat, until, skips, updated: t, updatedBy: ME.by });
      } else {
        id = 'oi_' + t.toString(36) + Math.random().toString(36).slice(2, 8);
        r = fixItem({ id, kind, day, start, end, title, memo, owner, who, status, doneAt: status === 'done' ? t : 0, repeat, until, created: t, createdBy: ME.by, updated: t, updatedBy: ME.by });
        OPS.items.push(r);
      }
      save();
      return ok({ item: out(r) });
    }
    if (act === 'delete') {
      const id = s(body.id, 40), day = s(body.day, 10);
      if (!id) return bad(400, 'missing');
      if (body.only && DAY.test(day)) {
        const r = findRow(id);
        if (r) { if (r.skips.indexOf(day) < 0) r.skips.push(day); r.skips = r.skips.slice(-300); r.updated = t; r.updatedBy = ME.by; save(); }
        return ok({});
      }
      killRow(id, t); save();
      return ok({});
    }
    if (act === 'endrepeat') {
      // 반복 끝내기 — from 부터 앞으로는 없애고 그 전 것은 남긴다. 시작 날부터 끝내면 통째로 지운다.
      const id = s(body.id, 40), from = s(body.from, 10), r = findRow(id);
      if (!r || !r.repeat) return bad(404, 'gone', '이미 지워진 반복 일정이에요.');
      if (!DAY.test(from)) return bad(400, 'missing');
      if (from <= r.day) { killRow(id, t); save(); return ok({ removed: 1 }); }
      const u = addDays(from, -1);
      if (!r.until || r.until > u) r.until = u;
      r.updated = t; r.updatedBy = ME.by; save();
      return ok({ removed: 0, item: out(r) });
    }
    if (act === 'status') {
      const id = s(body.id, 40), st = String(body.status || ''), r = findRow(id);
      if (!id || STATUS.indexOf(st) < 0) return bad(400, 'missing');
      if (!r || r.kind !== 'task') return bad(404, 'gone', '이미 지워진 할 일이에요.');
      r.status = st; r.doneAt = st === 'done' ? t : 0; r.updated = t; r.updatedBy = ME.by; save();
      return ok({ item: out(r) });
    }
    if (act === 'move') {
      const id = s(body.id, 40), day = s(body.day, 10), r = findRow(id);
      if (!id || !DAY.test(day)) return bad(400, 'missing');
      if (!r) return bad(404, 'gone', '이미 지워진 항목이에요.');
      if (r.repeat) return bad(400, 'series', '반복 일정은 열어서 날짜를 고쳐 주세요.');
      r.day = r.kind === 'wmemo' ? mondayOf(day) : day; r.updated = t; r.updatedBy = ME.by; save();
      return ok({ item: out(r) });
    }
    if (act === 'people') {
      const list = Array.isArray(body.people) ? body.people.slice(0, 30) : null;
      if (!list) return bad(400, 'missing');
      const seen = {}, clean = [];
      list.forEach(p => {
        const name = s(p && p.name, 20).trim().replace(/[|{}@]/g, ''), color = String((p && p.color) || '');
        if (!name || seen[name] || !COLOR.test(color)) return;
        seen[name] = 1; clean.push({ name, color: color.toLowerCase() });
      });
      OPS.people = clean; OPS.peopleAt = t; save();
      return ok({ people: OPS.people });
    }
    if (act === 'carry') {
      const n = carryOver(mondayOf(todayStr()), ME.by);
      if (n) save();
      return ok({ moved: n });
    }
    return bad(404, 'not-found');
  }

  /* ---------- 주간 마감 보고 (opscal.js weeklyMail 을 옮긴 것 — 메일로 보내지는 않고 미리보기만) ---------- */
  function hlMail(text, colors) {
    return esc(text).replace(/\{@([^|{}]{1,20})\|([^{}]{1,500})\}/g, (m0, who, tx) =>
      `<span style="background:${colors[who] || '#fff176'};padding:0 2px;border-radius:2px;">${tx}</span>`).replace(/\n/g, '<br>');
  }
  function weeklyMail(mon) {
    const sun = addDays(mon, 6), nMon = addDays(mon, 7), horizon = addDays(mon, 20);
    const people = OPS.people;
    const colors = {}; people.forEach(p => { colors[p.name] = p.color; });
    const byDC = (a, b) => a.day < b.day ? -1 : a.day > b.day ? 1 : a.created - b.created;
    const wk = OPS.items.filter(r => (r.kind === 'task' || r.kind === 'memo') && r.day >= mon && r.day <= sun).sort(byDC);
    const tasks = wk.filter(r => r.kind === 'task');
    const done = tasks.filter(r => r.status === 'done'), doing = tasks.filter(r => r.status === 'doing'), todo = tasks.filter(r => r.status !== 'done' && r.status !== 'doing');
    const dayMemos = wk.filter(r => r.kind === 'memo');
    const wmemo = OPS.items.filter(r => r.kind === 'wmemo' && r.day === mon).sort(byDC);
    const upcoming = expand(OPS.items, nMon, horizon).filter(r => r.kind === 'event' || (r.kind === 'task' && r.status !== 'done'));
    const upEv = upcoming.filter(r => r.kind === 'event'), upTask = upcoming.filter(r => r.kind === 'task');
    const total = OPS.items.filter(r => r.kind === 'task' && r.status === 'done').length;
    const tm = toD(mon), ts = toD(sun);
    const range = `${tm.getUTCFullYear()}. ${tm.getUTCMonth() + 1}. ${tm.getUTCDate()} (월) – ${ts.getUTCMonth() + 1}. ${ts.getUTCDate()} (일)`;
    const subject = `[노씨 남매] 주간 마감 ${tm.getUTCMonth() + 1}/${tm.getUTCDate()}~${ts.getUTCMonth() + 1}/${ts.getUTCDate()} — 완료 ${done.length} · 진행 ${doing.length} · 못 한 일 ${todo.length}`;
    const SITE = location.origin + location.pathname;

    const DISP = "'Jua','Apple SD Gothic Neo','Malgun Gothic',sans-serif";
    const SANS = "-apple-system,'Apple SD Gothic Neo','Malgun Gothic','Noto Sans KR',sans-serif";
    const pill = o => o ? `<span style="display:inline-block;font-size:11px;line-height:1;padding:4px 7px;border-radius:999px;background:${colors[o] || '#eeeeee'};color:#2b2b2b;font-weight:700;white-space:nowrap;">${esc(o)}</span>` : '';
    const sibOf = n => SIBS.find(x => x.name === n);
    const whoDot = w => {
      if (!w) return '';
      const sb = sibOf(w), bg = sb ? sb.ink : `linear-gradient(135deg,${SIBS[0].ink} 50%,${SIBS[1].ink} 50%)`;
      return `<span style="display:inline-block;width:18px;height:18px;border-radius:50%;background:${bg};color:#fff;font-size:10px;line-height:18px;text-align:center;font-weight:800;margin-right:5px;vertical-align:1px;">${sb ? sb.ini : '같'}</span>`;
    };
    const mark = { done: '&#10003;', doing: '&#9680;', todo: '&#9675;' };
    const line = (r, sym, extra) => `<tr>
      <td style="width:22px;padding:9px 0;vertical-align:top;font-size:14px;color:#2b2320;">${sym}</td>
      <td style="width:64px;padding:9px 6px 9px 0;vertical-align:top;font-size:12px;color:#8b7f76;white-space:nowrap;">${dayLabel(r.day)}</td>
      <td style="padding:9px 8px 9px 0;vertical-align:top;font-size:14px;line-height:1.55;color:#2b2320;">${whoDot(r.who)}${hlMail(r.title, colors)}${extra || ''}${r.memo ? `<div style="font-size:12px;color:#7a7268;margin-top:2px;">${hlMail(r.memo, colors)}</div>` : ''}</td>
      <td style="padding:9px 0;vertical-align:top;text-align:right;white-space:nowrap;">${pill(r.owner)}</td></tr>`;
    const table = (rows, empty) => rows ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;border-top:2px solid #2b2320;">${rows}</table>`
      : `<p style="margin:0;padding:12px 0;border-top:2px solid #2b2320;font-size:13px;color:#9a9288;">${empty}</p>`;
    const sep = '<tr><td colspan="4" style="border-bottom:1px dashed #e3d4c4;font-size:0;line-height:0;">&nbsp;</td></tr>';
    const rowsOf = (list, fn) => list.map(fn).join(sep);
    const section = (no, title, sub, content) => `
    <tr><td style="padding:28px 0 8px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
        <td style="font-family:${DISP};font-size:20px;color:#2b2320;"><span style="color:#ff6b5e;font-size:15px;margin-right:6px;">${no}</span>${title}</td>
        <td style="text-align:right;font-size:11px;color:#9a9288;letter-spacing:.06em;">${sub}</td></tr></table></td></tr>
    <tr><td>${content}</td></tr>`;
    const tile = (n, label, color) => `<td width="33%" style="padding:0 4px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:2px solid #efe3d6;border-radius:14px;background:#ffffff;"><tr><td style="padding:14px 6px 12px;text-align:center;">
      <div style="font-family:${DISP};font-size:34px;line-height:1;color:${color};">${n}</div>
      <div style="font-size:11px;letter-spacing:.12em;color:#5a544c;margin-top:6px;">${label}</div></td></tr></table></td>`;
    const carriedNote = r => r.carried ? ` <span style="font-size:11px;color:#b5651d;">↪ ${esc(dayLabel(r.origDay || r.day))}부터 ${r.carried}주째</span>` : '';
    const timeOf = r => r.start ? r.start + (r.end ? '–' + r.end : '') : '하루 종일';
    const evRows = rowsOf(upEv, r => `<tr>
      <td colspan="2" style="width:86px;padding:9px 6px 9px 0;vertical-align:top;font-size:12px;color:#8b7f76;white-space:nowrap;">${dayLabel(r.day)}<br><span style="color:#2b2320;font-weight:700;">${esc(timeOf(r))}</span></td>
      <td style="padding:9px 8px 9px 0;vertical-align:top;font-size:14px;line-height:1.55;color:#2b2320;">${whoDot(r.who)}${hlMail(r.title, colors)}${r.repeat ? ` <span style="font-size:11px;color:#9a9288;">${r.repeat === 'weekly' ? '매주' : '매월'}</span>` : ''}</td>
      <td style="padding:9px 0;vertical-align:top;text-align:right;white-space:nowrap;">${pill(r.owner)}</td></tr>`);
    const memos = wmemo.concat(dayMemos);
    const btn = (href, label, dark) => `<a href="${href}" target="_blank" style="display:inline-block;padding:13px 22px;margin:4px;border:2px solid #2b2320;border-radius:999px;background:${dark ? '#2b2320' : '#ffffff'};color:${dark ? '#ffffff' : '#2b2320'};font-size:13px;font-weight:700;text-decoration:none;">${label}</a>`;
    const legend = people.length ? `<p style="margin:18px 0 0;font-size:11px;color:#8b7f76;">분류 색 &nbsp;${people.map(p => `<span style="display:inline-block;margin:2px 6px 2px 0;"><span style="display:inline-block;width:10px;height:10px;background:${p.color};border-radius:3px;vertical-align:-1px;"></span> ${esc(p.name)}</span>`).join('')}</p>` : '';
    // 남매별 — 이 주에 끝낸 일 (같이 한 일은 둘 다에게)
    const perSib = SIBS.map(sb => {
      const mine = tasks.filter(r => r.who === sb.name || r.who === BOTH);
      const d = mine.filter(r => r.status === 'done').length;
      return `<td width="50%" style="padding:0 4px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${sb.soft};border-radius:14px;"><tr><td style="padding:12px 14px;font-size:13px;color:#2b2320;">
        <span style="display:inline-block;width:22px;height:22px;border-radius:50%;background:${sb.color};color:#fff;font-size:11px;line-height:22px;text-align:center;font-weight:800;vertical-align:middle;margin-right:6px;">${sb.ini}</span><b style="font-family:${DISP};font-size:16px;font-weight:400;vertical-align:middle;">${sb.name}</b>
        <span style="float:right;font-family:${DISP};font-size:18px;color:${sb.color};">완료 ${d}<span style="font-size:12px;color:#8b7f76;"> / ${mine.length}</span></span></td></tr></table></td>`;
    }).join('');

    const html = `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(subject)}</title>
<link href="https://fonts.googleapis.com/css2?family=Jua&display=swap" rel="stylesheet"></head>
<body style="margin:0;padding:0;background:#fff7ee;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#fff7ee;"><tr><td align="center" style="padding:24px 12px;">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;background:#fffdf9;border:2px solid #efe3d6;border-radius:22px;font-family:${SANS};color:#2b2320;">
  <tr><td style="padding:30px 34px 0;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
      <td style="font-size:12px;color:#8b7f76;font-weight:700;">진혁 &amp; 도아</td>
      <td style="text-align:right;font-size:11px;letter-spacing:.12em;color:#8b7f76;">WEEK ${weekNo(mon)} · ${tm.getUTCFullYear()}</td></tr></table>
    <div style="font-family:${DISP};font-size:36px;line-height:1.15;margin:10px 0 8px;color:#2b2320;"><span style="color:${SIBS[0].color};">노씨</span> <span style="color:${SIBS[1].color};">남매</span> 주간 마감</div>
    <div style="border-top:2px dashed #efe3d6;padding:9px 0 0;font-size:12px;color:#5a544c;">${range} &nbsp;·&nbsp; 이번 주 우리가 한 일</div>
  </td></tr>
  <tr><td style="padding:18px 30px 0;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
      ${tile(done.length, '완료', '#22b07d')}${tile(doing.length, '진행 중', '#d97706')}${tile(todo.length, '못 한 일', '#e5484d')}
    </tr></table>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:8px;"><tr>${perSib}</tr></table>
  </td></tr>
  <tr><td style="padding:0 34px 10px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0">
    ${section('1', '이번 주에 한 일', 'DONE', table(rowsOf(done, r => line(r, mark.done)), '이번 주에 완료한 일이 없어요.'))}
    ${section('2', '진행 중인 일', 'IN PROGRESS', table(rowsOf(doing, r => line(r, mark.doing, carriedNote(r))), '진행 중인 일이 없어요.'))}
    ${section('3', '완료하지 못한 일', 'CARRY OVER', (todo.length ? '<p style="margin:0 0 8px;font-size:12px;color:#7a7268;">다음 주 월요일 칸으로 넘어가요.</p>' : '') + table(rowsOf(todo, r => line(r, mark.todo, carriedNote(r))), '못 한 일이 없어요. 잘했어요!'))}
    ${section('4', '앞으로 일정', 'NEXT 2 WEEKS', table(evRows, '다음 두 주에 잡힌 일정이 없어요.'))}
    ${section('5', '앞으로 할 일', 'TO DO', table(rowsOf(upTask, r => line(r, r.status === 'doing' ? mark.doing : mark.todo, carriedNote(r))), '다음 두 주에 정해 둔 할 일이 없어요.'))}
    ${memos.length ? section('6', '메모', 'NOTES', `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#fff4c7;border-radius:12px;"><tr><td style="padding:12px 14px;font-size:13px;line-height:1.7;color:#3a352f;">${memos.map(r => `<div style="margin:0 0 6px;">${whoDot(r.who)}${r.kind === 'memo' ? `<b style="color:#8b7f76;font-weight:400;">${dayLabel(r.day)}</b> &nbsp;` : ''}${r.title ? `<b>${hlMail(r.title, colors)}</b> ` : ''}${hlMail(r.memo, colors)}</div>`).join('')}</td></tr></table>`) : ''}
  </table></td></tr>
  <tr><td style="padding:24px 30px 8px;text-align:center;">
    ${btn(SITE + '?view=done', '지금까지 한 일 (' + total + ')', true)}${btn(SITE, '노씨 남매 프로젝트 열기', false)}
  </td></tr>
  <tr><td style="padding:6px 34px 28px;">
    ${legend}
    <p style="margin:14px 0 0;padding-top:12px;border-top:2px dashed #efe3d6;font-size:11px;line-height:1.7;color:#9a9288;">노씨 남매 프로젝트가 만든 주간 마감이에요. 매주 월요일 아침에 못 한 일은 이번 주 월요일 칸으로 넘어가요.</p>
  </td></tr>
</table></td></tr></table></body></html>`;
    return { subject, html };
  }

  /* ---------- 화면들이 쓰는 창구 (window.MI) ---------- */
  const $ = id => document.getElementById(id);
  let toastT = null;
  const db = {
    get ver() { return dbVer; },
    get: id => SIB.recs.get(String(id)) || null,
    all(t) { const a = []; SIB.recs.forEach(r => { if (!t || r.t === t) a.push(r); }); return a; },
    /** 하나 넣거나 고치기 — 고친 때(u)·고친 사람(b), 처음이면 만든 때(c)·만든 사람(a) */
    put(rec) {
      const t = Date.now(), id = String(rec.id);
      const old = SIB.recs.get(id);
      const r = Object.assign({}, old || {}, rec, { id, u: t, b: ME.by });
      if (!old) { r.c = Number(rec.c) || t; r.a = rec.a || ME.by; }
      SIB.recs.set(id, r); SIB.dead.delete(id); save();
      return r;
    },
    del(id) { id = String(id); if (!SIB.recs.has(id)) return; SIB.recs.delete(id); SIB.dead.set(id, Date.now()); save(); },
    uid: p => p + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7)
  };
  const MI = window.MI = {
    API: '',
    ver: APP_VER,
    esc, josa,
    session: () => '',
    setAuth: () => {},
    /** 알림 — face 를 주면 캐릭터 얼굴과 함께 */
    toast(msg, face) {
      const t = $('toast'); if (!t) return;
      t.innerHTML = (face ? `<img src="${esc(face)}" alt="">` : '') + `<span>${esc(msg)}</span>`;
      t.classList.toggle('fc', !!face); t.classList.add('on');
      clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), face ? 2800 : 2400);
    },
    faceSrc,
    get(p) { try { return Promise.resolve(apiGet(p)); } catch (e) { return Promise.reject(e); } },
    post(p, b) { try { return Promise.resolve(apiPost(p, b)); } catch (e) { return Promise.reject(e); } },
    openSync() { openSyncDlg(); },
    // 남매
    SIBS, BOTH, WHO, isSib,
    sib: n => SIBS.find(x => x.name === n) || null,
    me: () => meName,
    other: () => meName ? SIBS.filter(x => x.name !== meName)[0].name : '',
    askMe() { openMeDlg(); },
    whoF(v) { if (v === undefined) return whoF; whoF = WHO.indexOf(v) >= 0 ? v : ''; ls(WHOF_KEY, whoF); return whoF; },
    lastView(v) { if (v === undefined) return ls(VIEW_KEY); ls(VIEW_KEY, v); return v; },
    db,
    opsAll: () => OPS.items,
    today: todayStr,
    redraw: null,   // planner.js 가 채운다
    T: null         // together.js 가 채운다
  };
  let redrawWait = false;
  /** 다시 그리기 — 화면 안 입력칸에 쓰는 중이면 다 쓰고 나서 */
  function redraw() {
    const a = document.activeElement, v = $('ops-view');
    if (a && v && v.contains(a) && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && a.value) {
      if (!redrawWait) { redrawWait = true; a.addEventListener('blur', () => { redrawWait = false; setTimeout(redraw, 0); }, { once: true }); }
      return;
    }
    if (MI.redraw) MI.redraw();
  }

  /* ---------- 동기화 (같은 서버·같은 PIN) ---------- */
  const OLD_MSG = '서버가 아직 옛 버전이에요. Apps Script에서 [배포] → [배포 관리] → ✏️ → 버전 "새 버전" → [배포]까지 해야 반영됩니다.';
  let syncing = false, again = false, lastPull = 0, retryT = null, settleT = null;

  function setSync(msg, kind) {
    kind = kind || 'none';
    const el = $('syncState'), badge = $('syncBadge');
    if (el) { el.textContent = msg; el.className = 'sync-state ' + kind; }
    if (badge) {
      badge.innerHTML = { ok: '☁️<span> 저장됨</span>', wait: '⏳<span> 저장 중</span>', err: '⚠️<span> 동기화 오류</span>', none: '🔒<span> 잠김</span>' }[kind];
      badge.className = 'sync-badge ' + kind;
      badge.title = msg;
    }
    if ($('pinForget')) $('pinForget').hidden = !pin;
    if ($('pinInput')) { $('pinInput').value = ''; $('pinInput').placeholder = pin ? '잠금 해제됨' : 'PIN'; }
  }

  async function callApi(action, extra) {
    const res = await fetch(apiUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(Object.assign({ action, pin }, extra || {}))
    });
    const data = await res.json();
    if (!data.ok) {
      const err = new Error(data.error || '서버 오류');
      err.badPin = !!data.badPin;
      err.oldVersion = String(data.error || '').indexOf('알 수 없는 action') >= 0;
      throw err;
    }
    return data;
  }

  /** 시트 것과 이 기기 것을 항목마다 합친다. ahead = 이 기기에만 있는(더 새) 것이 있어 올려야 함. got = 다른 사람이 바꾼 것 */
  function mergeRemote(remote) {
    const res = { ahead: false, got: [] };
    if (!remote || typeof remote !== 'object' || !(remote.savedAt || (remote.todos && remote.todos.length))) { res.ahead = true; return res; }
    const RO = unpackOps(remote), RS = unpackSib(remote);
    const theirs = (by, t, mine) => { if (by && by !== ME.by && (!mine || t > mine)) res.got.push(by); };
    // 플래너 항목
    const L = new Map(), R = new Map();
    OPS.items.forEach(r => L.set(r.id, { r, t: r.updated }));
    OPS.dead.forEach((t, id) => { const x = L.get(id); if (!x || x.t < t) L.set(id, { t }); });
    RO.items.forEach(r => R.set(r.id, { r, t: r.updated }));
    RO.dead.forEach((t, id) => { const x = R.get(id); if (!x || x.t < t) R.set(id, { t }); });
    const outO = new Map(R);
    L.forEach((x, id) => { const y = R.get(id); if (!y || x.t > y.t) { outO.set(id, x); res.ahead = true; } });
    R.forEach((y, id) => { const x = L.get(id); if (y.r && (!x || y.t > x.t)) theirs(y.r.updatedBy, y.t, x && x.t); });
    OPS.items = []; OPS.dead = new Map();
    outO.forEach((x, id) => { if (x.r) OPS.items.push(x.r); else OPS.dead.set(id, x.t); });
    if (OPS.peopleAt > RO.peopleAt) res.ahead = true;
    else { OPS.people = RO.people; OPS.peopleAt = RO.peopleAt; }
    if (OPS.lastCarry > RO.lastCarry) res.ahead = true; else OPS.lastCarry = RO.lastCarry;
    // 시트에 예전 개인 데이터가 다시 보이면(옛 판 기기가 올렸을 때) 깨끗한 상태로 다시 올려 지운다
    if (hasOld(remote)) res.ahead = true;
    // 남매 기록
    const LS = new Map(), RSm = new Map();
    SIB.recs.forEach((r, id) => LS.set(id, { r, t: Number(r.u) || 0 }));
    SIB.dead.forEach((t, id) => { const x = LS.get(id); if (!x || x.t < t) LS.set(id, { t }); });
    RS.recs.forEach((r, id) => RSm.set(id, { r, t: Number(r.u) || 0 }));
    RS.dead.forEach((t, id) => { const x = RSm.get(id); if (!x || x.t < t) RSm.set(id, { t }); });
    const outS = new Map(RSm);
    LS.forEach((x, id) => { const y = RSm.get(id); if (!y || x.t > y.t) { outS.set(id, x); res.ahead = true; } });
    RSm.forEach((y, id) => { const x = LS.get(id); if (y.r && (!x || y.t > x.t)) theirs(y.r.b, y.t, x && x.t); });
    SIB.recs = new Map(); SIB.dead = new Map();
    outS.forEach((x, id) => { if (x.r) SIB.recs.set(id, x.r); else SIB.dead.set(id, x.t); });
    // 플래너·남매 칸 말고는 버린다(예전 개인 데이터) — pack() 이 dropOld
    state = Object.assign({}, state, remote);
    pack(); saveLocal(); dbVer++;
    return res;
  }

  /** 받아서 합치고, 이 기기에 더 새 것이 있으면 올린다 */
  async function sync(opts) {
    opts = opts || {};
    if (!pin) return false;
    if (syncing) { again = true; return false; }
    clearTimeout(pendingSave); clearTimeout(retryT);
    syncing = true;
    const hadDirty = dirty; dirty = false;
    if (!opts.silent || hadDirty) setSync(hadDirty ? '저장 중…' : '불러오는 중…', 'wait');
    let okDone = false, failed = false;
    try {
      const data = await callApi('load', {});
      lastPull = Date.now();
      const res = mergeRemote(data.state || {});
      if (res.ahead || hadDirty) {
        pack(); await callApi('save', { state });
        // 둘이 거의 같은 때 올리면 나중 것이 먼저 것을 덮을 수 있다(받기→합치기→올리기 사이). 몇 초 뒤 한 번 더 받아 보고 빠진 게 있으면 다시 올린다.
        if (!opts.settle) { clearTimeout(settleT); settleT = setTimeout(() => sync({ silent: true, settle: true }), 6000 + Math.random() * 4000); }
      }
      okDone = true;
      setSync(`${res.ahead || hadDirty ? '저장됨' : '불러옴'} · ${new Date().toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' })}`, 'ok');
      if (res.got.length || opts.redraw) redraw();
      if (res.got.length) {
        const names = Array.from(new Set(res.got)).filter(isSib);
        if (names.length) MI.toast(`${josa(names.join('·'), '이가')} 바꾼 것 ${res.got.length}개를 불러왔어요 💌`, faceSrc(names[0], 'cool'));
      }
    } catch (err) {
      failed = true;
      if (hadDirty) dirty = true;
      if (err.oldVersion) forgetPin(OLD_MSG);
      else if (err.badPin) forgetPin(err.message);
      else {
        setSync('동기화 실패: ' + err.message + ' (이 기기에는 저장돼 있어요)', 'err');
        if (dirty) retryT = setTimeout(() => sync({ silent: true }), 60 * 1000);
      }
      MI.lastSyncError = err;
    } finally {
      syncing = false;
      if (again || (dirty && !failed)) { again = false; clearTimeout(pendingSave); pendingSave = setTimeout(() => sync({ silent: true }), 400); }
    }
    return okDone;
  }

  function forgetPin(msg) {
    pin = ''; dirty = false;
    try { localStorage.removeItem(PIN_KEY); } catch (e) {}
    setSync(msg || '잠겼습니다. PIN을 넣어주세요.', 'none');
    if ($('dlg-sync') && !$('dlg-sync').hidden) showSyncErr(msg || 'PIN이 맞지 않아요.');
  }

  /* ---------- 동기화 창 ---------- */
  function openSyncDlg() {
    $('syncVer').textContent = '버전 ' + APP_VER + (apiUrl === DEFAULT_API ? '' : ' · 사용자 지정 주소');
    $('apiUrl').value = apiUrl === DEFAULT_API ? '' : apiUrl;
    $('syncErr').hidden = true;
    $('dlg-sync').hidden = false;
    if (!pin) setTimeout(() => $('pinInput').focus(), 50);
  }
  function showSyncErr(msg) { const e = $('syncErr'); e.textContent = msg; e.hidden = !msg; }

  async function unlock() {
    const v = $('pinInput').value.trim();
    if (!v) { showSyncErr('PIN을 넣어주세요.'); $('pinInput').focus(); return; }
    showSyncErr('');
    const b = $('pinSave'); b.disabled = true; b.textContent = '확인 중…';
    pin = v;
    try { localStorage.setItem(PIN_KEY, v); } catch (e) {}
    const okDone = await sync({ redraw: true });
    b.disabled = false; b.textContent = '잠금 풀기';
    if (okDone) {
      autoCarry();
      $('dlg-sync').hidden = true;
      MI.toast('잠금을 풀었어요');
      if (!meName) setTimeout(openMeDlg, 200);
      return;
    }
    const err = MI.lastSyncError || new Error('알 수 없는 오류');
    if (!err.badPin && !err.oldVersion) {
      pin = '';
      try { localStorage.removeItem(PIN_KEY); } catch (e) {}
      const why = /fetch|network|load failed/i.test(err.message) ? '서버에 연결하지 못했어요. 인터넷이나 광고 차단 설정을 확인해 주세요. (' + err.message + ')' : '오류: ' + err.message;
      showSyncErr(why); setSync(why, 'err');
    }
  }

  function wireSync() {
    $('pinSave').addEventListener('click', unlock);
    $('pinInput').addEventListener('keydown', e => {
      if ((e.key === 'Enter' || e.keyCode === 13) && !e.isComposing) { e.preventDefault(); unlock(); }
    });
    $('pinForget').addEventListener('click', async () => {
      if (dirty) await sync({ silent: true });
      forgetPin('이 기기에서 잠갔어요. 다시 열려면 PIN을 넣으세요.');
    });
    $('apiSync').addEventListener('click', async () => {
      if (!pin) { showSyncErr('먼저 PIN을 넣어주세요.'); $('pinInput').focus(); return; }
      dirty = true;
      if (await sync({ redraw: true })) MI.toast('동기화했어요');
    });
    $('apiSave').addEventListener('click', () => {
      const v = $('apiUrl').value.trim();
      if (v && (v.indexOf('https://script.google.com/macros/s/') !== 0 || v.slice(-5) !== '/exec')) {
        showSyncErr('주소 형식이 달라요. https://script.google.com/macros/s/…/exec 형태여야 합니다.');
        return;
      }
      apiUrl = v || DEFAULT_API;
      try { v ? localStorage.setItem(API_KEY, v) : localStorage.removeItem(API_KEY); } catch (e) {}
      setSync('주소를 바꿨어요.', 'none');
      if (pin) sync({ redraw: true }); else showSyncErr('주소를 바꿨어요. PIN을 넣어주세요.');
    });
    $('syncReset').addEventListener('click', () => {
      if (!confirm('이 기기의 저장값을 지우고 최신 파일로 다시 엽니다. 시트(서버)에 저장된 내용은 그대로예요.')) return;
      try { localStorage.clear(); } catch (e) {}
      location.replace(location.pathname + '?r=' + Date.now());
    });
    $('exportBtn').addEventListener('click', () => {
      pack();
      const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = `nohsiblings-${todayStr()}.json`; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    });
    $('importFile').addEventListener('change', e => {
      const f = e.target.files[0]; if (!f) return;
      const r = new FileReader();
      r.onload = () => {
        try {
          const data = JSON.parse(r.result);
          if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('형식 오류');
          const D = unpackOps(data), DS = unpackSib(data);
          if (!confirm(`플래너 항목 ${D.items.length}개 · 남매 기록 ${DS.recs.size}개가 든 파일로 지금 내용을 통째로 바꿀까요?\n(다른 기기에도 이 내용으로 바뀌어요)`)) return;
          // 통째로 바꾸기 — 파일에 없는 것은 지운 표시를 남기고, 파일 것은 '방금 고친 것'으로 해서 다른 기기 것보다 앞서게
          const t = Date.now(), keepO = new Set(D.items.map(x => x.id)), keepS = new Set(DS.recs.keys());
          OPS.items.forEach(x => { if (!keepO.has(x.id)) OPS.dead.set(x.id, t); });
          SIB.recs.forEach((x, id) => { if (!keepS.has(id)) SIB.dead.set(id, t); });
          D.items.forEach(x => { x.updated = t; OPS.dead.delete(x.id); });
          DS.recs.forEach((x, id) => { x.u = t; SIB.dead.delete(id); });
          const deadO = OPS.dead, deadS = SIB.dead;
          state = data;
          OPS = { items: D.items, dead: deadO, people: D.people, peopleAt: t, lastCarry: D.lastCarry };
          SIB = { recs: DS.recs, dead: deadS };
          save(); redraw(); MI.toast('불러왔어요');
        } catch (err) { alert('불러오기 실패: ' + err.message); }
        e.target.value = '';
      };
      r.readAsText(f);
    });
  }

  /* ---------- 이 기기는 누구? ---------- */
  function renderMe() {
    const b = $('meBtn'); if (!b) return;
    const sb = MI.sib(meName);
    b.innerHTML = sb ? `<i class="av m pic" style="--c:${sb.color}"><img src="${faceSrc(sb.name, 'base')}" alt=""></i><span>${sb.name}</span>` : '<i class="av m q">?</i><span>누구세요?</span>';
    b.classList.toggle('need', !sb);
    document.documentElement.setAttribute('data-me', meName || '');
  }
  function openMeDlg() {
    const box = $('me-pick'); if (!box) return;
    box.innerHTML = SIBS.map(sb => `<button type="button" class="me-o${meName === sb.name ? ' on' : ''}" data-me="${sb.name}" style="--c:${sb.color};--ci:${sb.ink};--s:${sb.soft}"><img class="me-body" src="img/chars/${sb.key}-body-front.webp" alt="${sb.char}"><b>${sb.name}</b><small>${sb.char} · ${sb.role}</small><ul>${sb.traits.map(t => `<li>${esc(t)}</li>`).join('')}</ul></button>`).join('');
    const n = OPS.items.filter(r => !r.who).length;
    $('me-mig').innerHTML = n && meName ? `<details class="mig"><summary>'누구'가 비어 있는 예전 항목 ${n}개 정리하기</summary><p class="m">같이 쓰기 전에 만든 일정·할 일이에요. <b>내가 만든 것</b>이면 한 번에 내 것으로 정할 수 있어요. 아니면 그대로 두고 하나씩 열어서 바꿔도 돼요.</p><div class="dacts" style="margin-top:.4rem"><button type="button" class="ib" data-mig="${meName}">${n}개 모두 ${meName} 것으로</button><button type="button" class="ib" data-mig="${BOTH}">모두 같이 한 것으로</button></div></details>` : '';
    $('dlg-me').hidden = false;
  }
  function wireMe() {
    $('meBtn').addEventListener('click', openMeDlg);
    $('dlg-me').addEventListener('click', e => {
      const b = e.target.closest('[data-me]'), m = e.target.closest('[data-mig]');
      if (b) {
        meName = b.getAttribute('data-me'); ME.by = meName; ls(ME_KEY, meName); renderMe(); openMeDlg();
        const sb = MI.sib(meName);
        MI.toast(`${sb.char} ${josa(meName, '으로로')} 정했어요 — 반가워요 👋`, faceSrc(meName, 'happy')); redraw();
      }
      if (m) {
        const w = m.getAttribute('data-mig'), t = Date.now(); let n = 0;
        if (!confirm(`'누구'가 빈 예전 항목을 모두 '${w}' 것으로 정할까요?\n(다른 기기에도 그렇게 보여요)`)) return;
        OPS.items.forEach(r => { if (!r.who) { r.who = w; r.updated = t; r.updatedBy = ME.by; n++; } });
        if (n) { save(); redraw(); MI.toast(`${n}개를 '${w}' 것으로 정했어요`); }
        openMeDlg();
      }
    });
  }

  /* ---------- 월요일 자동 이월 (서버 opsWeeklyTick 자리) — 월요일 아침 8시가 지나 처음 열 때 한 번 ---------- */
  function autoCarry() {
    const t = todayStr(), mon = mondayOf(t);
    if (t === mon && new Date().getHours() < 8) return;
    if (OPS.lastCarry >= mon) return;
    const n = carryOver(mon, '월요일 자동 이월');
    OPS.lastCarry = mon; save();
    if (n) { redraw(); MI.toast('지난주 못 한 일 ' + n + '개를 이번 주 월요일로 옮겼어요'); }
  }

  /* ---------- 시작 (planner.js 까지 읽힌 뒤) ---------- */
  document.addEventListener('DOMContentLoaded', () => {
    wireSync(); wireMe(); renderMe();
    if (pin && apiUrl) {
      setSync('불러오는 중…', 'wait');
      sync({ redraw: true }).then(() => { autoCarry(); if (!meName) openMeDlg(); });
    } else {
      setSync('PIN을 넣으면 진혁·도아의 폰·컴퓨터에서 똑같이 보여요. 지금은 이 브라우저에만 저장돼요.', 'none');
      autoCarry();
      openSyncDlg();
    }
    // 서로 바꾼 것을 보려고 — 화면을 보고 있으면 3분마다, 탭으로 돌아오면(30초 넘게 지났을 때) 다시 받아 합친다
    setInterval(() => { if (pin && !document.hidden) sync({ silent: true }); }, 3 * 60 * 1000);
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && pin && Date.now() - lastPull > 30 * 1000) sync({ silent: true });
    });
    // 날짜가 바뀌면(자정을 넘겨 켜 둔 탭) 오늘 칸·이월을 다시
    let day0 = todayStr();
    setInterval(() => { const d = todayStr(); if (d !== day0) { day0 = d; autoCarry(); redraw(); } }, 60 * 1000);
    window.addEventListener('beforeunload', () => { if (dirty && pin) sync({ silent: true }); });
  });
})();
