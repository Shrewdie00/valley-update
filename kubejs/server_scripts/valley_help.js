// Valley: /도움말 - the player commands and keys on one page; clicking a command puts it in the chat box.
const valleyHelpKeys = [
  ["T", "대표 탈것 타기·내리기"],
  ["K", "기술 트리"],
  ["`", "커뮤니티 센터·도감 (숫자 1 왼쪽 키)"],
  ["M", "지도"],
  [";", "자석 켜기·끄기 (자석을 가지고 있을 때)"],
  ["한/영", "한글 채팅"],
];
const valleyHelpCommands = [
  ["/튜토리얼", "지금 할 일 다시 보기 (/튜토리얼 건너뛰기)"],
  ["/부지", "내 부지 위치와 크기"],
  ["/탈것", "내 탈것 보기, 대표 탈것 정하기"],
  ["/칭호", "내 칭호 고르기 (/칭호 끄기)"],
  ["/낚시정보", "지금 이곳에서 낚이는 물고기와 조건 보기"],
  ["/도감 기록", "손에 든 아이템의 기록, 빈손이면 장별 기록 수"],
  ["/가입", "디스코드에서 받은 코드로 가입하기 (/가입 <코드>)"],
  ["/이벤트상점", "이벤트 상점 (열려 있을 때)"],
];

ServerEvents.commandRegistry((e) => {
  e.register(e.commands.literal("도움말").executes((ctx) => {
    let player = ctx.source.player;
    if (!player) return 0;
    player.tell(Text.gold("── 에셈리 도움말 ──"));
    player.tell(Text.yellow("단축키"));
    valleyHelpKeys.forEach((k) => player.tell(Text.of(" ").append(Text.aqua(k[0])).append(Text.gray(` ${k[1]}`))));
    player.tell(Text.yellow("명령어 (눌러서 입력 칸에 넣기)"));
    valleyHelpCommands.forEach((c) => {
      player.tell(Text.of(" ").append(Text.green(c[0]).clickSuggestCommand(c[0]).hover("눌러서 입력 칸에 넣기")).append(Text.gray(` ${c[1]}`)));
    });
    player.tell(Text.yellow("마을 농장 문에 들어가면 내 농장이나 친구 농장에 갈 수 있어요. 농장 북쪽 돌문에서 마을로 돌아와요."));
    player.tell(Text.yellow("물건을 사는 NPC에게서 [팔기]를 열어요. 판 돈은 바로 계좌로 들어와요."));
    player.tell(Text.gray("이미 가진 탈것을 뽑으면 포인트를 받아요. 마구간에서 포인트로 탈것을 골라 교환해요."));
    player.tell(Text.gray("친구와 거래하려면 웅크리고 빈손으로 우클릭해요."));
    return 1;
  }));
});
