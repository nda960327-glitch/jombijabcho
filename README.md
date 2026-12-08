# 노씨 남매 프로젝트 (project27.kr)

진혁 & 도아가 같이 쓰는 놀이터 — 주간 플래너(+ 한 주 돌아보기·응원) + 돈 만들기 프로젝트 + 명언 (단일 페이지, GitHub Pages).
주간·월간 플래너는 mindinside.kr/blog/ops '운영팀 플래너' 화면을 옮겨 온 것 (hongcbt `opsplanner.js` · `opscal.js`).

- `index.html` / `css/style.css` — 화면·스타일. 캐릭터: 진혁=노돌콩(동생·골드), 도아=노돈이(누나·버건디), 같이=갈색
- `img/logo.svg` — ND 로고(골드 N + 아이보리 D, 버건디 바탕). 앱 아이콘·파비콘·카톡 미리보기(`og.jpg`)는 `bash tools/make-icons.sh` 로 다시 뽑는다
- `img/chars/` — 캐릭터 시트에서 잘라 낸 그림: 표정 20개(`don-*`=진혁·`ra-*`=도아), 전신 10개(`*-body-*`), 둘이 함께(`duo-*`·`both`), 큰 그림(`hero`). 기분→표정 대응은 `js/app.js` 의 `MOOD`, 사람↔캐릭터 대응은 `SIBS`
- 앱으로 설치(PWA): `manifest.json` + `sw.js`(인터넷이 잠깐 끊겨도 열림 — `VER` 은 `APP_VER` 과 같이 올린다) + `js/pwa.js`(설치 카드·기기별 설치 안내·안드로이드 '뒤로'로 창 닫기)
- `js/app.js` — 저장·동기화(둘이 고쳐도 항목마다 합침) + 플래너 서버(`/admin/opscal…`)를 브라우저 안에서 흉내 내는 로컬 창구 + 주간 마감 보고
- `js/planner.js` — 주간·월간 플래너 화면, 탭 전환 (누구 칸·거르기·댓글 수). 주간 보기 맨 아래는 together.js 의 `W.T.weekMore`
- `js/together.js` — 🏠 오늘 · 💰 돈 프로젝트 · ✍️ 명언 · 📝 한 주 돌아보기·💌 응원(주간 화면 아래) · 💬 댓글 · ❤️ 하트 · 📣 새 소식 (🔥 다짐은 2026-12-08 없앰 — 기록은 시트에 남아 있음)
- `ar/index.html` — 📸 AR 얼굴 필터(내 표정을 노돌콩·노돈이가 따라 함 · 사진 · 녹화 · 영상 변환, MediaPipe) + 📞 남매 AR 영상통화(`ar/?call` — PeerJS 로 두 기기를 바로 잇고 반반 화면을 녹화, 🎤▾ 마이크 고르기·PC 는 컴퓨터 소리도 녹화, 💬 통화 중 채팅·말풍선). 통화방은 앱의 '이 기기는 누구?'(`myhome.me`)와 PIN(`myhome.pin`)으로 정해짐. 메뉴의 📸 AR · 📞 통화가 여기로 옴
- 저장: localStorage `myhome.v1` + 구글 Apps Script(`tools/apps-script.gs`, PIN — 둘이 같은 PIN). 시트 `MY_설정` 탭
  - 공개 저장소라 `tools/apps-script.gs` 의 PIN·SHEET_ID 는 비워 둠. 배포본(script.google.com)에만 실제 값을 넣는다. 파일 맨 위에 바꾸는 순서가 있다
  - 서버는 `ops`·`sib` 칸만 저장·반환한다(다른 칸은 받아도 버림)
  - 플래너 항목은 `ops_0…`, 남매 기능 기록은 `sib_0…` 에 3만 자씩 (서버가 4만 자 넘는 칸을 다시 못 읽기 때문)
  - 시트·기기에 남기는 건 `ops`·`sib`·`savedAt` 뿐. 예전 개인 데이터(예전 대시보드·사람 관리 crm·체중 등)는 2026-12-03 구글 드라이브 사본으로 백업한 뒤 지웠고, 앱이 다시 올리지 않는다(`dropOld`/`hasOld`)
- 미리보기: `node .claude/serve.js` → http://localhost:8788
