/*!
 * Digital Sign RD · Putt Perfecto — los greens
 *
 * Cada green: forma (contorno), relieve (pendientes reales, en metros), salida de la bola y hoyo.
 * Pendientes de un green de verdad: 1–3 % (0.01–0.03); la meseta sube 15 cm en una rampa.
 * Ver fisica.js para el significado de cada pieza del relieve.
 */
export var GREENS = [
  {
    id: 'bienvenida', nombre: 'La Bienvenida', par: 2,
    forma: { cx: 0.2, cz: 0.2, rx: 6.2, rz: 7.8, ang: 12, armonicos: [[2, 0.07, 0.5], [3, 0.05, 1.9], [5, 0.025, 0.4]] },
    relieve: [
      { t: 'plano', px: 0.019, pz: -0.004 },
      { t: 'loma', x: -3.8, z: 3.2, a: 0.07, rx: 2.4 },
      { t: 'loma', x: 3.6, z: -4.4, a: 0.05, rx: 2.2 }
    ],
    bola: [0.6, 1.9], hoyo: [0.0, -1.4],
    bunkers: [{ x: 7.6, z: 1.5, rx: 1.6, rz: 3.2, ang: 15 }, { x: -6.4, z: -4.6, rx: 2.4, rz: 1.3, ang: -30 }]
  },
  {
    id: 'loma', nombre: 'La Loma', par: 2,
    forma: { cx: -0.2, cz: 0.4, rx: 6.8, rz: 8.6, ang: -8, armonicos: [[2, 0.09, 2.2], [3, 0.06, 0.3], [4, 0.03, 1.1]] },
    relieve: [
      { t: 'plano', px: -0.002, pz: -0.012 },
      { t: 'loma', x: -1.5, z: 0.3, a: 0.08, rx: 1.8, rz: 2.3, ang: 10 },
      { t: 'loma', x: 3.5, z: 4.5, a: -0.05, rx: 2.6 }
    ],
    bola: [-1.2, 3.3], hoyo: [0.9, -2.1],
    bunkers: [{ x: -7.8, z: -1.0, rx: 1.5, rz: 3.0, ang: -10 }, { x: 5.6, z: -6.2, rx: 2.2, rz: 1.4, ang: 35 }]
  },
  {
    id: 'doble', nombre: 'Doble Caída', par: 2,
    forma: { cx: 0.1, cz: 0.1, rx: 6.9, rz: 10.2, ang: 4, armonicos: [[2, 0.07, 1.4], [3, 0.06, 0.4], [5, 0.025, 2.0]] },
    relieve: [
      { t: 'plano', px: 0.0, pz: -0.004 },
      { t: 'loma', x: 1.7, z: 2.3, a: 0.1, rx: 1.8, rz: 2.2 },
      { t: 'loma', x: -1.6, z: -2.1, a: 0.1, rx: 1.8, rz: 2.2 }
    ],
    bola: [0.0, 4.6], hoyo: [0.3, -4.1],
    bunkers: [{ x: 8.0, z: -2.0, rx: 1.6, rz: 3.4, ang: -12 }, { x: -7.6, z: 4.6, rx: 1.6, rz: 2.8, ang: 18 }]
  },
  {
    id: 'volcan', nombre: 'El Volcán', par: 2,
    forma: { cx: 0, cz: -0.3, rx: 6.4, rz: 8.0, ang: 20, armonicos: [[2, 0.06, 1.0], [3, 0.07, 2.6], [5, 0.02, 0.9]] },
    relieve: [
      { t: 'plano', px: 0.007, pz: 0.003 },
      { t: 'loma', x: 1.05, z: -2.35, a: 0.11, rx: 2.3 }
    ],
    bola: [-0.9, 2.6], hoyo: [0.35, -2.2],
    bunkers: [{ x: 6.9, z: -3.8, rx: 1.7, rz: 2.8, ang: 25 }, { x: -6.2, z: 4.8, rx: 2.3, rz: 1.4, ang: 20 }]
  },
  {
    id: 'tobogan', nombre: 'El Tobogán', par: 2,
    forma: { cx: 0.3, cz: 0.4, rx: 6.6, rz: 9.2, ang: -6, armonicos: [[2, 0.08, 0.2], [3, 0.05, 2.0], [4, 0.03, 0.7]] },
    relieve: [
      { t: 'plano', px: 0.013, pz: 0.013 },
      { t: 'loma', x: -3.6, z: -4.4, a: -0.022, rx: 2.4 },
      { t: 'loma', x: 3.8, z: 5.0, a: 0.05, rx: 2.2 }
    ],
    bola: [1.0, 3.6], hoyo: [-0.6, -2.9],
    bunkers: [{ x: -7.7, z: 2.6, rx: 1.4, rz: 3.0, ang: 8 }, { x: 6.4, z: -6.0, rx: 2.4, rz: 1.3, ang: -25 }]
  },
  {
    id: 'hondonada', nombre: 'La Hondonada', par: 2,
    forma: { cx: 0.2, cz: 0.2, rx: 7.0, rz: 9.0, ang: 14, armonicos: [[2, 0.08, 0.9], [3, 0.05, 2.3], [5, 0.02, 1.4]] },
    relieve: [
      { t: 'plano', px: 0.011, pz: 0.0 },
      { t: 'loma', x: -0.25, z: 0.3, a: -0.11, rx: 2.0, rz: 2.9, ang: 20 }
    ],
    bola: [1.5, 3.9], hoyo: [-1.0, -3.3],
    bunkers: [{ x: -7.4, z: 2.0, rx: 1.5, rz: 3.0, ang: 10 }, { x: 6.8, z: -5.0, rx: 2.4, rz: 1.4, ang: -20 }]
  },
  {
    id: 'meseta', nombre: 'La Meseta', par: 2,
    forma: { cx: 0, cz: 0.2, rx: 7.2, rz: 10.8, ang: -5, armonicos: [[2, 0.06, 2.4], [3, 0.05, 1.0], [4, 0.03, 0.2]] },
    relieve: [
      { t: 'plano', px: 0.007, pz: 0.002 },
      { t: 'escalon', x: 0, z: -0.4, ang: -90, a: 0.17, w: 0.95 },
      { t: 'loma', x: -3.4, z: -5.4, a: 0.05, rx: 2.2 }
    ],
    bola: [-0.5, 5.0], hoyo: [0.7, -4.4],
    bunkers: [{ x: -8.4, z: -1.6, rx: 1.7, rz: 3.6, ang: 6 }, { x: 7.4, z: 5.4, rx: 2.2, rz: 1.5, ang: 30 }]
  },
  {
    id: 'final', nombre: 'El Gran Final', par: 2,
    forma: { cx: 0.1, cz: 0.3, rx: 7.6, rz: 11.6, ang: 6, armonicos: [[2, 0.06, 0.6], [3, 0.06, 2.8], [4, 0.03, 1.5]] },
    relieve: [
      { t: 'plano', px: 0.009, pz: -0.004 },
      { t: 'onda', ang: 72, a: 0.028, l: 7.5, fase: 0.8 },
      { t: 'loma', x: 2.6, z: 0.6, a: 0.06, rx: 2.0 }
    ],
    bola: [-1.0, 6.3], hoyo: [1.2, -5.6],
    bunkers: [{ x: 8.6, z: 4.0, rx: 1.6, rz: 3.4, ang: -8 }, { x: -8.0, z: -5.6, rx: 2.3, rz: 1.5, ang: 25 }]
  }
];

/* Con ?hoyos=N se juegan los primeros N en este orden (por defecto 3: corto, mucha caída y doble caída).
   Con ?orden=azar: el primero siempre es La Bienvenida y el resto se sortea. */
