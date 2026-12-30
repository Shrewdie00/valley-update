// Valley: what each crop grows into, sent by the server on login (server_scripts/valley_crop_icons.js).
NetworkEvents.dataReceived("valleyCropProducts", (e) => {
  global.valleyCropProducts = e.data;
});
