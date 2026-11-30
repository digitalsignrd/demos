/*!
 * Digital Sign RD · Conexión pantalla ⇄ celulares
 *
 * Los juegos SOLO usan esta API. Hoy va sobre PeerJS (WebRTC, sin servidor propio).
 * Para eventos grandes se reemplaza este archivo por Supabase Realtime o un servidor
 * propio (Cloudflare) sin tocar ningún juego.
 *
 * Pantalla:
 *   var sala = DSRD.crearSala({ juego, alListo(codigo), alEntrar(j, reconexion),
 *                               alSalir(j), alMensaje(j, msg), alEstado(estado, detalle) });
 *   sala.enviar(idJugador, msg) · sala.difundir(msg) · sala.jugadores() · sala.urlControl()
 *
 * Celular:
 *   var c = DSRD.unirse({ juego, codigo, nombre, alMensaje(msg), alEstado(estado, detalle) });
 *   c.enviar(msg) · c.id
 *   estados: 'conectando' | 'conectado' | 'reconectando' | 'sin-sala' | 'error'
 *
 * Modo prueba en un solo navegador: agregar ?local=1 a la URL (usa BroadcastChannel).
 */
(function (w) {
  'use strict';
  var D = w.DSRD = w.DSRD || {};
  var LETRAS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  var qs = new URLSearchParams(location.search);
  var LOCAL = qs.get('local') === '1';
  var LATIDO = 2000;      // cada cuánto el celular avisa que sigue ahí
  var SIN_SENAL = 8000;   // sin noticias en este tiempo = desconectado

  function ahora() { return Date.now(); }
  function codigoNuevo() {
    var s = '';
    for (var i = 0; i < 4; i++) s += LETRAS[Math.floor(Math.random() * LETRAS.length)];
    return s;
  }
  function canal(juego, codigo) { return 'dsrd-' + juego + '-' + String(codigo).toLowerCase(); }
  function idPropio() {
    var id = null;
    try { id = sessionStorage.getItem('dsrd_id'); } catch (e) {}
    if (!id) {
      id = 'j' + Math.random().toString(36).slice(2, 10) + ahora().toString(36).slice(-4);
      try { sessionStorage.setItem('dsrd_id', id); } catch (e) {}
    }
    return id;
  }
  function Peer() { return w.peerjs && w.peerjs.Peer; }

  D.modoLocal = LOCAL;

  /* ============================ PANTALLA ============================ */
  D.crearSala = function (o) {
    var juego = o.juego;
    var lista = {};
    var orden = 0;
    var yaListo = false;
    var api = { codigo: null, local: LOCAL };

    function estado(e, det) { if (o.alEstado) o.alEstado(e, det); }
    function listo(codigo) {
      var cambio = api.codigo !== codigo;
      api.codigo = codigo;
      try { localStorage.setItem('dsrd_sala_' + juego, codigo); } catch (e) {}
      estado('ok');
      if (!yaListo || cambio) { yaListo = true; if (o.alListo) o.alListo(codigo); }
    }
    function registrar(id, nombre, enviarFn, cerrarFn) {
      var j = lista[id];
      var reconexion = !!j;
      if (!j) j = lista[id] = { id: id, nombre: '', orden: ++orden, conectado: false };
      else if (j._cerrar && j._cerrar !== cerrarFn) { var viejo = j._cerrar; j._cerrar = null; try { viejo(); } catch (e) {} }
      j.nombre = (D.limpiarNombre ? D.limpiarNombre(nombre) : String(nombre || '').slice(0, 14)) || j.nombre || 'Jugador';
      j._enviar = enviarFn;
      j._cerrar = cerrarFn;
      j.conectado = true;
      j.ultimo = ahora();
      if (o.alEntrar) o.alEntrar(j, reconexion);
    }
    function desconectar(id, cerrarFn) {
      var j = lista[id];
      if (!j || !j.conectado) return;
      if (cerrarFn && j._cerrar !== cerrarFn) return; // aviso de un canal viejo: ignorar
      j.conectado = false;
      j._enviar = null;
      if (o.alSalir) o.alSalir(j);
    }
    function recibir(id, m) {
      var j = lista[id];
      if (!j || !m || typeof m !== 'object') return;
      j.ultimo = ahora();
      if (m.t === 'ping') { if (j._enviar) j._enviar({ t: 'pong' }); return; }
      if (m.t === 'adios') { desconectar(id); return; }
      if (!j.conectado) return;
      if (o.alMensaje) o.alMensaje(j, m);
    }
    setInterval(function () {
      var t = ahora();
      Object.keys(lista).forEach(function (id) {
        var j = lista[id];
        if (j.conectado && t - j.ultimo > SIN_SENAL) {
          var c = j._cerrar;
          desconectar(id);
          try { if (c) c(); } catch (e) {}
        }
      });
    }, 1000);

    api.enviar = function (id, m) {
      var j = lista[id];
      if (j && j.conectado && j._enviar) j._enviar(m);
    };
    api.difundir = function (m) { Object.keys(lista).forEach(function (id) { api.enviar(id, m); }); };
    api.jugadores = function () {
      return Object.keys(lista).map(function (k) { return lista[k]; }).sort(function (a, b) { return a.orden - b.orden; });
    };
    api.jugador = function (id) { return lista[id] || null; };
    api.urlControl = function (pagina) {
      var u = new URL(pagina || 'control.html', location.href);
      u.search = ''; u.hash = '';
      u.searchParams.set('s', api.codigo || '');
      if (LOCAL) u.searchParams.set('local', '1');
      return u.toString();
    };

    // --- Transporte: prueba local en un solo navegador ---
    function iniciarLocal(codigo) {
      var bc = new BroadcastChannel(canal(juego, codigo));
      bc.onmessage = function (e) {
        var d = e.data;
        if (!d || !d.de) return;
        var id = String(d.de).slice(0, 40), m = d.m || {};
        if (m.t === 'hola') {
          var cerrarFn = function () {};
          registrar(id, m.nombre, function (x) { bc.postMessage({ para: id, m: x }); }, cerrarFn);
          return;
        }
        recibir(id, m);
      };
      setTimeout(function () { listo(codigo); }, 0);
    }

    // --- Transporte: PeerJS (WebRTC) ---
    function iniciarPeer(codigo, intento) {
      var P = Peer();
      if (!P) { estado('error', 'No cargó la librería de conexión.'); return; }
      var peer = new P(canal(juego, codigo), { debug: 1 });
      var abierto = false;
      peer.on('open', function () { abierto = true; listo(codigo); });
      peer.on('connection', function (conn) {
        var id = null;
        var enviarFn = function (m) { if (conn.open) { try { conn.send(m); } catch (e) {} } };
        var cerrarFn = function () { try { conn.close(); } catch (e) {} };
        conn.on('data', function (m) {
          if (!m || typeof m !== 'object') return;
          if (m.t === 'hola') {
            if (typeof m.id !== 'string') return;
            id = m.id.slice(0, 40);
            registrar(id, m.nombre, enviarFn, cerrarFn);
            return;
          }
          if (id) recibir(id, m);
        });
        conn.on('close', function () { if (id) desconectar(id, cerrarFn); });
        conn.on('error', function () { if (id) desconectar(id, cerrarFn); });
      });
      peer.on('disconnected', function () {
        estado('reconectando');
        setTimeout(function () { if (!peer.destroyed) { try { peer.reconnect(); } catch (e) {} } }, 1500);
      });
      peer.on('error', function (err) {
        var tipo = err && err.type;
        if (tipo === 'peer-unavailable') return;
        if (tipo === 'unavailable-id') {
          // el código sigue tomado (p. ej. la pantalla se recargó): reintenta y si no, uno nuevo
          peer.destroy();
          if (intento < 3) setTimeout(function () { iniciarPeer(codigo, intento + 1); }, 2500);
          else iniciarPeer(codigoNuevo(), 0);
          return;
        }
        if (tipo === 'browser-incompatible') { estado('error', 'Este navegador no soporta la conexión.'); return; }
        estado('reconectando', tipo);
        if (!abierto) { peer.destroy(); setTimeout(function () { iniciarPeer(codigo, intento); }, 3000); }
      });
    }

    var guardado = null;
    try { guardado = localStorage.getItem('dsrd_sala_' + juego); } catch (e) {}
    var codigo = /^[A-Z]{4}$/.test(guardado || '') ? guardado : codigoNuevo();
    if (LOCAL) iniciarLocal(codigo); else iniciarPeer(codigo, 0);
    return api;
  };

  /* ============================ CELULAR ============================ */
  D.unirse = function (o) {
    var juego = o.juego;
    var codigo = String(o.codigo || '').toUpperCase();
    var id = idPropio();
    var nombre = o.nombre || '';
    var api = { id: id, conectado: false };
    var enviarFn = null;
    var ultimo = 0;
    var cerrado = false;
    var estadoActual = '';

    function estado(e, det) {
      api.conectado = e === 'conectado';
      if (e === estadoActual && !det) return;
      estadoActual = e;
      if (o.alEstado) o.alEstado(e, det);
    }
    function llegada(m) {
      ultimo = ahora();
      if (!api.conectado) estado('conectado');
      if (!m || typeof m !== 'object' || m.t === 'pong') return;
      if (o.alMensaje) o.alMensaje(m);
    }
    api.enviar = function (m) { if (enviarFn) enviarFn(m); };

    if (LOCAL) {
      var bc = new BroadcastChannel(canal(juego, codigo));
      bc.onmessage = function (e) {
        var d = e.data;
        if (!d || !('para' in d) || (d.para !== id && d.para !== '*')) return;
        llegada(d.m);
      };
      enviarFn = function (m) { bc.postMessage({ de: id, m: m }); };
      estado('conectando');
      enviarFn({ t: 'hola', id: id, nombre: nombre });
      ultimo = ahora();
      setInterval(function () {
        enviarFn({ t: 'ping' });
        if (ahora() - ultimo > SIN_SENAL) { estado('reconectando'); enviarFn({ t: 'hola', id: id, nombre: nombre }); }
      }, LATIDO);
      w.addEventListener('pagehide', function () { enviarFn({ t: 'adios' }); });
      return api;
    }

    var peer = null, conn = null, pendiente = null, intentos = 0;
    function programar(ms) {
      if (cerrado || pendiente) return;
      pendiente = setTimeout(function () { pendiente = null; conectar(); }, ms);
    }
    function conectar() {
      if (cerrado) return;
      if (conn && conn.open) return;
      estado(intentos++ ? 'reconectando' : 'conectando');
      var P = Peer();
      if (!P) { estado('error', 'No cargó la librería de conexión.'); return; }
      if (!peer || peer.destroyed) {
        peer = new P({ debug: 1 });
        peer.on('open', abrirCanal);
        peer.on('disconnected', function () {
          setTimeout(function () { if (peer && !peer.destroyed && peer.disconnected) { try { peer.reconnect(); } catch (e) {} } }, 1000);
        });
        peer.on('error', function (err) {
          var tipo = err && err.type;
          if (tipo === 'peer-unavailable') { estado('sin-sala'); programar(3000); return; }
          if (tipo === 'browser-incompatible') { estado('error', 'Tu navegador no soporta esta conexión. Prueba con Chrome o Safari actualizados.'); return; }
          if (tipo === 'network' || tipo === 'server-error' || tipo === 'socket-error' || tipo === 'socket-closed') {
            try { peer.destroy(); } catch (e) {}
            peer = null;
          }
          programar(2500);
        });
      } else if (peer.open) {
        abrirCanal();
      } else if (peer.disconnected) {
        try { peer.reconnect(); } catch (e) { try { peer.destroy(); } catch (e2) {} peer = null; programar(1000); }
      }
    }
    function abrirCanal() {
      if (cerrado || (conn && conn.open)) return;
      var c = peer.connect(canal(juego, codigo), { reliable: true, serialization: 'json' });
      conn = c;
      var abierto = false;
      var espera = setTimeout(function () {
        if (!abierto && conn === c) { try { c.close(); } catch (e) {} conn = null; programar(500); }
      }, 10000);
      c.on('open', function () {
        abierto = true;
        clearTimeout(espera);
        intentos = 1;
        ultimo = ahora();
        enviarFn = function (m) { if (c.open) { try { c.send(m); } catch (e) {} } };
        enviarFn({ t: 'hola', id: id, nombre: nombre });
      });
      c.on('data', llegada);
      c.on('close', function () {
        if (conn !== c) return;
        conn = null; enviarFn = null;
        estado('reconectando');
        programar(800);
      });
      c.on('error', function () {
        if (conn !== c) return;
        conn = null; enviarFn = null;
        programar(1500);
      });
    }
    setInterval(function () {
      if (cerrado || !(conn && conn.open) || !enviarFn) return;
      enviarFn({ t: 'ping' });
      if (ahora() - ultimo > SIN_SENAL) {
        try { conn.close(); } catch (e) {}
        conn = null; enviarFn = null;
        estado('reconectando');
        programar(0);
      }
    }, LATIDO);
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden && !(conn && conn.open)) programar(0);
    });
    api.cerrar = function () {
      cerrado = true;
      try { if (enviarFn) enviarFn({ t: 'adios' }); } catch (e) {}
      try { if (peer) peer.destroy(); } catch (e) {}
    };
    conectar();
    return api;
  };
})(window);
