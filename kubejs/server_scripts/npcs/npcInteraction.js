console.info("[SOCIETY] npcInteraction.js loaded");
const getNpcKey = (customName) => {
    const startIndex = customName.indexOf("dialog.npc.");
    const endIndex = customName.indexOf(".name");

    if (startIndex === -1 || endIndex === -1 || endIndex <= startIndex) {
        console.log("[SOCIETY] WARNING: NPC has no custom name!")
        return;
    }

    return customName.substring(startIndex + "dialog.npc.".length, endIndex);
}
const npcIds = ["easy_npc:humanoid", "easy_npc:humanoid_slim"];

const handleNpc = (e, npcId, level, server, target, player, item) => {
    let stage = `invited_${npcId}`;
    if (!player.stages.has(stage)) player.stages.add(stage);

    // Valley: a line and choices first (valley_npc_talk.js); an NPC without a talk opens its shop.
    if (!valleyNpcTalk(player, npcId, target)) server.runCommandSilent(`openshop ${player.username} ${npcId}`);
    e.cancel();
}

ItemEvents.entityInteracted((e) => {
    const { hand, player, item, level, target, server } = e;
    if (player.isFake()) return;
    if (hand == "OFF_HAND") return;
    if (item.id == 'easy_npc_config_ui:easy_npc_wand') return;
    if (!npcIds.includes(target.type)) return;
    if (target.tags.contains("valley_stable")) return; // Valley: the stable NPC (valley_mount.js, docs/patches.md)
    if (hand == "MAIN_HAND") {
        let customName = target.nbt.CustomName;
        if (!customName) return;
        let npcId = getNpcKey(customName.toString());
        if (!npcId) return;
        valleyTutorialDid(player, `talk_${npcId}`); // Valley: count the click before handleNpc cancels it.
        handleNpc(e, npcId, level, server, target, player, item)
    }
});
