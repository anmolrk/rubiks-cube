/* One helper of the pool: gets the tables once, then one small task at a time. */
importScripts('engine.js');
var engine = null;
onmessage = function (e) {
  if (e.data.tables) { engine = self.CubeEngine.create(e.data.tables); return; }
  var r = engine[e.data.kind](e.data);
  postMessage({ id: e.data.id, moves: r.moves, positions: r.positions });
};
