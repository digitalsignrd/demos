/*!
 * Digital Sign RD · Putt Perfecto — la física corre aquí, en segundo plano,
 * para que la pantalla nunca se congele calculando un putt.
 */
import * as F from './fisica.js?v=3';
import { GREENS } from './greens.js?v=3';

var cache = {};
function green(id, stimp, bandera) {
  var k = id + '|' + stimp + '|' + bandera;
  if (!cache[k]) {
    var def = GREENS.filter(function (g) { return g.id === id; })[0];
    cache[k] = F.crearGreen(def, { stimp: stimp, bandera: bandera });
  }
  return cache[k];
}
self.onmessage = function (e) {
  var m = e.data;
  if (m && m.t === 'calentar') {
    // al empezar cada hoyo: deja lista la física de ese green antes del primer golpe
    var gc = green(m.id, m.stimp, m.bandera);
    F.simular(gc, m.x, m.z, m.dx, m.dz, 1.2);
    F.velocidadIdeal(gc, m.x, m.z, m.dx, m.dz);
    return;
  }
  if (!m || m.t !== 'tiro') return;
  var g = green(m.id, m.stimp, m.bandera);
  var sim = F.simular(g, m.x, m.z, m.dx, m.dz, m.v0);
  self.postMessage({ t: 'tiro', n: m.n, sim: sim });
  var vId = F.velocidadIdeal(g, m.x, m.z, m.dx, m.dz);
  self.postMessage({ t: 'ideal', n: m.n, vId: vId });
};
self.postMessage({ t: 'listo' });
