// priority: -1000
// Also check recipes created by KubeJS after the datapack recipe filter.
ServerEvents.recipes((e) => {
  const blocked = Ingredient.of("#valley:removed");
  const hasBlockedSlot = (recipe) => {
    let ingredients = recipe.getOriginalRecipeIngredients();
    if (ingredients.isEmpty()) return true;
    return ingredients.stream().anyMatch((ingredient) => {
      let alternatives = [];
      ingredient.itemIds.forEach((id) => alternatives.push(String(id)));
      return alternatives.length > 0 && alternatives.every((id) => global.valleyRemovedItemsSet.has(id));
    });
  };
  e.forEachRecipe({ input: blocked }, (recipe) => {
    if (hasBlockedSlot(recipe)) recipe.remove();
  });
  e.addedRecipes.removeIf((recipe) => {
    let type = String(recipe.getType());
    return global.valleyBlockedRecipeMods.includes(type.split(":")[0])
      || recipe.hasOutput(blocked) || (recipe.hasInput(blocked) && hasBlockedSlot(recipe));
  });
});
