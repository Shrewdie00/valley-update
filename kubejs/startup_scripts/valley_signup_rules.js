// Valley: signup rules (docs/decisions-onboarding.md). Used by server_scripts/valley_signup.js.
global.valleyLobbyRadius = 20;
global.valleyLobbyDimension = "valley:tutorial";
global.valleySignupSeconds = 600;
global.valleySignupMaxWrong = 5;

// Nickname as stored: trimmed, inner runs of spaces made one.
global.valleyCleanNick = (nick) => String(nick).trim().replace(/\s+/g, " ");

// Letters in a nickname, an emoji (surrogate pair) counting as one.
global.valleyNickLength = (nick) => nick.length - (nick.match(/[\uD800-\uDBFF][\uDC00-\uDFFF]/g) || []).length;

// Check the raw text first so cleanup cannot hide control characters.
global.valleySignupNickProblem = (rawNick, nickTaken) => {
  if (/[§&\u0000-\u001f\u007f-\u009f]/.test(String(rawNick))) return "닉네임에 쓸 수 없는 글자가 있어요.";
  let nick = global.valleyCleanNick(rawNick);
  if (!nick.length || global.valleyNickLength(nick) > 16) return "닉네임은 1~16자예요.";
  if (nickTaken && nickTaken(nick.toLowerCase())) return "이미 누가 쓰는 닉네임이에요.";
  return null;
};

global.valleySignupCodeValid = (code) => /^VALLEY-[0-9]{6}$/.test(String(code));
global.valleySignupDiscordIdValid = (id) => /^[1-9][0-9]{16,19}$/.test(String(id));
global.valleySignupCodeLive = (expiresAt, now) => Number(expiresAt) > now;
global.valleySignupExpiryValid = (expiresAt, now) =>
  Number.isInteger(expiresAt) && global.valleySignupCodeLive(expiresAt, now) &&
  expiresAt <= now + Number(global.valleySignupSeconds);
