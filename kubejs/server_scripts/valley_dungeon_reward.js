const valleyDungeonRewardKey = (floor, uuid) => `valleyDungeonFloor${floor}_${uuid}`;

const valleyDungeonReadRewards = (server, floor, uuid) => {
  const data = server.persistentData;
  const key = valleyDungeonRewardKey(floor, uuid);
  return data.contains(key) ? JSON.parse(String(data.getString(key))) : { cleared: false, pending: [] };
};

const valleyDungeonSaveRewards = (server, floor, uuid, record) => {
  record.pending = record.pending.filter((reward) => reward.cash > 0 || reward.items.some((item) => item.count > 0));
  server.persistentData.putString(valleyDungeonRewardKey(floor, uuid), JSON.stringify(record));
};

const valleyDungeonDropTag = (reward, uuid, index) => reward.runTag + "_" + uuid + "_" + index;
const valleyDungeonRewardOwnerTag = (uuid) => String(global.valleyDungeonRewardRules.dropTag) + "_" + uuid;

const valleyDungeonDropReward = (server, dimension, position, uuid, item, tags) => {
  // ItemEntity Owner uses the four signed integers of the player's UUID.
  const hex = uuid.replace(/-/g, "");
  const owner = [0, 8, 16, 24].map((start) => parseInt(hex.slice(start, start + 8), 16) | 0);
  const rewardTags = tags.concat([String(global.valleyDungeonRewardRules.dropTag), valleyDungeonRewardOwnerTag(uuid)]);
  const nbt = '{Owner:[I;' + owner.join(",") + '],Age:-32768s,Invulnerable:1b,' +
    'ForgeData:{PreventRemoteMovement:1b},Motion:[0d,0d,0d],Tags:' + JSON.stringify(rewardTags) +
    ',Item:{id:"' + item.id + '",Count:' + item.count + 'b}}';
  const at = position.map((coordinate) => Number(coordinate).toFixed(12)).join(" ");
  try {
    return server.runCommandSilent(`execute in ${dimension} run summon minecraft:item ${at} ${nbt}`) > 0;
  } catch (error) {
    console.error(`[valley] ${uuid} 던전 보상 소환 오류: ${error}`);
    return false;
  }
};

const valleyDungeonPayReward = (server, floor, uuid, record, reward) => {
  const amount = reward.cash;
  if (!amount) return 0;
  try {
    let account = global.valleyOwnerAccountOrCreate(uuid);
    if (!account) throw new Error("은행 계좌를 열지 못했어요.");
    account.deposit(amount);
  } catch (error) {
    console.error(`[valley] ${uuid} 던전 보상 입금 오류: ${error}`);
    return 0;
  }
  reward.cash = 0;
  valleyDungeonSaveRewards(server, floor, uuid, record);
  return amount;
};

// A dungeon drop is backed by the record until it is picked up or delivered outside.
global.valleyDungeonBossDefeated = (server, run, position) => {
  if (run.completedAt !== null) return;
  const awards = [];
  for (let uuid of run.members) {
    let record = valleyDungeonReadRewards(server, run.floor, uuid);
    let reward = global.valleyDungeonRewardFor(run.floor, record.cleared, run.tag, Math.random);
    record.cleared = true;
    record.pending.push(reward);
    valleyDungeonSaveRewards(server, run.floor, uuid, record);
    awards.push({ uuid: uuid, record: record, reward: reward });
  }
  run.completedAt = Date.now();
  const online = valleyDungeonOnline(server, run);
  for (let award of awards) {
    let player = online.find((member) => String(member.uuid) === award.uuid);
    let paid = valleyDungeonPayReward(server, run.floor, award.uuid, award.record, award.reward);
    award.reward.items.forEach((item, index) => {
      valleyDungeonDropReward(server, valleyDungeonDimension(), position, award.uuid, item,
        [run.tag, valleyDungeonDropTag(award.reward, award.uuid, index)]);
    });
    if (!player) continue;
    player.tell(Text.gold("대장을 쓰러뜨렸어요."));
    if (paid) player.tell(Text.gold(`첫 클리어 보상 ${global.formatPrice(paid)}을 계좌에 넣었어요.`));
    player.tell(Text.yellow("같은 문에 모이거나 /던전 귀환을 쓰면 돌아가요. 2분 뒤에는 저절로 돌아가요."));
  }
};

// Returns what did not fit. Not insertItem: that also fills empty armour slots.
const valleyDungeonInsertReward = (player, item) => {
  let stack = Item.of(item.id, item.count);
  player.inventory.add(stack);
  return Number(stack.count);
};

const valleyDungeonRefreshRewardDrop = (entity, count) => {
  if (!count) entity.discard();
  else if (Number(entity.item.count) !== count) entity.setItem(Item.of(String(entity.item.id), count));
};

global.valleyDungeonRewardPickup = (event) => {
  const entity = event.getItem();
  if (!entity.tags.contains(String(global.valleyDungeonRewardRules.dropTag))) return;
  // Vanilla and backpack upgrades must not add this stack a second time.
  event.setCanceled(true);
  const player = event.getEntity();
  const uuid = String(player.uuid);
  if (!entity.tags.contains(valleyDungeonRewardOwnerTag(uuid))) return;
  if (String(entity.level.dimension) !== valleyDungeonDimension()) {
    let stack = entity.item;
    let remaining = valleyDungeonInsertReward(player, { id: String(stack.id), count: Number(stack.count) });
    valleyDungeonRefreshRewardDrop(entity, remaining);
    return;
  }
  const run = valleyDungeonRunOf(player);
  if (!run || !entity.tags.contains(run.tag)) return;
  const record = valleyDungeonReadRewards(player.server, run.floor, uuid);
  const reward = record.pending.find((entry) => entry.runTag === run.tag);
  if (!reward) {
    entity.discard();
    return;
  }
  const index = reward.items.findIndex((_item, i) => entity.tags.contains(valleyDungeonDropTag(reward, uuid, i)));
  if (index < 0) return;
  const item = reward.items[index];
  if (item.count > 0) {
    let remaining = valleyDungeonInsertReward(player, item);
    if (remaining !== item.count) {
      item.count = remaining;
      valleyDungeonSaveRewards(player.server, run.floor, uuid, record);
    }
  }
  valleyDungeonRefreshRewardDrop(entity, item.count);
};

const valleyDungeonCollectFloorRewards = (player, activeRun, floor) => {
  const server = player.server;
  const uuid = String(player.uuid);
  const record = valleyDungeonReadRewards(server, floor, uuid);
  const inside = String(player.level.dimension) === valleyDungeonDimension();
  let delivered = false;
  for (let reward of record.pending) {
    let paid = valleyDungeonPayReward(server, floor, uuid, record, reward);
    if (paid) player.tell(Text.gold(`첫 클리어 보상 ${global.formatPrice(paid)}을 계좌에 넣었어요.`));
    for (let i = 0; i < reward.items.length; i++) {
      let item = reward.items[i];
      if (!item.count) continue;
      let remaining = valleyDungeonInsertReward(player, item);
      if (remaining !== item.count) {
        item.count = remaining;
        delivered = true;
        valleyDungeonSaveRewards(server, floor, uuid, record);
      }
      if (!inside && item.count && valleyDungeonDropReward(server, String(player.level.dimension),
        valleyDungeonPosition(player), uuid, item, [])) {
        item.count = 0;
        delivered = true;
        valleyDungeonSaveRewards(server, floor, uuid, record);
      }
      if (activeRun && reward.runTag === activeRun.tag) {
        let tag = valleyDungeonDropTag(reward, uuid, i);
        player.level.getEntities().forEach((entity) => {
          if (entity.tags.contains(tag)) valleyDungeonRefreshRewardDrop(entity, item.count);
        });
      }
    }
  }
  return delivered;
};

const valleyDungeonCollectRewards = (player, activeRun) => {
  let delivered = false;
  for (let floor of Object.keys(global.valleyDungeonRewardRules.floors)) {
    if (valleyDungeonCollectFloorRewards(player, activeRun, floor)) delivered = true;
  }
  if (delivered) player.tell(Text.gold(String(player.level.dimension) === valleyDungeonDimension() ?
    "줍지 못한 던전 보상을 가방에 넣었어요." : "줍지 못한 던전 보상을 받았어요. 가방이 가득 차면 발밑에 떨어져요."));
};

const valleyDungeonCollectRewardsSafely = (player, activeRun) => {
  try {
    valleyDungeonCollectRewards(player, activeRun);
  } catch (error) {
    console.error(`[valley] ${player.username}의 남은 던전 보상 지급 오류: ${error}`);
    player.tell(Text.red("남은 던전 보상을 받지 못했어요. 다시 접속해 주세요."));
  }
};
