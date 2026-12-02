/*!
 * Digital Sign RD · Putt Perfecto — el péndulo virtual (corre en el celular)
 *
 * El celular se agarra vertical, como el grip del putter. El giroscopio mide qué tan rápido
 * gira en cada instante. Se detecta:
 *   1. Quieto y vertical  → "listo" (esa posición es la bola)
 *   2. Backswing          → gira para un lado (el eje del péndulo sale de ese giro)
 *   3. Swing hacia la bola → al volver a la posición de la bola = IMPACTO
 * La fuerza del putt es la velocidad angular en el impacto (°/s), igual que en un péndulo real:
 * la velocidad de la cabeza del palo en la bola es la que decide hasta dónde rueda.
 *
 * Todo se calcula en el celular con el sensor a 60–100 Hz (sin depender de la red);
 * a la pantalla solo va el resultado del golpe.
 *
 * No depende de cómo cada teléfono ordena los ejes del giroscopio (iPhone y Android los
 * reportan distinto): el eje del péndulo se aprende del propio backswing, y sirve igual
 * para diestros y zurdos.
 */
(function (root) {
  'use strict';

  var Q_QUIETO = 10;        // °/s: debajo de esto el celular está quieto
  var T_QUIETO = 350;       // ms quieto para quedar "listo"
  var V_ARRANQUE = 7;       // °/s: empieza a medir un posible backswing
  var A_BACKSWING = 2.5;    // grados mínimos de backswing para que cuente
  var V_REVERSA = 12;       // °/s en sentido contrario = empezó el swing hacia la bola
  var MAX_ATRAS = 3000, MAX_ADELANTE = 2000;   // ms

  function Pendulo(o) {
    this.o = o || {};
    this.estado = 'inactivo';
    this.sesgo = [0, 0, 0];
    this.grav = null;
    this.ultimoT = 0;
    this.quietoDesde = 0;
    this.lentoDesde = 0;
    this.phi = [0, 0, 0];
    this.eje = [0, 0, 0];
    this.theta = 0;
    this.thetaPrev = 0;
    this.omega = 0;
    this.omegaPrev = 0;
    this.top = 0;
    this.tInicio = 0;
    this.tReversa = 0;
    this.pausado = false;
    this.vertical = false;
    this.inclinacion = 1;
    this.muestras = 0;
  }

  function norma(v) { return Math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]); }
  function punto(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }

  Pendulo.prototype.cambiar = function (e) {
    if (this.estado === e) return;
    this.estado = e;
    if (this.o.alCambio) this.o.alCambio(e);
  };

  /* Permitir un golpe (la pantalla dice que la bola está quieta y es tu turno) */
  Pendulo.prototype.armar = function () {
    this.quietoDesde = 0;
    this.cambiar(this.vertical ? 'quieto' : 'vertical');
  };
  Pendulo.prototype.desarmar = function () { this.cambiar('inactivo'); };
  /* Mientras el dedo está apuntando, no se mide el swing */
  Pendulo.prototype.pausar = function (si) {
    this.pausado = !!si;
    if (si && this.estado !== 'inactivo' && this.estado !== 'golpe') { this.quietoDesde = 0; this.cambiar(this.vertical ? 'quieto' : 'vertical'); }
  };

  /* Una lectura del sensor. t en ms; r = velocidad de giro (°/s) en sus 3 ejes; a = aceleración con gravedad */
  Pendulo.prototype.muestra = function (t, rx, ry, rz, ax, ay, az) {
    var dt = this.ultimoT ? (t - this.ultimoT) / 1000 : 0.016;
    this.ultimoT = t;
    if (!(dt > 0)) return;
    if (dt > 0.08) dt = 0.016;
    this.muestras++;

    // gravedad filtrada: ¿está vertical? (vale para cualquier signo de los ejes)
    if (ax !== null && ax !== undefined && isFinite(ax)) {
      var k = Math.min(1, dt / 0.2);
      if (!this.grav) this.grav = [ax, ay, az];
      else { this.grav[0] += (ax - this.grav[0]) * k; this.grav[1] += (ay - this.grav[1]) * k; this.grav[2] += (az - this.grav[2]) * k; }
      var gn = norma(this.grav);
      this.inclinacion = gn > 4 ? Math.abs(this.grav[1]) / gn : 1;
      this.vertical = gn > 4 && this.inclinacion > 0.72;
    } else {
      this.vertical = true; this.inclinacion = 1;
    }

    var r = [rx - this.sesgo[0], ry - this.sesgo[1], rz - this.sesgo[2]];
    var vel = norma(r);

    // el sesgo del giroscopio se corrige solo cuando está muy quieto
    if (vel < 3 && (this.estado === 'quieto' || this.estado === 'listo' || this.estado === 'inactivo' || this.estado === 'vertical')) {
      var kb = Math.min(1, dt / 1.5);
      this.sesgo[0] += r[0] * kb; this.sesgo[1] += r[1] * kb; this.sesgo[2] += r[2] * kb;
    }

    var e = this.estado;
    if (e === 'inactivo' || e === 'golpe') return;

    if (e === 'vertical' || e === 'quieto') {
      if (!this.vertical || this.pausado) { this.quietoDesde = 0; this.cambiar(this.vertical ? 'quieto' : 'vertical'); return; }
      this.cambiar('quieto');
      if (vel < Q_QUIETO) {
        if (!this.quietoDesde) this.quietoDesde = t;
        if (t - this.quietoDesde >= T_QUIETO) { this.preparar(); this.cambiar('listo'); }
      } else this.quietoDesde = 0;
      return;
    }

    if (this.pausado) { this.quietoDesde = 0; this.cambiar('quieto'); return; }
    // si en pleno swing el celular se acuesta (más de ~60°), no era un swing: bajó el celular para mirarlo
    if ((e === 'atras' || e === 'adelante') && this.inclinacion < 0.45) { this.cancelar('acostado'); return; }

    if (e === 'listo') {
      if (!this.vertical) { this.quietoDesde = 0; this.cambiar('vertical'); return; }
      if (vel > V_ARRANQUE || norma(this.phi) > 0) {
        this.phi[0] += r[0] * dt; this.phi[1] += r[1] * dt; this.phi[2] += r[2] * dt;
        var ang = norma(this.phi);
        if (ang > A_BACKSWING) {
          this.eje = [this.phi[0] / ang, this.phi[1] / ang, this.phi[2] / ang];
          this.theta = ang; this.top = ang; this.tInicio = t;
          this.omega = punto(r, this.eje);
          this.cambiar('atras');
          this.avisar();
          return;
        }
        if (vel < 5) {
          if (!this.lentoDesde) this.lentoDesde = t;
          if (t - this.lentoDesde > 150) { this.phi = [0, 0, 0]; this.lentoDesde = 0; }   // era ruido
        } else this.lentoDesde = 0;
      }
      return;
    }

    if (e === 'atras') {
      this.phi[0] += r[0] * dt; this.phi[1] += r[1] * dt; this.phi[2] += r[2] * dt;
      var w = punto(r, this.eje);
      if (w > -V_REVERSA) {
        // sigue subiendo (o en pausa arriba): el eje se va afinando con el propio movimiento
        var n = norma(this.phi);
        if (w > 0 && n > 0) this.eje = [this.phi[0] / n, this.phi[1] / n, this.phi[2] / n];
        this.theta = punto(this.phi, this.eje);
        this.omega = w;
        if (this.theta > this.top) this.top = this.theta;
        if (t - this.tInicio > MAX_ATRAS) { this.cancelar('lento'); return; }
        this.avisar();
        return;
      }
      // empezó a bajar hacia la bola: el eje queda fijo
      this.tReversa = t;
      this.thetaPrev = punto(this.phi, this.eje);
      this.omegaPrev = w;
      this.theta = this.thetaPrev; this.omega = w;
      this.cambiar('adelante');
      this.avisar();
      return;
    }

    if (e === 'adelante') {
      this.phi[0] += r[0] * dt; this.phi[1] += r[1] * dt; this.phi[2] += r[2] * dt;
      var th = punto(this.phi, this.eje), om = punto(r, this.eje);
      if (th <= 0 && this.thetaPrev > 0) {
        // IMPACTO: volvió a la posición de la bola. Velocidad interpolada justo en el cruce.
        var f = this.thetaPrev / (this.thetaPrev - th);
        var wImp = -(this.omegaPrev + (om - this.omegaPrev) * f);
        this.theta = 0; this.omega = om;
        this.cambiar('golpe');
        if (this.o.alGolpe) this.o.alGolpe({
          w: Math.max(0, wImp),
          top: this.top,
          atras: this.tReversa - this.tInicio,
          bajada: t - this.tReversa
        });
        return;
      }
      if (om > V_REVERSA && th > 0.5) { this.cancelar('regreso'); return; }
      if (t - this.tReversa > MAX_ADELANTE) { this.cancelar('lento'); return; }
      this.thetaPrev = th; this.omegaPrev = om;
      this.theta = th; this.omega = om;
      this.avisar();
    }
  };

  Pendulo.prototype.preparar = function () {
    this.phi = [0, 0, 0]; this.theta = 0; this.top = 0; this.omega = 0; this.lentoDesde = 0;
  };
  Pendulo.prototype.cancelar = function (por) {
    this.preparar();
    this.quietoDesde = 0;
    this.cambiar('quieto');
    if (this.o.alCancelar) this.o.alCancelar(por);
  };
  Pendulo.prototype.avisar = function () {
    if (this.o.alAngulo) this.o.alAngulo(this.theta, this.omega, this.estado);
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = Pendulo;
  else { root.DSRD = root.DSRD || {}; root.DSRD.Pendulo = Pendulo; }
})(typeof window !== 'undefined' ? window : this);
