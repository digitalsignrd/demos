/* Digital Sign RD · tablero de sopa de letras (lo usan la pantalla y el celular) */
(function (w) {
  'use strict';
  var D = w.DSRD = w.DSRD || {};
  var NS = 'http://www.w3.org/2000/svg';

  /* a = [fila1, col1, fila2, col2] */
  D.celdasDe = function (a) {
    var df = Math.sign(a[2] - a[0]), dc = Math.sign(a[3] - a[1]);
    var len = Math.max(Math.abs(a[2] - a[0]), Math.abs(a[3] - a[1])), out = [];
    for (var i = 0; i <= len; i++) out.push([a[0] + df * i, a[1] + dc * i]);
    return out;
  };
  D.lineaValida = function (a, n) {
    if (!Array.isArray(a) || a.length !== 4) return false;
    for (var i = 0; i < 4; i++) if (typeof a[i] !== 'number' || a[i] !== Math.floor(a[i]) || a[i] < 0 || a[i] >= n) return false;
    var df = a[2] - a[0], dc = a[3] - a[1];
    return (df !== 0 || dc !== 0) && (df === 0 || dc === 0 || Math.abs(df) === Math.abs(dc));
  };
  D.normalizarPalabra = function (p) {
    return String(p || '').toUpperCase().replace(/Ñ/g, '\u0001').normalize('NFD').replace(/[̀-ͯ]/g, '')
      .replace(/\u0001/g, 'Ñ').replace(/[^A-ZÑ]/g, '');
  };

  D.Tablero = function (el, n) {
    el.classList.add('tablero');
    el.innerHTML = '<svg class="t-capas" viewBox="0 0 ' + n + ' ' + n + '" preserveAspectRatio="none" aria-hidden="true">' +
      '<g class="t-hechas"></g><g class="t-vivo"></g></svg>' +
      '<div class="t-letras" style="grid-template-columns:repeat(' + n + ',1fr);grid-template-rows:repeat(' + n + ',1fr)"></div>';
    el.style.setProperty('--n', n);
    var svg = el.querySelector('svg'), hechas = svg.querySelector('.t-hechas'), vivo = svg.querySelector('.t-vivo');
    var letras = el.querySelector('.t-letras');
    var lineasVivo = {};
    var api = { n: n, el: el, letrasEl: letras };

    function linea(g, a, color, clase) {
      var l = document.createElementNS(NS, 'line');
      l.setAttribute('x1', a[1] + 0.5); l.setAttribute('y1', a[0] + 0.5);
      l.setAttribute('x2', a[3] + 0.5); l.setAttribute('y2', a[2] + 0.5);
      l.setAttribute('stroke', color);
      l.setAttribute('class', clase || '');
      g.appendChild(l);
      return l;
    }
    api.letras = function (grid) {
      letras.innerHTML = grid.map(function (fila) {
        return (typeof fila === 'string' ? fila.split('') : fila).map(function (l) { return '<span>' + l + '</span>'; }).join('');
      }).join('');
    };
    api.marcar = function (a, color) {
      linea(hechas, a, color, 'hecha');
      D.celdasDe(a).forEach(function (c) { var s = letras.children[c[0] * n + c[1]]; if (s) s.classList.add('on'); });
    };
    api.vivo = function (id, a, color, clase) {
      if (lineasVivo[id]) { lineasVivo[id].remove(); delete lineasVivo[id]; }
      if (a) lineasVivo[id] = linea(vivo, a, color, 'vivo ' + (clase || ''));
      return lineasVivo[id] || null;
    };
    api.limpiar = function () {
      hechas.innerHTML = ''; vivo.innerHTML = ''; lineasVivo = {};
      Array.prototype.forEach.call(letras.querySelectorAll('.on'), function (s) { s.classList.remove('on'); });
    };
    /* posición continua (centro de celda = entero) a partir de un punto en pantalla */
    api.punto = function (x, y) {
      var r = letras.getBoundingClientRect();
      return { f: (y - r.top) / r.height * n - 0.5, c: (x - r.left) / r.width * n - 0.5 };
    };
    return api;
  };
})(window);
