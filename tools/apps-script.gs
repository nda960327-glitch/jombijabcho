/**
 * 노씨 남매 프로젝트 — 저장 서버 (Google Apps Script)
 * ============================================================
 * project27.kr 페이지가 PIN 과 함께 보내는 내용을 구글 시트의 MY_설정 탭에 저장하고 돌려준다.
 * 저장하는 것은 플래너(ops, ops_0 …)와 남매 기능(sib, sib_0 …)뿐이다. 다른 칸은 받아도 저장하지 않는다.
 * (2026-12-03: 예전 대시보드의 할일·자산·시세 기능을 뺐다. 예전 데이터는 구글 드라이브 사본으로 백업해 두었다.)
 *
 * ⭐ 이 코드로 바꿀 때 (이 저장소는 공개라서 아래 PIN·SHEET_ID 는 일부러 비워 두었다)
 *  1. script.google.com 에서 지금 쓰는 프로젝트를 연다.
 *  2. 편집기 맨 위의  var PIN = '…';  과  var SHEET_ID = '…';  두 줄을 메모장에 복사해 둔다.
 *  3. 편집기 내용을 모두 지우고 이 파일 내용을 붙여 넣는다.
 *  4. 붙여 넣은 코드의 PIN·SHEET_ID 두 줄을 2번에서 복사해 둔 줄로 바꾼다.
 *  5. 저장(💾) → [배포] → [배포 관리] → ✏️ → 버전: 새 버전 → [배포]
 *     ([새 배포]를 누르면 주소가 바뀌니 꼭 [배포 관리]에서 새 버전으로.)
 *
 * 처음부터 새로 설치할 때
 *  1. script.google.com → [새 프로젝트] → 이 파일 내용 붙여넣기
 *  2. 아래 PIN 에 둘만 아는 값, SHEET_ID 에 저장할 구글 시트의 ID(주소의 /d/ 와 /edit 사이)를 넣고 저장
 *  3. [배포] → [새 배포] → 웹 앱 · 실행: 나 · 액세스: 모든 사용자 → [배포] (권한 허용)
 *  4. 나온 주소를 js/app.js 의 DEFAULT_API 에 넣는다.
 *
 * 시트 공유는 '제한됨'(나만)으로 두세요. 이 스크립트는 '나'의 권한으로 돌아서 링크 공유가 필요 없습니다.
 * ============================================================
 */

/** ⭐ 둘만 아는 값. 이 값을 모르면 누구도 읽거나 쓸 수 없다. 비워 두면 서버가 아무것도 하지 않는다. */
var PIN = '';
/** ⭐ 저장할 구글 시트의 ID. 비워 두면 서버가 아무것도 하지 않는다(엉뚱한 새 시트를 만들지 않게). */
var SHEET_ID = '';

var TAB_CONF = 'MY_설정';
var OLD_TABS = ['MY_할일', 'MY_자산'];   // 예전 대시보드 탭 — 저장할 때 내용이 남아 있으면 비운다(머리줄만 남김)
var KEEP = /^(ops|sib)(_\d+)?$/;          // 저장하는 칸: 플래너·남매 기능
var CH = 40000;                             // 한 칸에 넣는 글자 수 (구글 시트 셀 한도는 5만 자)

// ------------------------------------------------------------
// 진입점
// ------------------------------------------------------------
/** 브라우저로 주소만 열었을 때. 데이터는 절대 주지 않는다. */
function doGet(e) {
  return json_({ ok: true, msg: '노씨 남매 프로젝트 저장 서버 작동 중', needPin: true });
}

function doPost(e) {
  var body;
  try { body = JSON.parse((e && e.postData && e.postData.contents) || '{}'); }
  catch (x) { return json_({ ok: false, error: '요청을 읽지 못했습니다' }); }

  // --- PIN 확인 ---
  if (!PIN) return json_({ ok: false, badPin: true, error: '스크립트에 PIN이 설정되지 않았습니다. Apps Script 편집기에서 PIN을 넣고 새 버전으로 배포해 주세요.' });
  if (String(body.pin || '') !== String(PIN)) {
    Utilities.sleep(700);   // 무차별 대입 늦추기
    return json_({ ok: false, badPin: true, error: 'PIN이 맞지 않습니다' });
  }
  if (!SHEET_ID) return json_({ ok: false, error: '스크립트에 SHEET_ID가 비어 있습니다. 편집기 맨 위 SHEET_ID 줄에 시트 ID를 넣고 새 버전으로 배포해 주세요.' });

  try {
    if (body.action === 'load') return json_({ ok: true, state: loadState_() });
    if (body.action === 'save') {
      var lock = LockService.getScriptLock();
      try { lock.waitLock(15000); } catch (x) { return json_({ ok: false, error: '다른 저장이 진행 중입니다' }); }
      try { return json_({ ok: true, savedAt: saveState_(body.state || {}) }); }
      finally { try { lock.releaseLock(); } catch (x) {} }
    }
  } catch (err) {
    return json_({ ok: false, error: String(err && err.message || err) });
  }
  return json_({ ok: false, error: '알 수 없는 action: ' + body.action });
}

// ------------------------------------------------------------
// 시트
// ------------------------------------------------------------
function conf_() {
  var ss = SpreadsheetApp.openById(SHEET_ID);   // 열리지 않으면 오류를 그대로 보여준다
  var sh = ss.getSheetByName(TAB_CONF);
  if (!sh) {
    sh = ss.insertSheet(TAB_CONF);
    sh.getRange(1, 1, 1, 2).setValues([['키', '값']]).setFontWeight('bold').setBackground('#f0ebe3');
    sh.setFrozenRows(1);
  }
  return sh;
}

/** 읽기 — savedAt 과 플래너·남매 칸만. 4만 자가 넘어 여러 칸(json:이름#0, #1 …)에 나눠 적힌 것은 다시 붙인다. */
function loadState_() {
  var sh = conf_(), out = { savedAt: null }, chunks = {};
  var last = sh.getLastRow();
  if (last > 1) {
    sh.getRange(2, 1, last - 1, 2).getValues().forEach(function (r) {
      var k = String(r[0] || '').trim();
      if (!k) return;
      if (k === 'savedAt') { out.savedAt = r[1] ? String(r[1]) : null; return; }
      if (k.indexOf('json:') !== 0) return;
      var name = k.slice(5), idx = 0, m = name.match(/^(.*)#(\d+)$/);
      if (m) { name = m[1]; idx = Number(m[2]); }
      if (!KEEP.test(name)) return;
      (chunks[name] = chunks[name] || [])[idx] = String(r[1] == null ? '' : r[1]);
    });
  }
  Object.keys(chunks).forEach(function (name) {
    var v = jsonOr_(chunks[name].join(''), undefined);
    if (v !== undefined) out[name] = v;
  });
  return out;
}

/** 쓰기 — 페이지가 보낸 상태에서 플래너·남매 칸만 골라 MY_설정 을 통째로 다시 적는다. */
function saveState_(st) {
  var sh = conf_(), at = new Date().toISOString(), rows = [['savedAt', at]];
  Object.keys(st || {}).forEach(function (k) {
    if (!KEEP.test(k)) return;
    var v = st[k];
    if (v === undefined) return;
    var txt = JSON.stringify(v === null ? null : v);
    if (txt.length <= CH) rows.push(['json:' + k, txt]);
    else for (var i = 0; i * CH < txt.length; i++) rows.push(['json:' + k + '#' + i, txt.slice(i * CH, (i + 1) * CH)]);
  });
  var last = sh.getLastRow();
  if (last > 1) sh.getRange(2, 1, last - 1, 2).clearContent();
  sh.getRange(2, 1, rows.length, 2).setValues(rows);
  clearOldTabs_(sh.getParent());
  return at;
}

/** 예전 대시보드 탭(할일·자산)에 내용이 남아 있으면 비운다 — 머리줄은 남긴다 */
function clearOldTabs_(ss) {
  OLD_TABS.forEach(function (name) {
    var t = ss.getSheetByName(name);
    if (t && t.getLastRow() > 1) t.getRange(2, 1, t.getLastRow() - 1, Math.max(1, t.getLastColumn())).clearContent();
  });
}

// ------------------------------------------------------------
// helpers
// ------------------------------------------------------------
function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
function jsonOr_(v, dflt) {
  try { return JSON.parse(v); } catch (x) { return dflt; }
}

/** 편집기에서 한 번 눌러 권한 승인·시트 확인을 미리 끝낼 때 사용 */
function 준비하기() {
  var sh = conf_();
  Logger.log('시트: ' + sh.getParent().getName() + ' · 저장된 칸 ' + Math.max(0, sh.getLastRow() - 1) + '개');
}
