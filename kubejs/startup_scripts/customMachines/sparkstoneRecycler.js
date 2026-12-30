console.info("[SOCIETY] sparkstoneRecycler.js loaded");

StartupEvents.registry("block", (event) => {
  event
    .create("society:sparkstone_recycler")
    .soundType("copper")
    .box(4, 0, 4, 12, 16, 12)
    .defaultCutout()
    .property(BlockProperties.FACING)
    .property(booleanProperty.create("powered"))
    .defaultState((state) => {
      state
        .set(BlockProperties.FACING, "up")
        .set(booleanProperty.create("powered"), false)
        .set(BlockProperties.WATERLOGGED, false);
    })
    .placementState((state) => {
      state
        .set(BlockProperties.FACING, state.clickedFace)
        .set(booleanProperty.create("powered"), false)
        .set(BlockProperties.WATERLOGGED, false);
    })
    .waterlogged()
    .tagBlock("minecraft:mineable/pickaxe")
    .tagBlock("minecraft:needs_stone_tool")
    .item((item) => {
      item.modelJson({
        parent: "society:block/kubejs/sparkstone_recycler",
      });
    })
    .model("society:block/kubejs/sparkstone_recycler")
    .blockEntity(() => {
      // Preserve the block entity for existing worlds.
    }).blockstateJson = {
    variants: {
      "facing=down,powered=false": {
        model: "society:block/kubejs/sparkstone_recycler",
        x: 180,
      },
      "facing=down,powered=true": {
        model: "society:block/kubejs/sparkstone_recycler_on",
        x: 180,
      },
      "facing=east,powered=false": {
        model: "society:block/kubejs/sparkstone_recycler",
        x: 90,
        y: 90,
      },
      "facing=east,powered=true": {
        model: "society:block/kubejs/sparkstone_recycler_on",
        x: 90,
        y: 90,
      },
      "facing=north,powered=false": {
        model: "society:block/kubejs/sparkstone_recycler",
        x: 90,
      },
      "facing=north,powered=true": {
        model: "society:block/kubejs/sparkstone_recycler_on",
        x: 90,
      },
      "facing=south,powered=false": {
        model: "society:block/kubejs/sparkstone_recycler",
        x: 90,
        y: 180,
      },
      "facing=south,powered=true": {
        model: "society:block/kubejs/sparkstone_recycler_on",
        x: 90,
        y: 180,
      },
      "facing=up,powered=false": {
        model: "society:block/kubejs/sparkstone_recycler",
      },
      "facing=up,powered=true": {
        model: "society:block/kubejs/sparkstone_recycler_on",
      },
      "facing=west,powered=false": {
        model: "society:block/kubejs/sparkstone_recycler",
        x: 90,
        y: 270,
      },
      "facing=west,powered=true": {
        model: "society:block/kubejs/sparkstone_recycler_on",
        x: 90,
        y: 270,
      },
    },
  };
});
