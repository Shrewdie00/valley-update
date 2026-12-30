const ValleyShopMarkers = Java.loadClass("net.valley.companion.land.ShopMarkers");

PlayerEvents.loggedIn((e) => {
  let markers = global.valleyShopMarkers.map((marker) => {
    return { name: String(marker.name), x: Number(marker.x), z: Number(marker.z) };
  });
  ValleyShopMarkers.send(e.player, JSON.stringify(markers));
});
