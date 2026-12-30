// Valley: which dropped item stands for a crop in the tooltip (server_scripts/valley_crop_icons.js).
// The harvest, not the seed it was planted from. Carrot-like crops drop only what was planted.
global.valleyPickProduct = (drops, planted) =>
  drops.find((id) => id !== planted && id.indexOf("seed") < 0) || drops[0] || "";
