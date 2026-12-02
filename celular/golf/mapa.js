/*!
 * Digital Sign RD · Putt Perfecto — lectura del green (vista de arriba)
 * Como la página de un libro de greens: curvas de nivel cada 2 cm y flechas que apuntan
 * hacia donde cae la bola (más larga = más pendiente). La línea bola → hoyo va siempre hacia arriba.
 */
export function crearMapa(lienzoBase, lienzoDin) {
  // dos capas: la base (green, curvas, flechas, bunkers) se pinta una vez por hoyo;
  // la dinámica (rastros, línea de tiro, hoyo, bola) es lo único que se redibuja
  var ctxB = lienzoBase.getContext('2d'), ctx = lienzoDin.getContext('2d');
  var G = null, capa = null, o = { x: 0, z: 0 }, f = { x: 0, z: -1 }, r = { x: 1, z: 0 };
  var esc = 1, cu = 0, cv = 0, W = 1, H = 1, dpr = 1, densidad = 0;
  var bola = { x: 0, z: 0 }, apunte = 0, previos = [], actual = null, avance = 1, colorMarca = '#17375E';
  var TINTA = '#0E3B2E';
  var capas = {}, nCapas = 0;

  function aMapa(x, z) {
    var dx = x - o.x, dz = z - o.z, u = dx * r.x + dz * r.z, v = dx * f.x + dz * f.z;
    return [W / 2 + (u - cu) * esc, H / 2 - (v - cv) * esc];
  }
  function aMundo(u, v) { return [o.x + r.x * u + f.x * v, o.z + r.z * u + f.z * v]; }

  // dens = píxeles reales por píxel del escenario 1080×1920 (escala del tótem × devicePixelRatio)
  function tamano(dens) {
    if (dens) densidad = dens;
    dpr = Math.max(0.5, Math.min(2, densidad || window.devicePixelRatio || 1));
    W = Math.max(10, lienzoBase.clientWidth); H = Math.max(10, lienzoBase.clientHeight);
    var pw = Math.round(W * dpr), ph = Math.round(H * dpr);
    [lienzoBase, lienzoDin].forEach(function (l) { if (l.width !== pw) l.width = pw; if (l.height !== ph) l.height = ph; });
    if (G) { orientar(); ponerBase(); }
    dibujar();
  }

  function ponerBase() {
    var clave = G.def.id + '|' + lienzoBase.width + 'x' + lienzoBase.height;
    if (!capas[clave]) {
      if (nCapas > 16) { capas = {}; nCapas = 0; }
      capas[clave] = pintarBase(); nCapas++;
    }
    capa = capas[clave];
    ctxB.setTransform(1, 0, 0, 1, 0, 0);
    ctxB.clearRect(0, 0, lienzoBase.width, lienzoBase.height);
    ctxB.drawImage(capa, 0, 0);
  }

  function orientar() {
    var fx = G.hoyo.x - o.x, fz = G.hoyo.z - o.z, L = Math.hypot(fx, fz) || 1;
    f = { x: fx / L, z: fz / L }; r = { x: -f.z, z: f.x };
    var umin = 1e9, umax = -1e9, vmin = 1e9, vmax = -1e9;
    for (var i = 0; i < 160; i++) {
      var p = G.forma.borde(i / 160 * Math.PI * 2), dx = p[0] - o.x, dz = p[1] - o.z;
      var u = dx * r.x + dz * r.z, v = dx * f.x + dz * f.z;
      umin = Math.min(umin, u); umax = Math.max(umax, u); vmin = Math.min(vmin, v); vmax = Math.max(vmax, v);
    }
    var m = 1.1;
    umin -= m; umax += m; vmin -= m; vmax += m;
    var pad = 10;
    esc = Math.min((W - pad * 2) / (umax - umin), (H - pad * 2) / (vmax - vmin));
    cu = (umin + umax) / 2; cv = (vmin + vmax) / 2;
  }

  function pintarBase() {
    var lamina = document.createElement('canvas');
    lamina.width = lienzoBase.width; lamina.height = lienzoBase.height;
    var c = lamina.getContext('2d');
    c.scale(dpr, dpr);
    // antegreen y green
    function contorno(margen) {
      c.beginPath();
      for (var i = 0; i <= 200; i++) {
        var t = i / 200 * Math.PI * 2, p = G.forma.borde(t);
        if (margen) {
          // empujar hacia afuera desde el centro de la forma
          var cx = G.def.forma.cx, cz = G.def.forma.cz, dx = p[0] - cx, dz = p[1] - cz, l = Math.hypot(dx, dz) || 1;
          p = [p[0] + dx / l * margen, p[1] + dz / l * margen];
        }
        var q = aMapa(p[0], p[1]);
        if (i) c.lineTo(q[0], q[1]); else c.moveTo(q[0], q[1]);
      }
      c.closePath();
    }
    contorno(0.9); c.fillStyle = '#D3E6D1'; c.fill();
    contorno(0); c.fillStyle = '#E8F3E4'; c.fill();
    c.save(); contorno(0); c.clip();

    // curvas de nivel (marching squares) en el marco girado
    var N = 72, pasoU = (W / esc) / N, pasoV = (H / esc) / N;
    var u0 = cu - (W / esc) / 2, v0 = cv - (H / esc) / 2;
    var alt = new Float32Array((N + 1) * (N + 1)), hmin = 1e9, hmax = -1e9, i, j;
    for (j = 0; j <= N; j++) for (i = 0; i <= N; i++) {
      var w = aMundo(u0 + i * pasoU, v0 + (N - j) * pasoV), h = G.h(w[0], w[1]);
      alt[j * (N + 1) + i] = h; if (G.distBorde(w[0], w[1]) > -0.6) { hmin = Math.min(hmin, h); hmax = Math.max(hmax, h); }
    }
    var paso = 0.02;
    for (var L = Math.ceil(hmin / paso) * paso; L <= hmax; L += paso) {
      var fuerte = Math.abs(Math.round(L / 0.1) * 0.1 - L) < 1e-6;
      c.strokeStyle = fuerte ? 'rgba(14,59,46,.32)' : 'rgba(14,59,46,.13)';
      c.lineWidth = fuerte ? 1.2 : 0.9;
      c.beginPath();
      for (j = 0; j < N; j++) for (i = 0; i < N; i++) {
        var a = alt[j * (N + 1) + i], b = alt[j * (N + 1) + i + 1], d = alt[(j + 1) * (N + 1) + i], e = alt[(j + 1) * (N + 1) + i + 1];
        var k = (a >= L ? 8 : 0) | (b >= L ? 4 : 0) | (e >= L ? 2 : 0) | (d >= L ? 1 : 0);
        if (k === 0 || k === 15) continue;
        var x0 = i * W / N, y0 = j * H / N, cw = W / N, ch = H / N;
        var top = [x0 + cw * (L - a) / (b - a), y0], der = [x0 + cw, y0 + ch * (L - b) / (e - b)];
        var bot = [x0 + cw * (L - d) / (e - d), y0 + ch], izq = [x0, y0 + ch * (L - a) / (d - a)];
        var segs = SEGS[k];
        for (var s = 0; s < segs.length; s += 2) {
          var P = [top, der, bot, izq];
          c.moveTo(P[segs[s]][0], P[segs[s]][1]); c.lineTo(P[segs[s + 1]][0], P[segs[s + 1]][1]);
        }
      }
      c.stroke();
    }

    // flechas de caída cada ~1 m
    var gr = [0, 0], cada = 1.5;
    c.lineCap = 'round'; c.lineJoin = 'round';
    for (var uu = Math.floor((cu - W / esc / 2) / cada) * cada; uu < cu + W / esc / 2; uu += cada) {
      for (var vv = Math.floor((cv - H / esc / 2) / cada) * cada; vv < cv + H / esc / 2; vv += cada) {
        var pm = aMundo(uu, vv);
        if (G.distBorde(pm[0], pm[1]) < 0.25) continue;
        G.grad(pm[0], pm[1], gr);
        var sl = Math.hypot(gr[0], gr[1]);
        if (sl < 0.003) continue;
        var dxw = -gr[0] / sl, dzw = -gr[1] / sl;
        var dX = dxw * r.x + dzw * r.z, dY = -(dxw * f.x + dzw * f.z);
        var q = aMapa(pm[0], pm[1]), Lp = Math.max(5, Math.min(15, 3 + sl * 420)) * Math.min(1.4, esc / 18);
        var tipX = q[0] + dX * Lp / 2, tipY = q[1] + dY * Lp / 2, colaX = q[0] - dX * Lp / 2, colaY = q[1] - dY * Lp / 2;
        var al = Math.min(0.9, 0.35 + sl * 18);
        c.strokeStyle = 'rgba(14,59,46,' + al.toFixed(2) + ')'; c.lineWidth = 1.7;
        c.beginPath(); c.moveTo(colaX, colaY); c.lineTo(tipX, tipY);
        var ab = Lp * 0.42, ca = Math.cos(0.55), sa = Math.sin(0.55);
        c.moveTo(tipX - (dX * ca - dY * sa) * ab, tipY - (dY * ca + dX * sa) * ab); c.lineTo(tipX, tipY);
        c.lineTo(tipX - (dX * ca + dY * sa) * ab, tipY - (dY * ca - dX * sa) * ab);
        c.stroke();
      }
    }
    c.restore();
    contorno(0); c.strokeStyle = 'rgba(14,59,46,.55)'; c.lineWidth = 1.5; c.stroke();
    // bunkers que caben en la vista
    G.bunkers.forEach(function (b) {
      c.beginPath();
      for (var t = 0; t <= 40; t++) {
        var a = t / 40 * Math.PI * 2, u = Math.cos(a) * b.rx, w = Math.sin(a) * b.rz;
        var x = b.x + u * Math.cos(b.ang) - w * Math.sin(b.ang), z = b.z + u * Math.sin(b.ang) + w * Math.cos(b.ang), q = aMapa(x, z);
        if (t) c.lineTo(q[0], q[1]); else c.moveTo(q[0], q[1]);
      }
      c.fillStyle = '#F1E7CB'; c.fill(); c.strokeStyle = 'rgba(120,96,48,.35)'; c.lineWidth = 1; c.stroke();
    });
    return lamina;
  }
  var SEGS = { 1: [3, 2], 2: [2, 1], 3: [3, 1], 4: [0, 1], 5: [3, 0, 2, 1], 6: [0, 2], 7: [3, 0], 8: [3, 0], 9: [0, 2], 10: [0, 1, 2, 3], 11: [0, 1], 12: [3, 1], 13: [2, 1], 14: [3, 2] };

  function dibujar() {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, lienzoDin.width, lienzoDin.height);
    if (!G) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    // rastros de los golpes anteriores
    previos.forEach(function (s) { linea(s, 1, 'rgba(14,59,46,.35)', 1.6); });
    if (actual) linea(actual, avance, TINTA, 2.2);
    // línea de tiro
    var D = Math.hypot(G.hoyo.x - bola.x, G.hoyo.z - bola.z), a = apunte * Math.PI / 180;
    var fx = (G.hoyo.x - bola.x) / (D || 1), fz = (G.hoyo.z - bola.z) / (D || 1), rx = -fz, rz = fx;
    var dx = fx * Math.cos(a) + rx * Math.sin(a), dz = fz * Math.cos(a) + rz * Math.sin(a);
    var p0 = aMapa(bola.x, bola.z), p1 = aMapa(bola.x + dx * D, bola.z + dz * D);
    if (!actual || avance >= 1) {
      ctx.setLineDash([5, 5]); ctx.strokeStyle = colorMarca; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(p0[0], p0[1]); ctx.lineTo(p1[0], p1[1]); ctx.stroke(); ctx.setLineDash([]);
      ctx.beginPath(); ctx.arc(p1[0], p1[1], 4, 0, 7); ctx.stroke();
    }
    // hoyo y bandera
    var h = aMapa(G.hoyo.x, G.hoyo.z);
    ctx.fillStyle = '#111'; ctx.beginPath(); ctx.arc(h[0], h[1], 3.6, 0, 7); ctx.fill();
    ctx.strokeStyle = '#111'; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(h[0], h[1]); ctx.lineTo(h[0], h[1] - 20); ctx.stroke();
    ctx.fillStyle = colorMarca; ctx.beginPath(); ctx.moveTo(h[0], h[1] - 20); ctx.lineTo(h[0] + 13, h[1] - 16); ctx.lineTo(h[0], h[1] - 12); ctx.closePath(); ctx.fill();
    // bola
    var b = actual && avance < 1 ? puntoDe(actual, avance) : [bola.x, bola.z];
    var q = aMapa(b[0], b[1]);
    ctx.fillStyle = '#fff'; ctx.strokeStyle = TINTA; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(q[0], q[1], 4.6, 0, 7); ctx.fill(); ctx.stroke();
  }
  function puntoDe(s, k) {
    var n = s.tx.length, u = Math.min(n - 1, Math.max(0, k * (n - 1))), i = Math.floor(u), t = u - i, j = Math.min(n - 1, i + 1);
    return [s.tx[i] + (s.tx[j] - s.tx[i]) * t, s.tz[i] + (s.tz[j] - s.tz[i]) * t];
  }
  function linea(s, k, color, ancho) {
    var n = s.tx.length, m = Math.max(1, Math.floor(k * (n - 1)));
    ctx.strokeStyle = color; ctx.lineWidth = ancho;
    ctx.beginPath();
    for (var i = 0; i <= m; i += 2) { var q = aMapa(s.tx[i], s.tz[i]); if (i) ctx.lineTo(q[0], q[1]); else ctx.moveTo(q[0], q[1]); }
    var e = puntoDe(s, k), qe = aMapa(e[0], e[1]); ctx.lineTo(qe[0], qe[1]);
    ctx.stroke();
  }

  return {
    tamano: tamano,
    colorMarca: function (c) { colorMarca = c; dibujar(); },
    // green nuevo o bola en otra posición (re-orienta: la línea al hoyo siempre hacia arriba)
    // green nuevo: se orienta con la línea de salida y se pinta el fondo (guardado por green);
    // en los golpes siguientes solo se mueve la bola (el fondo no se recalcula)
    preparar: function (green, x, z, nuevoHoyo) {
      var nuevo = nuevoHoyo || G !== green;
      bola = { x: x, z: z }; apunte = 0;
      if (nuevo) { G = green; o = { x: x, z: z }; previos = []; actual = null; }
      else if (actual) { previos.push(actual); if (previos.length > 3) previos.shift(); actual = null; }
      avance = 1;
      // si el mapa estaba oculto al medirse, se vuelve a medir (tamano orienta, pone la base y dibuja)
      var cambioTam = Math.abs(lienzoBase.clientWidth - W) > 1 || Math.abs(lienzoBase.clientHeight - H) > 1;
      if (cambioTam) tamano();
      else { if (nuevo) { orientar(); ponerBase(); } dibujar(); }
    },
    apuntar: function (g) { apunte = g; dibujar(); },
    tiro: function (sim) { actual = sim; avance = 0; dibujar(); },
    avance: function (k) { avance = Math.max(0, Math.min(1, k)); dibujar(); }
  };
}
