console.info("[SOCIETY] bankerBroken.js loaded");

// Valley: the blaze banker was removed with the coins (our Numismatics fork). Handlers filtered on a block that no
// longer exists fire on unrelated blocks (pebbles, twigs), so they are gone.

BlockEvents.rightClicked("create_central_kitchen:blaze_stove", (e) => {
  if (e.item.id === "create_central_kitchen:cooking_guide") e.cancel();
});
