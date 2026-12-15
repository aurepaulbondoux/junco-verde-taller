// Biblioteca de bordados: puntos sobre grilla (cruz, media cruz, nudo francés, relleno, margarita, festón, cadeneta),
// punto atrás, símbolos por hilo, dibujo del gráfico y estimación de hilo.

export const CRUZ = 1;
export const MEDIA_D = 2; // media cruz "/"
export const MEDIA_I = 3; // media cruz "\"
export const NUDO = 4;
export const RELLENO = 5; // casillero relleno (punto de relleno)
export const MARGARITA = 6; // 6 a 13: pétalo de margarita, en 8 direcciones (N, NE, E, SE, S, SO, O, NO)
export const FESTON = 14; // 14 a 17: festón, con los dientes hacia arriba, derecha, abajo o izquierda
export const CADENETA = 18; // 18 y 19: cadeneta horizontal o vertical
export const MAX_TIPO = 19;
export const MAX_COLORES = 24;

// Cada casillero guarda un número: tipo * 32 + número de color (1 a 31). 0 = vacío.
export const celda = (tipo, c) => tipo * 32 + c;
export const tipoDe = v => Math.floor(v / 32);
export const colorDe = v => v % 32;

export const codificar = g => g.map(f => f.map(v => v.toString(36).padStart(2, "0")).join(""));
export const decodificar = (filas, ancho, alto) => {
  const g = [];
  for (let y = 0; y < alto; y++) {
    const fila = (filas && filas[y]) || "";
    const r = [];
    for (let x = 0; x < ancho; x++) {
      const v = parseInt(fila.substr(x * 2, 2), 36);
      const ok = !isNaN(v) && v >= 0 && tipoDe(v) <= MAX_TIPO && (v === 0 || colorDe(v) > 0);
      r.push(ok ? v : 0);
    }
    g.push(r);
  }
  return g;
};

// Punto espejado horizontalmente (para voltear)
export function espejarH(v) {
  const t = tipoDe(v);
  if (t === MEDIA_D) return celda(MEDIA_I, colorDe(v));
  if (t === MEDIA_I) return celda(MEDIA_D, colorDe(v));
  if (t >= MARGARITA && t < MARGARITA + 8) return celda(MARGARITA + ((8 - (t - MARGARITA)) % 8), colorDe(v));
  if (t >= FESTON && t < FESTON + 4) { const d = t - FESTON; return celda(FESTON + (d % 2 === 1 ? 4 - d : d), colorDe(v)); }
  return v;
}

// ═══════════════════════ SÍMBOLOS ═══════════════════════
const LETRAS = ["A", "B", "C", "D", "E", "F", "H", "K", "M", "N", "R", "S"];
export function simbolo(ctx, i, cx, cy, r, color) {
  const k = i % 24;
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(1.2, r * 0.3);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  if (k === 0) { ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill(); }
  else if (k === 1) { ctx.fillRect(cx - r, cy - r, r * 2, r * 2); }
  else if (k === 2) { ctx.moveTo(cx, cy - r); ctx.lineTo(cx + r, cy + r * 0.8); ctx.lineTo(cx - r, cy + r * 0.8); ctx.closePath(); ctx.fill(); }
  else if (k === 3) { ctx.moveTo(cx, cy - r); ctx.lineTo(cx + r, cy); ctx.lineTo(cx, cy + r); ctx.lineTo(cx - r, cy); ctx.closePath(); ctx.fill(); }
  else if (k === 4) { ctx.moveTo(cx - r, cy); ctx.lineTo(cx + r, cy); ctx.moveTo(cx, cy - r); ctx.lineTo(cx, cy + r); ctx.stroke(); }
  else if (k === 5) { ctx.moveTo(cx - r, cy - r); ctx.lineTo(cx + r, cy + r); ctx.moveTo(cx + r, cy - r); ctx.lineTo(cx - r, cy + r); ctx.stroke(); }
  else if (k === 6) { ctx.arc(cx, cy, r * 0.85, 0, Math.PI * 2); ctx.stroke(); }
  else if (k === 7) { ctx.strokeRect(cx - r * 0.85, cy - r * 0.85, r * 1.7, r * 1.7); }
  else if (k === 8) { ctx.moveTo(cx, cy - r); ctx.lineTo(cx + r, cy + r * 0.8); ctx.lineTo(cx - r, cy + r * 0.8); ctx.closePath(); ctx.stroke(); }
  else if (k === 9) { ctx.moveTo(cx, cy - r); ctx.lineTo(cx + r, cy); ctx.lineTo(cx, cy + r); ctx.lineTo(cx - r, cy); ctx.closePath(); ctx.stroke(); }
  else if (k === 10) { ctx.moveTo(cx - r, cy - r * 0.8); ctx.lineTo(cx + r, cy - r * 0.8); ctx.lineTo(cx, cy + r); ctx.closePath(); ctx.fill(); }
  else if (k === 11) { ctx.moveTo(cx - r, cy); ctx.lineTo(cx + r, cy); ctx.stroke(); }
  else {
    ctx.font = "bold " + Math.round(r * 2.3) + "px Helvetica, Arial, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(LETRAS[k - 12], cx, cy + r * 0.08);
  }
}

// ═══════════════════════ DIBUJO ═══════════════════════
function tinte(hex, a) {
  let h = (hex || "#888888").replace("#", "");
  if (h.length === 3) h = h.split("").map(c => c + c).join("");
  const n = parseInt(h, 16);
  return "rgba(" + ((n >> 16) & 255) + "," + ((n >> 8) & 255) + "," + (n & 255) + "," + a + ")";
}
function linea(ctx, x1, y1, x2, y2) { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); }

// Dibuja trazos con un borde oscuro suave debajo (para que se vean los hilos claros)
function pintarTrazos(ctx, trazos, color, lw, soloTinta) {
  if (soloTinta) {
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(1, lw * 0.7);
    trazos.forEach(t => { linea(ctx, t[0], t[1], t[2], t[3]); });
    return;
  }
  ctx.strokeStyle = "rgba(0,0,0,0.28)";
  ctx.lineWidth = lw + 1.6;
  trazos.forEach(t => { linea(ctx, t[0], t[1], t[2], t[3]); });
  ctx.strokeStyle = color;
  ctx.lineWidth = lw;
  trazos.forEach(t => { linea(ctx, t[0], t[1], t[2], t[3]); });
}

// Relleno, margarita, festón y cadeneta. Con soloTinta = true se dibuja el contorno en color oscuro (vista de símbolos).
function trazoNuevo(ctx, tipo, x, y, w, h, color, soloTinta) {
  const s = Math.min(w, h);
  const lw = Math.max(1.6, s * 0.16);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  if (tipo === RELLENO) {
    if (!soloTinta) {
      ctx.fillStyle = color;
      ctx.fillRect(x + 0.5, y + 0.5, w - 1, h - 1);
      ctx.strokeStyle = "rgba(0,0,0,0.25)";
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
    }
    ctx.strokeStyle = soloTinta ? "rgba(0,0,0,0.55)" : "rgba(255,255,255,0.4)";
    ctx.lineWidth = Math.max(1, s * 0.06);
    for (let i = 1; i <= 3; i++) { const f = i / 4; linea(ctx, x + w * f, y + 1, x + 1, y + h * f); }
    return;
  }
  if (tipo >= MARGARITA && tipo < MARGARITA + 8) {
    const ang = ((tipo - MARGARITA) * 45 - 90) * Math.PI / 180;
    ctx.save();
    ctx.translate(x + w / 2, y + h / 2);
    ctx.rotate(ang);
    ctx.beginPath();
    ctx.ellipse(s * 0.2, 0, s * 0.3, s * 0.15, 0, 0, Math.PI * 2);
    if (!soloTinta) { ctx.fillStyle = color; ctx.fill(); }
    ctx.strokeStyle = soloTinta ? color : "rgba(0,0,0,0.4)";
    ctx.lineWidth = Math.max(1, s * 0.07);
    ctx.stroke();
    ctx.strokeStyle = soloTinta ? color : "rgba(0,0,0,0.5)";
    linea(ctx, s * 0.5, 0, s * 0.62, 0);
    ctx.restore();
    return;
  }
  if (tipo >= FESTON && tipo < FESTON + 4) {
    const d = tipo - FESTON;
    let trazos;
    if (d === 0) trazos = [[x + w * 0.12, y + h * 0.85, x + w * 0.88, y + h * 0.85], [x + w * 0.5, y + h * 0.85, x + w * 0.5, y + h * 0.18]];
    else if (d === 1) trazos = [[x + w * 0.15, y + h * 0.12, x + w * 0.15, y + h * 0.88], [x + w * 0.15, y + h * 0.5, x + w * 0.82, y + h * 0.5]];
    else if (d === 2) trazos = [[x + w * 0.12, y + h * 0.15, x + w * 0.88, y + h * 0.15], [x + w * 0.5, y + h * 0.15, x + w * 0.5, y + h * 0.82]];
    else trazos = [[x + w * 0.85, y + h * 0.12, x + w * 0.85, y + h * 0.88], [x + w * 0.85, y + h * 0.5, x + w * 0.18, y + h * 0.5]];
    pintarTrazos(ctx, trazos, color, lw, soloTinta);
    return;
  }
  // cadeneta
  const horizontal = tipo === CADENETA;
  const rx = horizontal ? w * 0.42 : w * 0.2;
  const ry = horizontal ? h * 0.2 : h * 0.42;
  if (!soloTinta) {
    ctx.strokeStyle = "rgba(0,0,0,0.28)";
    ctx.lineWidth = lw + 1.6;
    ctx.beginPath();
    ctx.ellipse(x + w / 2, y + h / 2, rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.strokeStyle = color;
  ctx.lineWidth = soloTinta ? Math.max(1, lw * 0.7) : lw;
  ctx.beginPath();
  ctx.ellipse(x + w / 2, y + h / 2, rx, ry, 0, 0, Math.PI * 2);
  ctx.stroke();
}

function trazoPunto(ctx, tipo, x, y, w, h, color) {
  if (tipo >= RELLENO) { trazoNuevo(ctx, tipo, x, y, w, h, color, false); return; }
  const lw = Math.max(1.6, Math.min(w, h) * 0.2);
  ctx.lineCap = "round";
  const tramos = [];
  if (tipo === CRUZ || tipo === MEDIA_D) tramos.push([x + w * 0.2, y + h * 0.8, x + w * 0.8, y + h * 0.2]);
  if (tipo === CRUZ || tipo === MEDIA_I) tramos.push([x + w * 0.2, y + h * 0.2, x + w * 0.8, y + h * 0.8]);
  if (tipo === NUDO) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x + w / 2, y + h / 2, Math.min(w, h) * 0.24, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(0,0,0,0.4)";
    ctx.lineWidth = 1;
    ctx.stroke();
    return;
  }
  ctx.strokeStyle = "rgba(0,0,0,0.28)";
  ctx.lineWidth = lw + 1.6;
  tramos.forEach(t => { linea(ctx, t[0], t[1], t[2], t[3]); });
  ctx.strokeStyle = color;
  ctx.lineWidth = lw;
  tramos.forEach(t => { linea(ctx, t[0], t[1], t[2], t[3]); });
}

export function geometria(numeros, cell, aspecto) {
  return {mL: numeros ? 30 : 0, mT: numeros ? 18 : 0, cw: cell, ch: Math.max(3, Math.round(cell * (aspecto || 1)))};
}

// d: { grid, lineas: [[x1,y1,x2,y2,c]], hilos: [{hex}] }
// o: { cell, aspecto, vista: "color"|"simbolo"|"ambos", numeros, desde, hasta, prevLinea }
export function dibujarBordado(canvas, d, o) {
  const g = d.grid;
  const H = g.length;
  const W = H ? g[0].length : 0;
  const geo = geometria(o.numeros, o.cell, o.aspecto);
  const cw = geo.cw, ch = geo.ch, mL = geo.mL, mT = geo.mT;
  const d0 = o.desde || 0;
  const d1 = o.hasta === undefined ? H : o.hasta;
  const vista = o.vista || "color";
  canvas.width = mL + W * cw + 2;
  canvas.height = mT + (d1 - d0) * ch + 2;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const hex = i => (d.hilos[i] && d.hilos[i].hex) || "#888888";

  // cuadrícula
  ctx.lineWidth = 1;
  for (let x = 0; x <= W; x++) {
    ctx.strokeStyle = x % 10 === 0 ? "#7d786c" : "#d6d1c6";
    ctx.beginPath();
    ctx.moveTo(mL + x * cw + 0.5, mT);
    ctx.lineTo(mL + x * cw + 0.5, mT + (d1 - d0) * ch);
    ctx.stroke();
  }
  for (let y = d0; y <= d1; y++) {
    ctx.strokeStyle = y % 10 === 0 ? "#7d786c" : "#d6d1c6";
    ctx.beginPath();
    ctx.moveTo(mL, mT + (y - d0) * ch + 0.5);
    ctx.lineTo(mL + W * cw, mT + (y - d0) * ch + 0.5);
    ctx.stroke();
  }

  // puntos
  for (let y = d0; y < d1; y++) {
    for (let x = 0; x < W; x++) {
      const v = g[y][x];
      if (!v) continue;
      const tipo = tipoDe(v), c = colorDe(v);
      const px = mL + x * cw, py = mT + (y - d0) * ch;
      const col = hex(c - 1);
      if (vista === "color") { trazoPunto(ctx, tipo, px, py, cw, ch, col); continue; }
      if (vista === "ambos") { ctx.fillStyle = tinte(col, 0.3); ctx.fillRect(px + 1, py + 1, cw - 1, ch - 1); }
      if (tipo >= RELLENO) {
        trazoNuevo(ctx, tipo, px, py, cw, ch, "#1e1c18", true);
        simbolo(ctx, c - 1, px + cw * 0.26, py + ch * 0.26, Math.min(cw, ch) * 0.17, "#1e1c18");
        continue;
      }
      const r = Math.min(cw, ch) * (tipo === CRUZ ? 0.3 : 0.24);
      simbolo(ctx, c - 1, px + cw / 2, py + ch / 2, r, "#1e1c18");
      if (tipo === MEDIA_D) { ctx.strokeStyle = "#1e1c18"; ctx.lineWidth = 1; linea(ctx, px + cw * 0.12, py + ch * 0.88, px + cw * 0.88, py + ch * 0.12); }
      if (tipo === MEDIA_I) { ctx.strokeStyle = "#1e1c18"; ctx.lineWidth = 1; linea(ctx, px + cw * 0.12, py + ch * 0.12, px + cw * 0.88, py + ch * 0.88); }
      if (tipo === NUDO) { ctx.strokeStyle = "#1e1c18"; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(px + cw / 2, py + ch / 2, Math.min(cw, ch) * 0.42, 0, Math.PI * 2); ctx.stroke(); }
    }
  }

  // punto atrás
  const lw = Math.max(1.6, Math.min(cw, ch) * 0.14);
  ctx.lineCap = "round";
  (d.lineas || []).forEach(s => {
    const col = vista === "simbolo" ? "#1e1c18" : hex(s[4] - 1);
    const x1 = mL + s[0] * cw, y1 = mT + (s[1] - d0) * ch, x2 = mL + s[2] * cw, y2 = mT + (s[3] - d0) * ch;
    if (vista !== "simbolo") { ctx.strokeStyle = "rgba(0,0,0,0.28)"; ctx.lineWidth = lw + 1.4; linea(ctx, x1, y1, x2, y2); }
    ctx.strokeStyle = col;
    ctx.lineWidth = lw;
    linea(ctx, x1, y1, x2, y2);
  });
  if (o.prevLinea) {
    const s = o.prevLinea;
    ctx.globalAlpha = 0.6;
    ctx.strokeStyle = hex(s[4] - 1);
    ctx.lineWidth = lw;
    linea(ctx, mL + s[0] * cw, mT + (s[1] - d0) * ch, mL + s[2] * cw, mT + (s[3] - d0) * ch);
    ctx.globalAlpha = 1;
  }

  // numeración
  if (o.numeros) {
    ctx.fillStyle = "#444";
    ctx.font = Math.max(8, Math.min(11, Math.floor(Math.min(cw, ch) * 0.5))) + "px Helvetica, Arial, sans-serif";
    ctx.textBaseline = "middle";
    ctx.textAlign = "center";
    for (let x = 0; x < W; x++) {
      const n = x + 1;
      if (n === 1 || n % 10 === 0 || cw >= 24) ctx.fillText(String(n), mL + x * cw + cw / 2, mT / 2);
    }
    ctx.textAlign = "right";
    for (let y = d0; y < d1; y++) {
      const n = y + 1;
      if (n === 1 || n % 10 === 0 || ch >= 16) ctx.fillText(String(n), mL - 4, mT + (y - d0) * ch + ch / 2);
    }
  }
}

// ═══════════════════════ CONTEO Y ESTIMACIÓN DE HILO ═══════════════════════
// Devuelve, para cada color, cuántos puntos hay y cuánto punto atrás (en unidades de ancho de casillero).
// "otros" suma el relleno, las margaritas, los festones y las cadenetas.
export function contar(grid, lineas, nColores, aspecto) {
  const res = [];
  for (let i = 0; i < nColores; i++) res.push({cruz: 0, media: 0, nudo: 0, atras: 0, relleno: 0, margarita: 0, feston: 0, cadeneta: 0, otros: 0});
  grid.forEach(f => f.forEach(v => {
    if (!v) return;
    const r = res[colorDe(v) - 1];
    if (!r) return;
    const t = tipoDe(v);
    if (t === CRUZ) r.cruz++;
    else if (t === NUDO) r.nudo++;
    else if (t === MEDIA_D || t === MEDIA_I) r.media++;
    else if (t === RELLENO) { r.relleno++; r.otros++; }
    else if (t >= MARGARITA && t < FESTON) { r.margarita++; r.otros++; }
    else if (t >= FESTON && t < CADENETA) { r.feston++; r.otros++; }
    else if (t >= CADENETA) { r.cadeneta++; r.otros++; }
  }));
  (lineas || []).forEach(s => {
    const r = res[s[4] - 1];
    if (!r) return;
    const dx = s[2] - s[0], dy = (s[3] - s[1]) * (aspecto || 1);
    r.atras += Math.sqrt(dx * dx + dy * dy);
  });
  return res;
}

// cfg: { hebras, hebrasAtras, madeja (metros), hebrasMadeja }
export function consumo(c, cellMm, cfg) {
  const mm = (c.cruz * 5.5 + c.media * 2.8 + c.nudo * 7 + (c.relleno || 0) * 6 + (c.margarita || 0) * 3.6 + (c.feston || 0) * 3.4 + (c.cadeneta || 0) * 3.2) * cellMm;
  const mmAtras = c.atras * 2.2 * cellMm;
  const heb = Math.max(1, Number(cfg.hebras) || 2);
  const hebA = Math.max(1, Number(cfg.hebrasAtras) || 1);
  const mad = Math.max(1, Number(cfg.madeja) || 8);
  const hm = Math.max(1, Number(cfg.hebrasMadeja) || 6);
  const metros = (mm + mmAtras) / 1000;
  const madejas = ((mm / 1000) / (mad * hm / heb) + (mmAtras / 1000) / (mad * hm / hebA)) * 1.2;
  return {metros: metros, madejas: madejas};
}
