let $BlockEntity = Java.loadClass(
  "net.minecraft.world.level.block.entity.BlockEntity"
);
const $ValleyJadeBlockEntityJS = Java.loadClass("dev.latvian.mods.kubejs.block.entity.BlockEntityJS");
const $ValleyJadeServerAnimal = Java.loadClass("net.minecraft.world.entity.animal.Animal");

const registerKey = (blockEntity, tag, key) => {
  if (blockEntity.data != null) {
    if (blockEntity.data[key] != null && !Number.isNaN(blockEntity.data[key])) {
      if (typeof blockEntity.data[key] == Number) {
        tag.putInt(key, blockEntity.data[key]);
      } else {
        tag.putString(key, blockEntity.data[key]);
      }
    }
  }
};
JadeEvents.onCommonRegistration((e) => {
  e.blockDataProvider("society:artisan_machine_jade", $ValleyJadeBlockEntityJS).setCallback(
    (tag, accessor) => {
      const id = String(accessor.getBlock().id);
      if (!global.artisanMachineIds.includes(id)) return;
      const data = accessor.getBlockEntity().data;
      if (!data) return;
      const state = accessor.getBlockState();
      const status = global.valleyJadeMachineStatus(state, global.valleyJadeStoredInt(data, "stage") > 0);
      if (status === "waiting") tag.putBoolean("valleyMachineWaiting", true);
      if (status !== "working" && status !== "finished") return;
      const machine = global.artisanMachineDefinitions.find((definition) => definition.id === id);
      const output = global.valleyJadeMachineOutput(machine, data, state);
      if (output) tag.putString("valleyMachineOutput", output);
    }
  );

  e.entityDataProvider("valley:jade_husbandry", $ValleyJadeServerAnimal).setCallback((tag, accessor) => {
    const animal = accessor.getEntity();
    if (!global.checkEntityTag(animal, "society:husbandry_animal")) return;
    const data = animal.persistentData;
    const day = global.getDay(accessor.getLevel());
    const fed = !global.compareDay(day, data.getInt("ageLastFed"), 1);
    const hearts = Math.max(0, Math.min(10, Math.floor(Number(data.getInt("affection")) / 100)));
    tag.putBoolean("valleyFedToday", fed);
    tag.putInt("valleyAnimalHearts", hearts);
    const produce = global.valleyJadeAnimalProduce(animal, data, day, fed, hearts);
    if (produce.length) tag.putString("valleyAnimalProduce", produce.join(","));
  });

  const plushieNbtKeys = ["type", "quality", "affection"];
  e.blockDataProvider("society:plushie_jade", $BlockEntity).setCallback(
    (tag, accessor) => {
      const { blockEntity } = accessor;

      plushieNbtKeys.forEach((key) => {
        registerKey(blockEntity, tag, key);
      });
      if (blockEntity.data != null && blockEntity.data.animal != null) {
        tag.putString("animal", blockEntity.data.animal.type);
      }
    }
  );

  e.blockDataProvider("society:fish_pond_jade", $ValleyJadeBlockEntityJS).setCallback(
    (tag, accessor) => {
      if (String(accessor.getBlock().id) !== "society:fish_pond") return;
      const data = accessor.getBlockEntity().data;
      if (!data || !data.contains("population") || !data.contains("max_population")) return;
      tag.putInt("valleyPondCount", global.valleyJadeStoredInt(data, "population"));
      tag.putInt("valleyPondLimit", global.valleyJadeStoredInt(data, "max_population"));
      const fish = String(data.getString("type"));
      if (global.fishPondDefinitions.has(fish)) tag.putString("valleyPondFish", fish);
    }
  );

});
