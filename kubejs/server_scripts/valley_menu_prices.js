const valleyPricesBagCounts = (inventory) => {
  let counts = {};
  for (let i = 0; i < inventory.getSlots(); i++) {
    let stack = inventory.getStackInSlot(i);
    let id = String(stack.id);
    let count = Number(stack.count);
    if (count > 0 && global.trades.has(id)) counts[id] = (counts[id] || 0) + count;
  }
  return counts;
};

const valleyPricesCatalog = (tab) => {
  let items = {};
  tab.lists.forEach((list) => global[list].forEach((entry) => {
    let id = String(entry.item);
    if (global.trades.has(id)) items[id] = 0;
  }));
  return items;
};

const valleyPricesSimulate = (stack, data, season) => {
  let inventory = { getStackInSlot: () => stack };
  return Number(global.processShippingBinInventory(inventory, 1, data.attributes, data.stages, false, true, season).calculatedValue);
};

const valleyPricesWon = (value) => `${global.formatPrice(value)}원`;

// MenuScreen.ItemRow reads this inside the existing MenuPacket text field.
const valleyPricesItemRow = (id, right, hover) => `\u0001item:${id}\u0001${right}\u0001${hover.join("\u0002")}`;

const valleyPricesEntries = (player, tab, seasonGroup, saleSeason) => {
  let bag = tab.id === "bag";
  let items = bag ? valleyPricesBagCounts(player.inventory) : valleyPricesCatalog(tab);
  let data = global.valleyShippingPlayerData(player);
  let entries = [];
  Object.keys(items).forEach((id) => {
    let stack = Item.of(id);
    if (stack.isEmpty()) return;
    if (tab.id === "crops") {
      let seasons = global.valleyCropSeasons(stack);
      if (seasonGroup === "all" ? seasons.length > 0 : seasons.indexOf(seasonGroup) < 0) return;
    }
    let price = valleyPricesSimulate(stack, data, saleSeason);
    let right = valleyPricesWon(price);
    if (bag) {
      let base = Number(global.trades.get(id).value);
      let change = price > base ? " ▲" : price < base ? " ▼" : "";
      right = `§8${items[id]}개  §r${right}${change}`;
    }
    let hover = global.valleyPriceQualityNames.map((name, index) => {
      let quality = Item.of(id, `{quality_food:{quality:${index + 1},effects:[]}}`);
      return `§7${name}  §r${valleyPricesWon(valleyPricesSimulate(quality, data, saleSeason))}`;
    });
    entries.push({ id: id, price: price, text: valleyPricesItemRow(id, right, hover) });
  });
  entries.sort((a, b) => b.price - a.price || a.id.localeCompare(b.id));
  return entries;
};

const valleyMenuPrices = (player, tabId, requestedSeason) => {
  let tabs = global.valleyPriceTabs;
  let tab = tabs.filter((entry) => entry.id === tabId)[0] || tabs[0];
  let seasonNames = global.valleyPriceSeasonNames;
  let today = String(global.getSeasonFromLevel(player.server.overworld()));
  let seasonGroup = today;
  if (tab.id === "crops" && (requestedSeason === "all" || Object.prototype.hasOwnProperty.call(seasonNames, requestedSeason))) {
    seasonGroup = requestedSeason;
  }
  let saleSeason = seasonGroup === "all" ? today : seasonGroup;

  let buttons = tabs.map((entry) => {
    let selected = entry.id === tab.id;
    let page = `prices ${entry.id}`;
    if (selected && entry.id === "crops") page += ` ${seasonGroup}`;
    return valleyMenuGo(selected ? `§0${entry.name}` : entry.name, page);
  });
  let rows = [["", buttons.slice(0, 4)], ["", buttons.slice(4)]];
  let title = `오늘의 시세 · ${tab.name}`;
  if (tab.id === "crops") {
    let seasonName = seasonGroup === "all" ? "사계절" : seasonNames[seasonGroup];
    let seasonButtons = Object.keys(seasonNames).concat(["all"]).map((season) => {
      let name = season === "all" ? "사계절" : seasonNames[season];
      return valleyMenuGo(season === seasonGroup ? `§0${name}` : name, `prices crops ${season}`);
    });
    rows.push(["", seasonButtons]);
    title += ` (${seasonName})`;
    if (saleSeason !== today) rows.push([`§8${seasonName} 출하가예요. 시세와 버프는 오늘 기준이에요.`]);
  }
  let entries = valleyPricesEntries(player, tab, seasonGroup, saleSeason);
  entries.forEach((entry) => rows.push([entry.text]));
  if (!entries.length) rows.push([tab.id === "bag" ? "§8가방에 출하할 수 있는 물건이 없어요." : "§8이 목록에 출하할 수 있는 물건이 없어요."]);
  rows.push(valleyMenuBack("main"));
  return [title, rows];
};
