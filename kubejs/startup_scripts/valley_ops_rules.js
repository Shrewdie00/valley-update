// Valley: admin toolbox rules (spec 13, docs/decisions-ops.md). Used by server_scripts/valley_ops.js.

// Server name shown in the Tab list (valley_tablist.js). Change it here only; server.properties motd is separate.
global.valleyServerName = "에셈리";

// Server-wide buffs: name, default strength (multiplier, or effect level for luck/speed).
global.valleyBuffKinds = {
  xp: { name: "경험치", value: 2 },
  sell: { name: "판매가", value: 1.5 },
  crops: { name: "작물 성장", value: 2 },
  luck: { name: "낚시 운", value: 1 },
  speed: { name: "이동 속도", value: 1 },
};

// Remaining time as m:ss or h:mm:ss.
global.valleyFormatTime = (ms) => {
  let s = Math.max(0, Math.ceil(ms / 1000));
  let h = Math.floor(s / 3600);
  let m = Math.floor((s % 3600) / 60);
  let sec = ("0" + (s % 60)).slice(-2);
  return h > 0 ? `${h}:${("0" + m).slice(-2)}:${sec}` : `${m}:${sec}`;
};

// "1" -> [1, 1], "1-3" -> [1, 3], "all" -> [1, Infinity], else null.
global.valleyRankRange = (text) => {
  text = String(text);
  if (text === "all") return [1, Infinity];
  let m = /^(\d+)(?:-(\d+))?$/.exec(text);
  if (!m) return null;
  let from = Number(m[1]);
  let to = m[2] ? Number(m[2]) : from;
  return from >= 1 && to >= from ? [from, to] : null;
};

// scores = {key: points} -> [[key, points, rank], ...] best first; ties share a rank (1, 1, 3).
global.valleyRanking = (scores) => {
  let rows = Object.keys(scores).map((k) => [k, scores[k]]);
  rows.sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1));
  let out = [];
  rows.forEach((r, i) => out.push([r[0], r[1], i > 0 && r[1] === rows[i - 1][1] ? out[i - 1][2] : i + 1]));
  return out;
};

// A notice as [big title, small subtitle]. The big title is only a few letters wide on screen, so a long notice
// goes in the subtitle: "head: rest" splits at the colon, anything else long gets the title "공지".
global.valleyTitleMax = 12;
global.valleyTitleParts = (text) => {
  text = String(text);
  let at = text.indexOf(": ");
  if (at > 0 && at <= global.valleyTitleMax) return [text.slice(0, at), text.slice(at + 2)];
  return text.length <= global.valleyTitleMax ? [text, ""] : ["공지", text];
};

// ESC → 에셈리 메뉴 → 서버 규칙 (valley_menu.js). One line per row, at most ~70 characters (the window shows two
// lines per row). Edit freely, restart the server to apply.
// shortcut: these are only how the server works; add the community's own rules (manners, chat) here before opening.
global.valleyServerRules = [
  // Manners first, same as the Discord "마을 약속" (docs/discord-posts.md).
  "친구를 존중해요. 욕설·비하·괴롭힘은 안 돼요.",
  "허락 없이 남의 물건을 가져가거나 건물을 부수지 않아요.",
  "본명·연락처·얼굴 사진을 허락 없이 올리지 않아요.",
  "서버 주소와 설치 파일을 다른 곳에 올리지 않아요.",
  "약속을 어기면 먼저 이야기하고, 계속되면 접속을 막을 수 있어요.",
  "농장 월드에서는 내 부지(와 동맹 부지) 안에서만 지을 수 있어요.",
  "자원은 야생 월드에서 캐요. 야생은 초기화될 수 있어요.",
  "물건을 사는 NPC에게 팔면 바로 계좌로 들어와요.",
  "쓰러지면 병원비로 잔액의 10%가 나가요 (최소 500원, 최대 4,000원).",
  "친구와 거래는 웅크리고 빈손으로 우클릭.",
  "자동 클릭·자동 낚시·엑스레이(X-ray)·핵·Baritone·Freecam·아이템 복사는 쓸 수 없어요.",
  "문의: 디스코드 #문의 채널",
];
