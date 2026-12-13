// Valley: /도움말 - the player commands and keys on one page; clicking a command puts it in the chat box.
const valleyHelpKeys = [
  ["T", "탈것 부르기·돌려보내기 (꾹 누르면 탈것 고르기)"],
  ["K", "기술 트리"],
  ["`", "커뮤니티 센터·도감 (숫자 1 왼쪽 키)"],
  ["M", "지도"],
  [";", "자석 켜기·끄기 (자석을 가지고 있을 때)"],
  ["한/영", "한글 채팅"],
];
const valleyHelpCommands = [
  ["/튜토리얼", "지금 할 일 다시 보기 (/튜토리얼 건너뛰기)"],
  ["/부지", "내 부지 위치"],
  ["/탈것", "내 탈것 목록, 대표·즐겨찾기 정하기"],
  ["/칭호", "내 칭호 고르기 (/칭호 끄기)"],
  ["/도감 기록", "손에 든 아이템의 기록, 빈손이면 장별 기록 수"],
  ["/도감 최초", "서버 최초 발견 목록"],
  ["/가입", "디스코드에서 받은 코드로 가입하기 (/가입 <코드>)"],
  ["/이벤트상점", "이벤트 상점 (열려 있을 때)"],
];

ServerEvents.commandRegistry((e) => {
  e.register(e.commands.literal("도움말").executes((ctx) => {
    let player = ctx.source.player;
    if (!player) return 0;
    player.tell(Text.gold("── 밸리 도움말 ──"));
    player.tell(Text.yellow("단축키"));
    valleyHelpKeys.forEach((k) => player.tell(Text.of(" ").append(Text.aqua(k[0])).append(Text.gray(` ${k[1]}`))));
    player.tell(Text.yellow("명령어 (눌러서 입력 칸에 넣기)"));
    valleyHelpCommands.forEach((c) => {
      player.tell(Text.of(" ").append(Text.green(c[0]).clickSuggestCommand(c[0]).hover("눌러서 입력 칸에 넣기")).append(Text.gray(` ${c[1]}`)));
    });
    player.tell(Text.gray("돈은 출하상자에 넣으면 다음 날 아침 계좌로 들어와요. 친구와 거래는 웅크리고 빈손으로 우클릭."));
    return 1;
  }));
});
