console.info("[SOCIETY] checkArtisanMachines.js loaded");

const manaFruitMaxMana = 10000;

const sendManaFruitMessage = (clickEvent, nbt) => {
    const { player, block, server } = clickEvent;
    

    const currentMana = nbt?.ForgeData?.mana || 0;
    const pipCount = 10;
    const filledPips = Math.min(pipCount, Math.floor((currentMana / manaFruitMaxMana) * pipCount));

    let outputString = "";
    for (let index = 0; index < pipCount; index++) {
        if (index < filledPips) outputString += "⬛";
        else outputString += "⬜";
    }
    global.renderUiText(
        player,
        server,
        {
            botaniaMana: {
                type: "text",
                x: 1.5,
                y: -66,
                text: `${outputString}`,
                color: "#55FFFF",
                alignX: "center",
                alignY: "bottom",
            },
            botaniaManaShadow: {
                type: "text",
                x: 1.5,
                z: -1,
                y: -66,
                text: `${"⬛".repeat(pipCount)}`,
                color: "#000000",
                alignX: "center",
                alignY: "bottom",
            },
        },
        global.mainUiElementIds
    );
};

BlockEvents.rightClicked(
    "society:mana_fruit_crop",
    (e) => {
        const { block, hand, item } = e;
        if (hand !== "MAIN_HAND" || item.id !== "botania:twig_wand") return;
        const nbt = block.getEntityData();
        sendManaFruitMessage(e, nbt);
    }
);