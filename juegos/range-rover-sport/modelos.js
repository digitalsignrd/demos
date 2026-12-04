/* Configurador del juego Range Rover · Autobritánica
   Modelos, colores y motorizaciones que puede escoger el jugador.
   - Las fotos están en autos/<modelo>-<color>.jpg (configurador oficial de Range Rover).
   - La vista trasera para la carrera está en autos/trasera-<modelo>-<color>.webp.
   - "vel" multiplica la velocidad máxima en la carrera y "turbo" cuánto rinde el turbo.
   Para quitar o agregar opciones basta con editar estas listas (y tener sus fotos). */
var RR_MODELOS = {
  rr: {
    nombre: 'Range Rover',
    lema: 'Refinamiento y lujo, sin igual.',
    colores: [
      { id: 'santorini-black', nombre: 'Santorini Black', hex: '#141517' },
      { id: 'fuji-white', nombre: 'Fuji White', hex: '#EEEFEC' },
      { id: 'ostuni-pearl-white', nombre: 'Ostuni Pearl White', hex: '#E3E0D7' },
      { id: 'carpathian-grey', nombre: 'Carpathian Grey', hex: '#45474A' },
      { id: 'varesine-blue', nombre: 'Varesine Blue', hex: '#2B3A52' },
      { id: 'belgravia-green', nombre: 'Belgravia Green', hex: '#2C3B31' }
    ],
    motores: [
      { id: 'p400', nombre: 'P400', tipo: 'Mild Hybrid', detalle: '3.0 L · 6 cilindros', ps: 400, vel: 1.00, turbo: 1.00 },
      { id: 'p550e', nombre: 'P550e', tipo: 'Híbrido enchufable', detalle: '3.0 L + motor eléctrico', ps: 550, vel: 1.04, turbo: 1.45 },
      { id: 'p530', nombre: 'P530', tipo: 'V8 biturbo', detalle: '4.4 L · V8', ps: 530, vel: 1.07, turbo: 1.10 },
      { id: 'p615', nombre: 'SV P615', tipo: 'V8 biturbo · SV', detalle: '4.4 L · V8', ps: 615, vel: 1.10, turbo: 1.15 }
    ]
  },
  rrs: {
    nombre: 'Range Rover Sport',
    lema: 'Visceral. Dramático. Sin concesiones.',
    colores: [
      { id: 'santorini-black', nombre: 'Santorini Black', hex: '#141517' },
      { id: 'fuji-white', nombre: 'Fuji White', hex: '#EEEFEC' },
      { id: 'ostuni-pearl-white', nombre: 'Ostuni Pearl White', hex: '#E3E0D7' },
      { id: 'carpathian-grey', nombre: 'Carpathian Grey', hex: '#45474A' },
      { id: 'varesine-blue', nombre: 'Varesine Blue', hex: '#2B3A52' },
      { id: 'giola-green', nombre: 'Giola Green', hex: '#4E5A5C' }
    ],
    motores: [
      { id: 'p400', nombre: 'P400', tipo: 'Mild Hybrid', detalle: '3.0 L · 6 cilindros', ps: 400, vel: 1.00, turbo: 1.00 },
      { id: 'p550e', nombre: 'P550e', tipo: 'Híbrido enchufable', detalle: '3.0 L + motor eléctrico', ps: 550, vel: 1.04, turbo: 1.45 },
      { id: 'p530', nombre: 'P530', tipo: 'V8 biturbo', detalle: '4.4 L · V8', ps: 530, vel: 1.07, turbo: 1.10 },
      { id: 'p635', nombre: 'SV P635', tipo: 'V8 biturbo · SV', detalle: '4.4 L · V8', ps: 635, vel: 1.12, turbo: 1.15 }
    ]
  }
};
var RR_ORDEN = ['rr', 'rrs'];
var RR_PASOS = ['modelo', 'color', 'motor'];

/* Deja una configuración siempre válida (ids conocidos del modelo escogido). */
function rrSanear(c, anterior) {
  c = c || {};
  var m = RR_MODELOS[c.m] ? c.m : 'rr', M = RR_MODELOS[m];
  var col = M.colores.some(function (x) { return x.id === c.c; }) ? c.c : M.colores[0].id;
  var mot = c.p;
  if (!M.motores.some(function (x) { return x.id === mot; })) {
    // al cambiar de modelo se conserva la misma posición en la lista (p. ej. SV ↔ SV)
    var i = -1;
    if (anterior && RR_MODELOS[anterior.m]) RR_MODELOS[anterior.m].motores.forEach(function (x, k) { if (x.id === c.p) i = k; });
    mot = M.motores[Math.max(0, i)].id;
  }
  var paso = RR_PASOS.concat('listo').indexOf(c.paso) >= 0 ? c.paso : 'modelo';
  return { m: m, c: col, p: mot, paso: paso };
}
function rrColor(c) { var M = RR_MODELOS[c.m]; for (var i = 0; i < M.colores.length; i++) if (M.colores[i].id === c.c) return M.colores[i]; return M.colores[0]; }
function rrMotor(c) { var M = RR_MODELOS[c.m]; for (var i = 0; i < M.motores.length; i++) if (M.motores[i].id === c.p) return M.motores[i]; return M.motores[0]; }
function rrFoto(c) { return 'autos/' + c.m + '-' + c.c + '.jpg?v=2'; }
function rrTrasera(c) { return 'autos/trasera-' + c.m + '-' + c.c + '.webp'; }
