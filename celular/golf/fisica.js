/*!
 * Digital Sign RD · Putt Perfecto — física de la bola sobre el green
 *
 * Unidades: metros y segundos. El green es el plano (x, z) y la altura es h(x, z).
 *
 * Rodado (modelo estándar del putt, Penner 2002):
 *     a = −(5/7)·g·∇h − a_r·v̂
 *   · (5/7) porque la bola rueda (no resbala): la gravedad la empuja menos que a un bloque.
 *   · a_r (resistencia del césped) sale del Stimpmeter: la bola sale de la rampa a 1.83 m/s
 *     y en plano rueda "stimp" pies. Stimp 10 ⇒ a_r ≈ 0.55 m/s².
 *   · En reposo, la bola se queda quieta si la pendiente no vence la resistencia.
 *
 * Hoyo (Holmes 1991): la bola cae si cruza la boca del hoyo antes de bajar su propio radio.
 *     v_max(b) = 2·√(R² − b²) / √(2·r/g)        (≈ 1.63 m/s si va por el centro)
 *   b = qué tan descentrada pasa la bola. Más rápido que eso: se sale (lip-out) o salta el hoyo.
 *   Con la bandera puesta (permitido desde 2019), un golpe al palo la frena y casi siempre cae.
 */

export const G = 9.81;
export const K_ROD = 5 / 7;
export const R_BOLA = 0.02135;      // bola reglamentaria: 42.67 mm
export const R_HOYO = 0.054;        // hoyo reglamentario: 108 mm
export const R_PALO = 0.0064;       // asta de la bandera (~12.7 mm)
export const PROF_HOYO = 0.1016;    // 4 pulgadas
export const T_CAIDA = Math.sqrt(2 * R_BOLA / G);
export const V_PALO = 2.3;          // más rápido que esto, rebota en la bandera
export const PASO = 1 / 240;        // paso de la simulación (s)
export const HZ_TRAZO = 60;         // muestras por segundo de la trayectoria guardada

export function desaceleracion(stimp) {
  var v0 = 1.83, d = stimp * 0.3048;
  return (v0 * v0) / (2 * d);
}

/* ====================== RELIEVE ======================
 * Suma de piezas suaves (sin escalones bruscos):
 *  { t:'plano',   px, pz }                    pendiente fija (0.01 = 1 %)
 *  { t:'loma',    x, z, a, rx, rz?, ang? }    bulto (a>0) u hondonada (a<0), elíptico
 *  { t:'escalon', x, z, ang, a, w }           meseta: sube "a" metros cruzando la línea (ancho de rampa w)
 *  { t:'onda',    ang, a, l, fase? }          ondulación larga
 * ang en grados: dirección en el plano (0 = +x, 90 = +z).
 */
function rad(g) { return (g || 0) * Math.PI / 180; }

function crearAltura(piezas) {
  var fs = (piezas || []).map(function (p) {
    var c, s;
    if (p.t === 'plano') {
      return function (x, z) { return p.px * x + p.pz * z; };
    }
    if (p.t === 'loma') {
      c = Math.cos(rad(p.ang)); s = Math.sin(rad(p.ang));
      var rx = p.rx, rz = p.rz || p.rx;
      return function (x, z) {
        var dx = x - p.x, dz = z - p.z, u = dx * c + dz * s, w = -dx * s + dz * c;
        return p.a * Math.exp(-0.5 * (u * u / (rx * rx) + w * w / (rz * rz)));
      };
    }
    if (p.t === 'escalon') {
      c = Math.cos(rad(p.ang)); s = Math.sin(rad(p.ang));
      return function (x, z) {
        var d = (x - p.x) * c + (z - p.z) * s;
        return p.a * 0.5 * (1 + Math.tanh(d / p.w));
      };
    }
    if (p.t === 'onda') {
      c = Math.cos(rad(p.ang)); s = Math.sin(rad(p.ang));
      return function (x, z) { return p.a * Math.sin((x * c + z * s) * 2 * Math.PI / p.l + (p.fase || 0)); };
    }
    return function () { return 0; };
  });
  return function (x, z) {
    var h = 0;
    for (var i = 0; i < fs.length; i++) h += fs[i](x, z);
    return h;
  };
}

/* ====================== FORMA DEL GREEN ======================
 * { cx, cz, rx, rz, ang, armonicos: [[k, amplitud, fase], …] }
 * distBorde(x, z) > 0 dentro del green (metros, aproximado), < 0 fuera.
 */
function crearForma(f) {
  var c = Math.cos(rad(f.ang)), s = Math.sin(rad(f.ang)), arm = f.armonicos || [];
  function rho(t) {
    var r = 1;
    for (var i = 0; i < arm.length; i++) r += arm[i][1] * Math.cos(arm[i][0] * t + (arm[i][2] || 0));
    return r;
  }
  return {
    rho: rho,
    dist: function (x, z) {
      var dx = x - f.cx, dz = z - f.cz;
      var u = (dx * c + dz * s) / f.rx, w = (-dx * s + dz * c) / f.rz;
      var t = Math.atan2(w, u), q = Math.hypot(u, w);
      var esc = Math.hypot(f.rx * Math.cos(t), f.rz * Math.sin(t));
      return (rho(t) - q) * esc;
    },
    // punto del borde en el ángulo t (para dibujar el contorno)
    borde: function (t) {
      var r = rho(t), u = r * Math.cos(t) * f.rx, w = r * Math.sin(t) * f.rz;
      return [f.cx + u * c - w * s, f.cz + u * s + w * c];
    }
  };
}

/* Superficies: green · collar (antegreen) · rough · bunker */
export var SUPERFICIES = {
  green: { factor: 1, nombre: 'green' },
  collar: { factor: 2.4, nombre: 'antegreen' },
  rough: { factor: 6, nombre: 'rough' },
  bunker: { factor: 40, nombre: 'bunker' }
};
export var ANCHO_COLLAR = 0.9;

export function crearGreen(def, opciones) {
  opciones = opciones || {};
  var altura = crearAltura(def.relieve);
  var forma = crearForma(def.forma);
  var bunkers = (def.bunkers || []).map(function (b) { return { x: b.x, z: b.z, rx: b.rx, rz: b.rz || b.rx, ang: rad(b.ang) }; });
  var e = 0.01;
  var g = {
    def: def,
    stimp: opciones.stimp || 10,
    decel: desaceleracion(opciones.stimp || 10),
    bandera: opciones.bandera !== false,
    hoyo: { x: def.hoyo[0], z: def.hoyo[1] },
    salida: { x: def.bola[0], z: def.bola[1] },
    forma: forma,
    bunkers: bunkers,
    h: altura,
    grad: function (x, z, out) {
      out = out || [0, 0];
      out[0] = (altura(x + e, z) - altura(x - e, z)) / (2 * e);
      out[1] = (altura(x, z + e) - altura(x, z - e)) / (2 * e);
      return out;
    },
    distBorde: forma.dist,
    enBunker: function (x, z) {
      for (var i = 0; i < bunkers.length; i++) {
        var b = bunkers[i], dx = x - b.x, dz = z - b.z, c = Math.cos(b.ang), s = Math.sin(b.ang);
        var u = (dx * c + dz * s) / b.rx, w = (-dx * s + dz * c) / b.rz;
        if (u * u + w * w < 1) return true;
      }
      return false;
    },
    superficie: function (x, z) {
      var d = forma.dist(x, z);
      if (d >= 0) return 'green';
      if (d > -ANCHO_COLLAR) return 'collar';
      return g.enBunker(x, z) ? 'bunker' : 'rough';
    }
  };
  return g;
}

/* ====================== SIMULACIÓN DE UN PUTT ======================
 * dir = vector unitario (dx, dz) de salida, v0 = velocidad inicial (m/s).
 * Devuelve la trayectoria muestreada a 60 Hz y lo que pasó (adentro, lip-out, bandera…).
 */
export function simular(green, x0, z0, dx, dz, v0, opciones) {
  opciones = opciones || {};
  var sinHoyo = !!opciones.sinHoyo, guardar = opciones.guardar !== false;
  var n = Math.hypot(dx, dz) || 1;
  var s = { x: x0, z: z0, vx: dx / n * v0, vz: dz / n * v0 };
  var hx = green.hoyo.x, hz = green.hoyo.z;
  var tx = [], tz = [], tv = [], eventos = [];
  var t = 0, sigMuestra = 0, gr = [0, 0], sobre = false, quieta = false;
  var resultado = { adentro: false, tipo: 'parada' };
  var minDist = Infinity, tMin = 0;
  var maxT = opciones.maxT || 25;
  var factorSup = { green: 1, collar: SUPERFICIES.collar.factor, rough: SUPERFICIES.rough.factor, bunker: SUPERFICIES.bunker.factor };
  var umbralArranque = 1.05;

  function muestra() {
    if (!guardar) return;
    tx.push(s.x); tz.push(s.z); tv.push(Math.hypot(s.vx, s.vz));
  }
  muestra(); sigMuestra = 1 / HZ_TRAZO;

  var paso = 0, sup = 'green';
  while (t < maxT) {
    var px = s.x, pz = s.z;
    green.grad(s.x, s.z, gr);
    if ((paso++ & 1) === 0) sup = green.superficie(s.x, s.z);
    var ar = green.decel * factorSup[sup];
    var ax = -K_ROD * G * gr[0], az = -K_ROD * G * gr[1];
    var vx = s.vx, vz = s.vz, sp = Math.hypot(vx, vz);
    if (sp < 1e-7) {
      var fg = Math.hypot(ax, az);
      if (fg <= ar * umbralArranque) { quieta = true; break; }
      var k = (fg - ar) / fg;
      vx = ax * k * PASO; vz = az * k * PASO;
    } else {
      vx += ax * PASO; vz += az * PASO;
      sp = Math.hypot(vx, vz);
      var caida = ar * PASO;
      if (sp <= caida) { vx = 0; vz = 0; }
      else { var f = (sp - caida) / sp; vx *= f; vz *= f; }
    }
    s.vx = vx; s.vz = vz;
    s.x += vx * PASO; s.z += vz * PASO;
    t += PASO;

    // distancia mínima del tramo recorrido al centro del hoyo
    var sx = s.x - px, sz = s.z - pz, L2 = sx * sx + sz * sz;
    var u = L2 > 0 ? Math.max(0, Math.min(1, ((hx - px) * sx + (hz - pz) * sz) / L2)) : 0;
    var cx = px + sx * u, cz = pz + sz * u;
    var dmin = Math.hypot(hx - cx, hz - cz);
    if (dmin < minDist) { minDist = dmin; tMin = t; }

    if (!sinHoyo) {
      if (dmin < R_HOYO && !sobre) {
        sobre = true;
        var v = Math.hypot(vx, vz), ux = vx / (v || 1), uz = vz / (v || 1);
        // b: qué tan descentrada pasa la línea de la bola respecto al centro
        var rx = hx - px, rz = hz - pz;
        var cruz = ux * rz - uz * rx, b = Math.abs(cruz);
        var vcap = 2 * Math.sqrt(Math.max(0, R_HOYO * R_HOYO - b * b)) / T_CAIDA;
        if (v <= vcap) {
          resultado = { adentro: true, tipo: b > R_HOYO * 0.62 ? 'borde' : 'limpio', v: v, b: b };
          s.x = cx; s.z = cz;
          eventos.push({ t: t, tipo: 'adentro', x: cx, z: cz, v: v, b: b });
          muestra();
          break;
        }
        if (green.bandera && b < R_PALO + R_BOLA) {
          if (v <= V_PALO) {
            // pegó en la bandera: se frena y cae
            resultado = { adentro: true, tipo: 'bandera', v: v, b: b };
            s.x = cx; s.z = cz;
            eventos.push({ t: t, tipo: 'bandera', x: cx, z: cz, v: v });
            muestra();
            break;
          }
          // demasiado fuerte: rebota en el palo
          s.vx = -ux * v * 0.28; s.vz = -uz * v * 0.28;
          s.x = cx - ux * 0.002; s.z = cz - uz * 0.002;
          eventos.push({ t: t, tipo: 'rebote', x: cx, z: cz, v: v });
        } else {
          // se sale: pierde velocidad y se desvía hacia afuera del centro
          var exceso = v / Math.max(vcap, 0.05), lado = cruz > 0 ? -1 : 1;
          var desv = rad(34) * (b / R_HOYO) / Math.sqrt(exceso) * lado;
          var cd = Math.cos(desv), sd = Math.sin(desv), perdida = 0.62 + 0.18 * Math.min(1, (exceso - 1));
          var nvx = (ux * cd - uz * sd) * v * perdida, nvz = (ux * sd + uz * cd) * v * perdida;
          s.vx = nvx; s.vz = nvz;
          eventos.push({ t: t, tipo: b < R_HOYO * 0.35 ? 'salto' : 'lip', x: cx, z: cz, v: v, b: b });
        }
      } else if (sobre && dmin >= R_HOYO) {
        sobre = false;
      } else if (sobre && Math.hypot(s.vx, s.vz) < 0.12) {
        // una bola lenta sobre la boca del hoyo no se sostiene: cae
        resultado = { adentro: true, tipo: 'borde', v: Math.hypot(s.vx, s.vz), b: Math.hypot(s.x - hx, s.z - hz) };
        eventos.push({ t: t, tipo: 'adentro', x: s.x, z: s.z, v: resultado.v, b: resultado.b });
        muestra();
        break;
      }
    }

    if (t >= sigMuestra) { muestra(); sigMuestra += 1 / HZ_TRAZO; }
    if ((paso & 15) === 0 && green.distBorde(s.x, s.z) < -8) { s.vx = s.vz = 0; quieta = true; break; }
  }
  if (!resultado.adentro) muestra();
  var dFinal = Math.hypot(s.x - hx, s.z - hz);
  return {
    adentro: resultado.adentro,
    tipo: resultado.tipo,
    info: resultado,
    x: s.x, z: s.z,
    t: t,
    dist: resultado.adentro ? 0 : dFinal,
    minDist: minDist, tMin: tMin,
    eventos: eventos,
    superficie: green.superficie(s.x, s.z),
    tx: tx, tz: tz, tv: tv,
    quieta: quieta
  };
}

/* Velocidad que deja la bola ~35 cm pasada del hoyo (medido en la dirección del hoyo),
 * golpeando en la dirección dada. Sirve para decirle al jugador si le dio duro o suave.
 * Búsqueda binaria con un rodado rápido (paso de 1/120 s, sin hoyo) que arranca cerca de la
 * respuesta (estimada con la pendiente media) y corta en cuanto la bola se pasa de largo. */
var FACTOR_SUP = { green: 1, collar: SUPERFICIES.collar.factor, rough: SUPERFICIES.rough.factor, bunker: SUPERFICIES.bunker.factor };
function avanceFinal(green, x, z, dx, dz, v0, fx, fz, lim) {
  var n = Math.hypot(dx, dz) || 1, vx = dx / n * v0, vz = dz / n * v0, x0 = x, z0 = z;
  var h = 1 / 120, gr = [0, 0], fac = 1;
  for (var k = 0; k < 3000; k++) {
    if ((k & 3) === 0) fac = FACTOR_SUP[green.superficie(x, z)];
    green.grad(x, z, gr);
    var ar = green.decel * fac, ax = -K_ROD * G * gr[0], az = -K_ROD * G * gr[1];
    var sp = Math.hypot(vx, vz);
    if (sp < 1e-7) {
      var fg = Math.hypot(ax, az);
      if (fg <= ar * 1.05) break;
      var q = (fg - ar) / fg; vx = ax * q * h; vz = az * q * h;
    } else {
      vx += ax * h; vz += az * h; sp = Math.hypot(vx, vz);
      var c = ar * h;
      if (sp <= c) { vx = 0; vz = 0; } else { var f = (sp - c) / sp; vx *= f; vz *= f; }
    }
    x += vx * h; z += vz * h;
    var av = (x - x0) * fx + (z - z0) * fz;
    if (av > lim) return av;
  }
  return (x - x0) * fx + (z - z0) * fz;
}
export function velocidadIdeal(green, x0, z0, dx, dz, pasado) {
  pasado = pasado === undefined ? 0.35 : pasado;
  var hx = green.hoyo.x - x0, hz = green.hoyo.z - z0, D = Math.hypot(hx, hz);
  var fx = hx / D, fz = hz / D, meta = D + pasado, lim = meta + 3;
  var dh = green.h(green.hoyo.x, green.hoyo.z) - green.h(x0, z0);
  var a = Math.max(0.15, green.decel + K_ROD * G * dh / Math.max(D, 0.3));
  var est = Math.sqrt(2 * a * meta);
  var lo = Math.max(0.05, est * 0.55), hi = est * 1.7;
  if (avanceFinal(green, x0, z0, dx, dz, hi, fx, fz, lim) < meta) hi = 9;
  if (avanceFinal(green, x0, z0, dx, dz, lo, fx, fz, lim) >= meta) lo = 0.05;
  for (var i = 0; i < 15; i++) {
    var mid = (lo + hi) / 2;
    if (avanceFinal(green, x0, z0, dx, dz, mid, fx, fz, lim) < meta) lo = mid; else hi = mid;
  }
  return (lo + hi) / 2;
}

/* Dirección (dx, dz) apuntando "a" grados a la derecha de la línea bola→hoyo, vista desde la bola */
export function direccion(green, x0, z0, grados) {
  var fx = green.hoyo.x - x0, fz = green.hoyo.z - z0, D = Math.hypot(fx, fz) || 1;
  fx /= D; fz /= D;
  var rx = -fz, rz = fx;      // "derecha" mirando hacia el hoyo (eje y hacia arriba)
  var a = rad(grados);
  return [fx * Math.cos(a) + rx * Math.sin(a), fz * Math.cos(a) + rz * Math.sin(a)];
}

/* Cómo se ve el putt: distancia, desnivel y caída lateral promedio en la línea recta */
export function lectura(green, x0, z0) {
  var hx = green.hoyo.x, hz = green.hoyo.z, D = Math.hypot(hx - x0, hz - z0);
  var fx = (hx - x0) / D, fz = (hz - z0) / D, rx = -fz, rz = fx;
  var gr = [0, 0], lat = 0, n = 0;
  for (var i = 1; i < 20; i++) {
    var q = i / 20;
    green.grad(x0 + (hx - x0) * q, z0 + (hz - z0) * q, gr);
    lat += gr[0] * rx + gr[1] * rz; n++;
  }
  lat /= n;  // >0: el lado derecho está más alto ⇒ la bola cae hacia la izquierda
  return {
    distancia: D,
    desnivel: green.h(hx, hz) - green.h(x0, z0),
    lateral: lat
  };
}
