/* Digital Sign RD · utilidades compartidas de los juegos con celular */
(function (w) {
  'use strict';
  var D = w.DSRD = w.DSRD || {};
  var qs = new URLSearchParams(location.search);

  D.param = function (k, def) { var v = qs.get(k); return v === null || v === '' ? def : v; };
  D.num = function (k, def, min, max) {
    var v = parseFloat(qs.get(k));
    if (isNaN(v)) v = def;
    return Math.max(min, Math.min(max, v));
  };
  D.color = function (v, def) {
    if (!v) return def;
    v = String(v).trim().replace(/^#/, '');
    return /^[0-9a-f]{3}([0-9a-f]{3})?$/i.test(v) ? '#' + v : def;
  };
  /* Texto legible encima de un color (blanco sobre colores oscuros) */
  D.textoSobre = function (hex) {
    var h = String(hex).replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    var n = parseInt(h, 16), r = (n >> 16) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
    function lin(c) { return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }
    return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b) > 0.28 ? '#0B0F10' : '#FFFFFF';
  };
  D.fmt = function (n) { return Math.round(n).toLocaleString('es-DO'); };
  D.$ = function (s, el) { return (el || document).querySelector(s); };
  D.esc = function (s) {
    return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  };

  /* QR como SVG nítido (no depende de internet: la librería va en /lib) */
  D.qrSVG = function (texto, oscuro) {
    var q = w.qrcode(0, 'M');
    q.addData(texto);
    q.make();
    var n = q.getModuleCount(), m = 2, d = '';
    for (var r = 0; r < n; r++) for (var c = 0; c < n; c++) if (q.isDark(r, c)) d += 'M' + (c + m) + ' ' + (r + m) + 'h1v1h-1z';
    var t = n + m * 2;
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + t + ' ' + t + '" shape-rendering="crispEdges" role="img" aria-label="Código QR">' +
      '<rect width="' + t + '" height="' + t + '" fill="#fff"/><path d="' + d + '" fill="' + (oscuro || '#0B0F10') + '"/></svg>';
  };

  /* Nombres: cortos, limpios y sin groserías (van a una pantalla gigante) */
  var FEAS = ['puta', 'puto', 'mierda', 'coño', 'carajo', 'pendej', 'mamague', 'mamagüe', 'singa', 'verga', 'pinga', 'maricon', 'maricón', 'cabron', 'cabrón', 'culo', 'webo', 'guevo', 'güevo', 'cuero', 'fuck', 'shit', 'bitch', 'nigg'];
  D.limpiarNombre = function (n) {
    var s = String(n || '').replace(/[\u0000-\u001f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, 14);
    var plano = s.toLowerCase().replace(/[áàä]/g, 'a').replace(/[éèë]/g, 'e').replace(/[íìï]/g, 'i').replace(/[óòö0]/g, 'o').replace(/[úùü]/g, 'u').replace(/[1!|]/g, 'i').replace(/3/g, 'e').replace(/4|@/g, 'a').replace(/5|\$/g, 's');
    for (var i = 0; i < FEAS.length; i++) if (plano.indexOf(FEAS[i].replace('ü', 'u').replace('ó', 'o')) >= 0) return 'Jugador';
    return s;
  };

  D.vibrar = function (p) { try { if (navigator.vibrate) navigator.vibrate(p); } catch (e) {} };

  /* Mantener la pantalla del celular encendida mientras juega */
  var bloqueo = null;
  D.mantenerEncendida = function () {
    function pedir() {
      if (!('wakeLock' in navigator) || document.hidden) return;
      navigator.wakeLock.request('screen').then(function (b) { bloqueo = b; }).catch(function () {});
    }
    pedir();
    document.addEventListener('visibilitychange', function () { if (!document.hidden && (!bloqueo || bloqueo.released)) pedir(); });
  };

  /* Sonidos cortos sintetizados (se activan con el primer toque) */
  var ac = null;
  D.sonido = {
    activar: function () {
      try {
        if (!ac) ac = new (w.AudioContext || w.webkitAudioContext)();
        if (ac.state === 'suspended') ac.resume();
      } catch (e) {}
    },
    tono: function (f, dur, tipo, vol, retraso) {
      if (!ac) return;
      try {
        var t = ac.currentTime + (retraso || 0);
        var o = ac.createOscillator(), g = ac.createGain();
        o.type = tipo || 'sine';
        o.frequency.setValueAtTime(f, t);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(vol || 0.18, t + 0.01);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o.connect(g); g.connect(ac.destination);
        o.start(t); o.stop(t + dur + 0.02);
      } catch (e) {}
    },
    moneda: function () { this.tono(988, 0.07, 'square', 0.08); this.tono(1319, 0.16, 'square', 0.08, 0.07); },
    bien: function () { this.tono(660, 0.08, 'triangle', 0.2); this.tono(880, 0.08, 'triangle', 0.2, 0.08); this.tono(1175, 0.18, 'triangle', 0.2, 0.16); },
    mal: function () { this.tono(180, 0.18, 'sawtooth', 0.12); },
    choque: function () { this.tono(110, 0.25, 'sawtooth', 0.16); this.tono(70, 0.3, 'square', 0.12, 0.05); },
    pitido: function (agudo) { this.tono(agudo ? 1046 : 523, agudo ? 0.35 : 0.15, 'square', 0.1); }
  };
})(window);
