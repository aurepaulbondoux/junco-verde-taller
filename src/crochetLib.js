// Biblioteca de crochet: símbolos, textos en español y generador de instrucciones.
// Los puntos se registran en la biblioteca común (POR_ID), con identificadores desde 100.
import { POR_ID } from "./puntosLib.js";

function trazo(c, x1, y1, x2, y2) { c.beginPath(); c.moveTo(x1, y1); c.lineTo(x2, y2); c.stroke(); }
const grosor = (w, h) => Math.max(1.3, Math.min(w, h) * 0.11);
function punto(c, cx, cy, r) { c.beginPath(); c.arc(cx, cy, r, 0, Math.PI * 2); c.fill(); }

// ═══════════════════════ SÍMBOLOS ═══════════════════════
function tallo(c, x, y, w, h) {
  c.lineWidth = grosor(w, h);
  trazo(c, x + w * 0.25, y + h * 0.18, x + w * 0.75, y + h * 0.18);
  trazo(c, x + w * 0.5, y + h * 0.18, x + w * 0.5, y + h * 0.84);
}
function raya(c, x, y, w, h, t) {
  c.lineWidth = Math.max(1.1, grosor(w, h) * 0.8);
  trazo(c, x + w * 0.34, y + h * (t + 0.07), x + w * 0.66, y + h * (t - 0.07));
}
function ovalo(c, x, y, w, h) {
  c.lineWidth = grosor(w, h);
  c.beginPath();
  c.ellipse(x + w / 2, y + h / 2, w * 0.22, h * 0.3, 0, 0, Math.PI * 2);
  c.stroke();
}

const DIB = {
  cad: function (c, x, y, w, h) { ovalo(c, x, y, w, h); },
  cadc: function (c, x, y, w, h) { ovalo(c, x, y, w, h); punto(c, x + w / 2, y + h / 2, Math.max(1.2, Math.min(w, h) * 0.07)); },
  cadg: function (c, x, y, w, h) { ovalo(c, x, y, w, h); c.lineWidth = Math.max(1, grosor(w, h) * 0.7); trazo(c, x + w * 0.3, y + h * 0.78, x + w * 0.7, y + h * 0.22); },
  pr: function (c, x, y, w, h) { punto(c, x + w / 2, y + h / 2, Math.max(1.6, Math.min(w, h) * 0.14)); },
  pb: function (c, x, y, w, h) {
    c.lineWidth = grosor(w, h);
    trazo(c, x + w * 0.5, y + h * 0.22, x + w * 0.5, y + h * 0.78);
    trazo(c, x + w * 0.22, y + h * 0.5, x + w * 0.78, y + h * 0.5);
  },
  pma: function (c, x, y, w, h) { tallo(c, x, y, w, h); },
  pa: function (c, x, y, w, h) { tallo(c, x, y, w, h); raya(c, x, y, w, h, 0.5); },
  pad: function (c, x, y, w, h) { tallo(c, x, y, w, h); raya(c, x, y, w, h, 0.44); raya(c, x, y, w, h, 0.62); },
  pat: function (c, x, y, w, h) { tallo(c, x, y, w, h); raya(c, x, y, w, h, 0.38); raya(c, x, y, w, h, 0.54); raya(c, x, y, w, h, 0.7); },
  salto: function (c, x, y, w, h) { c.strokeStyle = "#9a9690"; c.lineWidth = Math.max(1, grosor(w, h) * 0.8); trazo(c, x + w * 0.3, y + h * 0.5, x + w * 0.7, y + h * 0.5); },
  aum_pb: function (c, x, y, w, h) {
    c.lineWidth = grosor(w, h);
    trazo(c, x + w * 0.5, y + h * 0.84, x + w * 0.24, y + h * 0.2);
    trazo(c, x + w * 0.5, y + h * 0.84, x + w * 0.76, y + h * 0.2);
    trazo(c, x + w * 0.14, y + h * 0.2, x + w * 0.34, y + h * 0.2);
    trazo(c, x + w * 0.66, y + h * 0.2, x + w * 0.86, y + h * 0.2);
  },
  aum_pa: function (c, x, y, w, h) {
    c.lineWidth = grosor(w, h);
    trazo(c, x + w * 0.5, y + h * 0.84, x + w * 0.24, y + h * 0.2);
    trazo(c, x + w * 0.5, y + h * 0.84, x + w * 0.76, y + h * 0.2);
    trazo(c, x + w * 0.14, y + h * 0.2, x + w * 0.34, y + h * 0.2);
    trazo(c, x + w * 0.66, y + h * 0.2, x + w * 0.86, y + h * 0.2);
    c.lineWidth = Math.max(1, grosor(w, h) * 0.7);
    trazo(c, x + w * 0.34, y + h * 0.58, x + w * 0.46, y + h * 0.5);
    trazo(c, x + w * 0.54, y + h * 0.5, x + w * 0.66, y + h * 0.58);
  },
  dis_pb: function (c, x, y, w, h) {
    c.lineWidth = grosor(w, h);
    trazo(c, x + w * 0.5, y + h * 0.16, x + w * 0.24, y + h * 0.8);
    trazo(c, x + w * 0.5, y + h * 0.16, x + w * 0.76, y + h * 0.8);
    trazo(c, x + w * 0.14, y + h * 0.8, x + w * 0.34, y + h * 0.8);
    trazo(c, x + w * 0.66, y + h * 0.8, x + w * 0.86, y + h * 0.8);
  },
  dis_pa: function (c, x, y, w, h) {
    c.lineWidth = grosor(w, h);
    trazo(c, x + w * 0.5, y + h * 0.16, x + w * 0.24, y + h * 0.8);
    trazo(c, x + w * 0.5, y + h * 0.16, x + w * 0.76, y + h * 0.8);
    trazo(c, x + w * 0.38, y + h * 0.16, x + w * 0.62, y + h * 0.16);
    c.lineWidth = Math.max(1, grosor(w, h) * 0.7);
    trazo(c, x + w * 0.3, y + h * 0.58, x + w * 0.42, y + h * 0.5);
    trazo(c, x + w * 0.58, y + h * 0.5, x + w * 0.7, y + h * 0.58);
  },
  abanico: function (c, x, y, w, h) {
    c.lineWidth = Math.max(1.2, grosor(w, h) * 0.85);
    for (let i = 0; i < 5; i++) trazo(c, x + w * 0.5, y + h * 0.86, x + w * (0.14 + i * 0.18), y + h * 0.16);
    punto(c, x + w * 0.5, y + h * 0.86, Math.max(1.2, Math.min(w, h) * 0.06));
  },
  picot: function (c, x, y, w, h) {
    c.lineWidth = grosor(w, h);
    c.beginPath();
    c.arc(x + w / 2, y + h * 0.36, Math.min(w, h) * 0.2, 0, Math.PI * 2);
    c.stroke();
    trazo(c, x + w * 0.5, y + h * 0.56, x + w * 0.5, y + h * 0.86);
  }
};

// ═══════════════════════ BIBLIOTECA ═══════════════════════
const DEF = [
  {id: 100, clave: "cad", grupo: "Básicos", nombre: "Cadeneta", t: "cad", exp: "Cadeneta: hacer un lazo con el hilo y pasarlo por el lazo que está en la aguja.", consume: 0, produce: 1, comb: true},
  {id: 101, clave: "cadc", grupo: "Básicos", nombre: "Cadeneta de giro (cuenta como punto)", t: "cad giro (cuenta)", exp: "Cadeneta de giro que reemplaza al primer punto de la fila (por ejemplo 3 cad para punto alto, 2 para medio punto alto, 4 para punto alto doble). El primer punto de la fila anterior se salta.", consume: 1, produce: 1, comb: false},
  {id: 102, clave: "cadg", grupo: "Básicos", nombre: "Cadeneta de giro (no cuenta)", t: "cad giro", exp: "Cadeneta de giro que solo sube la altura de la fila y no cuenta como punto (por ejemplo 1 cad para punto bajo).", consume: 0, produce: 0, comb: false},
  {id: 103, clave: "pr", grupo: "Básicos", nombre: "Punto raso", t: "pr", exp: "Punto raso: insertar la aguja en el punto y pasar el hilo de una vez por el punto y por el lazo de la aguja.", consume: 1, produce: 1, comb: true},
  {id: 104, clave: "pb", grupo: "Básicos", nombre: "Punto bajo", t: "pb", exp: "Punto bajo: insertar la aguja en el punto, sacar un lazo y pasar el hilo por los 2 lazos de la aguja.", consume: 1, produce: 1, comb: true},
  {id: 105, clave: "pma", grupo: "Básicos", nombre: "Medio punto alto", t: "pma", exp: "Medio punto alto: hacer 1 hebra, insertar la aguja en el punto, sacar un lazo y pasar el hilo por los 3 lazos de la aguja.", consume: 1, produce: 1, comb: true},
  {id: 106, clave: "pa", grupo: "Básicos", nombre: "Punto alto", t: "pa", exp: "Punto alto: hacer 1 hebra, insertar la aguja en el punto, sacar un lazo y pasar el hilo por 2 lazos, dos veces.", consume: 1, produce: 1, comb: true},
  {id: 107, clave: "pad", grupo: "Básicos", nombre: "Punto alto doble", t: "pad", exp: "Punto alto doble: hacer 2 hebras, insertar la aguja en el punto, sacar un lazo y pasar el hilo por 2 lazos, tres veces.", consume: 1, produce: 1, comb: true},
  {id: 108, clave: "pat", grupo: "Básicos", nombre: "Punto alto triple", t: "pat", exp: "Punto alto triple: hacer 3 hebras, insertar la aguja en el punto, sacar un lazo y pasar el hilo por 2 lazos, cuatro veces.", consume: 1, produce: 1, comb: true},
  {id: 109, clave: "salto", grupo: "Básicos", nombre: "Saltar un punto", t: "saltar", exp: "Saltar un punto de la fila anterior, sin trabajarlo.", consume: 1, produce: 0, comb: true, fmtN: function (n) { return "saltar " + n; }},
  {id: 110, clave: "aum_pb", grupo: "Aumentos y disminuciones", nombre: "2 pb en el mismo punto", t: "2 pb en 1", exp: "Aumento: trabajar 2 puntos bajos en el mismo punto.", consume: 1, produce: 2, comb: false},
  {id: 111, clave: "aum_pa", grupo: "Aumentos y disminuciones", nombre: "2 pa en el mismo punto", t: "2 pa en 1", exp: "Aumento: trabajar 2 puntos altos en el mismo punto.", consume: 1, produce: 2, comb: false},
  {id: 112, clave: "dis_pb", grupo: "Aumentos y disminuciones", nombre: "2 pb juntos", t: "2 pb j", exp: "Disminución: trabajar 2 puntos bajos sin cerrar el último paso de cada uno y cerrarlos juntos al final.", consume: 2, produce: 1, comb: false},
  {id: 113, clave: "dis_pa", grupo: "Aumentos y disminuciones", nombre: "2 pa juntos", t: "2 pa j", exp: "Disminución: trabajar 2 puntos altos sin cerrar el último paso de cada uno y cerrarlos juntos al final.", consume: 2, produce: 1, comb: false},
  {id: 114, clave: "abanico", grupo: "Aumentos y disminuciones", nombre: "Abanico (5 pa en el mismo punto)", t: "abanico", exp: "Abanico (concha): trabajar 5 puntos altos en el mismo punto.", consume: 1, produce: 5, comb: false},
  {id: 115, clave: "picot", grupo: "Otros", nombre: "Picot", t: "picot", exp: "Picot: hacer 3 cadenetas y 1 punto raso en la primera cadeneta, para formar un piquito.", consume: 0, produce: 0, comb: false}
];
DEF.forEach(p => { POR_ID[p.id] = Object.assign({rs: p.t, ws: p.t, abrev: p.t, tecnica: "crochet", dib: DIB[p.clave]}, p); });

export const ID_BASE = 104;
export const GRUPOS = ["Básicos", "Aumentos y disminuciones", "Otros"];
export const PALETA = DEF.map(p => ({clave: p.clave, nombre: p.nombre, grupo: p.grupo, ids: [p.id], id: p.id, cable: null, tecnica: "crochet"}))
  .concat([{clave: "nada", nombre: "Sin punto", grupo: "Básicos", ids: [2], id: 2, cable: null, tecnica: "crochet"}]);
export const POR_CLAVE_PALETA = {};
PALETA.forEach(p => { POR_CLAVE_PALETA[p.clave] = p; });

// ═══════════════════════ INSTRUCCIONES ESCRITAS ═══════════════════════
function tokenizar(cells) {
  const tokens = [];
  cells.forEach(id => {
    const p = POR_ID[id];
    if (!p || p.clave === "nada") return;
    tokens.push({k: p.clave, t: p.rs, comb: !!p.comb, fmtN: p.fmtN});
  });
  return tokens;
}
function fmtTokens(tokens) {
  const partes = [];
  let i = 0;
  while (i < tokens.length) {
    let j = i;
    while (j + 1 < tokens.length && tokens[j + 1].k === tokens[i].k) j++;
    const n = j - i + 1;
    const t = tokens[i];
    if (t.fmtN) partes.push(t.fmtN(n));
    else if (n === 1) partes.push(t.comb ? "1 " + t.t : t.t);
    else partes.push(t.comb ? n + " " + t.t : t.t + " x" + n);
    i = j + 1;
  }
  return partes.join(", ");
}
function textoFila(cells) {
  let mejor = fmtTokens(tokenizar(cells));
  const W = cells.length;
  for (let a = 0; a <= 4; a++) {
    for (let b = 0; b <= 4; b++) {
      if (a + b >= W) continue;
      const L = W - a - b;
      if (L < 4) continue;
      for (let per = 1; per <= L / 2; per++) {
        if (L % per !== 0) continue;
        let periodico = true;
        for (let i = 0; i < L; i++) {
          if (cells[a + i] !== cells[a + (i % per)]) { periodico = false; break; }
        }
        if (!periodico) continue;
        const u = tokenizar(cells.slice(a, a + per));
        if (u.length === 0) break;
        const iz = tokenizar(cells.slice(0, a));
        const de = tokenizar(cells.slice(W - b));
        const partes = [];
        if (iz.length) partes.push(fmtTokens(iz));
        partes.push("(" + fmtTokens(u) + ") x" + (L / per));
        if (de.length) partes.push(fmtTokens(de));
        const texto = partes.join(", ");
        if (texto.length < mejor.length) mejor = texto;
        break;
      }
    }
  }
  return mejor;
}

export function generar(grid, modo) {
  const H = grid.length;
  const filas = [];
  const avisos = [];
  let prev = null;
  for (let n = 1; n <= H; n++) {
    const celdas = grid[H - n];
    const derechaAIzquierda = modo === "redondo" || n % 2 === 1;
    const lectura = derechaAIzquierda ? celdas.slice().reverse() : celdas.slice();
    let consume = 0, produce = 0;
    celdas.forEach(id => { const p = POR_ID[id]; if (p) { consume += p.consume; produce += p.produce; } });
    if (n === 1) {
      filas.push({n: 0, etiqueta: "Base", texto: "Hacer una cadeneta base con el largo necesario para trabajar " + consume + " puntos, más la cadeneta de giro.", puntos: consume});
    }
    const etiqueta = (modo === "redondo" ? "Vuelta " : "Fila ") + n;
    filas.push({n: n, etiqueta: etiqueta, texto: textoFila(lectura) || "sin puntos", puntos: produce, consume: consume});
    if (prev !== null && consume !== prev) avisos.push(etiqueta + ": trabaja " + consume + " puntos, pero la fila anterior termina con " + prev + ".");
    prev = produce;
  }
  return {filas: filas, avisos: avisos};
}

export function leyendaDe(grid) {
  const usados = {};
  grid.forEach(f => f.forEach(id => { usados[id] = true; }));
  const out = [];
  PALETA.forEach(item => {
    if (!usados[item.id]) return;
    const p = POR_ID[item.id];
    out.push({ids: [item.id], abrev: p.abrev, nombre: p.nombre, exp: p.exp || ""});
  });
  return out;
}

// ═══════════════════════ PLANTILLAS ═══════════════════════
export const PLANTILLAS = [
  {id: "c_pb", tecnica: "crochet", nombre: "Punto bajo liso", modo: "plano", ancho: 12, alto: 4, base: "pb", unidad: 1},
  {id: "c_pa", tecnica: "crochet", nombre: "Punto alto liso", modo: "plano", ancho: 12, alto: 4, base: "pa", unidad: 1}
];
// Devuelve la grilla de arriba hacia abajo; la cadeneta de giro va donde se empieza a trabajar cada fila
export function construirPlantilla(pl, anchoDeseado) {
  const A = Math.max(4, Math.round(anchoDeseado));
  const filas = [];
  for (let n = 1; n <= pl.alto; n++) {
    const impar = n % 2 === 1;
    const cells = [];
    if (pl.base === "pb") {
      for (let i = 0; i < A; i++) cells.push(104);
      filas.push(impar ? cells.concat([102]) : [102].concat(cells));
    } else {
      for (let i = 0; i < A - 1; i++) cells.push(106);
      filas.push(impar ? cells.concat([101]) : [101].concat(cells));
    }
  }
  return filas.reverse();
}
