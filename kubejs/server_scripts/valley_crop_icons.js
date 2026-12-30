// Valley: the crop tooltip shows the harvest as its icon. Jade only asks the server about blocks that store
// data, which crops do not, so the whole list is worked out once and sent to each player on login.
const $ValleyCropDrops = Java.loadClass("net.minecraft.world.level.block.Block");
const $ValleyCropClass = Java.loadClass("net.minecraft.world.level.block.CropBlock");
const $ValleyBlockRegistry = Java.loadClass("net.minecraftforge.registries.ForgeRegistries");
const $ValleyCropPamFruit = Java.loadClass("com.pam.pamhc2trees.blocks.BlockPamFruit");
const $ValleyCropPamLogFruit = Java.loadClass("com.pam.pamhc2trees.blocks.BlockPamLogFruit");
let valleyCropProducts = null; // block id -> item id

// Ripe blocks that drop nothing by themselves (stems, bushes picked by hand).
const valleyCropByHand = {
  "minecraft:pumpkin_stem": "minecraft:pumpkin",
  "minecraft:melon_stem": "minecraft:melon",
  "supplementaries:flax": "supplementaries:flax",
  "herbalbrews:rooibos_plant": "herbalbrews:rooibos_leaf",
  "herbalbrews:yerba_mate_plant": "herbalbrews:yerba_mate_leaf",
  "farm_and_charm:lettuce_crop": "farm_and_charm:lettuce",
  "farm_and_charm:onion_crop": "farm_and_charm:onion",
  "farm_and_charm:tomato_crop_body": "farm_and_charm:tomato",
  "brewery:hops_crop_body": "brewery:hops",
  "nethervinery:crimson_grape_bush": "nethervinery:crimson_grape",
  "nethervinery:warped_grape_bush": "nethervinery:warped_grape",
  "vintagedelight:ghost_pepper_crop": "vintagedelight:ghost_pepper",
  "farmersdelight:budding_tomatoes": "farmersdelight:tomato",
  "farmersdelight:rice": "farmersdelight:rice",
  "windswept:wild_berry_bush": "windswept:wild_berries",
  "society:peanut": "vintagedelight:peanut",
  "society:sweet_potato": "veggiesdelight:sweet_potato",
  "vintagedelight:peanut_crop": "vintagedelight:peanut",
  "veggiesdelight:sweet_potato_crop": "veggiesdelight:sweet_potato",
};

const valleyRipeProduct = (level, pos, id) => {
  let block = Block.getBlock(id);
  let ripe = block.defaultBlockState();
  let age = null;
  ripe.getProperties().forEach((property) => {
    if (String(property.getName()) === "age") age = property;
  });
  if (age === null) return "";
  let top = 0;
  age.getPossibleValues().forEach((value) => {
    top = Math.max(top, Number(value));
  });
  // cycle() steps the age without converting numbers, which Rhino gets wrong for Java integers.
  for (let i = 0; i < 32 && Number(ripe.getValue(age)) < top; i++) ripe = ripe.cycle(age);
  let drops = [];
  $ValleyCropDrops.getDrops(ripe, level, pos, null).forEach((stack) => {
    if (!stack.isEmpty()) drops.push(String(stack.id));
  });
  return global.valleyPickProduct(drops, String(block.getCloneItemStack(level, pos, ripe).id));
};

PlayerEvents.loggedIn((e) => {
  if (valleyCropProducts === null) {
    valleyCropProducts = {};
    // The pack's list misses some planted blocks (strawberry_crop, fruit on trees), so add those by class.
    let ids = new Set();
    global.cropList.forEach((id) => ids.add(String(id)));
    $ValleyBlockRegistry.BLOCKS.getValues().forEach((block) => {
      if (block instanceof $ValleyCropClass || block instanceof $ValleyCropPamFruit || block instanceof $ValleyCropPamLogFruit) ids.add(String($ValleyBlockRegistry.BLOCKS.getKey(block)));
    });
    ids.forEach((id) => {
      try {
        let product = valleyCropByHand[id] || valleyRipeProduct(e.player.level, e.player.blockPosition(), id);
        if (product) valleyCropProducts[id] = product;
      } catch (error) {
        console.warn(`valley crop icon ${id}: ${error}`);
      }
    });
    console.info(`valley crop icons: ${Object.keys(valleyCropProducts).length} of ${ids.size}`);
  }
  e.player.sendData("valleyCropProducts", valleyCropProducts);
});
