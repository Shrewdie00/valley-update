const valleyPricesBagCounts = (inventory) => {
  let counts = {};
  for (let i = 0; i < Math.min(36, inventory.getSlots()); i++) {
    let stack = inventory.getStackInSlot(i);
    let key = global.valleySellKey(stack.id, stack.nbt);
    let count = Number(stack.count);
    if (count > 0 && global.valleySellerOf(key)) counts[key] = (counts[key] || 0) + count;
  }
  return counts;
};

const valleyPricesCatalog = (tab) => {
  let items = {};
  tab.sellers.forEach((shop) => global.valleySellers[shop].forEach((group) => {
    if (shop === "market" && String(group.category) !== String(tab.marketCategory)) return;
    group.items.forEach((key) => { items[key] = 0; });
  }));
  return items;
};

const valleyPricesStack = (key, id) => {
  let variant = key.split("/")[1];
  if (!variant) return Item.of(id);
  if (id === "splendid_slimes:plort") return Item.of(id, `{plort:{id:"${variant}"}}`);
  return Item.of(id, `{variant:"${variant}"}`);
};

const valleyPricesWon = (value) => `${global.formatPrice(value)}원`;

// The menu packet carries plain text. Read the existing Korean names for NBT variants.
const valleyPricesVariantLang = {};
const valleyPricesVariantName = (key, id) => {
  let variant = key.split("/")[1];
  let mod = id.split(":")[0];
  if (!valleyPricesVariantLang[mod]) {
    valleyPricesVariantLang[mod] = JsonIO.read(`kubejs/assets/${mod}/lang/ko_kr.json`) || {};
  }
  let lang = valleyPricesVariantLang[mod];
  if (mod === "longwings") return String(lang[`item.longwings.${variant}`] || variant);
  return `${lang[`slime.${variant.replace(":", ".")}`] || variant} 플로트`;
};

// MenuScreen.ItemRow reads this inside the existing MenuPacket text field.
const valleyPricesItemRow = (id, right, hover) => `\u0001item:${id}\u0001${right}\u0001${hover.join("\u0002")}`;

const valleyPricesEntries = (player, tab, seasonGroup, saleSeason, data) => {
  let bag = tab.id === "bag";
  let items = bag ? valleyPricesBagCounts(player.inventory) : valleyPricesCatalog(tab);
  let entries = [];
  Object.keys(items).forEach((key) => {
    if (!global.trades.has(key)) return;
    let id = global.valleySellItemId(key);
    if (!id) return;
    let stack = valleyPricesStack(key, id);
    if (stack.isEmpty()) return;
    if (tab.id === "crops") {
      let seasons = global.valleyCropSeasons(stack);
      if (seasonGroup === "all" ? seasons.length > 0 : seasons.indexOf(seasonGroup) < 0) return;
    }
    let quote = valleySellQuote(stack, data, saleSeason);
    if (!quote) return;
    let price = Math.round(quote.unit);
    let right = valleyPricesWon(price);
    if (bag) {
      let change = price > quote.base ? " ▲" : price < quote.base ? " ▼" : "";
      right = `§8${items[key]}개  §r${right}${change}`;
    }
    let hover = [`§7${global.valleySellerLine(global.valleySellerOf(key).shop)}`];
    if (key !== id) {
      let name = valleyPricesVariantName(key, id);
      right = `${name}  ${right}`;
      hover.push(name);
    } else {
      global.valleyPriceQualityNames.forEach((name, index) => {
        let quality = Item.of(id, `{quality_food:{quality:${index + 1},effects:[]}}`);
        let qualityQuote = valleySellQuote(quality, data, saleSeason);
        if (qualityQuote) hover.push(`§7${name}  §r${valleyPricesWon(Math.round(qualityQuote.unit))}`);
      });
    }
    entries.push({ key: key, price: price, text: valleyPricesItemRow(id, right, hover) });
  });
  entries.sort((a, b) => b.price - a.price || a.key.localeCompare(b.key));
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
  let data = global.valleyShippingPlayerData(player);
  let title = `오늘의 시세 · ${tab.name}`;
  if (tab.id === "bag") {
    let multipliers = global.valleyPriceMultiplierNames.map((entry) =>
      `${entry[1]} ${global.getAttributeMultiplier(data.attributes, `shippingbin:${entry[0]}_sell_multiplier`)}배`);
    rows.push(["§6내 판매 배율"], [`§7${multipliers.join(" · ")}`]);
  }
  if (tab.id === "crops") {
    let seasonName = seasonGroup === "all" ? "사계절" : seasonNames[seasonGroup];
    let seasonButtons = Object.keys(seasonNames).concat(["all"]).map((season) => {
      let name = season === "all" ? "사계절" : seasonNames[season];
      return valleyMenuGo(season === seasonGroup ? `§0${name}` : name, `prices crops ${season}`);
    });
    rows.push(["", seasonButtons]);
    title += ` (${seasonName})`;
    if (saleSeason !== today) rows.push([`§7${seasonName} 판매가예요. 시세와 버프는 오늘 기준이에요.`]);
  }
  let entries = valleyPricesEntries(player, tab, seasonGroup, saleSeason, data);
  entries.forEach((entry) => rows.push([entry.text]));
  if (!entries.length) rows.push([tab.id === "bag" ? "§7가방에 팔 수 있는 물건이 없어요." : "§7이 목록에 팔 수 있는 물건이 없어요."]);
  rows.push(valleyMenuBack("main"));
  return [title, rows];
};
