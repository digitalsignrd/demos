/*!
 * Digital Sign RD · Conexión pantalla ⇄ celulares
 *
 * Los juegos SOLO usan esta API. Hoy los mensajes pasan por un relevo MQTT público
 * (por WebSocket seguro; si el primero no responde se prueba el siguiente).
 * Para eventos reales se reemplaza este archivo por Supabase Realtime o un servidor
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
 * Parámetros de URL:  ?local=1   prueba en un solo navegador (BroadcastChannel)
 *                     ?broker=wss://…/mqtt   usar un relevo específico
 */
(function (w) {
  'use strict';
  var D = w.DSRD = w.DSRD || {};
  var LETRAS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  var RELEVOS = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt', 'wss://test.mosquitto.org:8081/mqtt'];
  var qs = new URLSearchParams(location.search);
  var LOCAL = qs.get('local') === '1';
  var RELEVO_FIJO = /^wss?:\/\//.test(qs.get('broker') || '') ? qs.get('broker') : '';
  var LATIDO = 2000;      // cada cuánto el celular avisa que sigue ahí
  var SIN_SENAL = 8000;   // sin noticias en este tiempo = desconectado

  function ahora() { return Date.now(); }
  function azar(n) {
    var a = 'abcdefghijkmnpqrstuvwxyz23456789', s = '';
    for (var i = 0; i < n; i++) s += a[Math.floor(Math.random() * a.length)];
    return s;
  }
  function codigoNuevo() {
    var s = '';
    for (var i = 0; i < 4; i++) s += LETRAS[Math.floor(Math.random() * LETRAS.length)];
    return s;
  }
  function canal(juego, codigo, clave) { return 'dsrd/v1/' + juego + '/' + String(codigo).toLowerCase() + '-' + (clave || 'x'); }
  function relevo(i) { return RELEVO_FIJO || RELEVOS[((i | 0) % RELEVOS.length + RELEVOS.length) % RELEVOS.length]; }
  function idPropio() {
    var id = null;
    try { id = sessionStorage.getItem('dsrd_id'); } catch (e) {}
    if (!id) {
      id = 'j' + azar(10);
      try { sessionStorage.setItem('dsrd_id', id); } catch (e) {}
    }
    return id;
  }
  function Paho() { return w.Paho && w.Paho.Client ? w.Paho : null; }
  function mensaje(topic, obj) {
    var m = new w.Paho.Message(JSON.stringify(obj));
    m.destinationName = topic;
    m.qos = 0;
    return m;
  }

  D.modoLocal = LOCAL;

  /* ============================ PANTALLA ============================ */
  D.crearSala = function (o) {
    var juego = o.juego;
    var lista = {};
    var orden = 0;
    var yaListo = false;
    var api = { codigo: null, clave: null, relevo: 0, local: LOCAL };
    var cliente = null;
    var publicar = function () {};

    function estado(e, det) { if (o.alEstado) o.alEstado(e, det); }
    function listo() {
      estado('ok');
      if (!yaListo) { yaListo = true; if (o.alListo) o.alListo(api.codigo); }
    }
    function registrar(id, nombre, enviarFn, sesion) {
      var j = lista[id];
      var reconexion = !!j;
      if (!j) j = lista[id] = { id: id, nombre: '', orden: ++orden, conectado: false };
      j.nombre = (D.limpiarNombre ? D.limpiarNombre(nombre) : String(nombre || '').slice(0, 14)) || j.nombre || 'Jugador';
      j._enviar = enviarFn;
      j.sesion = sesion || null;
      j.conectado = true;
      j.ultimo = ahora();
      if (o.alEntrar) o.alEntrar(j, reconexion);
    }
    function desconectar(id) {
      var j = lista[id];
      if (!j || !j.conectado) return;
      j.conectado = false;
      j._enviar = null;
      if (o.alSalir) o.alSalir(j);
    }
    function recibir(id, m) {
      var j = lista[id];
      if (!j || !m || typeof m !== 'object') return;
      if (m.t === 'adios') {
        // el aviso de un celular que ya se reconectó con otra sesión no cuenta
        if (!m.s || !j.sesion || m.s === j.sesion) desconectar(id);
        return;
      }
      j.ultimo = ahora();
      if (m.t === 'ping') { if (j._enviar) j._enviar({ t: 'pong' }); return; }
      if (!j.conectado) return;
      if (o.alMensaje) o.alMensaje(j, m);
    }
    function procesar(d) {
      if (!d || typeof d.de !== 'string') return;
      var id = d.de.slice(0, 40), m = d.m || {};
      if (m.t === 'hola') {
        registrar(id, m.nombre, function (x) { publicar(canal(juego, api.codigo, api.clave) + '/j/' + id, x, id); }, m.s);
        return;
      }
      recibir(id, m);
    }
    setInterval(function () {
      var t = ahora();
      Object.keys(lista).forEach(function (id) {
        var j = lista[id];
        if (j.conectado && t - j.ultimo > SIN_SENAL) desconectar(id);
      });
    }, 1000);

    api.enviar = function (id, m) {
      var j = lista[id];
      if (j && j.conectado && j._enviar) j._enviar(m);
    };
    api.difundir = function (m) {
      if (!LOCAL && cliente) { publicar(canal(juego, api.codigo, api.clave) + '/todos', m); return; }
      Object.keys(lista).forEach(function (id) { api.enviar(id, m); });
    };
    api.jugadores = function () {
      return Object.keys(lista).map(function (k) { return lista[k]; }).sort(function (a, b) { return a.orden - b.orden; });
    };
    api.jugador = function (id) { return lista[id] || null; };
    api.urlControl = function (pagina) {
      var u = new URL(pagina || 'control.html', location.href);
      u.search = ''; u.hash = '';
      u.searchParams.set('s', api.codigo || '');
      u.searchParams.set('k', api.clave || '');
      if (LOCAL) u.searchParams.set('local', '1');
      else if (RELEVO_FIJO) u.searchParams.set('broker', RELEVO_FIJO);
      else if (api.relevo) u.searchParams.set('b', String(api.relevo));
      return u.toString();
    };

    // Código de 4 letras (lo que se ve) + clave secreta (va solo en el QR). Se conservan al recargar.
    var guardado = null;
    try { guardado = JSON.parse(localStorage.getItem('dsrd_sala2_' + juego) || 'null'); } catch (e) {}
    api.codigo = guardado && /^[A-Z]{4}$/.test(guardado.c) ? guardado.c : codigoNuevo();
    api.clave = guardado && /^[a-z0-9]{8}$/.test(guardado.k) ? guardado.k : azar(8);
    try { localStorage.setItem('dsrd_sala2_' + juego, JSON.stringify({ c: api.codigo, k: api.clave })); } catch (e) {}

    if (LOCAL) {
      // --- Transporte de prueba: un solo navegador ---
      var bc = new BroadcastChannel(canal(juego, api.codigo, api.clave));
      publicar = function (topic, x, id) { bc.postMessage({ para: id, m: x }); };
      bc.onmessage = function (e) { var d = e.data; if (d && d.de) procesar(d); };
      setTimeout(listo, 0);
      return api;
    }

    // --- Transporte: relevo MQTT por WebSocket seguro ---
    publicar = function (topic, x) {
      if (!cliente || !cliente.isConnected()) return;
      try { cliente.send(mensaje(topic, x)); } catch (e) {}
    };
    function conectar(i, primera) {
      var P = Paho();
      if (!P) { estado('error', 'No cargó la librería de conexión.'); return; }
      var cli = new P.Client(relevo(i), 'dsrd-p-' + juego + '-' + azar(8));
      cli.onMessageArrived = function (msg) {
        var d;
        try { d = JSON.parse(msg.payloadString); } catch (e) { return; }
        procesar(d);
      };
      cli.onConnectionLost = function () {
        if (cliente !== cli) return;
        cliente = null;
        estado('reconectando');
        setTimeout(function () { conectar(api.relevo, false); }, 2000);
      };
      cli.connect({
        timeout: 7, keepAliveInterval: 20, cleanSession: true, mqttVersion: 4,
        onSuccess: function () {
          cliente = cli;
          api.relevo = i;
          cli.subscribe(canal(juego, api.codigo, api.clave) + '/p', { qos: 0 });
          listo();
        },
        onFailure: function () {
          estado('reconectando');
          // antes de mostrar el QR se puede cambiar de relevo; después hay que quedarse en el mismo
          if (primera && !RELEVO_FIJO && i + 1 < RELEVOS.length) conectar(i + 1, true);
          else setTimeout(function () { conectar(yaListo ? api.relevo : (primera ? 0 : i), !yaListo); }, 3000);
        }
      });
    }
    conectar(0, true);
    return api;
  };

  /* ============================ CELULAR ============================ */
  D.unirse = function (o) {
    var juego = o.juego;
    var codigo = String(o.codigo || '').toUpperCase();
    var clave = String(D.param ? D.param('k', '') : qs.get('k') || '').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 12);
    var nroRelevo = parseInt(qs.get('b'), 10) || 0;
    var base = canal(juego, codigo, clave);
    var id = idPropio();
    var nombre = o.nombre || '';
    var api = { id: id, conectado: false };
    var enviarFn = null;
    var ultimo = 0, holaEn = 0;
    var cerrado = false;
    var estadoActual = '';
    var sesion = azar(6);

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
    function saludar() { if (enviarFn) { holaEn = ahora(); enviarFn({ t: 'hola', id: id, nombre: nombre, s: sesion }); } }
    api.enviar = function (m) { if (enviarFn) enviarFn(m); };

    if (LOCAL) {
      var bc = new BroadcastChannel(base);
      bc.onmessage = function (e) {
        var d = e.data;
        if (!d || !('para' in d) || (d.para !== id && d.para !== '*')) return;
        llegada(d.m);
      };
      enviarFn = function (m) { bc.postMessage({ de: id, m: m }); };
      estado('conectando');
      saludar();
      w.addEventListener('pagehide', function () { enviarFn({ t: 'adios', s: sesion }); });
    } else {
      var cliente = null, pendiente = null, intentos = 0;
      var programar = function (ms) {
        if (cerrado || pendiente) return;
        pendiente = setTimeout(function () { pendiente = null; conectar(); }, ms);
      };
      var conectar = function () {
        if (cerrado || (cliente && cliente.isConnected())) return;
        var P = Paho();
        if (!P) { estado('error', 'No cargó la librería de conexión.'); return; }
        estado(intentos++ ? 'reconectando' : 'conectando');
        sesion = azar(6);
        var cli = new P.Client(relevo(nroRelevo), 'dsrd-j-' + id + '-' + sesion);
        cliente = cli;
        cli.onMessageArrived = function (msg) {
          var m;
          try { m = JSON.parse(msg.payloadString); } catch (e) { return; }
          llegada(m);
        };
        cli.onConnectionLost = function () {
          if (cliente !== cli) return;
          cliente = null; enviarFn = null;
          estado('reconectando');
          programar(1500);
        };
        // si el celular se cae sin avisar, el relevo le avisa a la pantalla
        var testamento = mensaje(base + '/p', { de: id, m: { t: 'adios', s: sesion } });
        cli.connect({
          timeout: 8, keepAliveInterval: 15, cleanSession: true, mqttVersion: 4, willMessage: testamento,
          onSuccess: function () {
            cli.subscribe(base + '/j/' + id, { qos: 0 });
            cli.subscribe(base + '/todos', { qos: 0 });
            enviarFn = function (m) {
              if (!cli.isConnected()) return;
              try { cli.send(mensaje(base + '/p', { de: id, m: m })); } catch (e) {}
            };
            saludar();
          },
          onFailure: function () {
            if (cliente !== cli) return;
            cliente = null;
            estado('reconectando');
            programar(2500);
          }
        });
      };
      document.addEventListener('visibilitychange', function () {
        if (!document.hidden && !(cliente && cliente.isConnected())) programar(0);
      });
      w.addEventListener('pagehide', function () { try { if (enviarFn) enviarFn({ t: 'adios', s: sesion }); } catch (e) {} });
      api.cerrar = function () {
        cerrado = true;
        try { if (enviarFn) enviarFn({ t: 'adios', s: sesion }); } catch (e) {}
        try { if (cliente) cliente.disconnect(); } catch (e) {}
      };
      conectar();
    }

    // Latido: confirma que la pantalla sigue ahí; si no contesta, vuelve a saludar
    setInterval(function () {
      if (cerrado || !enviarFn) return;
      var t = ahora();
      if (!ultimo || t - ultimo > SIN_SENAL) {
        if (holaEn && t - holaEn > 5000) estado(ultimo ? 'reconectando' : 'sin-sala');
        if (t - holaEn > 3000) saludar();
        return;
      }
      enviarFn({ t: 'ping' });
    }, LATIDO);
    return api;
  };
})(window);
