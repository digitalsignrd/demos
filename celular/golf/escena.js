/*!
 * Digital Sign RD · Putt Perfecto — la escena 3D (pantalla)
 *
 * El green se dibuja con su relieve real (la física usa el mismo h(x, z)).
 * Para que la caída se lea desde lejos:
 *   · la altura se ve 1.8× y las sombras del relieve se exageran más (solo la luz),
 *   · una cuadrícula alineada con la línea del putt se deforma con el terreno,
 *   · puntos que corren cuesta abajo: más rápido donde cae más.
 * La bandera (y la valla) llevan la marca: logo, texto y color.
 */
import * as THREE from '../comun/lib/three.module.min.js';
import { R_BOLA, R_HOYO, PROF_HOYO, ANCHO_COLLAR, HZ_TRAZO } from './fisica.js?v=3';

export var EXAGERA = 1.8;
var LUZ_EXAGERA = 7;
var SOL = new THREE.Vector3(-0.62, 0.6, 0.5).normalize();
var NIEBLA_D = 0.0047;
var ALTO_BANDERA = 2.13;

var COL = {
  cielo: '#2F7FD6', horizonte: '#C9E5F5', sueloLuz: '#5B6B4A', sol: '#FFF3DC',
  greenA: '#4E9A3C', greenB: '#5CAB45', collar: '#3F8A32', rough: '#356F2A', arena: '#E6D7AE'
};
function col(h) { return new THREE.Color(h); }
function suave(a, b, x) { var t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }
function lerp(a, b, t) { return a + (b - a) * t; }
function azarSemilla(s) { return function () { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; }; }

var VERT_MUNDO = [
  'varying vec3 vPos;', 'varying vec3 vNor;',
  'void main(){',
  '  vec4 wp = modelMatrix * vec4(position, 1.0);',
  '  vPos = wp.xyz; vNor = normalize(mat3(modelMatrix) * normal);',
  '  gl_Position = projectionMatrix * viewMatrix * wp;',
  '}'
].join('\n');

var FRAG_TERRENO = [
  'uniform vec3 uSol, uSolCol, uCielo, uSuelo;',
  'uniform vec3 uGreenA, uGreenB, uCollar, uRough, uArena;',
  'uniform sampler2D uMascara; uniform vec3 uMascaraRect; uniform sampler2D uRuido;',
  'uniform float uCollarAncho; uniform vec2 uHoyo; uniform float uRHoyo;',
  'uniform float uGrid; uniform vec2 uGridO; uniform vec2 uGridF; uniform float uPaso;',
  'uniform vec2 uRayas; uniform vec3 uNiebla; uniform float uNieblaD;',
  'varying vec3 vPos; varying vec3 vNor;',
  // distancia guardada en la máscara con tanh (más precisión cerca del borde): se recupera con atanh
  'float desc(float e, float k){ float x = clamp(e * 2.0 - 1.0, -0.995, 0.995); return k * 0.5 * log((1.0 + x) / (1.0 - x)); }',
  'void main(){',
  '  vec2 p = vPos.xz;',
  '  vec4 nL = texture2D(uRuido, p * 0.04), nM = texture2D(uRuido, p * 0.35), nF = texture2D(uRuido, p * 2.3);',
  '  float n1 = nM.g, n2 = nL.r, n3 = nF.b, n4 = nL.a;',
  '  float rayaF = smoothstep(-0.4, 0.4, sin(dot(p, vec2(uRayas.y, -uRayas.x)) * 3.14159 / 4.0));',
  '  vec3 cR = uRough * (0.8 + 0.18 * n2 + 0.08 * n1 + 0.1 * n3) * (0.92 + 0.12 * n4) * (0.95 + 0.07 * rayaF);',
  '#ifdef LEJOS',
  '  vec3 c = cR; vec3 N = vec3(0.0, 1.0, 0.0);',
  '#else',
  '  float dh = distance(p, uHoyo);',
  '  if (dh < uRHoyo) discard;',
  '  vec4 m = texture2D(uMascara, (p - uMascaraRect.xy) * uMascaraRect.z);',
  '  float db = desc(m.r, 0.6), bb = desc(m.g, 0.4);',
  '  float raya = smoothstep(-0.35, 0.35, sin(dot(p, uRayas) * 3.14159 / 1.15));',
  '  vec3 cG = mix(uGreenA, uGreenB, raya) * (0.95 + 0.07 * n1 + 0.05 * n3);',
  '  vec3 cC = uCollar * (0.9 + 0.12 * n1 + 0.07 * n3);',
  '  float eG = smoothstep(-0.035, 0.035, db);',
  '  float eC = smoothstep(-uCollarAncho - 0.08, -uCollarAncho + 0.08, db);',
  '  vec3 c = mix(cR, mix(cC, cG, eG), eC);',
  '  c = mix(c, uArena * (0.9 + 0.1 * n3 + 0.05 * n1), smoothstep(-0.03, 0.05, bb));',
  '  c *= 1.0 - 0.12 * (1.0 - smoothstep(uRHoyo, uRHoyo + 0.035, dh));',
  '  vec3 N = normalize(vNor);',
  '#endif',
  '  float dif = max(dot(N, uSol), 0.0);',
  '  vec3 amb = mix(uSuelo, uCielo, N.y * 0.5 + 0.5);',
  '  c *= amb * 0.55 + uSolCol * dif * 0.95;',
  '#ifndef LEJOS',
  '  if (uGrid > 0.001) {',
  '    vec2 q = p - uGridO;',
  '    vec2 g = vec2(-q.x * uGridF.y + q.y * uGridF.x, dot(q, uGridF)) / uPaso;',
  '    vec2 fw = max(fwidth(g), vec2(1e-4));',
  '    vec2 gl = abs(fract(g - 0.5) - 0.5) / (fw * 1.25);',
  '    float linea = 1.0 - min(min(gl.x, gl.y), 1.0);',
  '    float dc = length(cameraPosition - vPos);',
  '    float fade = (1.0 - smoothstep(10.0, 26.0, dc)) * smoothstep(-uCollarAncho * 0.5, 0.2, db);',
  '    c = mix(c, vec3(1.0), linea * 0.34 * uGrid * fade);',
  '  }',
  '#endif',
  '  float d = length(cameraPosition - vPos);',
  '  c = mix(c, uNiebla, 1.0 - exp(-d * d * uNieblaD * uNieblaD));',
  '  gl_FragColor = vec4(c, 1.0);',
  '  #include <tonemapping_fragment>',
  '  #include <colorspace_fragment>',
  '}'
].join('\n');

var FRAG_EDIFICIO = [
  'uniform vec3 uSol, uSolCol, uNiebla; uniform float uNieblaD;',
  'varying vec3 vPos; varying vec3 vNor;',
  'void main(){',
  '  vec3 N = normalize(vNor);',
  '  vec3 c = vec3(0.86, 0.85, 0.82);',
  '  if (abs(N.y) < 0.5) {',
  '    float hz = abs(N.x) > 0.5 ? vPos.z : vPos.x;',
  '    float fl = fract(vPos.y / 3.3), wx = fract(hz / 2.9);',
  '    float vidrio = step(0.24, fl) * step(fl, 0.88) * step(0.1, wx) * step(wx, 0.9);',
  '    vec3 g = mix(vec3(0.06, 0.1, 0.15), vec3(0.42, 0.55, 0.66), smoothstep(0.24, 0.9, fl));',
  '    c = mix(c, g, vidrio);',
  '    c *= 1.0 - 0.28 * step(fl, 0.07);',
  '  } else c = vec3(0.62);',
  '  float dif = max(dot(N, uSol), 0.0);',
  '  c *= 0.5 + uSolCol * 0.65 * dif;',
  '  float d = length(cameraPosition - vPos);',
  '  c = mix(c, uNiebla, 1.0 - exp(-d * d * uNieblaD * uNieblaD));',
  '  gl_FragColor = vec4(c, 1.0);',
  '  #include <tonemapping_fragment>',
  '  #include <colorspace_fragment>',
  '}'
].join('\n');

/* ===================================================================== */
export function crearEscena(canvas, cfg) {
  cfg = cfg || {};
  // El suavizado de bordes (MSAA) cuesta casi la mitad de los cuadros en chips modestos (tótems, TV box, laptops sin
  // tarjeta de video): ahí se apaga solo. ?calidad=alta lo fuerza; ?calidad=baja lo quita.
  var gpu = nombreGpu(), aa = cfg.antialias === true ? true : cfg.antialias === false ? false : !gpuModesta(gpu);
  var renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: aa, powerPreference: 'high-performance' });
  // Resolución: como máximo 1× la pantalla (o lo que diga ?calidad) y baja sola si el equipo no da 45 fps
  var prMax = Math.min(window.devicePixelRatio || 1, cfg.pixel || 1), prMin = Math.min(prMax, cfg.pixelMin || 0.6), pr = prMax;
  var ajustePermitido = true;
  renderer.setPixelRatio(pr);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.02;
  var scene = new THREE.Scene();
  var camera = new THREE.PerspectiveCamera(50, 1, 0.02, 5000);
  var maxAniso = renderer.capabilities.getMaxAnisotropy ? renderer.capabilities.getMaxAnisotropy() : 4;
  scene.fog = new THREE.FogExp2(col(COL.horizonte), NIEBLA_D);

  scene.add(new THREE.HemisphereLight(col('#CFE6FF'), col('#4A5A35'), 1.1));
  var luzSol = new THREE.DirectionalLight(col(COL.sol), 2.4);
  luzSol.position.copy(SOL).multiplyScalar(50);
  scene.add(luzSol);

  var uComun = {
    uSol: { value: SOL.clone() },
    uSolCol: { value: col(COL.sol) },
    uCielo: { value: col('#BFDDF5') },
    uSuelo: { value: col(COL.sueloLuz) },
    uNiebla: { value: col(COL.horizonte) },
    uNieblaD: { value: NIEBLA_D }
  };

  /* ---------------- Cielo ---------------- */
  var cielo = new THREE.Mesh(new THREE.SphereGeometry(2200, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    uniforms: { uZen: { value: col(COL.cielo) }, uHor: { value: col(COL.horizonte) }, uSol: uComun.uSol, uSolCol: { value: col('#FFF6E0') } },
    vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position.z = gl_Position.w; }',
    fragmentShader: [
      'uniform vec3 uZen, uHor, uSol, uSolCol; varying vec3 vD;',
      'void main(){ vec3 d = normalize(vD); float h = max(d.y, 0.0);',
      '  vec3 c = mix(uHor, uZen, pow(h, 0.32));',
      '  float s = max(dot(d, uSol), 0.0);',
      '  c += uSolCol * (pow(s, 900.0) * 3.0 + pow(s, 40.0) * 0.35 + pow(s, 6.0) * 0.12);',
      '  if (d.y < 0.0) c = uHor;',
      '  gl_FragColor = vec4(c, 1.0);',
      '  #include <tonemapping_fragment>',
      '  #include <colorspace_fragment>',
      '}'
    ].join('\n')
  }));
  cielo.renderOrder = -10;
  cielo.frustumCulled = false;
  scene.add(cielo);
  scene.add(crearNubes());

  /* ---------------- Terreno (green + alrededores) ---------------- */
  var matTerreno = new THREE.ShaderMaterial({
    uniforms: Object.assign({
      uGreenA: { value: col(COL.greenA) }, uGreenB: { value: col(COL.greenB) }, uCollar: { value: col(COL.collar) },
      uRough: { value: col(COL.rough) }, uArena: { value: col(COL.arena) },
      uMascara: { value: null }, uMascaraRect: { value: new THREE.Vector3(0, 0, 1) }, uRuido: { value: texturaRuido() },
      uCollarAncho: { value: ANCHO_COLLAR }, uHoyo: { value: new THREE.Vector2() }, uRHoyo: { value: R_HOYO },
      uGrid: { value: 0 }, uGridO: { value: new THREE.Vector2() }, uGridF: { value: new THREE.Vector2(0, -1) }, uPaso: { value: 0.75 },
      uRayas: { value: new THREE.Vector2(1, 0) }
    }, uComun),
    vertexShader: VERT_MUNDO, fragmentShader: FRAG_TERRENO
  });
  var matLejos = new THREE.ShaderMaterial({ uniforms: matTerreno.uniforms, defines: { LEJOS: '' }, vertexShader: VERT_MUNDO, fragmentShader: FRAG_TERRENO });
  var suelo = new THREE.Mesh(new THREE.BufferGeometry(), matLejos);
  suelo.position.y = -0.004;
  suelo.renderOrder = 1;          // después del green: lo que queda tapado ni se pinta
  scene.add(suelo);
  var terreno = null;

  /* ---------------- Hoyo, bandera, bola, palo ---------------- */
  var hoyoGrupo = new THREE.Group(); scene.add(hoyoGrupo);
  var copa = new THREE.Mesh(new THREE.CylinderGeometry(R_HOYO, R_HOYO, PROF_HOYO + 0.03, 40, 1, true),
    new THREE.MeshBasicMaterial({ map: texturaCopa(), side: THREE.BackSide }));
  copa.position.y = -(PROF_HOYO + 0.03) / 2 + 0.012;
  hoyoGrupo.add(copa);
  var fondoCopa = new THREE.Mesh(new THREE.CircleGeometry(R_HOYO, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x1b1c1a }));
  fondoCopa.position.y = -PROF_HOYO;
  hoyoGrupo.add(fondoCopa);

  var banderaGrupo = new THREE.Group(); hoyoGrupo.add(banderaGrupo);
  var asta = new THREE.Mesh(new THREE.CylinderGeometry(0.0125, 0.0125, ALTO_BANDERA + PROF_HOYO, 12),
    new THREE.MeshStandardMaterial({ color: 0xf4f4f0, roughness: 0.45 }));
  asta.position.y = (ALTO_BANDERA - PROF_HOYO) / 2;
  banderaGrupo.add(asta);
  var punta = new THREE.Mesh(new THREE.SphereGeometry(0.02, 12, 8), new THREE.MeshStandardMaterial({ color: col(cfg.color || '#17375E'), roughness: 0.4 }));
  punta.position.y = ALTO_BANDERA + 0.01;
  banderaGrupo.add(punta);
  var TELA_W = 0.62, TELA_H = 0.44;
  var lienzoBandera = document.createElement('canvas'); lienzoBandera.width = 1024; lienzoBandera.height = 726;
  var texBandera = new THREE.CanvasTexture(lienzoBandera);
  texBandera.colorSpace = THREE.SRGBColorSpace;
  var matTela = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: { uT: { value: 0 }, uTex: { value: texBandera } },
    vertexShader: [
      'uniform float uT; varying vec2 vUv; varying float vLuz;',
      'void main(){ vUv = uv; vec3 p = position; float k = uv.x;',
      '  float f1 = p.x * 8.0 - uT * 6.0, f2 = p.x * 15.0 - uT * 9.5 + p.y * 5.0;',
      '  p.z += (sin(f1) * 0.055 + sin(f2) * 0.012) * k;',
      '  p.y -= k * k * 0.035;',
      '  vLuz = cos(f1) * k;',
      '  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }'
    ].join('\n'),
    fragmentShader: [
      'uniform sampler2D uTex; varying vec2 vUv; varying float vLuz;',
      'void main(){ vec2 uv = gl_FrontFacing ? vUv : vec2(1.0 - vUv.x, vUv.y);',
      '  vec4 c = texture2D(uTex, uv); c.rgb *= 0.9 + 0.16 * vLuz;',
      '  gl_FragColor = vec4(c.rgb, 1.0);',
      '  #include <tonemapping_fragment>',
      '  #include <colorspace_fragment>',
      '}'
    ].join('\n')
  });
  var tela = new THREE.Mesh(new THREE.PlaneGeometry(TELA_W, TELA_H, 24, 10).translate(TELA_W / 2, 0, 0), matTela);
  tela.position.set(0.012, ALTO_BANDERA - TELA_H / 2 - 0.03, 0);
  banderaGrupo.add(tela);

  var bola = new THREE.Mesh(new THREE.SphereGeometry(R_BOLA, 40, 24), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.32, emissive: 0x2a2a2a }));
  scene.add(bola);
  var sombraBola = new THREE.Mesh(new THREE.PlaneGeometry(R_BOLA * 3.6, R_BOLA * 3.6).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ map: texturaMancha(), color: 0x000000, transparent: true, opacity: 0.55, depthWrite: false }));
  scene.add(sombraBola);
  var sombraAsta = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: 0x0a1a08, transparent: true, opacity: 0.26, depthWrite: false, side: THREE.DoubleSide }));
  scene.add(sombraAsta);

  var palo = crearPalo(cfg.color || '#17375E');
  scene.add(palo.pivote);

  /* ---------------- Línea de tiro, rastro y puntos de caída ---------------- */
  var matLinea = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { uLargo: { value: 1 }, uAlfa: { value: 0.9 }, uT: { value: 0 } },
    vertexShader: 'attribute float aS; varying float vS; varying float vV; void main(){ vS = aS; vV = uv.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: [
      'uniform float uLargo, uAlfa, uT; varying float vS; varying float vV;',
      'void main(){ float raya = step(0.42, fract(vS / 0.3 - uT * 0.8));',
      '  float fin = 1.0 - smoothstep(uLargo * 0.72, uLargo, vS);',
      '  float borde = 1.0 - abs(vV * 2.0 - 1.0);',
      '  gl_FragColor = vec4(vec3(1.0), uAlfa * raya * fin * smoothstep(0.0, 0.35, borde) * smoothstep(0.08, 0.3, vS)); }'
    ].join('\n')
  });
  var lineaTiro = new THREE.Mesh(new THREE.BufferGeometry(), matLinea);
  lineaTiro.renderOrder = 3;
  scene.add(lineaTiro);
  var mira = new THREE.Mesh(new THREE.RingGeometry(0.045, 0.06, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, depthWrite: false }));
  mira.renderOrder = 3;
  scene.add(mira);
  var matRastro = new THREE.MeshBasicMaterial({ color: col('#FFE9A8'), transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide });
  var rastro = new THREE.Mesh(new THREE.BufferGeometry(), matRastro);
  rastro.renderOrder = 2;
  scene.add(rastro);
  var rastros = [];
  var matRastroViejo = new THREE.MeshBasicMaterial({ color: col('#FFFFFF'), transparent: true, opacity: 0.32, depthWrite: false, side: THREE.DoubleSide });

  var N_PUNTOS = 600;
  var puntosPos = new Float32Array(N_PUNTOS * 3), puntosAlfa = new Float32Array(N_PUNTOS);
  var puntosDat = [];
  var geoPuntos = new THREE.BufferGeometry();
  geoPuntos.setAttribute('position', new THREE.BufferAttribute(puntosPos, 3));
  geoPuntos.setAttribute('aAlfa', new THREE.BufferAttribute(puntosAlfa, 1));
  var matPuntos = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uEsc: { value: 800 }, uTam: { value: 0.026 }, uVis: { value: 0 } },
    vertexShader: 'attribute float aAlfa; uniform float uEsc, uTam; varying float vA; void main(){ vA = aAlfa; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = clamp(uTam * uEsc / -mv.z, 1.5, 8.0); gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'uniform float uVis; varying float vA; void main(){ vec2 c = gl_PointCoord - 0.5; float r = length(c); if (r > 0.5) discard; gl_FragColor = vec4(1.0, 1.0, 0.94, 0.8 * vA * uVis * (1.0 - smoothstep(0.2, 0.5, r))); }'
  });
  var puntos = new THREE.Points(geoPuntos, matPuntos);
  puntos.frustumCulled = false;
  puntos.renderOrder = 4;
  scene.add(puntos);

  /* ---------------- Decorado: palmas, arbustos, edificios, lago, valla ---------------- */
  var decorado = new THREE.Group(); scene.add(decorado);
  var valla = crearValla(); scene.add(valla.grupo);
  var panoramaFondo = null;
  construirDecorado();

  /* ---------------- Estado ---------------- */
  var G = null;                 // green actual (de fisica.js)
  var dirF = new THREE.Vector2(0, -1);
  var bolaPos = { x: 0, z: 0 };
  var apuntado = 0;
  var tiro = null;              // reproducción de un putt
  var camModo = 'orbita', camT = 0, intro = null;
  var camPos = new THREE.Vector3(6, 3, 6), camMira = new THREE.Vector3(0, 1, 0);
  var camPosObj = camPos.clone(), camMiraObj = camMira.clone();
  var ayudas = 0, ayudasObj = 0;
  var tGlobal = 0;
  var ancho = 1, alto = 1;

  var ctxActual = null, rejilla = null, ejeGiro = new THREE.Vector3();
  function altura(x, z) { return ctxActual ? alturaDe(ctxActual, x, z) : 0; }

  /* Todo lo pesado de un green se calcula una sola vez y se guarda: el relieve (malla),
     la máscara green/antegreen/bunker (textura) y la rejilla de pendientes de los puntos. */
  var cacheVerde = {}, indiceTerreno = null, N_TERRENO = 160;
  function datosVerde(g) {
    var id = g.def.id;
    if (cacheVerde[id]) return cacheVerde[id];
    var f = g.def.forma, S = Math.max(f.rx, f.rz) * 2 + 28, n = N_TERRENO;
    var c = { g: g, S: S, cx: f.cx, cz: f.cz };
    var x0 = f.cx - S / 2, z0 = f.cz - S / 2, paso = S / n, i, j, k;
    var cnt = (n + 1) * (n + 1), pos = new Float32Array(cnt * 3), nor = new Float32Array(cnt * 3), luz = new Float32Array(cnt);
    for (j = 0; j <= n; j++) for (i = 0; i <= n; i++) {
      k = j * (n + 1) + i;
      var x = x0 + i * paso, z = z0 + j * paso, h = g.h(x, z), w = pesoBordeDe(c, x, z), hb = hundimientoDe(g, x, z);
      pos[k * 3] = x; pos[k * 3 + 1] = h * EXAGERA * w - hb; pos[k * 3 + 2] = z;
      luz[k] = h * LUZ_EXAGERA * w - hb * 2.5;
    }
    for (j = 0; j <= n; j++) for (i = 0; i <= n; i++) {
      k = j * (n + 1) + i;
      var iL = Math.max(0, i - 1), iR = Math.min(n, i + 1), jD = Math.max(0, j - 1), jU = Math.min(n, j + 1);
      var gx = (luz[j * (n + 1) + iR] - luz[j * (n + 1) + iL]) / ((iR - iL) * paso);
      var gz = (luz[jU * (n + 1) + i] - luz[jD * (n + 1) + i]) / ((jU - jD) * paso);
      var l = Math.hypot(gx, 1, gz);
      nor[k * 3] = -gx / l; nor[k * 3 + 1] = 1 / l; nor[k * 3 + 2] = -gz / l;
    }
    if (!indiceTerreno) {
      var idx = new Uint32Array(n * n * 6), q = 0;
      for (j = 0; j < n; j++) for (i = 0; i < n; i++) {
        var a = j * (n + 1) + i, b = a + 1, cc = a + n + 1, d = cc + 1;
        idx[q++] = a; idx[q++] = cc; idx[q++] = b; idx[q++] = b; idx[q++] = cc; idx[q++] = d;
      }
      indiceTerreno = new THREE.BufferAttribute(idx, 1);
    }
    var geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    geo.setIndex(indiceTerreno);
    geo.computeBoundingSphere();
    // máscara: distancia al borde del green (R) y al borde de los bunkers (G), en 256×256
    var M = 256, dat = new Uint8Array(M * M * 4), pm = S / M;
    for (j = 0; j < M; j++) for (i = 0; i < M; i++) {
      var mx = x0 + (i + 0.5) * pm, mz = z0 + (j + 0.5) * pm, o = (j * M + i) * 4;
      dat[o] = Math.round((0.5 + 0.5 * Math.tanh(g.distBorde(mx, mz) / 0.6)) * 255);
      dat[o + 1] = Math.round((0.5 + 0.5 * Math.tanh(distBunker(g, mx, mz) / 0.4)) * 255);
      dat[o + 3] = 255;
    }
    var tex = new THREE.DataTexture(dat, M, M, THREE.RGBAFormat);
    tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearFilter; tex.needsUpdate = true;
    // rejilla de pendientes para los puntos (cada 25 cm sobre el green)
    var xmin = 1e9, xmax = -1e9, zmin = 1e9, zmax = -1e9;
    for (i = 0; i < 120; i++) { var pb = g.forma.borde(i / 120 * Math.PI * 2); xmin = Math.min(xmin, pb[0]); xmax = Math.max(xmax, pb[0]); zmin = Math.min(zmin, pb[1]); zmax = Math.max(zmax, pb[1]); }
    var rp = 0.25, rx0 = xmin - 0.8, rz0 = zmin - 0.8, nx = Math.ceil((xmax - xmin + 1.6) / rp) + 1, nz = Math.ceil((zmax - zmin + 1.6) / rp) + 1;
    var R = { x0: rx0, z0: rz0, paso: rp, nx: nx, nz: nz, gx: new Float32Array(nx * nz), gz: new Float32Array(nx * nz), hv: new Float32Array(nx * nz), d: new Float32Array(nx * nz) };
    var gg = [0, 0];
    for (j = 0; j < nz; j++) for (i = 0; i < nx; i++) {
      var rxp = rx0 + i * rp, rzp = rz0 + j * rp, rk = j * nx + i;
      g.grad(rxp, rzp, gg); R.gx[rk] = gg[0]; R.gz[rk] = gg[1];
      R.hv[rk] = alturaDe(c, rxp, rzp); R.d[rk] = g.distBorde(rxp, rzp);
    }
    return (cacheVerde[id] = { geo: geo, mascara: tex, rect: [x0, z0, 1 / S], ctx: c, rejilla: R });
  }
  function pesoBordeDe(c, x, z) {
    var d = c.g.distBorde(x, z);
    var w = 1 - suave(4.5, 9.5, -d);
    var bx = c.S / 2 - Math.abs(x - c.cx), bz = c.S / 2 - Math.abs(z - c.cz);
    return w * suave(0, 3, Math.min(bx, bz));
  }
  function hundimientoDe(g, x, z) {
    var m = 0;
    for (var i = 0; i < g.bunkers.length; i++) {
      var b = g.bunkers[i], dx = x - b.x, dz = z - b.z, c = Math.cos(b.ang), s = Math.sin(b.ang);
      var u = (dx * c + dz * s) / b.rx, w = (-dx * s + dz * c) / b.rz;
      m = Math.max(m, suave(0, 0.4, 1 - Math.hypot(u, w)));
    }
    return m * 0.3;
  }
  function distBunker(g, x, z) {
    var m = -10;
    for (var i = 0; i < g.bunkers.length; i++) {
      var b = g.bunkers[i], dx = x - b.x, dz = z - b.z, c = Math.cos(b.ang), s = Math.sin(b.ang);
      var u = (dx * c + dz * s) / b.rx, w = (-dx * s + dz * c) / b.rz, t = Math.atan2(w, u);
      m = Math.max(m, (1 - Math.hypot(u, w)) * Math.hypot(b.rx * Math.cos(t), b.rz * Math.sin(t)));
    }
    return m;
  }
  function alturaDe(c, x, z) { return c.g.h(x, z) * EXAGERA * pesoBordeDe(c, x, z) - hundimientoDe(c.g, x, z); }

  /* ---------------- API: cargar un green ---------------- */
  var compilado = false;
  // sube a la tarjeta gráfica todas las texturas de una vez (en el lobby), para que ninguna
  // se suba por primera vez justo cuando la cámara sigue la bola
  function subirTexturas() {
    var vistas = new Set();
    scene.traverse(function (o) {
      var mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
      mats.forEach(function (m) {
        ['map', 'alphaMap', 'emissiveMap', 'normalMap', 'roughnessMap'].forEach(function (k) { if (m[k] && m[k].isTexture) vistas.add(m[k]); });
        if (m.uniforms) Object.keys(m.uniforms).forEach(function (k) { var v = m.uniforms[k] && m.uniforms[k].value; if (v && v.isTexture) vistas.add(v); });
      });
    });
    vistas.forEach(function (t) { try { renderer.initTexture(t); } catch (e) {} });
  }
  function cargarGreen(green) {
    G = green;
    var dv = datosVerde(green);
    ctxActual = dv.ctx; rejilla = dv.rejilla;
    if (!terreno) { terreno = new THREE.Mesh(dv.geo, matTerreno); terreno.renderOrder = -1; scene.add(terreno); }
    else terreno.geometry = dv.geo;
    suelo.geometry.dispose();
    suelo.geometry = marcoSuelo(dv.ctx.cx, dv.ctx.cz, dv.ctx.S / 2, 2100);
    var U = matTerreno.uniforms;
    U.uMascara.value = dv.mascara;
    U.uMascaraRect.value.set(dv.rect[0], dv.rect[1], dv.rect[2]);
    U.uHoyo.value.set(G.hoyo.x, G.hoyo.z);
    var rang = (G.def.rayas !== undefined ? G.def.rayas : 25) * Math.PI / 180;
    U.uRayas.value.set(Math.cos(rang), Math.sin(rang));
    if (!compilado) { compilado = true; try { renderer.compile(scene, camera); subirTexturas(); } catch (e) {} }
    var hy = altura(G.hoyo.x, G.hoyo.z);
    hoyoGrupo.position.set(G.hoyo.x, hy, G.hoyo.z);
    // la bandera ondea hacia la derecha vista desde la salida (se lee la marca)
    var fx = G.hoyo.x - G.salida.x, fz = G.hoyo.z - G.salida.z, L = Math.hypot(fx, fz) || 1;
    var rx = -fz / L, rz = fx / L;
    banderaGrupo.rotation.y = Math.atan2(-rz, rx);
    sombraDeAsta(rx, rz);
    // valla de la marca: detrás del hoyo, un poco a la derecha
    var vx = G.hoyo.x + fx / L * 9.5 + rx * 3.6, vz = G.hoyo.z + fz / L * 9.5 + rz * 3.6;
    valla.grupo.position.set(vx, altura(vx, vz) - 0.02, vz);
    valla.grupo.rotation.y = Math.atan2(-fx / L, -fz / L) + 0.25;
    sembrarPuntos();
    borrarRastro();
    ponerBola(G.salida.x, G.salida.z);
  }

  function ponerBola(x, z) {
    tiro = null;
    bolaPos.x = x; bolaPos.z = z;
    var fx = G.hoyo.x - x, fz = G.hoyo.z - z, L = Math.hypot(fx, fz) || 1;
    dirF.set(fx / L, fz / L);
    bola.position.set(x, altura(x, z) + R_BOLA, z);
    bola.visible = true;
    sombra();
    matTerreno.uniforms.uGridO.value.set(x, z);
    matTerreno.uniforms.uGridF.value.copy(dirF);
    apuntar(0);
    palo.colocar(bola.position, dirF);
  }

  function apuntar(grados) {
    apuntado = grados;
    if (!G) return;
    var D = Math.hypot(G.hoyo.x - bolaPos.x, G.hoyo.z - bolaPos.z);
    var a = grados * Math.PI / 180, fx = dirF.x, fz = dirF.y, rx = -fz, rz = fx;
    var dx = fx * Math.cos(a) + rx * Math.sin(a), dz = fz * Math.cos(a) + rz * Math.sin(a);
    var largo = Math.max(0.6, D);
    cinta(lineaTiro, function (s) { return [bolaPos.x + dx * s, bolaPos.z + dz * s]; }, largo, 0.022, 0.005, Math.ceil(largo / 0.08));
    matLinea.uniforms.uLargo.value = largo;
    var mx = bolaPos.x + dx * D, mz = bolaPos.z + dz * D;
    mira.position.set(mx, altura(mx, mz) + 0.006, mz);
    palo.apuntar(dx, dz);
  }

  /* Cinta pegada al terreno: f(s) da (x, z) a lo largo de s ∈ [0, largo] */
  function alturaRapida(x, z) { return rejilla && leerRejilla(x, z) ? muestraR[2] : altura(x, z); }
  function cinta(malla, f, largo, ancho, alzado, n, fAltura) {
    fAltura = fAltura || altura;
    n = Math.max(2, n | 0);
    var geo = new THREE.BufferGeometry();
    var pos = new Float32Array((n + 1) * 2 * 3), uv = new Float32Array((n + 1) * 2 * 2), aS = new Float32Array((n + 1) * 2);
    var idx = [];
    for (var i = 0; i <= n; i++) {
      var s = largo * i / n, p = f(s), p2 = f(Math.min(largo, s + largo / n * 0.5 + 1e-4)), p1 = f(Math.max(0, s - largo / n * 0.5 - 1e-4));
      var tx = p2[0] - p1[0], tz = p2[1] - p1[1], tl = Math.hypot(tx, tz) || 1, nx = -tz / tl * ancho / 2, nz = tx / tl * ancho / 2;
      for (var k = 0; k < 2; k++) {
        var sg = k ? 1 : -1, x = p[0] + nx * sg, z = p[1] + nz * sg, o = (i * 2 + k);
        pos[o * 3] = x; pos[o * 3 + 1] = fAltura(x, z) + alzado; pos[o * 3 + 2] = z;
        uv[o * 2] = i / n; uv[o * 2 + 1] = k; aS[o] = s;
      }
      if (i < n) { var a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geo.setAttribute('aS', new THREE.BufferAttribute(aS, 1));
    geo.setIndex(idx);
    geo.computeBoundingSphere();
    if (malla.geometry) malla.geometry.dispose();
    malla.geometry = geo;
  }

  function sombra() {
    var x = bola.position.x - SOL.x * 0.012, z = bola.position.z - SOL.z * 0.012;
    var y = bola.visible && tiro && tiro.cayendo ? -10 : altura(x, z) + 0.0025;
    sombraBola.position.set(x, y, z);
  }

  function sombraDeAsta(rx, rz) {
    // sombra del asta y de la bandera proyectadas por el sol (una cinta sobre el terreno)
    var hx = G.hoyo.x, hz = G.hoyo.z, sx = -SOL.x, sz = -SOL.z, sl = Math.hypot(sx, sz);
    sx /= sl; sz /= sl;
    var k = Math.hypot(SOL.x, SOL.z) / SOL.y, L = ALTO_BANDERA * k;
    var geo = new THREE.BufferGeometry(), pos = [], idx = [], n = 24, w = 0.022;
    for (var i = 0; i <= n; i++) {
      var s = L * i / n, x = hx + sx * s, z = hz + sz * s;
      var wi = w;
      var hgt = s / k;                 // altura del punto del asta que hace sombra aquí
      var px = -sz, pz = sx, ext = 0;
      if (hgt > ALTO_BANDERA - TELA_H - 0.03) ext = TELA_W * 0.92;   // tramo de la tela
      pos.push(x + px * wi / 2, altura(x + px * wi / 2, z + pz * wi / 2) + 0.003, z + pz * wi / 2);
      var ex = x - px * wi / 2 + rx * ext, ez = z - pz * wi / 2 + rz * ext;
      pos.push(ex, altura(ex, ez) + 0.003, ez);
      if (i < n) { var a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    }
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setIndex(idx);
    sombraAsta.geometry.dispose();
    sombraAsta.geometry = geo;
  }

  /* ---------------- Puntos que corren cuesta abajo ---------------- */
  var muestraR = [0, 0, 0, 0];
  function leerRejilla(x, z) {
    var R = rejilla, u = (x - R.x0) / R.paso, v = (z - R.z0) / R.paso;
    if (u < 0 || v < 0 || u >= R.nx - 1 || v >= R.nz - 1) return false;
    var i = u | 0, j = v | 0, fu = u - i, fv = v - j, k = j * R.nx + i, k2 = k + R.nx;
    var a = (1 - fu) * (1 - fv), b = fu * (1 - fv), c = (1 - fu) * fv, d = fu * fv;
    muestraR[0] = R.gx[k] * a + R.gx[k + 1] * b + R.gx[k2] * c + R.gx[k2 + 1] * d;
    muestraR[1] = R.gz[k] * a + R.gz[k + 1] * b + R.gz[k2] * c + R.gz[k2 + 1] * d;
    muestraR[2] = R.hv[k] * a + R.hv[k + 1] * b + R.hv[k2] * c + R.hv[k2 + 1] * d;
    muestraR[3] = R.d[k] * a + R.d[k + 1] * b + R.d[k2] * c + R.d[k2 + 1] * d;
    return true;
  }
  function sembrarPuntos() {
    puntosDat = [];
    for (var i = 0; i < N_PUNTOS; i++) { puntosDat.push({ x: 0, z: 0, vida: 0, max: 1 }); nacer(puntosDat[i], true); }
  }
  function nacer(p, inicio) {
    var R = rejilla;
    for (var k = 0; k < 30; k++) {
      var x = R.x0 + Math.random() * (R.nx - 1) * R.paso, z = R.z0 + Math.random() * (R.nz - 1) * R.paso;
      if (leerRejilla(x, z) && muestraR[3] > -0.2) { p.x = x; p.z = z; break; }
    }
    p.max = 1.5 + Math.random() * 1.6;
    p.vida = inicio ? Math.random() * p.max : 0;
  }
  function moverPuntos(dt) {
    if (!rejilla) return;
    for (var i = 0; i < N_PUNTOS; i++) {
      var p = puntosDat[i];
      if (!leerRejilla(p.x, p.z)) { nacer(p, false); leerRejilla(p.x, p.z); }
      var gx = muestraR[0], gz = muestraR[1], s = Math.hypot(gx, gz);
      p.x -= gx * 26 * dt; p.z -= gz * 26 * dt;
      p.vida += dt;
      if (p.vida > p.max || muestraR[3] < -0.35) { nacer(p, false); leerRejilla(p.x, p.z); }
      var t = p.vida / p.max, al = Math.min(1, t * 5) * Math.min(1, (1 - t) * 4);
      puntosPos[i * 3] = p.x; puntosPos[i * 3 + 1] = muestraR[2] + 0.012; puntosPos[i * 3 + 2] = p.z;
      puntosAlfa[i] = al * Math.min(1, 0.25 + s * 45);
    }
    geoPuntos.attributes.position.needsUpdate = true;
    geoPuntos.attributes.aAlfa.needsUpdate = true;
  }

  /* ---------------- Rastro del putt ---------------- */
  function borrarRastro() {
    rastros.forEach(function (m) { scene.remove(m); m.geometry.dispose(); });
    rastros = [];
    rastro.visible = false;
  }
  function trazarRastro(sim) {
    var n = sim.tx.length;
    if (n < 2) { rastro.visible = false; return; }
    var largo = (n - 1) / HZ_TRAZO;
    cinta(rastro, function (s) {
      var u = Math.min(n - 1, s * HZ_TRAZO), i = Math.floor(u), f = u - i, j = Math.min(n - 1, i + 1);
      return [lerp(sim.tx[i], sim.tx[j], f), lerp(sim.tz[i], sim.tz[j], f)];
    }, largo, 0.014, 0.004, Math.min(400, n), alturaRapida);
    rastro.geometry.setDrawRange(0, 0);
    rastro.visible = true;
    rastro.userData.n = Math.min(400, n);
  }
  function dejarRastro() {
    // el rastro del golpe anterior queda tenue para comparar con el siguiente
    if (!rastro.visible) return;
    var m = new THREE.Mesh(rastro.geometry, matRastroViejo);
    rastro.geometry = new THREE.BufferGeometry();
    m.renderOrder = 1;
    scene.add(m); rastros.push(m);
    if (rastros.length > 3) { var v = rastros.shift(); scene.remove(v); v.geometry.dispose(); }
    rastro.visible = false;
  }

  /* ---------------- Reproducir un putt ---------------- */
  // sim: resultado de fisica.simular; alEvento(tipo, ev) para sonidos; alFin()
  function jugar(sim, alEvento, alFin) {
    dejarRastro();
    trazarRastro(sim);
    tiro = { sim: sim, t: 0, giro: 0, evs: sim.eventos.slice(), alEvento: alEvento, alFin: alFin, fin: false, cayendo: null, terminado: 0, ultX: sim.tx[0], ultZ: sim.tz[0] };
    camModo = 'sigue';
  }
  function avanzarTiro(dt) {
    var T = tiro, sim = T.sim, n = sim.tx.length;
    T.t += dt;
    while (T.evs.length && T.evs[0].t <= T.t) { var e = T.evs.shift(); if (T.alEvento) T.alEvento(e.tipo, e); }
    var u = T.t * HZ_TRAZO, i = Math.floor(u), f = u - i;
    var x, z, enHoyo = false;
    if (i >= n - 1) {
      x = sim.tx[n - 1]; z = sim.tz[n - 1];
      if (sim.adentro) {
        if (!T.cayendo) T.cayendo = { t: 0, x: x, z: z };
        T.cayendo.t += dt;
        var k = Math.min(1, T.cayendo.t / 0.32), kk = k * k;
        x = lerp(T.cayendo.x, G.hoyo.x + (T.cayendo.x - G.hoyo.x) * 0.15, k);
        z = lerp(T.cayendo.z, G.hoyo.z + (T.cayendo.z - G.hoyo.z) * 0.15, k);
        var y0 = altura(G.hoyo.x, G.hoyo.z) + R_BOLA, y1 = altura(G.hoyo.x, G.hoyo.z) - PROF_HOYO + R_BOLA;
        bola.position.set(x, lerp(y0, y1, kk), z);
        if (k >= 1 && !T.fin) { T.fin = true; if (T.alEvento) T.alEvento('fondo', {}); }
        enHoyo = true;
      } else if (!T.fin) { T.fin = true; }
      if (T.fin) {
        T.terminado += dt;
        if (T.terminado > (sim.adentro ? 1.3 : 0.9) && T.alFin) { var cb = T.alFin; T.alFin = null; cb(); }
      }
    } else {
      x = lerp(sim.tx[i], sim.tx[i + 1], f); z = lerp(sim.tz[i], sim.tz[i + 1], f);
    }
    if (!enHoyo) {
      var y = altura(x, z) + R_BOLA;
      // al pasar sobre la boca del hoyo la bola se hunde un poco (lip-out)
      var dh = Math.hypot(x - G.hoyo.x, z - G.hoyo.z);
      if (dh < R_HOYO) y -= 0.012 * Math.cos(dh / R_HOYO * Math.PI / 2);
      bola.position.set(x, y, z);
    }
    // giro de la bola según lo que rodó
    var mx = x - T.ultX, mz = z - T.ultZ, md = Math.hypot(mx, mz);
    if (md > 1e-4 && !enHoyo) {
      // dirección en la que va la bola (suavizada) para la cámara que la sigue
      if (!T.mov) T.mov = { x: mx / md, z: mz / md };
      T.mov.x += (mx / md - T.mov.x) * 0.06; T.mov.z += (mz / md - T.mov.z) * 0.06;
      var ml = Math.hypot(T.mov.x, T.mov.z) || 1; T.mov.x /= ml; T.mov.z /= ml;
    }
    if (md > 1e-6) {
      ejeGiro.set(mz, 0, -mx).normalize();
      bola.rotateOnWorldAxis(ejeGiro, md / R_BOLA);
    }
    T.ultX = x; T.ultZ = z;
    if (rastro.visible) rastro.geometry.setDrawRange(0, Math.min(rastro.userData.n, Math.floor(u * rastro.userData.n / Math.max(1, sim.tx.length - 1))) * 6);
    sombra();
  }
  function enMovimiento() { return !!(tiro && !tiro.fin); }

  /* ---------------- Cámara ---------------- */
  function vistaApuntar(destPos, destMira) {
    var D = Math.hypot(G.hoyo.x - bolaPos.x, G.hoyo.z - bolaPos.z);
    var retro = (1.55 + 0.13 * D) * (alto > ancho ? 1.12 : 1), alza = 0.85 + 0.12 * D;
    var y0 = altura(bolaPos.x, bolaPos.z);
    var lado = 0.3 + 0.025 * D, rx = -dirF.y, rz = dirF.x;
    destPos.set(bolaPos.x - dirF.x * retro + rx * lado, y0 + alza, bolaPos.z - dirF.y * retro + rz * lado);
    var vertical = alto > ancho;
    if (!vertical) destPos.y += 0.15;
    var adelante = D * (vertical ? 0.5 : 0.62);
    var mx = bolaPos.x + dirF.x * adelante, mz = bolaPos.z + dirF.y * adelante;
    destMira.set(mx, altura(mx, mz) + (vertical ? 0.05 : 0.34), mz);
  }
  function camara(modo) {
    camModo = modo; camT = 0;
    if (modo === 'apuntar' || modo === 'corte') {
      vistaApuntar(camPosObj, camMiraObj);
      if (modo === 'corte') { camPos.copy(camPosObj); camMira.copy(camMiraObj); camModo = 'apuntar'; }
    }
  }
  /* Presentación del hoyo: bandera de cerca → todo el green desde arriba → detrás de la bola */
  function presentar(dur, alFin) {
    var hx = G.hoyo.x, hz = G.hoyo.z, hy = altura(hx, hz);
    var fx = dirF.x, fz = dirF.y, rx = -fz, rz = fx;
    var p0 = new THREE.Vector3(hx - fx * 2.1 + rx * 1.1, hy + 1.65, hz - fz * 2.1 + rz * 1.1);
    var m0 = new THREE.Vector3(hx + rx * 0.3, hy + ALTO_BANDERA - 0.25, hz + rz * 0.3);
    var f = G.def.forma, cx = (G.hoyo.x + bolaPos.x) / 2, cz = (G.hoyo.z + bolaPos.z) / 2;
    var D = Math.hypot(G.hoyo.x - bolaPos.x, G.hoyo.z - bolaPos.z);
    var alt = 7 + D * 0.75 + (alto > ancho ? 3 : 0);
    var p1 = new THREE.Vector3(cx - fx * (D * 0.55 + 3) + rx * 1.5, altura(cx, cz) + alt, cz - fz * (D * 0.55 + 3) + rz * 1.5);
    var m1 = new THREE.Vector3(cx + fx * 0.6, altura(cx, cz), cz + fz * 0.6);
    var p2 = new THREE.Vector3(), m2 = new THREE.Vector3();
    vistaApuntar(p2, m2);
    intro = { t: 0, dur: dur, p: [p0, p1, p2], m: [m0, m1, m2], alFin: alFin };
    camPos.copy(p0); camMira.copy(m0);
    camModo = 'intro';
  }
  function moverCamara(dt, dtReal) {
    var k;
    if (camModo === 'intro' && intro) {
      intro.t += dtReal;
      var u = Math.min(1, intro.t / intro.dur);
      // 0–0.3 bandera, 0.3–0.62 a lo alto, 0.62–1 bajar detrás de la bola
      var a, b, s;
      if (u < 0.28) { camPos.copy(intro.p[0]); camMira.copy(intro.m[0]); camPos.x += Math.sin(u * 6) * 0.05; }
      else if (u < 0.6) { s = ease((u - 0.28) / 0.32); a = intro.p[0]; b = intro.p[1]; camPos.lerpVectors(a, b, s); camMira.lerpVectors(intro.m[0], intro.m[1], s); }
      else { s = ease((u - 0.6) / 0.4); camPos.lerpVectors(intro.p[1], intro.p[2], s); camMira.lerpVectors(intro.m[1], intro.m[2], s); }
      if (u >= 1) { camModo = 'apuntar'; camPosObj.copy(intro.p[2]); camMiraObj.copy(intro.m[2]); var cb = intro.alFin; intro = null; if (cb) cb(); }
    } else if (camModo === 'orbita') {
      camT += dt;
      var cx = G ? G.hoyo.x : 0, cz = G ? G.hoyo.z : 0, cy = G ? altura(cx, cz) : 0;
      var ang = camT * 0.11 + 0.6, R = alto > ancho ? 6.2 : 5.4;
      camPosObj.set(cx + Math.cos(ang) * R, cy + 1.55 + Math.sin(camT * 0.21) * 0.25, cz + Math.sin(ang) * R);
      camMiraObj.set(cx, cy + 1.25, cz);
      if (ancho > alto) {
        // en pantalla horizontal la bandera queda a la derecha, libre del texto
        var ox = -(cz - camPosObj.z), oz = cx - camPosObj.x, ol = Math.hypot(ox, oz) || 1;
        camMiraObj.x -= ox / ol * 1.9; camMiraObj.z -= oz / ol * 1.9;
      }
      k = 1 - Math.exp(-dt * 2.5);
      camPos.lerp(camPosObj, k); camMira.lerp(camMiraObj, k);
    } else if (camModo === 'apuntar') {
      k = 1 - Math.exp(-dt * 3.2);
      camPos.lerp(camPosObj, k); camMira.lerp(camMiraObj, k);
    } else if (camModo === 'sigue' && tiro) {
      var p = bola.position, sim = tiro.sim;
      var hx = G.hoyo.x, hz = G.hoyo.z, dHoyo = Math.hypot(p.x - hx, p.z - hz);
      var resta = sim.t - tiro.t, finCerca = sim.adentro || sim.dist < 0.7;
      if (finCerca && dHoyo < 2.6 && resta < 2.2) {
        // contraplano: detrás del hoyo mirando cómo llega la bola
        if (!tiro.contra) {
          var vx = p.x - hx, vz = p.z - hz, vl = Math.hypot(vx, vz) || 1;
          tiro.contra = new THREE.Vector3(hx - vx / vl * 1.7 + (-vz / vl) * 0.75, 0, hz - vz / vl * 1.7 + (vx / vl) * 0.75);
          tiro.contra.y = altura(tiro.contra.x, tiro.contra.z) + 0.62;
          camPos.copy(tiro.contra);
        }
        camPosObj.copy(tiro.contra);
        camMiraObj.set((p.x + hx) / 2, altura(hx, hz) + 0.02, (p.z + hz) / 2);
        k = 1 - Math.exp(-dt * 6);
      } else if (!tiro.contra) {
        // detrás de la bola, en la dirección en que rueda (no da la vuelta si pasa el hoyo)
        var mv = tiro.mov || { x: dirF.x, z: dirF.y }, fx = mv.x, fz = mv.z;
        var atras = 1.6 + Math.min(1.8, dHoyo * 0.16);
        var cx2 = p.x - fx * atras - fz * 0.35, cz2 = p.z - fz * atras + fx * 0.35;
        // no acercarse a la bandera: la cámara se queda antes del hoyo y mira la bola
        var sH = (cx2 - hx) * dirF.x + (cz2 - hz) * dirF.y;
        var lat = (cx2 - hx) * -dirF.y + (cz2 - hz) * dirF.x;
        if (sH > -1.4 && Math.abs(lat) < 1.2) { cx2 -= dirF.x * (sH + 1.4); cz2 -= dirF.y * (sH + 1.4); }
        camPosObj.set(cx2, altura(cx2, cz2) + 0.75 + Math.min(1.4, dHoyo * 0.12), cz2);
        camMiraObj.set(p.x + fx * 0.9, altura(p.x, p.z) + 0.02, p.z + fz * 0.9);
        k = 1 - Math.exp(-dt * 2.2);
      } else k = 1 - Math.exp(-dt * 4);
      camPos.lerp(camPosObj, k); camMira.lerp(camMiraObj, k);
    }
    camera.position.copy(camPos);
    camera.lookAt(camMira);
  }
  function ease(t) { t = Math.max(0, Math.min(1, t)); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }

  /* ---------------- Bucle ---------------- */
  function cuadro(dtReal) {
    // dtReal: tiempo real del cuadro (≤ 0.25 s) para que la bola y la presentación vayan a tiempo real
    // aunque el equipo vaya lento; los suavizados usan un paso acotado.
    var dt = Math.min(dtReal, 0.1);
    tGlobal += dt;
    matTela.uniforms.uT.value = tGlobal;
    matLinea.uniforms.uT.value = tGlobal;
    if (tiro && G) avanzarTiro(dtReal);
    ayudas += (ayudasObj - ayudas) * Math.min(1, dt * 4);
    matTerreno.uniforms.uGrid.value = ayudas;
    matPuntos.uniforms.uVis.value = ayudas;
    puntos.visible = ayudas > 0.02;
    if (puntos.visible) moverPuntos(dt);
    lineaTiro.visible = mira.visible = palo.pivote.visible && !enMovimiento() && !(tiro && tiro.fin);
    palo.cuadro(dt);
    if (G) moverCamara(dt, dtReal);
    renderer.render(scene, camera);
    medirFps(dtReal);
  }
  var mf = { n: 0, t: 0, altos: 0, fps: 0, peor: 0, peorAhora: 0 };
  function medirFps(dtReal) {
    mf.n++; mf.t += dtReal;
    mf.peorAhora = Math.max(mf.peorAhora, dtReal);
    if (mf.t < 2) return;
    mf.fps = mf.n / mf.t; mf.n = 0; mf.t = 0; mf.peor = mf.peorAhora; mf.peorAhora = 0;
    // la resolución solo se ajusta en momentos tranquilos (lobby, presentación): cambiarla da un tirón
    if (cfg.resolucionFija || !ajustePermitido) { mf.altos = 0; return; }
    if (mf.fps < 45 && pr > prMin + 0.01) { pr = Math.max(prMin, pr - 0.15); aplicarResolucion(); mf.altos = 0; }
    else if (mf.fps > 58 && pr < prMax - 0.01) { if (++mf.altos >= 3) { mf.altos = 0; pr = Math.min(prMax, pr + 0.1); aplicarResolucion(); } }
    else mf.altos = 0;
  }
  function aplicarResolucion() { renderer.setPixelRatio(pr); tamano(ancho, alto); }
  function tamano(w, h, dens) {
    if (dens) {
      var k = prMax ? pr / prMax : 1;
      prMax = dens * (cfg.pixel || 1);
      prMin = Math.min(prMax, dens * (cfg.pixelMin || 0.6));
      pr = cfg.resolucionFija ? prMax : Math.max(prMin, Math.min(prMax, prMax * k));
      renderer.setPixelRatio(pr);
    }
    ancho = w; alto = h;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.fov = h > w ? 62 : 48;
    camera.updateProjectionMatrix();
    matPuntos.uniforms.uEsc.value = h * renderer.getPixelRatio() / (2 * Math.tan(camera.fov * Math.PI / 360));
  }

  /* ---------------- Marca: bandera y valla ---------------- */
  function marca(m) {
    // m: { texto, color, tela, logoImg }
    dibujarBandera(texBandera, m);
    texBandera.anisotropy = maxAniso;
    texBandera.needsUpdate = true;
    punta.material.color.set(m.color);
    valla.pintar(m);
    palo.colorGrip(m.color);
  }
  function fondoImagen(img) {
    if (panoramaFondo) { scene.remove(panoramaFondo); panoramaFondo = null; }
    if (!img) return;
    var tex = new THREE.Texture(img); tex.colorSpace = THREE.SRGBColorSpace; tex.needsUpdate = true;
    var R = 260, arco = Math.PI * 0.62, alto2 = R * arco * (img.naturalHeight / img.naturalWidth);
    var geo = new THREE.CylinderGeometry(R, R, alto2, 64, 1, true, Math.PI - arco / 2, arco);
    panoramaFondo = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, fog: false, transparent: true }));
    panoramaFondo.position.set(0, alto2 / 2 - 6, 0);
    panoramaFondo.renderOrder = -5;
    scene.add(panoramaFondo);
    decorado.children.forEach(function (o) { if (o.userData.edificio) o.visible = false; });
  }

  /* ---------------- Construcción del decorado ---------------- */
  function construirDecorado() {
    var rnd = azarSemilla(7);
    // Palmas
    var geoPalma = geometriaPalma();
    var matPalma = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
    var lugares = [];
    for (var i = 0; i < 46; i++) {
      var a = rnd() * Math.PI * 2, r = 22 + rnd() * 48;
      lugares.push([Math.cos(a) * r, Math.sin(a) * r, 0.7 + rnd() * 0.55, rnd() * 6.28, (rnd() - 0.5) * 0.3]);
    }
    // una fila de palmas detrás de los greens (se ven en cada tiro)
    for (var j = 0; j < 9; j++) lugares.push([-26 + j * 6.5 + rnd() * 2, -27 - rnd() * 6, 0.85 + rnd() * 0.35, rnd() * 6.28, (rnd() - 0.5) * 0.25]);
    var palmas = new THREE.InstancedMesh(geoPalma, matPalma, lugares.length);
    var m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(), p = new THREE.Vector3();
    lugares.forEach(function (l, i) {
      e.set(l[4] * 0.3, l[3], l[4]); q.setFromEuler(e); s.set(l[2], l[2], l[2]); p.set(l[0], -0.03, l[1]);
      m.compose(p, q, s); palmas.setMatrixAt(i, m);
    });
    decorado.add(palmas);
    // Arbustos
    var geoArb = new THREE.IcosahedronGeometry(1, 1);
    var pa = geoArb.attributes.position, colores = [];
    for (i = 0; i < pa.count; i++) {
      var v = new THREE.Vector3().fromBufferAttribute(pa, i), n = 0.82 + 0.3 * Math.sin(v.x * 5.1 + v.y * 3.7) * Math.cos(v.z * 4.3);
      v.multiplyScalar(n); v.y = Math.max(v.y, -0.2); pa.setXYZ(i, v.x, v.y, v.z);
      var c = col('#2D6B2A').multiplyScalar(0.75 + 0.35 * (v.y + 1) / 2); colores.push(c.r, c.g, c.b);
    }
    geoArb.setAttribute('color', new THREE.Float32BufferAttribute(colores, 3));
    geoArb.computeVertexNormals();
    var arbustos = new THREE.InstancedMesh(geoArb, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), 40);
    for (i = 0; i < 40; i++) {
      var a2 = rnd() * Math.PI * 2, r2 = 19 + rnd() * 30, sc = 0.7 + rnd() * 1.1;
      e.set(0, rnd() * 6, 0); q.setFromEuler(e); s.set(sc * 1.4, sc * 0.8, sc * 1.2); p.set(Math.cos(a2) * r2, 0.2 * sc, Math.sin(a2) * r2);
      m.compose(p, q, s); arbustos.setMatrixAt(i, m);
    }
    decorado.add(arbustos);
    // Lago
    var lago = crearLago();
    lago.position.set(30, 0.005, -38);
    decorado.add(lago);
    // Edificios: el proyecto inmobiliario frente al campo
    var matEd = new THREE.ShaderMaterial({ uniforms: uComun, vertexShader: VERT_MUNDO, fragmentShader: FRAG_EDIFICIO });
    var eds = [
      // [x, z, ancho, fondo, pisos, giro]
      [-62, -118, 22, 16, 11, 0.1], [-30, -132, 18, 15, 14, -0.05], [6, -126, 26, 14, 8, 0], [40, -136, 18, 18, 12, 0.12], [74, -112, 20, 14, 6, 0.3],
      [-96, -88, 16, 12, 4, 0.5], [104, -82, 18, 12, 3, -0.4],
      [-44, -78, 14, 10, 2, 0.05], [-22, -82, 14, 10, 2, 0.02], [0, -84, 14, 10, 2, 0], [22, -82, 14, 10, 2, -0.02], [44, -78, 14, 10, 2, -0.06],
      [-120, 30, 22, 14, 5, 1.4], [118, 40, 20, 14, 7, -1.3], [-70, 110, 30, 14, 9, 2.9], [40, 122, 24, 14, 6, 3.1], [0, 150, 20, 18, 15, 3.0]
    ];
    eds.forEach(function (d) {
      var h = d[4] * 3.3 + 0.6;
      var mesh = new THREE.Mesh(new THREE.BoxGeometry(d[2], h, d[3]), matEd);
      mesh.position.set(d[0], h / 2 - 0.05, d[1]);
      mesh.rotation.y = d[5];
      mesh.userData.edificio = true;
      decorado.add(mesh);
      // techo con alero
      var techo = new THREE.Mesh(new THREE.BoxGeometry(d[2] + 1.2, 0.35, d[3] + 1.2), new THREE.MeshLambertMaterial({ color: 0xe9e6df }));
      techo.position.set(d[0], h + 0.1, d[1]); techo.rotation.y = d[5]; techo.userData.edificio = true;
      decorado.add(techo);
    });
  }
  function crearLago() {
    var n = 48, pos = [0, 0, 0], idx = [];
    for (var i = 0; i <= n; i++) {
      var a = i / n * Math.PI * 2, r = 1 + 0.18 * Math.sin(a * 3 + 1) + 0.1 * Math.cos(a * 5);
      pos.push(Math.cos(a) * r * 16, 0, Math.sin(a) * r * 9);
      if (i < n) idx.push(0, i + 2, i + 1);
    }
    var geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setIndex(idx);
    return new THREE.Mesh(geo, new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      uniforms: Object.assign({ uAgua: { value: col('#2C6E7A') }, uBrillo: { value: col('#CFE8F2') } }, uComun),
      vertexShader: VERT_MUNDO,
      fragmentShader: [
        'uniform vec3 uAgua, uBrillo, uNiebla, uSol; uniform float uNieblaD; varying vec3 vPos;',
        'void main(){ vec3 v = normalize(cameraPosition - vPos); float fr = pow(1.0 - max(v.y, 0.0), 3.0);',
        '  vec3 r = reflect(-v, vec3(0.0, 1.0, 0.0)); float s = pow(max(dot(r, uSol), 0.0), 220.0);',
        '  vec3 c = mix(uAgua, uBrillo, 0.25 + fr * 0.6) + s * 1.5;',
        '  float d = length(cameraPosition - vPos); c = mix(c, uNiebla, 1.0 - exp(-d * d * uNieblaD * uNieblaD));',
        '  gl_FragColor = vec4(c, 1.0);',
        '  #include <tonemapping_fragment>',
        '  #include <colorspace_fragment>',
        '}'
      ].join('\n')
    }));
  }

  return {
    renderer: renderer, camera: camera, scene: scene,
    cargarGreen: cargarGreen, ponerBola: ponerBola, apuntar: apuntar,
    palo: palo, jugar: jugar, enMovimiento: enMovimiento,
    camara: camara, presentar: presentar,
    ayudas: function (si) { ayudasObj = si ? 1 : 0; },
    borrarRastro: borrarRastro,
    marca: marca, fondoImagen: fondoImagen,
    cuadro: cuadro, tamano: tamano,
    bolaVisible: function (si) { bola.visible = si; sombraBola.visible = si; },
    altura: altura,
    estadoCamara: function () { return camModo; },
    precargar: function (g) { var dv = datosVerde(g); try { renderer.initTexture(dv.mascara); } catch (e) {} },
    rendimiento: function () { return { fps: Math.round(mf.fps), peor: Math.round(mf.peor * 1000), resolucion: Math.round(pr * 100) / 100, gpu: gpu, suavizado: aa }; },
    ajusteResolucion: function (si) { ajustePermitido = !!si; }
  };
}

/* ======================= Piezas ======================= */

function crearPalo(color) {
  var pivote = new THREE.Group();     // en el "hombro": el péndulo gira aquí
  var marco = new THREE.Group();      // X = derecha, Y = arriba, Z = hacia atrás (cámara)
  pivote.add(marco);
  var cuerpo = new THREE.Group();     // gira con el swing
  marco.add(cuerpo);
  var H = 1.2;
  var metal = new THREE.MeshStandardMaterial({ color: 0x9aa3a8, metalness: 0.85, roughness: 0.3 });
  var cabezaMat = new THREE.MeshStandardMaterial({ color: 0x2a2f33, metalness: 0.7, roughness: 0.35 });
  var gripMat = new THREE.MeshStandardMaterial({ color: 0x141618, roughness: 0.8 });
  var bandaMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(color), roughness: 0.6 });
  var cabeza = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.024, 0.03), cabezaMat);
  cabeza.position.set(0, -H + 0.013, 0);
  cuerpo.add(cabeza);
  var linea = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.0015, 0.022), new THREE.MeshBasicMaterial({ color: 0xffffff }));
  linea.position.set(0, -H + 0.0255, 0.002);
  cuerpo.add(linea);
  var base = new THREE.Vector3(-0.036, -H + 0.024, 0), tope = new THREE.Vector3(-0.29, -H + 0.89, 0.03);
  var largo = base.distanceTo(tope);
  function barra(r1, r2, a, b, mat) {
    var m = new THREE.Mesh(new THREE.CylinderGeometry(r2, r1, a.distanceTo(b), 12), mat);
    m.position.copy(a).add(b).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
    return m;
  }
  var inicioGrip = base.clone().lerp(tope, 1 - 0.27 / largo);
  cuerpo.add(barra(0.0048, 0.0058, base, inicioGrip, metal));
  cuerpo.add(barra(0.011, 0.0145, inicioGrip, tope, gripMat));
  var bandaA = inicioGrip.clone().lerp(tope, 0.55), bandaB = inicioGrip.clone().lerp(tope, 0.75);
  cuerpo.add(barra(0.0135, 0.0142, bandaA, bandaB, bandaMat));
  var theta = 0, thetaObj = 0, velObj = 0, impacto = null, alpha = 1;
  return {
    pivote: pivote,
    colocar: function (pBola, dir) {
      // detrás de la bola, la cara del palo mirando al hoyo
      pivote.position.set(pBola.x - dir.x * (R_BOLA + 0.016), pBola.y - R_BOLA + H, pBola.z - dir.y * (R_BOLA + 0.016));
      this.apuntar(dir.x, dir.y);
      theta = thetaObj = 0; impacto = null;
      cuerpo.rotation.x = 0;
      pivote.visible = true;
    },
    apuntar: function (dx, dz) {
      // marco: X = derecha (−dz, dx), Z = atrás (−dx, −dz)
      var m = new THREE.Matrix4().makeBasis(new THREE.Vector3(-dz, 0, dx), new THREE.Vector3(0, 1, 0), new THREE.Vector3(-dx, 0, -dz));
      marco.quaternion.setFromRotationMatrix(m);
    },
    // grados: ángulo del swing; vel: velocidad (°/s, negativa = bajando hacia la bola)
    angulo: function (grados, vel) { if (!impacto) { thetaObj = Math.max(-40, Math.min(50, grados || 0)); velObj = vel || 0; } },
    // anima el palo hasta la bola a la velocidad medida y avisa en el impacto
    golpear: function (w, alImpacto) {
      // el swing real ya ocurrió en el celular: el palo de la pantalla llega a la bola rápido (sin hacer esperar a la bola)
      impacto = { w: Math.max(280, w * 2), wSigue: Math.max(60, w), alImpacto: alImpacto, fase: 0, t: 0, fin: -Math.min(30, Math.max(8, theta * 0.8 + w * 0.06)) };
    },
    ocultar: function () { pivote.visible = false; },
    colorGrip: function (c) { bandaMat.color.set(c); },
    cuadro: function (dt) {
      if (impacto) {
        var paso = impacto.w * dt;
        if (impacto.fase === 0) {
          theta -= paso;
          if (theta <= 0) { theta = 0; impacto.fase = 1; var cb = impacto.alImpacto; impacto.alImpacto = null; if (cb) cb(); }
        } else if (impacto.fase === 1) {
          theta -= impacto.wSigue * dt * 0.8;
          if (theta <= impacto.fin) { theta = impacto.fin; impacto.fase = 2; }
        }
      } else {
        // entre mensajes de la red, si va bajando, sigue bajando a la misma velocidad (sin pasar la bola)
        if (velObj < -15 && thetaObj > 0) thetaObj = Math.max(0, thetaObj + velObj * dt);
        theta += (thetaObj - theta) * Math.min(1, dt * 18);
      }
      cuerpo.rotation.x = -theta * Math.PI / 180;
    }
  };
}

function geometriaPalma() {
  var pos = [], colr = [], idx = [];
  function v(x, y, z, c) { pos.push(x, y, z); colr.push(c.r, c.g, c.b); return pos.length / 3 - 1; }
  var H = 7.5, inclin = 0.9, segs = 12, rad = 8;
  var marron = col('#8B6A45'), marronOsc = col('#5E4630');
  function centro(t) { return [inclin * t * t, H * t, 0]; }
  for (var i = 0; i <= segs; i++) {
    var t = i / segs, c = centro(t), r = lerp(0.24, 0.15, t);
    var anillo = (i % 2) ? marron : marronOsc;
    for (var k = 0; k < rad; k++) {
      var a = k / rad * Math.PI * 2;
      v(c[0] + Math.cos(a) * r, c[1], c[2] + Math.sin(a) * r, anillo);
    }
  }
  for (i = 0; i < segs; i++) for (var k2 = 0; k2 < rad; k2++) {
    var a0 = i * rad + k2, a1 = i * rad + (k2 + 1) % rad, b0 = a0 + rad, b1 = a1 + rad;
    idx.push(a0, b0, a1, a1, b0, b1);
  }
  var top = centro(1);
  var verdes = [col('#2F7D3A'), col('#3C9247'), col('#25692F')];
  var nH = 11;
  for (var h = 0; h < nH; h++) {
    var ang = h / nH * Math.PI * 2 + (h % 2) * 0.2, L = 3.2 + (h % 3) * 0.35, sube = 0.55 + (h % 2) * 0.2;
    var dx = Math.cos(ang), dz = Math.sin(ang), n = 9, cv = verdes[h % 3];
    var base = pos.length / 3;
    for (var s = 0; s <= n; s++) {
      var u = s / n, w = Math.sin(Math.PI * Math.min(1, u * 1.1)) * 0.5 + 0.02;
      var x = top[0] + dx * L * u, y = top[1] + sube * L * u - 1.9 * u * u * L * 0.45, z = top[2] + dz * L * u;
      var px = -dz * w, pz = dx * w, caida = w * 0.45;
      v(x + px, y - caida, z + pz, cv);
      v(x, y + 0.04, z, cv.clone().multiplyScalar(1.25));
      v(x - px, y - caida, z - pz, cv);
    }
    for (s = 0; s < n; s++) {
      var o = base + s * 3;
      idx.push(o, o + 3, o + 1, o + 1, o + 3, o + 4, o + 1, o + 4, o + 2, o + 2, o + 4, o + 5);
    }
  }
  var geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colr, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

function crearNubes() {
  var g = new THREE.Group(), rnd = azarSemilla(19);
  var c = document.createElement('canvas'); c.width = 256; c.height = 128;
  var x = c.getContext('2d');
  for (var i = 0; i < 14; i++) {
    var cx = 40 + rnd() * 176, cy = 60 + rnd() * 30, r = 22 + rnd() * 30;
    var gr = x.createRadialGradient(cx, cy, 0, cx, cy, r);
    gr.addColorStop(0, 'rgba(255,255,255,.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = gr; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill();
  }
  var tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  for (var k = 0; k < 9; k++) {
    var s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, opacity: 0.75 + rnd() * 0.2, depthWrite: false, fog: false }));
    var a = rnd() * Math.PI * 2, d = 1200 + rnd() * 500;
    s.position.set(Math.cos(a) * d, 160 + rnd() * 260, Math.sin(a) * d);
    var esc = 380 + rnd() * 380; s.scale.set(esc, esc * 0.45, 1);
    s.renderOrder = -9;
    g.add(s);
  }
  return g;
}

function crearValla() {
  var grupo = new THREE.Group();
  var c = document.createElement('canvas'); c.width = 1024; c.height = 420;
  var tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  var tablero = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.07, 0.06), [
    new THREE.MeshLambertMaterial({ color: 0xf2f2ee }), new THREE.MeshLambertMaterial({ color: 0xf2f2ee }),
    new THREE.MeshLambertMaterial({ color: 0xf2f2ee }), new THREE.MeshLambertMaterial({ color: 0xf2f2ee }),
    new THREE.MeshBasicMaterial({ map: tex }), new THREE.MeshLambertMaterial({ color: 0xe8e8e2 })
  ]);
  tablero.position.y = 1.05;
  grupo.add(tablero);
  var postMat = new THREE.MeshLambertMaterial({ color: 0x3a3f42 });
  [-1, 1].forEach(function (s) { var p = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.6, 0.07), postMat); p.position.set(s * 1.05, 0.3, 0); grupo.add(p); });
  return {
    grupo: grupo,
    pintar: function (m) {
      var x = c.getContext('2d');
      x.fillStyle = m.tela || m.color; x.fillRect(0, 0, c.width, c.height);
      x.fillStyle = '#ffffff'; x.fillRect(0, c.height - 70, c.width, 70);
      x.fillStyle = '#0E3B2E'; x.font = '600 40px "Barlow Condensed", Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillText('Putt perfecto', c.width / 2, c.height - 35);
      dibujarMarcaEn(x, m, 40, 30, c.width - 80, c.height - 130);
      tex.needsUpdate = true;
    }
  };
}

function dibujarMarcaEn(x, m, X, Y, W, H) {
  var txt = m.textoSobre || '#fff';
  if (m.logoImg && m.logoImg.naturalWidth) {
    var iw = m.logoImg.naturalWidth, ih = m.logoImg.naturalHeight, k = Math.min(W / iw, H / ih);
    x.drawImage(m.logoImg, X + (W - iw * k) / 2, Y + (H - ih * k) / 2, iw * k, ih * k);
    return;
  }
  var palabras = String(m.texto || 'TU MARCA').toUpperCase().split(/\s+/), lineas = [];
  // dos líneas como máximo, lo más grande posible
  if (palabras.length > 1) {
    var mejor = null;
    for (var i = 1; i < palabras.length; i++) {
      var a = palabras.slice(0, i).join(' '), b = palabras.slice(i).join(' '), d = Math.abs(a.length - b.length);
      if (!mejor || d < mejor.d) mejor = { d: d, l: [a, b] };
    }
    lineas = palabras.join(' ').length > 12 ? mejor.l : [palabras.join(' ')];
  } else lineas = [palabras[0]];
  x.fillStyle = txt; x.textAlign = 'center'; x.textBaseline = 'middle';
  var fs = H / (lineas.length * 1.02);
  x.font = '700 ' + fs + 'px "Barlow Condensed", Arial, sans-serif';
  var maxW = Math.max.apply(null, lineas.map(function (l) { return x.measureText(l).width; }));
  if (maxW > W) { fs *= W / maxW; x.font = '700 ' + fs + 'px "Barlow Condensed", Arial, sans-serif'; }
  lineas.forEach(function (l, i) { x.fillText(l, X + W / 2, Y + H / 2 + (i - (lineas.length - 1) / 2) * fs * 1.0); });
}

function dibujarBandera(tex, m) {
  var c = tex.image;
  var x = c.getContext('2d');
  x.fillStyle = m.tela || m.color; x.fillRect(0, 0, c.width, c.height);
  // dobladillo del lado del asta
  x.fillStyle = 'rgba(0,0,0,.18)'; x.fillRect(0, 0, 38, c.height);
  dibujarMarcaEn(x, m, 120, 90, c.width - 200, c.height - 180);
  tex.colorSpace = THREE.SRGBColorSpace;
}

function marcoSuelo(cx, cz, h, R) {
  // cuadrado grande con un hueco (el terreno del green ocupa el hueco)
  var x0 = cx - h, x1 = cx + h, z0 = cz - h, z1 = cz + h, X0 = cx - R, X1 = cx + R, Z0 = cz - R, Z1 = cz + R;
  var q = [[X0, Z0, X1, z0], [X0, z1, X1, Z1], [X0, z0, x0, z1], [x1, z0, X1, z1]], pos = [], idx = [];
  q.forEach(function (r, i) {
    pos.push(r[0], 0, r[1], r[2], 0, r[1], r[0], 0, r[3], r[2], 0, r[3]);
    var o = i * 4; idx.push(o, o + 2, o + 1, o + 1, o + 2, o + 3);
  });
  var g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map(function (v, i) { return i % 3 === 1 ? 1 : 0; }), 3));
  g.setIndex(idx);
  g.computeBoundingSphere();
  return g;
}

function nombreGpu() {
  try {
    var c = document.createElement('canvas'), gl = c.getContext('webgl2') || c.getContext('webgl');
    if (!gl) return '';
    var ext = gl.getExtension('WEBGL_debug_renderer_info');
    var r = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : String(gl.getParameter(gl.RENDERER));
    var lose = gl.getExtension('WEBGL_lose_context'); if (lose) lose.loseContext();
    return r;
  } catch (e) { return ''; }
}
function gpuModesta(r) {
  return /mali|adreno|powervr|videocore|vivante|swiftshader|llvmpipe|softpipe|software|microsoft basic|intel\(r\) (u?hd|iris\(r\) graphics [0-9])|intel hd|uhd graphics|hd graphics/i.test(r || '');
}

function texturaRuido() {
  // 4 canales de ruido suave que se repiten sin costura (8, 16, 32 y 4 celdas por lado)
  var N = 128, dat = new Uint8Array(N * N * 4), celdas = [8, 16, 32, 4], tablas = [];
  celdas.forEach(function (cn, k) { var r = azarSemilla(3 + k * 7), t = []; for (var i = 0; i < cn * cn; i++) t.push(r()); tablas.push(t); });
  function val(k, x, y) {
    var cn = celdas[k], t = tablas[k], fx = x / N * cn, fy = y / N * cn, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy;
    var sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty);
    function g(a, b) { return t[((b % cn) + cn) % cn * cn + ((a % cn) + cn) % cn]; }
    return lerp(lerp(g(ix, iy), g(ix + 1, iy), sx), lerp(g(ix, iy + 1), g(ix + 1, iy + 1), sx), sy);
  }
  for (var y = 0; y < N; y++) for (var x = 0; x < N; x++) for (var k = 0; k < 4; k++) dat[(y * N + x) * 4 + k] = Math.round(val(k, x, y) * 255);
  var tex = new THREE.DataTexture(dat, N, N, THREE.RGBAFormat);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}

function texturaCopa() {
  var c = document.createElement('canvas'); c.width = 8; c.height = 128;
  var x = c.getContext('2d');
  var g = x.createLinearGradient(0, 0, 0, 128);
  // v=1 arriba del cilindro → y=0 del canvas
  g.addColorStop(0, '#4b3a28'); g.addColorStop(0.22, '#3b2d1f'); g.addColorStop(0.24, '#e8ebe6'); g.addColorStop(0.55, '#b9bdb7'); g.addColorStop(1, '#3a3d3a');
  x.fillStyle = g; x.fillRect(0, 0, 8, 128);
  var t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function texturaMancha() {
  var c = document.createElement('canvas'); c.width = c.height = 64;
  var x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.45, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  var t = new THREE.CanvasTexture(c);
  return t;
}
