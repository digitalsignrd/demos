/*!
 * Digital Sign RD · Putt Perfecto — la pantalla (el cerebro del juego)
 *
 * Parámetros de la URL de la pantalla:
 *   marca=TEXTO      texto de la bandera y de la valla (si no hay logo)
 *   color=17375E     color de la marca (hex sin #)
 *   tela=FFFFFF      color de la tela de la bandera (por defecto, el de la marca)
 *   logo=URL         imagen para la bandera y la valla (PNG con fondo transparente; mejor alojada en este sitio)
 *   fondo=URL        imagen panorámica detrás del campo (render del proyecto)
 *   hoyos=3          cuántos hoyos por jugador (1–8)          orden=azar   sortea los hoyos
 *   modo=golf|reto   golf: hasta embocar (par 2 por hoyo) · reto: un solo tiro por hoyo, gana quien emboca más
 *   max=4            golpes máximos por hoyo (modo golf)      gimme=15     a menos de 15 cm se concede
 *   stimp=10         velocidad del green (7 lento – 13 torneo)
 *   sensibilidad=1   >1: el mismo swing pega más fuerte       bandera=0    sin bandera en el hoyo
 *   calidad=baja     dibuja a menor resolución (tótems o TV box con poca potencia); alta: más nítido en equipos potentes
 *                    (de todas formas la resolución baja sola si el equipo no llega a 45 cuadros por segundo)
 *   resolucion=0.8   fija la resolución (0.4–2) y apaga el ajuste automático
 *   fps=1            muestra los cuadros por segundo y la resolución (para diagnosticar)
 *   kiosk=1          oculta el botón de pantalla completa
 */
import * as F from './fisica.js?v=3';
import { GREENS } from './greens.js?v=3';
import { crearEscena } from './escena.js?v=3';
import { crearMapa } from './mapa.js?v=3';

var D = window.DSRD;

/* ===================== Configuración ===================== */
var MARCA = String(D.param('marca', 'Tu marca')).slice(0, 28);
var COLOR = D.color(D.param('color', ''), '#17375E');
var TELA = D.color(D.param('tela', ''), COLOR);
var LOGO = D.param('logo', '');
var FONDO = D.param('fondo', '');
var N_HOYOS = Math.round(D.num('hoyos', 3, 1, GREENS.length));
var AZAR = D.param('orden', '') === 'azar';
var MODO = D.param('modo', 'golf') === 'reto' ? 'reto' : 'golf';
var MAX_GOLPES = Math.round(D.num('max', 4, 2, 8));
var GIMME = D.num('gimme', 15, 0, 60) / 100;
var STIMP = D.num('stimp', 10, 7, 13);
var SENS = D.num('sensibilidad', 1, 0.4, 2.5);
var BANDERA = D.param('bandera', '1') !== '0';
// Péndulo real: la cabeza del palo está a ~1.2 m del hombro y la bola sale ~1.6 veces más rápido que la cabeza.
var K_SWING = 1.9;
var AP_MAX = 25;

document.documentElement.style.setProperty('--marca', COLOR);
document.documentElement.style.setProperty('--marca-txt', D.textoSobre(COLOR));

function marcaDom(el) {
  if (LOGO) {
    var im = new Image(); im.alt = MARCA; im.src = LOGO;
    im.onerror = function () { el.innerHTML = '<i></i><b>' + D.esc(MARCA) + '</b>'; };
    el.innerHTML = ''; el.appendChild(im);
  } else el.innerHTML = '<i></i><b>' + D.esc(MARCA) + '</b>';
}
marcaDom(D.$('#lobMarca'));
marcaDom(D.$('#chipMarca'));

/* ===================== Escena y mapa ===================== */
var CALIDAD = D.param('calidad', '');
var cfgEscena = CALIDAD === 'baja' ? { color: COLOR, pixel: 0.75, pixelMin: 0.5, antialias: false }
  : CALIDAD === 'alta' ? { color: COLOR, pixel: 1.5, pixelMin: 0.75, antialias: true } : { color: COLOR, pixel: 1, pixelMin: 0.6 };
if (D.param('resolucion', '')) { var rf = D.num('resolucion', 1, 0.4, 2); cfgEscena.pixel = rf; cfgEscena.pixelMin = rf; cfgEscena.resolucionFija = true; }
var escena = crearEscena(D.$('#escena'), cfgEscena);
var mapa = crearMapa(D.$('#mapa'), D.$('#mapa2'));
mapa.colorMarca(COLOR);
/* Pantalla de tótem fija: 1080 × 1920. En el tótem queda 1:1; en otra pantalla se escala para caber (con franjas). */
var ESC_W = 1080, ESC_H = 1920;
function redimensionar() {
  var s = Math.min(window.innerWidth / ESC_W, window.innerHeight / ESC_H);
  var ox = (window.innerWidth - ESC_W * s) / 2, oy = (window.innerHeight - ESC_H * s) / 2;
  D.$('#totem').style.transform = 'translate(' + ox.toFixed(1) + 'px,' + oy.toFixed(1) + 'px) scale(' + s.toFixed(5) + ')';
  var dens = s * (window.devicePixelRatio || 1);   // píxeles reales por píxel del escenario
  escena.tamano(ESC_W, ESC_H, dens);
  mapa.tamano(dens);
}
window.addEventListener('resize', redimensionar);
redimensionar();

var marcaEscena = { texto: MARCA, color: COLOR, tela: TELA, textoSobre: D.textoSobre(TELA), logoImg: null };
function pintarMarca() { escena.marca(marcaEscena); }
pintarMarca();
if (document.fonts && document.fonts.ready) document.fonts.ready.then(pintarMarca);
function cargarImagen(url) {
  return new Promise(function (res) {
    if (!url) { res(null); return; }
    var im = new Image();
    im.crossOrigin = 'anonymous';
    im.onload = function () { res(im); };
    im.onerror = function () { res(null); };
    im.src = url;
  });
}
cargarImagen(LOGO).then(function (im) { if (im) { marcaEscena.logoImg = im; pintarMarca(); } });
cargarImagen(FONDO).then(function (im) { if (im) escena.fondoImagen(im); });

var cacheGreens = {};
function green(def) {
  if (!cacheGreens[def.id]) cacheGreens[def.id] = F.crearGreen(def, { stimp: STIMP, bandera: BANDERA });
  return cacheGreens[def.id];
}
function listaHoyos() {
  if (!AZAR) return GREENS.slice(0, N_HOYOS);
  var resto = GREENS.slice(1).sort(function () { return Math.random() - 0.5; });
  return [GREENS[0]].concat(resto).slice(0, N_HOYOS);
}

/* ===================== Sonidos (sintetizados) ===================== */
var Sonido = (function () {
  var ac = null, ruidoBuf = null, rod = null;
  function ctx() {
    if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return null; } }
    if (ac.state === 'suspended' && ac.resume) ac.resume().catch(function () {});
    return ac;
  }
  function ruido() {
    if (ruidoBuf) return ruidoBuf;
    var c = ctx(); if (!c) return null;
    var n = c.sampleRate * 2, b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0);
    for (var i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    ruidoBuf = b; return b;
  }
  function rafaga(t, dur, frec, q, vol, tipo) {
    var c = ctx(), b = ruido(); if (!c || !b) return;
    var s = c.createBufferSource(); s.buffer = b;
    var f = c.createBiquadFilter(); f.type = tipo || 'bandpass'; f.frequency.value = frec; f.Q.value = q;
    var g = c.createGain(); g.gain.setValueAtTime(Math.max(0.0002, vol), t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(c.destination);
    s.start(t, Math.random() * 1.5); s.stop(t + dur + 0.03);
  }
  function tono(t, f0, f1, dur, vol, tipo) {
    var c = ctx(); if (!c) return;
    var o = c.createOscillator(), g = c.createGain(); o.type = tipo || 'sine';
    o.frequency.setValueAtTime(f0, t); if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + dur + 0.03);
  }
  function ahora() { var c = ctx(); return c ? c.currentTime : 0; }
  return {
    activar: ctx,
    preparar: function () { if (ctx()) ruido(); },
    golpe: function (v) { if (!ctx()) return; var t = ahora(), k = Math.min(1, v / 4); rafaga(t, 0.05, 2400, 1.3, 0.3 + 0.5 * k); tono(t, 1150, 640, 0.07, 0.14 + 0.12 * k); },
    rodar: function (si) {
      var c = ctx(), b = ruido(); if (!c || !b) return;
      if (si) {
        if (rod) return;
        var s = c.createBufferSource(); s.buffer = b; s.loop = true;
        var f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 520; f.Q.value = 0.8;
        var f2 = c.createBiquadFilter(); f2.type = 'lowpass'; f2.frequency.value = 1400;
        var g = c.createGain(); g.gain.value = 0;
        s.connect(f); f.connect(f2); f2.connect(g); g.connect(c.destination); s.start();
        rod = { s: s, g: g, f: f };
      } else if (rod) {
        var r = rod; rod = null;
        r.g.gain.setTargetAtTime(0, c.currentTime, 0.05);
        setTimeout(function () { try { r.s.stop(); } catch (e) {} }, 500);
      }
    },
    rodarVel: function (v) {
      if (!rod || !ac) return;
      rod.g.gain.setTargetAtTime(Math.min(0.2, Math.pow(Math.max(0, v), 1.1) * 0.085), ac.currentTime, 0.05);
      rod.f.frequency.setTargetAtTime(380 + v * 170, ac.currentTime, 0.1);
    },
    lip: function () { if (!ctx()) return; var t = ahora(); rafaga(t, 0.09, 900, 2, 0.28); tono(t, 330, 170, 0.13, 0.13); },
    asta: function () { if (!ctx()) return; var t = ahora(); tono(t, 2650, 2450, 0.28, 0.11, 'triangle'); tono(t, 3950, 3700, 0.2, 0.05); rafaga(t, 0.03, 3000, 2, 0.2); },
    copa: function () {
      if (!ctx()) return;
      var t = ahora(); tono(t, 210, 92, 0.17, 0.5); rafaga(t, 0.07, 700, 1, 0.4, 'lowpass');
      for (var i = 0; i < 4; i++) rafaga(t + 0.07 + i * 0.055 + Math.random() * 0.02, 0.04, 1500 + Math.random() * 600, 3, 0.18 / (i + 1));
    },
    aplauso: function (fuerza) {
      if (!ctx()) return;
      var t = ahora() + 0.25, n = Math.round(26 + 34 * fuerza);
      for (var i = 0; i < n; i++) {
        var dt = Math.random() * (1.4 + 1.4 * fuerza), env = Math.exp(-dt * 1.1);
        rafaga(t + dt, 0.025 + Math.random() * 0.025, 1100 + Math.random() * 2000, 1.1, 0.1 * env * (0.5 + Math.random() * 0.7));
      }
    },
    turno: function () { if (!ctx()) return; var t = ahora(); tono(t, 660, 0, 0.12, 0.14, 'triangle'); tono(t + 0.12, 990, 0, 0.22, 0.14, 'triangle'); }
  };
})();
function activarAudio() { Sonido.activar(); D.sonido.activar(); }
window.addEventListener('pointerdown', activarAudio);
window.addEventListener('keydown', activarAudio);

/* ===================== Utilidades de texto ===================== */
function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
function fmtDist(m) {
  if (m < 1) return Math.max(1, Math.round(m * 100)) + ' cm';
  return (Math.round(m * 10) / 10).toFixed(1).replace('.', ',') + ' m';
}
function fmtDesnivel(dh, corto) {
  var cm = Math.round(dh * 100);
  if (Math.abs(cm) < 1) return 'Plano';
  if (corto) return (cm > 0 ? '↑ ' : '↓ ') + Math.abs(cm) + ' cm';
  return (cm > 0 ? 'Sube ' : 'Baja ') + Math.abs(cm) + ' cm';
}
function fmtPar(s) { return s === 0 ? 'E' : (s > 0 ? '+' + s : '−' + Math.abs(s)); }
function nombreResultado(dif) {
  if (dif <= -2) return 'Águila';
  if (dif === -1) return 'Birdie';
  if (dif === 0) return 'Par';
  if (dif === 1) return 'Bogey';
  if (dif === 2) return 'Doble bogey';
  return '+' + dif;
}

/* ===================== HUD ===================== */
var msgTimer = null;
function mensaje(tit, sub, ms, grande) {
  var m = D.$('#msg');
  D.$('#msgTit').textContent = tit || '';
  var s = D.$('#msgSub'); s.textContent = sub || ''; s.style.display = sub ? '' : 'none';
  m.classList.toggle('grande', !!grande);
  m.classList.toggle('on', !!tit);
  clearTimeout(msgTimer);
  if (tit && ms) msgTimer = setTimeout(function () { m.classList.remove('on'); }, ms);
}
function aviso(txt) { var a = D.$('#aviso'); a.textContent = txt || ''; a.classList.toggle('oculto', !txt); }
(function marcas() {
  var g = D.$('#marcas'), h = '';
  for (var a = -40; a <= 40; a += 10) {
    var r = a * Math.PI / 180, x1 = 100 + Math.sin(r) * 88, y1 = 6 + Math.cos(r) * 88, x2 = 100 + Math.sin(r) * 94, y2 = 6 + Math.cos(r) * 94;
    h += '<line x1="' + x1.toFixed(1) + '" y1="' + y1.toFixed(1) + '" x2="' + x2.toFixed(1) + '" y2="' + y2.toFixed(1) + '"/>';
  }
  g.innerHTML = h;
})();
var paloHud = 0, paloHudObj = 0;
function hudSwing(estado, det) {
  var est = D.$('#hEst');
  var txt = {
    espera: 'Esperando', vertical: 'Pon el celular vertical', quieto: 'Quédate quieto…', listo: 'Listo para el swing',
    atras: 'Backswing', adelante: 'Swing', golpe: '¡Golpe!', dedo: 'Jugando con el dedo', rodando: 'Rodando…'
  }[estado] || '';
  est.textContent = txt;
  est.classList.toggle('listo', estado === 'listo' || estado === 'dedo');
  D.$('#hDet').textContent = det || '';
}
function hudFuerza(pct, w) {
  var box = D.$('#hFuerza');
  if (pct === null) { box.classList.add('oculto'); return; }
  box.classList.remove('oculto');
  var x = clamp(pct / 2, 0, 100);
  D.$('#hMarcaF').style.left = x + '%';
  D.$('#hZona').style.left = '46%'; D.$('#hZona').style.width = '8%';
  var d = Math.round(pct - 100);
  D.$('#hFTxt').textContent = Math.abs(d) <= 7 ? 'Fuerza justa' : d > 0 ? 'Le diste ' + d + '% de más' : 'Te faltó ' + (-d) + '%';
  D.$('#hFPct').textContent = Math.round(pct) + '%';
  D.$('#hDet').textContent = 'Swing a ' + Math.round(w) + '°/s';
}
function hudHoyo() {
  var R = ronda; if (!R || !R.G) return;
  var d = R.hoyos[R.i];
  D.$('#hHoyoDe').textContent = 'Hoyo ' + (R.i + 1) + ' de ' + R.hoyos.length + (MODO === 'reto' ? ' · un tiro' : ' · par ' + d.par);
  D.$('#hHoyoNom').textContent = d.nombre;
  var Dm = Math.hypot(R.G.hoyo.x - R.bola.x, R.G.hoyo.z - R.bola.z);
  D.$('#hDist').textContent = fmtDist(Dm);
  D.$('#hDesn').textContent = fmtDesnivel(R.G.h(R.G.hoyo.x, R.G.hoyo.z) - R.G.h(R.bola.x, R.bola.z), true);
  D.$('#hGolpe').textContent = MODO === 'reto' ? '1 de 1' : String(R.golpes + (fase === 'apuntar' ? 1 : 0) || 1);
}
function hudJugador() {
  var R = ronda; if (!R) return;
  D.$('#hNombre').textContent = nombreDe(activo);
  var t = D.$('#hTotal'), s = D.$('#hTotalTxt');
  if (MODO === 'reto') {
    var e = R.tarjeta.filter(function (x) { return x.adentro; }).length;
    t.textContent = e; t.classList.remove('bajo');
    s.textContent = e === 1 ? 'embocada' : 'embocadas';
    return;
  }
  var tot = 0, par = 0;
  R.tarjeta.forEach(function (x) { tot += x.g; par += x.par; });
  t.textContent = fmtPar(tot - par);
  t.classList.toggle('bajo', tot - par < 0);
  s.textContent = R.tarjeta.length ? 'tras ' + R.tarjeta.length + (R.tarjeta.length === 1 ? ' hoyo' : ' hoyos') : 'ronda de ' + R.hoyos.length + ' hoyos';
}

/* ===================== Ranking del día ===================== */
function hoy() { var d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); }
function claveRanking() { return 'dsrd_golf_rank_' + hoy() + '_' + MODO + N_HOYOS; }
function leerRanking() { try { return JSON.parse(localStorage.getItem(claveRanking()) || '[]'); } catch (e) { return []; } }
function ordenar(r) {
  r.sort(MODO === 'reto'
    ? function (a, b) { return b.e - a.e || a.dt - b.dt || a.t - b.t; }
    : function (a, b) { return a.s - b.s || a.d1 - b.d1 || a.t - b.t; });
}
function guardarRanking(item) {
  var r = leerRanking();
  r.push(item); ordenar(r);
  var pos = r.indexOf(item) + 1, total = r.length;
  try { localStorage.setItem(claveRanking(), JSON.stringify(r.slice(0, 80))); } catch (e) {}
  return { pos: pos, total: total, lista: r, item: item };
}
function pintarRanking(el, lista, marcado) {
  var top = (lista || leerRanking()).slice(0, 6), h = '<h3>Mejores de hoy</h3>';
  if (!top.length) { el.innerHTML = h + '<div class="vacio">Nadie ha jugado todavía. El primero marca el récord.</div>'; return; }
  el.innerHTML = h + '<ol>' + top.map(function (x) {
    var val, det, cls = '';
    if (MODO === 'reto') { val = x.e; det = (x.e === 1 ? '1 embocada · ' : x.e + ' embocadas · ') + fmtDist(x.dt); }
    else { val = fmtPar(x.s); det = x.g + (x.g === 1 ? ' golpe' : ' golpes'); cls = x.s < 0 ? 'bajo' : ''; }
    return '<li' + (x === marcado ? ' class="yo"' : '') + '><span>' + D.esc(x.n) + '</span><b class="' + cls + '">' + val + '<small>' + det + '</small></b></li>';
  }).join('') + '</ol>';
}

/* ===================== Turnos y flujo ===================== */
var fase = 'lobby';     // lobby | listo | intro | apuntar | golpe | rodando | despues | resultado
var activo = null, cola = [], resultados = {};
var ronda = null, tiroActual = null;
var tFase = Date.now(), tGolpeDesde = 0, desconectadoDesde = 0;
var pendiente = null;
function programar(ms, fn) { pendiente = { en: Date.now() + ms, fn: fn, ronda: ronda }; }

function conectado(id) { var j = sala.jugador(id); return !!(j && j.conectado); }
function nombreDe(id) { var j = sala.jugador(id); return j ? j.nombre : 'Jugador'; }
function ajusteSeguro() { escena.ajusteResolucion(fase === 'lobby' || fase === 'listo' || fase === 'intro' || fase === 'resultado'); }
function mostrar(id) {
  ajusteSeguro();
  ['lobby', 'listo', 'resultado'].forEach(function (x) { D.$('#' + x).classList.toggle('oculto', x !== id); });
  D.$('#velo').style.opacity = id ? '1' : '0';
  var jugando = !!ronda && fase !== 'resultado' && fase !== 'listo';
  var antes = D.$('#hud').classList.contains('oculto');
  D.$('#hud').classList.toggle('oculto', !jugando);
  document.body.classList.toggle('jugando', jugando || fase === 'listo');
  if (antes && jugando) mapa.tamano();
}
function refrescarFila() {
  var espera = cola.filter(function (id) { return id !== activo; });
  var el = D.$('#fila');
  if (!espera.length) { el.innerHTML = activo ? '' : 'Esperando jugadores'; return; }
  var nombres = espera.slice(0, 4).map(function (id) { return '<b>' + D.esc(nombreDe(id)) + '</b>'; }).join(', ');
  el.innerHTML = 'En fila: ' + nombres + (espera.length > 4 ? ' y ' + (espera.length - 4) + ' más' : '');
}
function datoHoyo() {
  var R = ronda, d = R.hoyos[R.i];
  return { h: R.i + 1, de: R.hoyos.length, nombre: d.nombre, par: MODO === 'reto' ? 1 : d.par, d: Math.round(Math.hypot(R.G.hoyo.x - R.bola.x, R.G.hoyo.z - R.bola.z) * 100) / 100 };
}
function enviarEstado(j) {
  if (!j || !j.conectado) return;
  var id = j.id;
  if (id === activo) {
    if (fase === 'listo') sala.enviar(id, { t: 'estado', f: 'turno' });
    else if (fase === 'intro') sala.enviar(id, Object.assign({ t: 'estado', f: 'hoyo' }, datoHoyo()));
    else if (fase === 'apuntar') sala.enviar(id, Object.assign({ t: 'estado', f: 'golpe', g: ronda.golpes + 1, a: ronda.ap }, datoHoyo()));
    else if (fase === 'golpe' || fase === 'rodando' || fase === 'despues') sala.enviar(id, { t: 'estado', f: 'rodando' });
    else if (fase === 'resultado' && resultados[id]) sala.enviar(id, Object.assign({ t: 'estado', f: 'fin' }, resultados[id]));
    return;
  }
  if (resultados[id] && cola.indexOf(id) < 0) { sala.enviar(id, Object.assign({ t: 'estado', f: 'fin' }, resultados[id])); return; }
  var espera = cola.filter(function (x) { return x !== activo; });
  sala.enviar(id, { t: 'estado', f: 'espera', pos: espera.indexOf(id) + 1, juega: activo ? nombreDe(activo) : '' });
}
function actualizarTodos() { sala.jugadores().forEach(enviarEstado); refrescarFila(); }

function irAlLobby() {
  activo = null; ronda = null; tiroActual = null; pendiente = null; fase = 'lobby';
  aviso(''); mensaje('');
  escena.palo.ocultar(); escena.ayudas(false); escena.camara('orbita');
  D.$('#intro').classList.remove('on');
  document.body.classList.remove('presentando');
  pintarRanking(D.$('#ranking'));
  mostrar('lobby');
  avanzar();
}
var lobbyIdx = 0, lobbyDesde = Date.now();
function greenDeLobby() {
  var lista = GREENS.slice(0, N_HOYOS);
  var def = lista[lobbyIdx % lista.length];
  escena.cargarGreen(green(def));
  escena.palo.ocultar();
  escena.ayudas(false);
  escena.camara('orbita');
}
function avanzar() {
  if (fase !== 'lobby') return;
  while (cola.length && !conectado(cola[0])) cola.shift();
  if (!cola.length) { activo = null; mostrar('lobby'); actualizarTodos(); return; }
  activo = cola[0];
  fase = 'listo'; tFase = Date.now();
  Sonido.preparar();
  D.$('#listoNombre').textContent = nombreDe(activo);
  Sonido.turno();
  mostrar('listo');
  actualizarTodos();
}
function iniciarRonda() {
  ronda = { hoyos: listaHoyos(), i: 0, golpes: 0, tarjeta: [], bola: null, ap: 0, G: null, d1: null };
  D.$('#hNombre').textContent = nombreDe(activo);
  iniciarHoyo(0);
}
function iniciarHoyo(i) {
  var R = ronda; if (!R) return;
  R.i = i; R.golpes = 0; R.d1 = null; R.ap = 0;
  var def = R.hoyos[i];
  R.G = green(def);
  R.bola = { x: R.G.salida.x, z: R.G.salida.z };
  escena.cargarGreen(R.G);
  escena.palo.ocultar();
  escena.ayudas(true);
  mapa.preparar(R.G, R.bola.x, R.bola.z, true);
  calentarFisica(R);
  fase = 'intro'; tFase = Date.now();
  mostrar(null);
  hudHoyo(); hudJugador(); hudSwing('espera'); hudFuerza(null);
  mensaje('');
  // ficha del hoyo
  var lec = F.lectura(R.G, R.bola.x, R.bola.z);
  D.$('#iNum').textContent = i + 1;
  D.$('#iDe').textContent = 'Hoyo ' + (i + 1) + ' de ' + R.hoyos.length;
  D.$('#iNom').textContent = def.nombre;
  D.$('#iDist').textContent = fmtDist(lec.distancia);
  D.$('#iDesn').textContent = fmtDesnivel(lec.desnivel);
  D.$('#iPar').textContent = MODO === 'reto' ? '1 tiro' : def.par;
  D.$('#intro').classList.add('on');
  document.body.classList.add('presentando');
  escena.presentar(4.8, function () {
    D.$('#intro').classList.remove('on');
    document.body.classList.remove('presentando');
    if (ronda === R && fase === 'intro') prepararGolpe();
  });
  actualizarTodos();
}
function prepararGolpe() {
  var R = ronda; if (!R) return;
  fase = 'apuntar'; tFase = Date.now(); tGolpeDesde = Date.now();
  R.ap = 0;
  escena.ponerBola(R.bola.x, R.bola.z);
  escena.camara('apuntar');
  escena.ayudas(true);
  mapa.preparar(R.G, R.bola.x, R.bola.z, R.golpes === 0);
  hudHoyo();
  hudSwing('espera');
  D.$('#hTiempo').textContent = '';
  actualizarTodos();
}
function apuntarA(a) {
  if (!ronda) return;
  ronda.ap = clamp(+a || 0, -AP_MAX, AP_MAX);
  escena.apuntar(ronda.ap);
  mapa.apuntar(ronda.ap);
}
/* La física de cada putt corre en segundo plano para que la pantalla no se congele.
   Si el navegador no lo permite, se calcula aquí mismo. */
var trabajo = null, trabajoListo = false, numTiro = 0;
try {
  trabajo = new Worker(new URL('./fisica-trabajo.js?v=3', import.meta.url), { type: 'module' });
  trabajo.onmessage = function (e) {
    var m = e.data, T = tiroActual;
    if (m.t === 'listo') { trabajoListo = true; return; }
    if (!T || m.n !== T.n) return;
    if (m.t === 'tiro') { if (!T.sim) { T.sim = m.sim; if (T.impacto) lanzar(); } }
    else if (m.t === 'ideal') { if (!T.vId) { T.vId = m.vId; mostrarFuerza(T); } }
  };
  trabajo.onerror = function () { trabajo = null; trabajoListo = false; };
} catch (e) { trabajo = null; }
function calentarFisica(R) {
  if (!trabajo || !trabajoListo) return;
  var dx = R.G.hoyo.x - R.bola.x, dz = R.G.hoyo.z - R.bola.z, L = Math.hypot(dx, dz) || 1;
  trabajo.postMessage({ t: 'calentar', id: R.G.def.id, stimp: STIMP, bandera: BANDERA, x: R.bola.x, z: R.bola.z, dx: dx / L, dz: dz / L });
}
function calcularTiro(T, dir) {
  var R = ronda;
  if (trabajo && trabajoListo) {
    trabajo.postMessage({ t: 'tiro', n: T.n, id: R.G.def.id, stimp: STIMP, bandera: BANDERA, x: T.x0, z: T.z0, dx: dir[0], dz: dir[1], v0: T.v0 });
    setTimeout(function () { if (tiroActual === T && !T.sim) calcularAqui(T, dir); }, 700);
  } else calcularAqui(T, dir);
}
function calcularAqui(T, dir) {
  var R = ronda; if (!R || T.sim) return;
  T.sim = F.simular(R.G, T.x0, T.z0, dir[0], dir[1], T.v0);
  if (T.impacto) lanzar();
  setTimeout(function () {
    if (tiroActual !== T || !ronda || T.vId) return;
    T.vId = F.velocidadIdeal(R.G, T.x0, T.z0, dir[0], dir[1]);
    mostrarFuerza(T);
  }, 300);
}
function mostrarFuerza(T) { if (T.vId) hudFuerza(T.v0 / T.vId * 100, T.w); }
function recibirGolpe(m) {
  var R = ronda; if (!R || fase !== 'apuntar') return;
  var w = clamp(+m.w || 0, 0, 900);
  if (w < 4) return;
  if (isFinite(+m.a)) apuntarA(+m.a);
  var v0 = clamp(K_SWING * SENS * w * Math.PI / 180, 0.08, 9);
  var dir = F.direccion(R.G, R.bola.x, R.bola.z, R.ap);
  var D0 = Math.hypot(R.G.hoyo.x - R.bola.x, R.G.hoyo.z - R.bola.z);
  var T = tiroActual = { n: ++numTiro, sim: null, w: w, v0: v0, vId: null, D0: D0, x0: R.bola.x, z0: R.bola.z, t: 0, lanzado: false, impacto: false };
  R.golpes++;
  fase = 'golpe'; tFase = Date.now();
  aviso(''); D.$('#hTiempo').textContent = '';
  hudSwing('golpe', 'Swing a ' + Math.round(w) + '°/s'); hudFuerza(null);
  hudHoyo();
  actualizarTodos();
  calcularTiro(T, dir);
  // el palo baja a la velocidad medida; la bola sale cuando el palo llega y la física ya está lista
  escena.palo.golpear(w, function () { T.impacto = true; if (T.sim) lanzar(); });
}
function lanzar() {
  var T = tiroActual; if (!T || T.lanzado || !T.sim) return;
  T.lanzado = true;
  Sonido.golpe(T.v0);
  Sonido.rodar(true);
  fase = 'rodando'; tFase = Date.now();
  mapa.tiro(T.sim);
  escena.jugar(T.sim, alEvento, finTiro);
  setTimeout(function () { if (fase === 'rodando') escena.palo.ocultar(); }, 650);
  hudSwing('rodando', 'Swing a ' + Math.round(T.w) + '°/s');
  mostrarFuerza(T);
}
function alEvento(tipo) {
  if (tipo === 'lip' || tipo === 'salto') Sonido.lip();
  else if (tipo === 'rebote' || tipo === 'bandera') Sonido.asta();
  else if (tipo === 'fondo') Sonido.copa();
}
function finTiro() {
  Sonido.rodar(false);
  var R = ronda, T = tiroActual; if (!R || !T) return;
  var sim = T.sim;
  mapa.avance(1);
  if (R.golpes === 1) R.d1 = sim.adentro ? 0 : sim.dist;
  if (sim.adentro) { embocado(sim.tipo, false); return; }
  R.bola = { x: sim.x, z: sim.z };
  var dist = sim.dist;
  var fx = (R.G.hoyo.x - T.x0) / T.D0, fz = (R.G.hoyo.z - T.z0) / T.D0;
  var av = (sim.x - T.x0) * fx + (sim.z - T.z0) * fz;
  var evs = sim.eventos.map(function (e) { return e.tipo; });
  var tit = evs.indexOf('lip') >= 0 ? 'Se salió' : evs.indexOf('salto') >= 0 ? 'Saltó el hoyo' : evs.indexOf('rebote') >= 0 ? 'Rebotó en la bandera'
    : av < T.D0 - 0.04 ? 'Corto' : av > T.D0 + 0.04 ? 'Largo' : 'Al lado';
  var sub = 'Quedó a ' + fmtDist(dist) + ' del hoyo';
  if (sim.superficie === 'rough' || sim.superficie === 'bunker') sub = 'Se fue del green · ' + sub.toLowerCase();
  if (MODO === 'reto') {
    mensaje(tit, sub, 2800);
    sala.enviar(activo, { t: 'res', tit: tit, sub: sub, ms: 3000 });
    terminarHoyo({ par: 1, g: 1, d: dist, adentro: false }, 3000);
    return;
  }
  if (GIMME > 0 && dist <= GIMME) {
    mensaje('Concedido', 'Quedó a ' + fmtDist(dist) + ': se suma un golpe', 1800);
    R.golpes++;
    fase = 'despues';
    programar(1300, function () { meterDirecto(); });
    return;
  }
  if (R.golpes >= MAX_GOLPES) {
    var g = MAX_GOLPES + 1;
    mensaje('Sin golpes', 'Se anotan ' + g + ' en este hoyo', 2600);
    sala.enviar(activo, { t: 'res', tit: 'Sin golpes', sub: 'Se anotan ' + g + ' en este hoyo', ms: 2800 });
    terminarHoyo({ par: R.hoyos[R.i].par, g: g, d: dist, adentro: false }, 2800);
    return;
  }
  mensaje(tit, sub, 2300);
  sala.enviar(activo, { t: 'res', tit: tit, sub: sub, ms: 2600 });
  fase = 'despues'; tFase = Date.now();
  actualizarTodos();
  programar(2400, prepararGolpe);
}
/* Bola concedida: entra caminando hasta el hoyo */
function meterDirecto() {
  var R = ronda; if (!R) return;
  var x0 = R.bola.x, z0 = R.bola.z, hx = R.G.hoyo.x, hz = R.G.hoyo.z, d = Math.hypot(hx - x0, hz - z0);
  var n = Math.max(2, Math.ceil(d / 0.32 * 60)), tx = [], tz = [];
  var dentro = Math.max(0, d - F.R_HOYO * 0.6);
  for (var i = 0; i <= n; i++) { var k = i / n * (dentro / d); tx.push(x0 + (hx - x0) * k); tz.push(z0 + (hz - z0) * k); }
  var sim = { tx: tx, tz: tz, tv: tx.map(function () { return 0.3; }), adentro: true, eventos: [], t: n / 60, dist: 0, tipo: 'limpio' };
  tiroActual = { sim: sim, w: 0, v0: 0.3, vId: 0.3, D0: d, x0: x0, z0: z0, lanzado: true };
  fase = 'rodando';
  escena.jugar(sim, alEvento, function () { embocado('concedido', true); });
}
function embocado(tipo, concedido) {
  var R = ronda; if (!R) return;
  var par = R.hoyos[R.i].par;
  if (MODO === 'reto') {
    mensaje('¡Adentro!', tipo === 'bandera' ? 'Pegó en la bandera y entró' : 'Desde ' + fmtDist(tiroActual.D0), 3000, true);
    Sonido.aplauso(1);
    sala.enviar(activo, { t: 'res', tit: '¡Adentro!', sub: '', ms: 3000, vib: [60, 40, 120], bien: true });
    terminarHoyo({ par: 1, g: 0, d: 0, adentro: true }, 3400);
    return;
  }
  var dif = R.golpes - par, tit = nombreResultado(dif);
  var sub = concedido ? 'Con el golpe concedido' : tipo === 'bandera' ? 'Pegó en la bandera y entró' : tipo === 'borde' ? 'Entró por el borde' : 'En ' + R.golpes + (R.golpes === 1 ? ' golpe' : ' golpes');
  if (!concedido && R.golpes === 1 && tiroActual && tiroActual.D0 >= 5) { sub = tit + ' desde ' + fmtDist(tiroActual.D0); tit = '¡Qué putt!'; }
  mensaje(tit, sub, 3000, dif < 0);
  if (!concedido) Sonido.aplauso(dif < 0 ? 1 : 0.45);
  sala.enviar(activo, { t: 'res', tit: tit, sub: sub, ms: 3000, vib: dif < 0 ? [60, 40, 140] : 60, bien: dif <= 0 });
  terminarHoyo({ par: par, g: R.golpes, d: 0, adentro: true }, 3200);
}
function terminarHoyo(info, espera) {
  var R = ronda; if (!R) return;
  info.d1 = R.d1 === null ? info.d : R.d1;
  R.tarjeta.push(info);
  hudJugador();
  fase = 'despues'; tFase = Date.now();
  actualizarTodos();
  programar(espera, function () {
    if (R.i + 1 < R.hoyos.length) iniciarHoyo(R.i + 1);
    else terminarRonda();
  });
}
function terminarRonda() {
  var R = ronda; if (!R) return;
  var nombre = nombreDe(activo), item, res;
  if (MODO === 'reto') {
    var e = R.tarjeta.filter(function (x) { return x.adentro; }).length, dt = 0;
    R.tarjeta.forEach(function (x) { dt += x.d; });
    item = { n: nombre, e: e, dt: Math.round(dt * 100) / 100, t: Date.now() };
  } else {
    var tot = 0, par = 0, d1 = 0;
    R.tarjeta.forEach(function (x) { tot += x.g; par += x.par; d1 += x.d1 || 0; });
    item = { n: nombre, s: tot - par, g: tot, p: par, d1: Math.round(d1 * 100) / 100, t: Date.now() };
  }
  res = guardarRanking(item);
  resultados[activo] = {
    reto: MODO === 'reto', tot: item.g, par: item.p, adentro: item.e,
    pos: res.pos, total: res.total,
    tarjeta: R.tarjeta.map(function (x) { return { par: x.par, g: x.g, d: Math.round(x.d * 100) / 100 }; })
  };
  cola = cola.filter(function (x) { return x !== activo; });
  fase = 'resultado'; tFase = Date.now();
  // pantalla de resultado
  D.$('#resNombre').textContent = nombre;
  var tb = D.$('#resTotal'), tt = D.$('#resTotalTxt');
  if (MODO === 'reto') {
    D.$('#resK').textContent = 'Reto de ' + R.hoyos.length + ' tiros';
    tb.textContent = item.e; tb.classList.remove('bajo');
    tt.textContent = (item.e === 1 ? 'embocada' : 'embocadas') + ' · ' + fmtDist(item.dt) + ' en total';
  } else {
    D.$('#resK').textContent = 'Tarjeta de ' + R.hoyos.length + (R.hoyos.length === 1 ? ' hoyo' : ' hoyos');
    tb.textContent = fmtPar(item.s); tb.classList.toggle('bajo', item.s < 0);
    tt.textContent = item.g + (item.g === 1 ? ' golpe' : ' golpes') + ' · par ' + item.p;
  }
  var h = '<tr><th>Hoyo</th>' + R.tarjeta.map(function (x, i) { return '<th>' + (i + 1) + '</th>'; }).join('') + '</tr>';
  if (MODO === 'reto') {
    h += '<tr><td>Quedó a</td>' + R.tarjeta.map(function (x) { return '<td>' + (x.adentro ? '<i class="bajo">●</i>' : fmtDist(x.d)) + '</td>'; }).join('') + '</tr>';
  } else {
    h += '<tr><td>Par</td>' + R.tarjeta.map(function (x) { return '<td>' + x.par + '</td>'; }).join('') + '</tr>';
    h += '<tr><td>Golpes</td>' + R.tarjeta.map(function (x) {
      var d = x.g - x.par, c = d < 0 ? 'bajo' : d === 1 ? 'sobre' : d > 1 ? 'doble' : '';
      return '<td><i class="' + c + '">' + x.g + '</i></td>';
    }).join('') + '</tr>';
  }
  D.$('#resTabla').innerHTML = h;
  D.$('#resPos').textContent = 'Puesto ' + res.pos + ' de ' + res.total + ' hoy';
  pintarRanking(D.$('#resRanking'), res.lista, res.item);
  var sig = cola.filter(conectado)[0];
  D.$('#resSig').textContent = sig ? 'Sigue: ' + nombreDe(sig) : 'Escanea el código para jugar';
  mensaje('');
  escena.ayudas(false); escena.palo.ocultar(); escena.camara('orbita');
  mostrar('resultado');
  actualizarTodos();
  programar(11000, irAlLobby);
}
function perderTurno(motivo) {
  if (activo) sala.enviar(activo, { t: 'perdiste', m: motivo || '' });
  cola = cola.filter(function (x) { return x !== activo; });
  irAlLobby();
}

/* ===================== Lógica por cuadro ===================== */
function logica(ahora) {
  if (pendiente && ahora >= pendiente.en) {
    var p = pendiente; pendiente = null;
    if (p.ronda === ronda) p.fn();
  }
  if (fase === 'lobby') return;
  if (fase === 'listo') {
    if (ahora - tFase > 35000 || (!conectado(activo) && ahora - tFase > 12000)) perderTurno('tiempo');
    return;
  }
  if (!ronda) return;
  // si el jugador se desconecta, se le espera 20 s
  if (!conectado(activo)) {
    if (!desconectadoDesde) desconectadoDesde = ahora;
    var falta = Math.ceil((20000 - (ahora - desconectadoDesde)) / 1000);
    aviso('Reconectando con ' + nombreDe(activo) + '… ' + Math.max(0, falta));
    if (ahora - desconectadoDesde > 20000) { desconectadoDesde = 0; perderTurno('desconectado'); return; }
    if (fase === 'apuntar') tGolpeDesde += 16;
  } else if (desconectadoDesde) {
    desconectadoDesde = 0; aviso(''); actualizarTodos();
  }
  if (fase === 'apuntar') {
    var quieto = ahora - tGolpeDesde;
    if (quieto > 45000) D.$('#hTiempo').textContent = 'Golpea en ' + Math.max(0, Math.ceil((65000 - quieto) / 1000)) + ' s';
    if (quieto > 65000) perderTurno('tiempo');
  }
}

/* ===================== Conexión con los celulares ===================== */
var sala = D.crearSala({
  juego: 'golf',
  alListo: function (codigo) {
    D.$('#codigo').textContent = codigo;
    var u = new URL(sala.urlControl('control.html'));
    if (D.param('marca', '')) u.searchParams.set('marca', MARCA);
    if (D.param('color', '')) u.searchParams.set('color', COLOR.replace('#', ''));
    if (LOGO && LOGO.length <= 90) u.searchParams.set('logo', LOGO);
    var svg = D.qrSVG(u.toString(), '#0E3B2E');
    D.$('#qr').innerHTML = svg;
    D.$('#qr2').innerHTML = svg;
  },
  alEstado: function (e, det) {
    var el = D.$('#estadoRed');
    el.className = 'estado-red ' + (e === 'ok' ? 'ok' : 'mal');
    el.querySelector('span').textContent = e === 'ok' ? (D.modoLocal ? 'Modo prueba local' : 'En línea') : e === 'error' ? (det || 'Error de conexión') : 'Reconectando…';
  },
  alEntrar: function (j) {
    if (cola.indexOf(j.id) < 0 && !resultados[j.id] && j.id !== activo) cola.push(j.id);
    enviarEstado(j);
    if (fase === 'lobby') avanzar(); else actualizarTodos();
  },
  alSalir: function () { refrescarFila(); },
  alMensaje: function (j, m) {
    var esActivo = j.id === activo;
    if (m.t === 'ap') { if (esActivo && fase === 'apuntar') { apuntarA(m.a); tGolpeDesde = Math.max(tGolpeDesde, Date.now() - 30000); } }
    else if (m.t === 'eco') {
      sala.enviar(j.id, { t: 'eco', c: m.c });
      if (isFinite(+m.r) && +m.r > 0) j.rtt = +m.r;
    }
    else if (m.t === 'sw') {
      if (esActivo && fase === 'apuntar') {
        escena.palo.angulo(m.e === 'atras' || m.e === 'adelante' ? +m.a : 0, m.e === 'adelante' ? +m.w || 0 : 0);
        paloHudObj = m.e === 'atras' || m.e === 'adelante' ? +m.a || 0 : 0;
        hudSwing(m.e);
      }
    } else if (m.t === 'golpe') { if (isFinite(+m.r) && +m.r > 0) j.rtt = +m.r; if (esActivo) recibirGolpe(m); }
    else if (m.t === 'empezar') { if (esActivo && fase === 'listo') iniciarRonda(); }
    else if (m.t === 'otra') {
      delete resultados[j.id];
      if (cola.indexOf(j.id) < 0 && j.id !== activo) cola.push(j.id);
      enviarEstado(j);
      if (fase === 'lobby') avanzar(); else actualizarTodos();
    } else if (m.t === 'salir') {
      cola = cola.filter(function (x) { return x !== j.id; });
      if (esActivo) perderTurno('salio'); else actualizarTodos();
    }
  }
});

/* ===================== Arranque ===================== */
greenDeLobby();
// los greens de la ronda se preparan uno por uno mientras está el lobby: al cambiar de hoyo ya no hay que calcular nada
(function precargar(i) {
  var lista = AZAR ? GREENS : GREENS.slice(0, N_HOYOS);
  if (i >= lista.length) return;
  setTimeout(function () { escena.precargar(green(lista[i])); precargar(i + 1); }, 700);
})(1);
if (D.param('fps', '') === '1') {
  var fpsEl = document.createElement('div');
  fpsEl.style.cssText = 'position:fixed;right:10px;top:10px;z-index:60;background:rgba(0,0,0,.6);color:#fff;font:600 13px/1.3 system-ui;padding:6px 10px;border-radius:8px;pointer-events:none';
  document.body.appendChild(fpsEl);
  setInterval(function () {
    var r = escena.rendimiento(), j = activo ? sala.jugador(activo) : null;
    fpsEl.textContent = r.fps + ' fps (peor cuadro ' + r.peor + ' ms) · resolución ' + r.resolucion + '× · suavizado ' + (r.suavizado ? 'sí' : 'no') +
      (j && j.rtt ? ' · celular↔pantalla ' + Math.round(j.rtt) + ' ms (' + (j.via === 'directo' ? 'directo' : 'por relevo') + ')' : '') + (r.gpu ? ' · ' + r.gpu.slice(0, 50) : '');
  }, 1000);
}
pintarRanking(D.$('#ranking'));
refrescarFila();
mostrar('lobby');
var ultimoT = performance.now(), ultimoMapa = 0;
function cuadro(now) {
  var dt = Math.min(0.25, (now - ultimoT) / 1000);
  ultimoT = now;
  logica(Date.now());
  if (fase === 'rodando' && tiroActual && tiroActual.sim) {
    tiroActual.t += dt;
    var s = tiroActual.sim, i = Math.min(s.tv.length - 1, Math.floor(tiroActual.t * 60));
    Sonido.rodarVel(s.tv[i] || 0);
    if (now - ultimoMapa > 60) { ultimoMapa = now; mapa.avance(tiroActual.t / Math.max(0.1, s.t)); }
  }
  paloHud += (paloHudObj - paloHud) * Math.min(1, Math.min(dt, 0.1) * 16);
  D.$('#hPalo').setAttribute('transform', 'rotate(' + clamp(paloHud, -45, 45).toFixed(1) + ' 100 6)');
  escena.cuadro(dt);
  requestAnimationFrame(cuadro);
}
requestAnimationFrame(cuadro);

var pc = D.$('#pc');
pc.addEventListener('click', function () {
  var el = document.documentElement;
  if (!document.fullscreenElement && el.requestFullscreen) el.requestFullscreen().catch(function () {});
  else if (document.exitFullscreen) document.exitFullscreen();
});
document.addEventListener('fullscreenchange', function () { pc.classList.toggle('oculto', !!document.fullscreenElement); });
if (D.param('kiosk', '') !== '') pc.classList.add('oculto');

// para probar: window.__golf da acceso al estado desde la consola
window.__golf = { escena: escena, F: F, sala: sala, get ronda() { return ronda; }, get fase() { return fase; }, get segundoPlano() { return !!(trabajo && trabajoListo); }, golpe: function (w, a) { recibirGolpe({ w: w, a: a }); } };
