/* Configurador del juego Range Rover · Autobritánica
   Modelos, colores y motorizaciones que puede escoger el jugador.
   - Las fotos están en autos/<modelo>-<color>.jpg (configurador oficial de Range Rover).
   - La vista trasera para la carrera está en autos/trasera-<modelo>-<color>.webp.
   - "vel" multiplica la velocidad máxima en la carrera y "turbo" cuánto rinde el turbo.
   Para quitar o agregar opciones basta con editar estas listas (y tener sus fotos). */
var RR_COLORES = [   // 5 colores (pedido de Autobritánica, 8 dic)
  { id: 'fuji-white', nombre: 'Fuji White', hex: '#EEEFEC' },
  { id: 'santorini-black', nombre: 'Santorini Black', hex: '#141517' },
  { id: 'eiger-grey', nombre: 'Eiger Grey', hex: '#6D6E70' },
  { id: 'belgravia-green', nombre: 'Belgravia Green', hex: '#2C3B31' },
  { id: 'varesine-blue', nombre: 'Varesine Blue', hex: '#2B3A52' }
];
// el Sport lleva los mismos, pero su verde es Giola Green (Autobritánica, 8 dic 6 pm)
var RRS_COLORES = RR_COLORES.map(function (x) {
  return x.id === 'belgravia-green' ? { id: 'giola-green', nombre: 'Giola Green', hex: '#4F5A5E' } : x;
});
var RR_MODELOS = {
  rr: {
    nombre: 'Range Rover',
    lema: 'Elegancia atemporal. Presencia inconfundible.',
    logo: 'logo-blanco.png',
    // aros 22" Style 1073 diamantados con contraste Gloss Dark Grey y techo negro
    colores: RR_COLORES,
    motores: [
      { id: 'd350', nombre: 'D350', tipo: 'Diésel Mild Hybrid', detalle: '3.0 L · 6 cilindros', ps: 350, vel: 0.98, turbo: 1.12 },
      { id: 'p360', nombre: 'P360', tipo: 'Gasolina Mild Hybrid', detalle: '3.0 L · 6 cilindros', ps: 360, vel: 1.00, turbo: 1.00 },
      { id: 'p460e', nombre: 'P460e', tipo: 'Gasolina híbrido enchufable', detalle: '3.0 L + motor eléctrico', ps: 460, vel: 1.05, turbo: 1.45 }
    ]
  },
  rrs: {
    nombre: 'Range Rover Sport',
    lema: 'Deportividad y elegancia en perfecto equilibrio.',
    logo: 'logo-sport-blanco.png?v=2',   // logo oficial que mandó Autobritánica (8 dic)
    // aros 22" Style 5127 Satin Dark Grey
    colores: RRS_COLORES,
    motores: [   // las que mandó Autobritánica para el Sport (8 dic)
      { id: 'p360', nombre: 'P360', tipo: 'Gasolina Mild Hybrid', detalle: '3.0 L · 6 cilindros', ps: 360, vel: 1.00, turbo: 1.00 },
      { id: 'p460e', nombre: 'P460e', tipo: 'Gasolina híbrido enchufable', detalle: '3.0 L + motor eléctrico', ps: 460, vel: 1.05, turbo: 1.45 }
    ]
  }
};
var RR_ORDEN = ['rr', 'rrs'];
var RR_PASOS = ['modelo', 'color', 'motor'];

/* Deja una configuración siempre válida (ids conocidos del modelo escogido). */
function rrSanear(c, anterior) {
  c = c || {};
  var m = RR_MODELOS[c.m] ? c.m : 'rr', M = RR_MODELOS[m], Ant = anterior && RR_MODELOS[anterior.m];
  var col = c.c;
  if (!M.colores.some(function (x) { return x.id === col; })) {
    // al cambiar de modelo el color pasa al de la misma posición (Belgravia Green ↔ Giola Green)
    var j = -1;
    if (Ant) Ant.colores.forEach(function (x, k) { if (x.id === c.c) j = k; });
    col = M.colores[Math.min(M.colores.length - 1, Math.max(0, j))].id;
  }
  var mot = c.p;
  if (!M.motores.some(function (x) { return x.id === mot; })) {
    // al cambiar de modelo se conserva la misma posición en la lista (sin pasarse del final)
    var i = -1;
    if (anterior && RR_MODELOS[anterior.m]) RR_MODELOS[anterior.m].motores.forEach(function (x, k) { if (x.id === c.p) i = k; });
    mot = M.motores[Math.min(M.motores.length - 1, Math.max(0, i))].id;
  }
  var paso = RR_PASOS.concat('listo').indexOf(c.paso) >= 0 ? c.paso : 'modelo';
  return { m: m, c: col, p: mot, paso: paso };
}
function rrColor(c) { var M = RR_MODELOS[c.m]; for (var i = 0; i < M.colores.length; i++) if (M.colores[i].id === c.c) return M.colores[i]; return M.colores[0]; }
function rrMotor(c) { var M = RR_MODELOS[c.m]; for (var i = 0; i < M.motores.length; i++) if (M.motores[i].id === c.p) return M.motores[i]; return M.motores[0]; }
function rrFoto(c) { return 'autos/' + c.m + '-' + c.c + '.jpg?v=3'; }
function rrTrasera(c) { return 'autos/trasera-' + c.m + '-' + c.c + '.webp?v=3'; }
function rrLogo(c) { return (RR_MODELOS[c && c.m] || RR_MODELOS.rr).logo; }
