/** @OnlyCurrentDoc */
/*
 * Range Rover · Autobritánica — Juego del tótem → Google Sheets
 * Digital Sign RD
 *
 * Este código vive en la hoja "Range Rover – Registros del juego (Autobritánica)",
 * en Extensiones → Apps Script, implementado como aplicación web:
 *   Ejecutar como: Yo · Quién tiene acceso: Cualquier usuario.
 *
 * El tótem envía { registros: [ {...}, ... ] }. Cada registro es un jugador que se
 * inscribió desde su celular (nombre, apellido, teléfono). Si el mismo registro vuelve
 * con más partidas, se actualiza su fila (se busca por ID); si no existe, se agrega.
 *
 * Para cambiar el código sin cambiar el enlace del tótem:
 *   Implementar → Gestionar implementaciones → lápiz → Versión: Nueva versión → Implementar.
 */

var HOJA = 'Registros';
var COLUMNAS = [
  ['fecha', 'Fecha y hora'],
  ['nombre', 'Nombre'],
  ['apellido', 'Apellido'],
  ['telefono', 'Teléfono'],
  ['partidas', 'Partidas'],
  ['mejor', 'Mejor puntuación'],
  ['ultimo', 'Última puntuación'],
  ['modelo', 'Modelo'],
  ['color', 'Color'],
  ['motor', 'Motorización'],
  ['ultimaPartida', 'Última partida'],
  ['equipo', 'Tótem'],
  ['id', 'ID']
];
var FECHAS = ['fecha', 'ultimaPartida'];
var NUMEROS = ['partidas', 'mejor', 'ultimo'];

function doPost(e) {
  var lock = LockService.getScriptLock();
  try { lock.waitLock(25000); } catch (err) { return json({ ok: false, error: 'La hoja está ocupada, se reintentará.' }); }
  try {
    var datos = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    var lista = Array.isArray(datos.registros) ? datos.registros.slice(0, 200) : [];
    var h = prepararHoja();
    var n = COLUMNAS.length;
    var ult = h.getLastRow();
    var ids = ult > 1 ? h.getRange(2, n, ult - 1, 1).getDisplayValues().map(function (f) { return f[0]; }) : [];
    var nuevos = [];
    lista.forEach(function (r) {
      if (!r || !r.id) return;
      var id = String(r.id).slice(0, 60);
      var fila = COLUMNAS.map(function (c) { return valor(c[0], c[0] === 'id' ? id : r[c[0]]); });
      var i = ids.indexOf(id);
      if (i >= 0) escribir(h, i + 2, [fila]);
      else { nuevos.push(fila); ids.push(id); }
    });
    if (nuevos.length) escribir(h, h.getLastRow() + 1, nuevos);
    return json({ ok: true, recibidos: lista.length, total: Math.max(0, h.getLastRow() - 1) });
  } catch (err) {
    return json({ ok: false, error: String(err && err.message || err) });
  } finally {
    lock.releaseLock();
  }
}

// El panel del tótem usa esto para "Probar conexión" y para contar las filas
function doGet() {
  var h = prepararHoja();
  return json({ ok: true, hoja: HOJA, total: Math.max(0, h.getLastRow() - 1) });
}

function prepararHoja() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var h = ss.getSheetByName(HOJA);
  if (!h) { h = ss.getSheets()[0]; h.setName(HOJA); }
  var n = COLUMNAS.length;
  var titulos = COLUMNAS.map(function (c) { return c[1]; });
  var enc = h.getRange(1, 1, 1, n);
  var actual = enc.getDisplayValues()[0];
  if (actual.join('|') !== titulos.join('|') || h.getFrozenRows() !== 1) {
    enc.setValues([titulos]).setFontWeight('bold').setBackground('#000000').setFontColor('#FFFFFF').setVerticalAlignment('middle');
    h.setFrozenRows(1);
    h.setRowHeight(1, 32);
    var anchos = [130, 130, 140, 120, 80, 130, 130, 150, 150, 120, 130, 110, 150];
    anchos.forEach(function (a, i) { h.setColumnWidth(i + 1, a); });
  }
  return h;
}

function escribir(h, desde, filas) {
  var n = COLUMNAS.length, k = filas.length;
  COLUMNAS.forEach(function (c, i) {
    var r = h.getRange(desde, i + 1, k, 1);
    if (c[0] === 'telefono' || c[0] === 'id') r.setNumberFormat('@');
    else if (FECHAS.indexOf(c[0]) >= 0) r.setNumberFormat('dd/mm/yyyy hh:mm');
  });
  h.getRange(desde, 1, k, n).setValues(filas);
}

function valor(clave, v) {
  if (v === null || v === undefined) return '';
  if (NUMEROS.indexOf(clave) >= 0) return v === '' ? '' : (Number(v) || 0);
  var s = String(v).replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, 80);
  if (FECHAS.indexOf(clave) >= 0) return s;          // "2026-12-09 16:05:12" → fecha y hora
  if (clave === 'telefono' || clave === 'id') return s;
  return /^[=+\-@]/.test(s) ? "'" + s : s;           // que nadie meta una fórmula por el nombre
}

function json(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
