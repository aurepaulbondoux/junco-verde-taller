import { useState, useEffect, useRef, useMemo } from "react";
import { dbGet, dbSet } from "./supabase.js";
import ImportarImagen from "./ImportarImagen.jsx";
import { TabsModo } from "./Puntos.jsx";
import {
  CRUZ, MEDIA_D, MEDIA_I, NUDO, MAX_COLORES, celda, tipoDe, colorDe, codificar, decodificar,
  simbolo, geometria, dibujarBordado, contar, consumo
} from "./bordadosLib.js";

// ═══════════════════════ UTILIDADES ═══════════════════════
const T = {bg:"#faf7f2",bgCard:"#fff",ink:"#1e1c18",inkMid:"#5a5750",inkLt:"#9a9690",border:"#ddd8cf",borderLt:"#eae5dc",green:"#3d5a3e",greenLt:"#e8f0e8",danger:"#b03a2e",warn:"#916a00",warnLt:"#fef8e6",ok:"#2d6a4f",info:"#2c5f8a",infoLt:"#eaf2f8",violet:"#5b3f7a",violetLt:"#f2eef8"};
const num = v => Number(v) || 0;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const crearGrilla = (ancho, alto) => { const g = []; for (let y = 0; y < alto; y++) g.push(new Array(ancho).fill(0)); return g; };
const copiarGrilla = g => g.map(f => f.slice());
const slug = t => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-zA-Z0-9]+/g, "_").replace(/^_+|_+$/g, "");
const HILOS_BASE = [
  {nombre: "Negro", hex: "#1b1b1b"}, {nombre: "Blanco", hex: "#fafafa"}, {nombre: "Rojo", hex: "#c0392b"}, {nombre: "Verde", hex: "#3d7a4a"},
  {nombre: "Azul", hex: "#2c5f8a"}, {nombre: "Amarillo", hex: "#e3b81f"}, {nombre: "Rosa", hex: "#e48ab0"}, {nombre: "Marrón", hex: "#7b5a3c"}
];
const HERR = [
  {id: "cruz", icono: "✕", nombre: "Punto cruz", tecla: "X"},
  {id: "mediaD", icono: "╱", nombre: "Media cruz /", tecla: "M"},
  {id: "mediaI", icono: "╲", nombre: "Media cruz \\", tecla: "N"},
  {id: "nudo", icono: "●", nombre: "Nudo francés", tecla: "K"},
  {id: "linea", icono: "〰", nombre: "Punto atrás", tecla: "L"},
  {id: "tijera", icono: "✂", nombre: "Borrar línea", tecla: "T"},
  {id: "borrar", icono: "🧽", nombre: "Borrar", tecla: "E"},
  {id: "balde", icono: "🪣", nombre: "Rellenar", tecla: "G"},
  {id: "gotero", icono: "💧", nombre: "Gotero", tecla: "I"},
  {id: "seleccion", icono: "⬚", nombre: "Selección", tecla: "S"},
  {id: "vista", icono: "✋", nombre: "Mover vista", tecla: "H"}
];
const TIPO_HERR = {cruz: CRUZ, mediaD: MEDIA_D, mediaI: MEDIA_I, nudo: NUDO};
const espejarCelda = v => {
  const t = tipoDe(v);
  if (t === MEDIA_D) return celda(MEDIA_I, colorDe(v));
  if (t === MEDIA_I) return celda(MEDIA_D, colorDe(v));
  return v;
};
const textoPunto = (cu, cellMm) => {
  const partes = [];
  if (cu.cruz) partes.push(cu.cruz + " cruces");
  if (cu.media) partes.push(cu.media + " medias");
  if (cu.nudo) partes.push(cu.nudo + " nudos");
  if (cu.relleno) partes.push(cu.relleno + " de relleno");
  if (cu.margarita) partes.push(cu.margarita + " pétalos");
  if (cu.feston) partes.push(cu.feston + " de festón");
  if (cu.cadeneta) partes.push(cu.cadeneta + " de cadeneta");
  if (cu.atras > 0) partes.push("punto atrás " + (cu.atras * cellMm / 10).toFixed(0) + " cm");
  return partes.join(", ");
};

// ═══════════════════════ COMPONENTES CHICOS ═══════════════════════
function Boton({ children, onClick, activo, primario, disabled, small, title }) {
  let bg = "transparent", col = T.ink, bor = "1px solid " + T.border;
  if (activo) { bg = T.greenLt; col = T.green; bor = "1px solid " + T.green; }
  if (primario) { bg = T.green; col = "#fff"; bor = "none"; }
  return (
    <button onClick={onClick} disabled={disabled} title={title} style={{padding: small ? "4px 10px" : "7px 14px", borderRadius: 2, border: bor, background: bg, color: col, cursor: disabled ? "not-allowed" : "pointer", opacity: disabled ? 0.45 : 1, fontSize: small ? 11 : 12, fontWeight: 500, fontFamily: "inherit", whiteSpace: "nowrap"}}>{children}</button>
  );
}
function Tarjeta({ children, titulo, style }) {
  return (
    <div style={{background: T.bgCard, border: "1px solid " + T.border, borderRadius: 4, padding: "1rem 1.1rem", marginBottom: 12, ...(style || {})}}>
      {titulo ? <div style={{fontSize: 11, color: T.inkMid, letterSpacing: "0.08em", textTransform: "uppercase", marginBottom: 10, fontWeight: 500}}>{titulo}</div> : null}
      {children}
    </div>
  );
}
function Campo({ label, ...p }) {
  return (
    <div style={{marginBottom: 10}}>
      {label ? <label style={{fontSize: 11, color: T.inkMid, display: "block", marginBottom: 4}}>{label}</label> : null}
      <input style={{width: "100%", padding: "7px 10px", border: "1px solid " + T.border, borderRadius: 2, background: T.bgCard, color: T.ink, fontSize: 13, boxSizing: "border-box", fontFamily: "inherit"}} {...p}/>
    </div>
  );
}
function Sep() { return <span style={{width: 1, height: 22, background: T.border, display: "inline-block", margin: "0 4px"}}/>; }

function SimboloHilo({ i, size, hex }) {
  const ref = useRef(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const s = size || 22;
    c.width = s;
    c.height = s;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, s, s);
    simbolo(ctx, i, s / 2, s / 2, s * 0.3, "#1e1c18");
    ctx.strokeStyle = hex || "#b9b4a8";
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, s - 2, s - 2);
  }, [i, size, hex]);
  return <canvas ref={ref} style={{display: "block"}}/>;
}

function Miniatura({ b, hilos }) {
  const ref = useRef(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const grid = decodificar(b.celdas, b.ancho, b.alto);
    const hs = (b.colores || []).map(id => hilos.find(h => h.id === id) || {hex: "#888"});
    const asp = b.base === "tejido" && num(b.ptos10) > 0 && num(b.vueltas10) > 0 ? num(b.ptos10) / num(b.vueltas10) : 1;
    dibujarBordado(c, {grid: grid, lineas: b.lineas || [], hilos: hs}, {cell: clamp(Math.floor(110 / Math.max(b.ancho, b.alto)), 3, 12), aspecto: asp, vista: "color", numeros: false});
  }, [b, hilos]);
  return <canvas ref={ref} style={{maxWidth: "100%", maxHeight: 110, border: "1px solid " + T.border, borderRadius: 2, background: "#fff"}}/>;
}

// ═══════════════════════ HILOS ═══════════════════════
function PaletaHilos({ data, onGuardar, onVolver, estado, onModo }) {
  const [lista, setLista] = useState(data.hilos.map(h => ({...h})));
  const [sucio, setSucio] = useState(false);
  const cambiar = (id, k, v) => { setLista(lista.map(h => h.id === id ? {...h, [k]: v} : h)); setSucio(true); };
  const agregar = () => { setLista(lista.concat([{id: Date.now(), nombre: "Hilo nuevo", codigo: "", hex: "#888888"}])); setSucio(true); };
  const agregarBase = () => {
    const base = Date.now();
    const nuevos = HILOS_BASE.filter(b => !lista.some(h => h.nombre.toLowerCase() === b.nombre.toLowerCase())).map((b, i) => ({id: base + i, nombre: b.nombre, codigo: "", hex: b.hex}));
    setLista(lista.concat(nuevos));
    setSucio(true);
  };
  const quitar = h => {
    const usado = data.disenos.filter(d => (d.colores || []).includes(h.id)).length;
    if (usado > 0) { window.alert("\"" + h.nombre + "\" se usa en " + usado + " bordado(s). Sacalo de esos bordados antes de eliminarlo."); return; }
    if (!window.confirm("¿Eliminar el hilo \"" + h.nombre + "\"?")) return;
    setLista(lista.filter(x => x.id !== h.id));
    setSucio(true);
  };
  const volver = () => { if (sucio && !window.confirm("Hay cambios sin guardar. ¿Salir igual?")) return; onVolver(); };
  return (
    <div>
      <div style={{display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap", marginBottom: 16}}>
        <Boton onClick={volver}>← Volver</Boton>
        <div style={{flex: 1, fontSize: 18, fontWeight: 300}}>Hilos de bordado</div>
        {sucio ? <span style={{fontSize: 11, color: T.warn}}>● sin guardar</span> : null}
        <span style={{fontSize: 11, color: estado === "error" ? T.danger : T.inkLt}}>{estado === "saving" ? "☁ Guardando…" : (estado === "error" ? "⚠ Error al guardar" : "")}</span>
        <Boton primario onClick={() => { onGuardar(lista); setSucio(false); }} disabled={!sucio}>Guardar hilos</Boton>
      </div>
      <div style={{fontSize: 12, color: T.inkMid, marginBottom: 14, maxWidth: 640}}>
        Los hilos que usás para bordar. Poné el nombre, el código de la marca si lo tenés (por ejemplo, el número del color) y elegí el tono.
      </div>
      {lista.length === 0 ? <div style={{padding: "1.5rem", textAlign: "center", color: T.inkLt, fontSize: 13}}>Todavía no hay hilos.</div> : null}
      {lista.map(h => (
        <div key={h.id} style={{display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap", padding: "8px 10px", background: T.bgCard, border: "1px solid " + T.border, borderRadius: 4, marginBottom: 8}}>
          <input type="color" value={h.hex} onChange={e => cambiar(h.id, "hex", e.target.value)} style={{width: 44, height: 34, border: "1px solid " + T.border, borderRadius: 2, padding: 0, background: "none", cursor: "pointer"}}/>
          <input value={h.nombre} onChange={e => cambiar(h.id, "nombre", e.target.value)} placeholder="Nombre" style={{flex: 1, minWidth: 140, padding: "7px 10px", border: "1px solid " + T.border, borderRadius: 2, fontSize: 13, fontFamily: "inherit"}}/>
          <input value={h.codigo || ""} onChange={e => cambiar(h.id, "codigo", e.target.value)} placeholder="Código (opcional)" style={{width: 150, padding: "7px 10px", border: "1px solid " + T.border, borderRadius: 2, fontSize: 13, fontFamily: "inherit"}}/>
          <Boton small onClick={() => quitar(h)}>✕</Boton>
        </div>
      ))}
      <div style={{display: "flex", gap: 8, flexWrap: "wrap", marginTop: 12}}>
        <Boton onClick={agregar}>+ Agregar hilo</Boton>
        <Boton onClick={agregarBase}>+ Agregar hilos base</Boton>
      </div>
    </div>
  );
}

// ═══════════════════════ NUEVO BORDADO ═══════════════════════
function NuevoModal({ onCrear, onCerrar }) {
  const [nombre, setNombre] = useState("");
  const [base, setBase] = useState("aida");
  const [ancho, setAncho] = useState("40");
  const [alto, setAlto] = useState("40");
  const mob = window.innerWidth < 768;
  const presets = [[20, 20], [30, 30], [40, 40], [60, 40], [80, 60]];
  const crear = () => onCrear({nombre: nombre.trim(), base: base, ancho: clamp(Math.round(num(ancho)) || 40, 4, 200), alto: clamp(Math.round(num(alto)) || 40, 4, 200)});
  return (
    <div onClick={e => { if (e.target === e.currentTarget) onCerrar(); }} style={{position: "fixed", top: 0, left: 0, right: 0, bottom: 0, background: "rgba(30,28,24,0.5)", display: "flex", alignItems: mob ? "flex-end" : "center", justifyContent: "center", zIndex: 300}}>
      <div style={{background: T.bgCard, border: "1px solid " + T.border, borderRadius: mob ? "12px 12px 0 0" : 4, padding: "1.5rem", width: mob ? "100%" : 470, maxWidth: "100vw", fontFamily: "'Georgia',serif", color: T.ink}}>
        <div style={{display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14}}>
          <h3 style={{margin: 0, fontSize: 17, fontWeight: 400}}>Nuevo bordado</h3>
          <button onClick={onCerrar} style={{background: "none", border: "none", cursor: "pointer", fontSize: 22, color: T.inkLt}}>×</button>
        </div>
        <Campo label="Nombre" value={nombre} onChange={e => setNombre(e.target.value)} placeholder="Ej: Flores del cuello"/>
        <div style={{fontSize: 11, color: T.inkMid, marginBottom: 6}}>Dónde se borda</div>
        <div style={{display: "flex", gap: 6, marginBottom: 12, flexWrap: "wrap"}}>
          <Boton small activo={base === "aida"} onClick={() => setBase("aida")}>Sobre tela (aida)</Boton>
          <Boton small activo={base === "tejido"} onClick={() => setBase("tejido")}>Sobre una prenda tejida</Boton>
        </div>
        <div style={{fontSize: 11, color: T.inkMid, marginBottom: 6}}>Tamaño (puntos × filas)</div>
        <div style={{display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 10}}>
          {presets.map(p => <Boton key={p[0] + "x" + p[1]} small activo={num(ancho) === p[0] && num(alto) === p[1]} onClick={() => { setAncho(String(p[0])); setAlto(String(p[1])); }}>{p[0]}×{p[1]}</Boton>)}
        </div>
        <div style={{display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10}}>
          <Campo label="Puntos (ancho)" type="number" min="4" max="200" value={ancho} onChange={e => setAncho(e.target.value)}/>
          <Campo label="Filas (alto)" type="number" min="4" max="200" value={alto} onChange={e => setAlto(e.target.value)}/>
        </div>
        <div style={{display: "flex", gap: 8, justifyContent: "flex-end"}}>
          <Boton onClick={onCerrar}>Cancelar</Boton>
          <Boton primario onClick={crear}>Crear y abrir</Boton>
        </div>
      </div>
    </div>
  );
}

// ═══════════════════════ PDF ═══════════════════════
async function construirPDFBordado(d) {
  const mod = await import("jspdf");
  const JsPDF = mod.jsPDF || mod.default;
  const doc = new JsPDF({unit: "mm", format: "a4"});
  const W = 210, M = 14, PIE = 284, S = 6;
  const GRIS = [154, 150, 144];
  const GRIS2 = [90, 87, 80];
  let y = 0;
  const texto = (t, x, yy, tam, negrita, color, opciones) => {
    doc.setFont("helvetica", negrita ? "bold" : "normal");
    doc.setFontSize(tam);
    const c = color || [30, 28, 24];
    doc.setTextColor(c[0], c[1], c[2]);
    doc.text(String(t), x, yy, opciones || {});
  };
  const encabezado = titulo => {
    doc.setFillColor(61, 90, 62);
    doc.rect(0, 0, W, 18, "F");
    texto("JUNCO VERDE", M, 11.5, 15, true, [255, 255, 255]);
    texto(titulo, W - M, 11.5, 11, false, [255, 255, 255], {align: "right"});
    return 27;
  };
  const seccion = t => {
    y += 3;
    texto(t.toUpperCase(), M, y, 8.5, true, [61, 90, 62]);
    doc.setDrawColor(221, 216, 207);
    doc.line(M, y + 1.8, W - M, y + 1.8);
    y += 7;
  };
  const asegurar = (alto, titulo) => { if (y + alto > PIE - 6) { doc.addPage(); y = encabezado(titulo); } };
  const tit = "Bordado";
  const datos = {grid: d.grid, lineas: d.lineas, hilos: d.hilos};

  y = encabezado(tit);
  texto(d.nombre, M, y + 1, 17, true);
  y += 8;
  texto((d.base === "tejido" ? "Bordado sobre prenda tejida" : "Bordado sobre tela (aida de " + d.count + " puntos por pulgada)") + "  -  " + d.ancho + " puntos x " + d.alto + " filas", M, y, 10, false, GRIS2);
  y += 5;
  texto("Tamaño aproximado: " + d.cmAncho.toFixed(1) + " x " + d.cmAlto.toFixed(1) + " cm", M, y, 10);
  y += 5;
  texto("Hebras: " + d.cfg.hebras + " (punto atrás: " + d.cfg.hebrasAtras + ")", M, y, 10);
  y += 5;
  if (d.prenda) { texto("Prenda: " + d.prenda, M, y, 10); y += 5; }
  y += 2;

  // vista en color
  const cvc = document.createElement("canvas");
  dibujarBordado(cvc, datos, {cell: 10, aspecto: d.aspecto, vista: "color", numeros: false});
  const esc = Math.min(120 / cvc.width, 80 / cvc.height);
  texto("Así se ve el bordado terminado", M, y, 8, false, GRIS);
  y += 3;
  doc.addImage(cvc.toDataURL("image/png"), "PNG", M, y, cvc.width * esc, cvc.height * esc);
  y += cvc.height * esc + 4;
  if (d.notas) {
    const ln = doc.splitTextToSize("Notas: " + d.notas, W - 2 * M);
    asegurar(ln.length * 5 + 6, tit);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9.5);
    doc.setTextColor(30, 28, 24);
    doc.text(ln, M, y);
    y += ln.length * 5 + 2;
  }

  // gráfico con símbolos, de arriba hacia abajo y en una o más páginas
  doc.addPage();
  y = encabezado("Gráfico con símbolos");
  const nota = "Cada símbolo corresponde a un hilo (ver leyenda). Las líneas gruesas marcan cada 10 puntos. Un símbolo con una diagonal es una media cruz y un símbolo dentro de un círculo es un nudo francés. Las líneas negras son punto atrás.";
  const ln0 = doc.splitTextToSize(nota, W - 2 * M);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(GRIS2[0], GRIS2[1], GRIS2[2]);
  doc.text(ln0, M, y);
  y += ln0.length * 4 + 3;
  const cellMm = Math.min(6, (W - 2 * M - 8) / d.ancho);
  const cellPx = Math.max(5, Math.floor(cellMm * S));
  const chMm = Math.max(3, Math.round(cellPx * d.aspecto)) / S;
  let desde = 0;
  while (desde < d.alto) {
    let disp = PIE - 8 - y;
    let filas = Math.floor((disp - 4) / chMm);
    if (filas < 4) { doc.addPage(); y = encabezado("Gráfico con símbolos"); disp = PIE - 8 - y; filas = Math.floor((disp - 4) / chMm); }
    filas = Math.min(filas, d.alto - desde);
    const hasta = desde + filas;
    const cv = document.createElement("canvas");
    dibujarBordado(cv, datos, {cell: cellPx, aspecto: d.aspecto, vista: "simbolo", numeros: true, desde: desde, hasta: hasta});
    doc.addImage(cv.toDataURL("image/png"), "PNG", M, y, cv.width / S, cv.height / S);
    y += cv.height / S + 4;
    desde = hasta;
  }

  // leyenda y consumo de hilo
  asegurar(40, tit);
  seccion("Leyenda y cantidad de hilo");
  texto("Símbolo", M, y, 8, false, GRIS);
  texto("Hilo", M + 16, y, 8, false, GRIS);
  texto("Cruces", M + 92, y, 8, false, GRIS, {align: "right"});
  texto("Medias", M + 108, y, 8, false, GRIS, {align: "right"});
  texto("Nudos", M + 122, y, 8, false, GRIS, {align: "right"});
  texto("P. atrás cm", M + 142, y, 8, false, GRIS, {align: "right"});
  texto("Metros", M + 158, y, 8, false, GRIS, {align: "right"});
  texto("Madejas", W - M, y, 8, false, GRIS, {align: "right"});
  y += 3;
  d.hilos.forEach((h, i) => {
    const cu = d.cuentas[i];
    if (!cu || (cu.cruz + cu.media + cu.nudo + (cu.otros || 0) === 0 && cu.atras === 0)) return;
    asegurar(10, tit);
    const cs = 40;
    const sc = document.createElement("canvas");
    sc.width = cs;
    sc.height = cs;
    const sx = sc.getContext("2d");
    sx.fillStyle = "#fff";
    sx.fillRect(0, 0, cs, cs);
    simbolo(sx, i, cs / 2, cs / 2, cs * 0.3, "#1e1c18");
    sx.strokeStyle = h.hex;
    sx.lineWidth = 4;
    sx.strokeRect(2, 2, cs - 4, cs - 4);
    doc.addImage(sc.toDataURL("image/png"), "PNG", M, y + 0.5, 7, 7);
    const cons = consumo(cu, d.cellMm, d.cfg);
    texto(doc.splitTextToSize(h.nombre + (h.codigo ? " (" + h.codigo + ")" : ""), 70)[0], M + 16, y + 5, 9.5, true);
    texto(cu.cruz, M + 92, y + 5, 9.5, false, null, {align: "right"});
    texto(cu.media, M + 108, y + 5, 9.5, false, null, {align: "right"});
    texto(cu.nudo, M + 122, y + 5, 9.5, false, null, {align: "right"});
    texto((cu.atras * d.cellMm / 10).toFixed(0), M + 142, y + 5, 9.5, false, null, {align: "right"});
    texto(cons.metros.toFixed(1), M + 158, y + 5, 9.5, false, null, {align: "right"});
    texto(cons.madejas.toFixed(1), W - M, y + 5, 9.5, true, null, {align: "right"});
    y += 8.5;
  });
  y += 2;
  const pieNota = doc.splitTextToSize("Cantidades estimadas con un 20% de margen, para madejas de " + d.cfg.madeja + " m de " + d.cfg.hebrasMadeja + " hebras. Pueden variar según el hilo, la tela y la tensión de cada bordadora.", W - 2 * M);
  asegurar(pieNota.length * 4 + 4, tit);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(GRIS[0], GRIS[1], GRIS[2]);
  doc.text(pieNota, M, y + 3);

  const total = doc.getNumberOfPages();
  for (let i = 1; i <= total; i++) {
    doc.setPage(i);
    texto("Junco Verde", M, 291, 8, false, GRIS);
    texto("Página " + i + " de " + total, W - M, 291, 8, false, GRIS, {align: "right"});
  }
  return doc;
}

// ═══════════════════════ EDITOR ═══════════════════════
function Editor({ bordado, hilos, prendas, mob, estado, onGuardar, onVolver, onAgregarHilos }) {
  const [nombre, setNombre] = useState(bordado.nombre || "");
  const [etiquetas, setEtiquetas] = useState((bordado.etiquetas || []).join(", "));
  const [prenda, setPrenda] = useState(bordado.prenda || "");
  const [notas, setNotas] = useState(bordado.notas || "");
  const [base, setBase] = useState(bordado.base || "aida");
  const [count, setCount] = useState(String(bordado.count || 14));
  const [ptos10, setPtos10] = useState(bordado.ptos10 || "");
  const [vueltas10, setVueltas10] = useState(bordado.vueltas10 || "");
  const [hebras, setHebras] = useState(String(bordado.hebras || 2));
  const [hebrasAtras, setHebrasAtras] = useState(String(bordado.hebrasAtras || 1));
  const [madeja, setMadeja] = useState(String(bordado.madeja || 8));
  const [hebrasMadeja, setHebrasMadeja] = useState(String(bordado.hebrasMadeja || 6));
  const [colores, setColores] = useState(bordado.colores || []);
  const [dims, setDims] = useState({ancho: bordado.ancho, alto: bordado.alto});
  const [nuevoAncho, setNuevoAncho] = useState(String(bordado.ancho));
  const [nuevoAlto, setNuevoAlto] = useState(String(bordado.alto));
  const [herr, setHerr] = useState("cruz");
  const [activo, setActivo] = useState(1);
  const [vista, setVista] = useState("color");
  const [zoom, setZoom] = useState(mob ? 18 : 22);
  const [numeros, setNumeros] = useState(true);
  const [tick, setTick] = useState(0);
  const [sucio, setSucio] = useState(false);
  const [aviso, setAviso] = useState("");
  const [importando, setImportando] = useState(false);
  const [pdf, setPdf] = useState(null);
  const [generando, setGenerando] = useState(false);

  const gridRef = useRef(null);
  if (gridRef.current === null) gridRef.current = decodificar(bordado.celdas, bordado.ancho, bordado.alto);
  const lineasRef = useRef((bordado.lineas || []).map(s => s.slice()));
  const histRef = useRef({pasado: [], futuro: []});
  const canvasRef = useRef(null);
  const contRef = useRef(null);
  const coordRef = useRef(null);
  const trans = useRef(null);
  const kbRef = useRef(null);

  const W = dims.ancho;
  const H = dims.alto;
  const asp = base === "tejido" && num(ptos10) > 0 && num(vueltas10) > 0 ? num(ptos10) / num(vueltas10) : 1;
  const cellMm = base === "aida" ? 25.4 / (num(count) || 14) : (num(ptos10) > 0 ? 100 / num(ptos10) : 4.5);
  const cmAncho = W * cellMm / 10;
  const cmAlto = base === "aida" ? H * cellMm / 10 : (num(vueltas10) > 0 ? H * 100 / num(vueltas10) / 10 : H * cellMm / 10);
  const geo = geometria(numeros, zoom, asp);
  const cfg = {hebras: num(hebras) || 2, hebrasAtras: num(hebrasAtras) || 1, madeja: num(madeja) || 8, hebrasMadeja: num(hebrasMadeja) || 6};
  const hilosColor = colores.map(id => hilos.find(h => h.id === id) || {nombre: "(hilo eliminado)", hex: "#888888", codigo: ""});
  const bump = () => { setTick(t => t + 1); setSucio(true); setPdf(null); };
  const avisar = t => { setAviso(t); setTimeout(() => setAviso(""), 3500); };

  // ── dibujo ──
  const pintar = () => {
    const c = canvasRef.current;
    if (!c) return;
    const tr = trans.current;
    dibujarBordado(c, {grid: gridRef.current, lineas: lineasRef.current, hilos: hilosColor}, {
      cell: zoom, aspecto: asp, vista: vista, numeros: numeros,
      prevLinea: tr && tr.tipo === "linea" ? [tr.x0, tr.y0, tr.x1, tr.y1, activo] : null
    });
  };
  useEffect(() => { pintar(); }, [tick, zoom, dims, numeros, vista, colores, hilos, asp]);

  const cuentas = useMemo(() => contar(gridRef.current, lineasRef.current, colores.length, asp), [tick, colores.length, asp]);

  useEffect(() => {
    const cont = contRef.current;
    if (!cont) return;
    const fn = e => {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        setZoom(z => clamp(Math.round(z * (e.deltaY < 0 ? 1.12 : 0.89)), 8, 60));
      }
    };
    cont.addEventListener("wheel", fn, {passive: false});
    return () => cont.removeEventListener("wheel", fn);
  }, []);

  // ── historial ──
  const instantanea = () => ({g: copiarGrilla(gridRef.current), l: lineasRef.current.map(s => s.slice())});
  const historial = () => {
    const h = histRef.current;
    h.pasado.push(instantanea());
    if (h.pasado.length > 60) h.pasado.shift();
    h.futuro = [];
  };
  const restaurar = e => {
    gridRef.current = e.g;
    lineasRef.current = e.l;
    setDims({ancho: e.g.length ? e.g[0].length : 0, alto: e.g.length});
    bump();
  };
  const deshacer = () => { const h = histRef.current; if (!h.pasado.length) return; h.futuro.push(instantanea()); restaurar(h.pasado.pop()); };
  const rehacer = () => { const h = histRef.current; if (!h.futuro.length) return; h.pasado.push(instantanea()); restaurar(h.futuro.pop()); };

  // ── edición ──
  // ── puntos nuevos: relleno, margarita, festón y cadeneta ──
  const [dir, setDir] = useState(0);
  const T_RELLENO = 5, T_MARGARITA = 6, T_FESTON = 14, T_CADENETA = 18;
  const espejarCelda = v => {
    const t = tipoDe(v);
    if (t === MEDIA_D) return celda(MEDIA_I, colorDe(v));
    if (t === MEDIA_I) return celda(MEDIA_D, colorDe(v));
    if (t >= T_MARGARITA && t < T_MARGARITA + 8) return celda(T_MARGARITA + ((8 - (t - T_MARGARITA)) % 8), colorDe(v));
    if (t >= T_FESTON && t < T_FESTON + 4) { const d1 = t - T_FESTON; return celda(T_FESTON + (d1 % 2 === 1 ? 4 - d1 : d1), colorDe(v)); }
    return v;
  };
  const valorHerr = () => {
    if (herr === "borrar") return 0;
    if (herr === "relleno") return celda(T_RELLENO, activo);
    if (herr === "margarita") return celda(T_MARGARITA + (dir % 8), activo);
    if (herr === "feston") return celda(T_FESTON + (dir % 4), activo);
    if (herr === "cadeneta") return celda(T_CADENETA + (dir % 2), activo);
    return celda(TIPO_HERR[herr], activo);
  };
  const ponerCelda = (x, y, v) => { const g = gridRef.current; if (y >= 0 && x >= 0 && y < g.length && x < g[0].length) g[y][x] = v; };
  const rellenar = (x, y) => {
    const g = gridRef.current;
    const objetivo = g[y][x];
    const nuevo = celda(CRUZ, activo);
    if (objetivo === nuevo) return;
    const pila = [[x, y]];
    while (pila.length) {
      const p = pila.pop();
      const cx = p[0], cy = p[1];
      if (cy < 0 || cx < 0 || cy >= g.length || cx >= g[0].length) continue;
      if (g[cy][cx] !== objetivo) continue;
      g[cy][cx] = nuevo;
      pila.push([cx + 1, cy], [cx - 1, cy], [cx, cy + 1], [cx, cy - 1]);
    }
  };
  const distSeg = (px, py, s) => {
    const ax = s[0], ay = s[1] * asp, bx = s[2], by = s[3] * asp, qy = py * asp;
    const dx = bx - ax, dy = by - ay;
    const l2 = dx * dx + dy * dy;
    const t = l2 ? clamp(((px - ax) * dx + (qy - ay) * dy) / l2, 0, 1) : 0;
    return Math.hypot(px - (ax + t * dx), qy - (ay + t * dy));
  };

  const celdaEn = e => {
    const r = canvasRef.current.getBoundingClientRect();
    return [clamp(Math.floor((e.clientX - r.left - geo.mL) / geo.cw), 0, W - 1), clamp(Math.floor((e.clientY - r.top - geo.mT) / geo.ch), 0, H - 1)];
  };
  const verticeEn = e => {
    const r = canvasRef.current.getBoundingClientRect();
    return [clamp(Math.round((e.clientX - r.left - geo.mL) / geo.cw), 0, W), clamp(Math.round((e.clientY - r.top - geo.mT) / geo.ch), 0, H)];
  };
  const alBajar = e => {
    if (herr === "vista") return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    try { canvasRef.current.setPointerCapture(e.pointerId); } catch (err) { /* sin captura */ }
    const necesitaColor = herr !== "borrar" && herr !== "tijera" && herr !== "gotero";
    if (necesitaColor && colores.length === 0) { avisar("Primero agregá un hilo (panel de la derecha)."); return; }
    if (herr === "linea") {
      const v = verticeEn(e);
      trans.current = {tipo: "linea", x0: v[0], y0: v[1], x1: v[0], y1: v[1]};
      return;
    }
    if (herr === "tijera") {
      const r = canvasRef.current.getBoundingClientRect();
      const ux = (e.clientX - r.left - geo.mL) / geo.cw, uy = (e.clientY - r.top - geo.mT) / geo.ch;
      let mejor = -1, md = 0.5;
      lineasRef.current.forEach((s, i) => { const d = distSeg(ux, uy, s); if (d < md) { md = d; mejor = i; } });
      if (mejor >= 0) { historial(); lineasRef.current.splice(mejor, 1); bump(); } else avisar("Tocá cerca de una línea de punto atrás.");
      return;
    }
    const p = celdaEn(e);
    const x = p[0], y = p[1];
    if (herr === "gotero") {
      const v = gridRef.current[y][x];
      if (v) { setActivo(colorDe(v)); setHerr("cruz"); }
      return;
    }
    if (herr === "balde") { historial(); rellenar(x, y); bump(); return; }
    historial();
    trans.current = {tipo: "pintar", ultima: [x, y]};
    ponerCelda(x, y, valorHerr());
    pintar();
  };
  const alMover = e => {
    if (coordRef.current && canvasRef.current) {
      const p = celdaEn(e);
      coordRef.current.textContent = "Punto " + (p[0] + 1) + " · Fila " + (p[1] + 1);
    }
    const tr = trans.current;
    if (!tr) return;
    if (tr.tipo === "linea") {
      const v = verticeEn(e);
      tr.x1 = v[0];
      tr.y1 = v[1];
      pintar();
      return;
    }
    const p = celdaEn(e);
    if (p[0] === tr.ultima[0] && p[1] === tr.ultima[1]) return;
    // línea de casilleros entre el punto anterior y el actual
    let x0 = tr.ultima[0], y0 = tr.ultima[1];
    const dx = Math.abs(p[0] - x0), dy = Math.abs(p[1] - y0);
    const sx = x0 < p[0] ? 1 : -1, sy = y0 < p[1] ? 1 : -1;
    let err = dx - dy;
    const v = valorHerr();
    while (true) {
      ponerCelda(x0, y0, v);
      if (x0 === p[0] && y0 === p[1]) break;
      const e2 = 2 * err;
      if (e2 > -dy) { err -= dy; x0 += sx; }
      if (e2 < dx) { err += dx; y0 += sy; }
    }
    tr.ultima = [p[0], p[1]];
    pintar();
  };
  const alSoltar = () => {
    const tr = trans.current;
    trans.current = null;
    if (!tr) return;
    if (tr.tipo === "linea") {
      if (tr.x0 !== tr.x1 || tr.y0 !== tr.y1) { historial(); lineasRef.current.push([tr.x0, tr.y0, tr.x1, tr.y1, activo]); bump(); }
      else pintar();
      return;
    }
    bump();
  };

  // ── selección, copiar y pegar ──
  const [sel, setSel] = useState(null);
  const [portap, setPortap] = useState(null);
  const selDrag = useRef(null);
  const selAccRef = useRef(null);
  const lineasDentro = r => lineasRef.current.filter(s =>
    s[0] >= r.x0 && s[2] >= r.x0 && s[0] <= r.x1 + 1 && s[2] <= r.x1 + 1 &&
    s[1] >= r.y0 && s[3] >= r.y0 && s[1] <= r.y1 + 1 && s[3] <= r.y1 + 1);
  const copiar = () => {
    if (!sel) return;
    const celdas = [];
    for (let y = sel.y0; y <= sel.y1; y++) celdas.push(gridRef.current[y].slice(sel.x0, sel.x1 + 1));
    const ls = lineasDentro(sel).map(s => [s[0] - sel.x0, s[1] - sel.y0, s[2] - sel.x0, s[3] - sel.y0, s[4]]);
    setPortap({celdas: celdas, lineas: ls});
    avisar("Copiado: " + (sel.x1 - sel.x0 + 1) + "×" + (sel.y1 - sel.y0 + 1) + " casilleros.");
  };
  const borrarSel = () => {
    if (!sel) return;
    historial();
    for (let y = sel.y0; y <= sel.y1; y++) for (let x = sel.x0; x <= sel.x1; x++) gridRef.current[y][x] = 0;
    const fuera = lineasDentro(sel);
    lineasRef.current = lineasRef.current.filter(s => fuera.indexOf(s) < 0);
    bump();
  };
  const cortar = () => { if (!sel) return; copiar(); borrarSel(); };
  const pegar = () => {
    if (!portap) { avisar("No hay nada copiado."); return; }
    historial();
    const ox = sel ? sel.x0 : 0, oy = sel ? sel.y0 : 0;
    const g = gridRef.current;
    portap.celdas.forEach((fila, j) => fila.forEach((v, i) => {
      const x = ox + i, y = oy + j;
      if (v && y >= 0 && x >= 0 && y < g.length && x < g[0].length) g[y][x] = v;
    }));
    portap.lineas.forEach(s => {
      const n = [s[0] + ox, s[1] + oy, s[2] + ox, s[3] + oy, s[4]];
      if (n[0] <= W && n[2] <= W && n[1] <= H && n[3] <= H) lineasRef.current.push(n);
    });
    setSel({x0: ox, y0: oy, x1: Math.min(W - 1, ox + portap.celdas[0].length - 1), y1: Math.min(H - 1, oy + portap.celdas.length - 1)});
    setHerr("seleccion");
    bump();
  };
  const voltearSel = () => {
    if (!sel) return;
    historial();
    const g = gridRef.current;
    for (let y = sel.y0; y <= sel.y1; y++) {
      const fila = g[y].slice(sel.x0, sel.x1 + 1).reverse().map(espejarCelda);
      for (let i = 0; i < fila.length; i++) g[y][sel.x0 + i] = fila[i];
    }
    const dentroL = lineasDentro(sel);
    const suma = sel.x0 + sel.x1 + 1;
    lineasRef.current = lineasRef.current.map(s => (dentroL.indexOf(s) >= 0 ? [suma - s[0], s[1], suma - s[2], s[3], s[4]] : s));
    bump();
  };
  const selTodo = () => { setSel({x0: 0, y0: 0, x1: W - 1, y1: H - 1}); setHerr("seleccion"); };
  selAccRef.current = {copiar: copiar, cortar: cortar, pegar: pegar, borrarSel: borrarSel, selTodo: selTodo, haySel: !!sel};

  // arrastrar para seleccionar (se atiende antes que el lienzo y solo con la herramienta Selección)
  const selDown = e => {
    if (herr !== "seleccion") return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    e.stopPropagation();
    try { canvasRef.current.setPointerCapture(e.pointerId); } catch (err) { /* sin captura */ }
    const p = celdaEn(e);
    selDrag.current = {x0: p[0], y0: p[1]};
    setSel({x0: p[0], y0: p[1], x1: p[0], y1: p[1]});
  };
  const selMove = e => {
    if (herr !== "seleccion" || !selDrag.current) return;
    e.stopPropagation();
    const p = celdaEn(e);
    const d0 = selDrag.current;
    setSel({x0: Math.min(d0.x0, p[0]), y0: Math.min(d0.y0, p[1]), x1: Math.max(d0.x0, p[0]), y1: Math.max(d0.y0, p[1])});
  };
  const selUp = e => {
    if (herr !== "seleccion") return;
    e.stopPropagation();
    selDrag.current = null;
  };
  useEffect(() => {
    const fn = e => {
      const t = e.target;
      const tag = t && t.tagName ? t.tagName.toLowerCase() : "";
      if (tag === "input" || tag === "textarea" || tag === "select") return;
      const a = selAccRef.current;
      if (!a) return;
      const k = e.key;
      if (e.ctrlKey || e.metaKey) {
        const kl = k.toLowerCase();
        if (kl === "c") { e.preventDefault(); a.copiar(); }
        else if (kl === "x") { e.preventDefault(); a.cortar(); }
        else if (kl === "v") { e.preventDefault(); a.pegar(); }
        else if (kl === "a") { e.preventDefault(); a.selTodo(); }
        return;
      }
      if (k === "s" || k === "S") setHerr("seleccion");
      else if ((k === "Delete" || k === "Backspace") && a.haySel) { e.preventDefault(); a.borrarSel(); }
      else if (k === "Escape") setSel(null);
    };
    window.addEventListener("keydown", fn);
    return () => window.removeEventListener("keydown", fn);
  }, []);

  // ── acciones sobre todo el bordado ──
  const voltearH = () => {
    historial();
    gridRef.current = gridRef.current.map(f => f.slice().reverse().map(espejarCelda));
    lineasRef.current = lineasRef.current.map(s => [W - s[0], s[1], W - s[2], s[3], s[4]]);
    bump();
  };
  const voltearV = () => {
    historial();
    gridRef.current = gridRef.current.slice().reverse().map(f => f.map(espejarCelda));
    lineasRef.current = lineasRef.current.map(s => [s[0], H - s[1], s[2], H - s[3], s[4]]);
    bump();
  };
  const limpiar = () => {
    if (!window.confirm("¿Borrar todo el bordado?")) return;
    historial();
    gridRef.current = crearGrilla(W, H);
    lineasRef.current = [];
    bump();
  };
  const aplicarTamano = () => {
    const A = clamp(Math.round(num(nuevoAncho)) || 4, 4, 200);
    const Hh = clamp(Math.round(num(nuevoAlto)) || 4, 4, 200);
    historial();
    const vieja = gridRef.current;
    const g = crearGrilla(A, Hh);
    for (let y = 0; y < Math.min(Hh, vieja.length); y++) for (let x = 0; x < Math.min(A, vieja[0].length); x++) g[y][x] = vieja[y][x];
    gridRef.current = g;
    lineasRef.current = lineasRef.current.filter(s => s[0] <= A && s[2] <= A && s[1] <= Hh && s[3] <= Hh);
    setNuevoAncho(String(A));
    setNuevoAlto(String(Hh));
    setDims({ancho: A, alto: Hh});
    bump();
  };

  // ── colores (hilos) del bordado ──
  const agregarColor = () => {
    if (colores.length >= MAX_COLORES) { avisar("Máximo " + MAX_COLORES + " hilos por bordado."); return; }
    const libre = hilos.find(h => !colores.includes(h.id));
    if (!libre) { avisar("No quedan hilos libres. Agregá más en 🧵 Hilos."); return; }
    setColores(colores.concat([libre.id]));
    setSucio(true);
  };
  const cambiarColor = (i, id) => { setColores(colores.map((c, j) => j === i ? id : c)); setSucio(true); };
  const quitarColor = i => {
    histRef.current = {pasado: [], futuro: []};
    const n = i + 1;
    gridRef.current = gridRef.current.map(f => f.map(v => {
      if (!v) return 0;
      const c = colorDe(v);
      if (c === n) return 0;
      return c > n ? v - 1 : v;
    }));
    lineasRef.current = lineasRef.current.filter(s => s[4] !== n).map(s => (s[4] > n ? [s[0], s[1], s[2], s[3], s[4] - 1] : s));
    setColores(colores.filter((_, j) => j !== i));
    setActivo(Math.max(1, Math.min(activo, colores.length - 1)));
    bump();
  };

  // ── importar imagen ──
  const abrirImportar = () => {
    const hay = gridRef.current.some(f => f.some(v => v !== 0)) || lineasRef.current.length > 0;
    if (hay && !window.confirm("Importar una imagen reemplaza el bordado actual. ¿Continuar?")) return;
    setImportando(true);
  };
  const aplicarImportacion = r => {
    const sinFondo = window.confirm("¿Dejar sin bordar el color más usado (el fondo)?\n\nAceptar: el fondo queda sin bordar.\nCancelar: se borda toda la imagen.");
    histRef.current = {pasado: [], futuro: []};
    gridRef.current = r.grid.map(f => f.map(i => ((sinFondo && i === 0) ? 0 : celda(CRUZ, i + 1))));
    lineasRef.current = [];
    setColores(r.coloresIds.slice(0, MAX_COLORES));
    setActivo(1);
    setNuevoAncho(String(r.ancho));
    setNuevoAlto(String(r.alto));
    setDims({ancho: r.ancho, alto: r.alto});
    setImportando(false);
    bump();
    avisar("Imagen importada: " + r.ancho + "×" + r.alto + " puntos, " + r.coloresIds.length + " hilos.");
  };

  // ── atajos ──
  kbRef.current = e => {
    const t = e.target;
    const tag = t && t.tagName ? t.tagName.toLowerCase() : "";
    if (tag === "input" || tag === "textarea" || tag === "select" || importando) return;
    const k = e.key;
    if (e.ctrlKey || e.metaKey) {
      const kl = k.toLowerCase();
      if (kl === "z") { e.preventDefault(); if (e.shiftKey) rehacer(); else deshacer(); }
      else if (kl === "y") { e.preventDefault(); rehacer(); }
      return;
    }
    const mapa = {x: "cruz", m: "mediaD", n: "mediaI", k: "nudo", l: "linea", t: "tijera", e: "borrar", g: "balde", i: "gotero", h: "vista"};
    if (mapa[k.toLowerCase()]) { setHerr(mapa[k.toLowerCase()]); return; }
    if (k >= "1" && k <= "9") { const i = Number(k); if (i <= colores.length) setActivo(i); return; }
    if (k === "+" || k === "=") setZoom(z => clamp(z + 2, 8, 60));
    if (k === "-") setZoom(z => clamp(z - 2, 8, 60));
  };
  useEffect(() => {
    const down = e => { if (kbRef.current) kbRef.current(e); };
    window.addEventListener("keydown", down);
    return () => window.removeEventListener("keydown", down);
  }, []);

  // ── guardar y PDF ──
  const guardar = () => {
    onGuardar({
      id: bordado.id, nombre: nombre.trim() || "Bordado sin nombre", prenda: prenda,
      etiquetas: etiquetas.split(",").map(s => s.trim()).filter(Boolean),
      base: base, count: num(count) || 14, ptos10: ptos10, vueltas10: vueltas10,
      hebras: cfg.hebras, hebrasAtras: cfg.hebrasAtras, madeja: cfg.madeja, hebrasMadeja: cfg.hebrasMadeja,
      ancho: dims.ancho, alto: dims.alto, celdas: codificar(gridRef.current), lineas: lineasRef.current,
      colores: colores, notas: notas, actualizado: new Date().toISOString()
    });
    setSucio(false);
  };
  const volver = () => { if (sucio && !window.confirm("Hay cambios sin guardar. ¿Salir igual?")) return; onVolver(); };
  const copiarResumen = () => {
    let t = (nombre || "Bordado") + " - " + dims.ancho + " x " + dims.alto + " puntos (aprox. " + cmAncho.toFixed(1) + " x " + cmAlto.toFixed(1) + " cm)\n\nHilos:\n";
    hilosColor.forEach((h, i) => {
      const c = cuentas[i];
      if (!c) return;
      t += "- " + h.nombre + (h.codigo ? " (" + h.codigo + ")" : "") + ": " + textoPunto(c, cellMm) + " - " + consumo(c, cellMm, cfg).metros.toFixed(1) + " m\n";
    });
    if (navigator.clipboard) navigator.clipboard.writeText(t);
    avisar("Resumen copiado.");
  };
  const generarPdf = async () => {
    setGenerando(true);
    try {
      const doc = await construirPDFBordado({
        nombre: nombre || "Bordado", base: base, count: num(count) || 14, ancho: dims.ancho, alto: dims.alto, aspecto: asp, cellMm: cellMm,
        cmAncho: cmAncho, cmAlto: cmAlto, grid: gridRef.current, lineas: lineasRef.current, hilos: hilosColor, cuentas: cuentas, cfg: cfg,
        prenda: prenda, notas: notas
      });
      const blob = doc.output("blob");
      const nombreArchivo = "Bordado_" + slug(nombre || "bordado") + ".pdf";
      setPdf({blob: blob, file: new File([blob], nombreArchivo, {type: "application/pdf"}), nombre: nombreArchivo, kb: Math.round(blob.size / 1024)});
    } catch (e) {
      console.error("Error generando PDF:", e);
      avisar("No se pudo generar el PDF. Probá de nuevo.");
    }
    setGenerando(false);
  };
  const descargarPdf = () => {
    const url = URL.createObjectURL(pdf.blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = pdf.nombre;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  };
  const compartirPdf = async () => { try { await navigator.share({files: [pdf.file], title: nombre || "Bordado"}); } catch (e) { /* cancelado */ } };
  const puedeCompartir = !!(pdf && typeof navigator !== "undefined" && navigator.canShare && navigator.canShare({files: [pdf.file]}));
  const descargarPng = () => {
    const cv = document.createElement("canvas");
    dibujarBordado(cv, {grid: gridRef.current, lineas: lineasRef.current, hilos: hilosColor}, {cell: 24, aspecto: asp, vista: "color", numeros: true});
    const a = document.createElement("a");
    a.href = cv.toDataURL("image/png");
    a.download = "Bordado_" + slug(nombre || "bordado") + ".png";
    a.click();
  };

  const cursor = herr === "vista" ? "grab" : (herr === "gotero" ? "copy" : "crosshair");
  const nomHerr = (HERR.find(h => h.id === herr) || {}).nombre;

  return (
    <div>
      <div style={{display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap", marginBottom: 14}}>
        <Boton onClick={volver}>← Volver</Boton>
        <input value={nombre} onChange={e => { setNombre(e.target.value); setSucio(true); }} placeholder="Nombre del bordado" style={{flex: 1, minWidth: 160, padding: "8px 12px", border: "1px solid " + T.border, borderRadius: 2, fontSize: 15, fontFamily: "inherit"}}/>
        {sucio ? <span style={{fontSize: 11, color: T.warn}}>● sin guardar</span> : null}
        <span style={{fontSize: 11, color: estado === "error" ? T.danger : T.inkLt}}>{estado === "saving" ? "☁ Guardando…" : (estado === "error" ? "⚠ Error al guardar" : "")}</span>
        <Boton primario onClick={guardar}>Guardar bordado</Boton>
      </div>
      {aviso ? <div style={{background: T.infoLt, border: "1px solid " + T.info, borderRadius: 2, padding: "7px 12px", marginBottom: 10, fontSize: 12, color: T.info}}>{aviso}</div> : null}

      <div style={{display: "grid", gridTemplateColumns: mob ? "1fr" : "minmax(0,1fr) 380px", gap: 14, alignItems: "start"}}>
        <div>
          <Tarjeta style={{padding: "0.8rem"}}>
            <div style={{display: "flex", gap: 5, flexWrap: "wrap", marginBottom: 8}}>
              {HERR.map(h => (
                <button key={h.id} onClick={() => setHerr(h.id)} title={h.nombre + " (" + h.tecla + ")"} style={{padding: "6px 10px", borderRadius: 4, border: "1px solid " + (herr === h.id ? T.green : T.border), background: herr === h.id ? T.green : T.bgCard, color: herr === h.id ? "#fff" : T.ink, cursor: "pointer", fontSize: 12, fontFamily: "inherit", display: "inline-flex", alignItems: "center", gap: 5, whiteSpace: "nowrap"}}>
                  <span>{h.icono}</span>{mob ? null : <span>{h.nombre}</span>}
                </button>
              ))}
            </div>
            <div style={{display: "flex", gap: 6, flexWrap: "wrap", alignItems: "center", marginBottom: 8}}>
              <span style={{fontSize: 11, color: T.inkMid}}>Herramienta: <strong>{nomHerr}</strong></span>
              {colores.length > 0 ? <span style={{display: "inline-flex", alignItems: "center", gap: 6, fontSize: 11, color: T.inkMid}}>· Hilo <span style={{width: 18, height: 18, background: (hilosColor[activo - 1] || {}).hex, border: "1px solid rgba(0,0,0,0.3)", borderRadius: 3, display: "inline-block"}}/> <strong>{(hilosColor[activo - 1] || {}).nombre}</strong></span> : null}
              <Sep/>
              <span style={{fontSize: 11, color: T.inkMid}}>Vista</span>
              <Boton small activo={vista === "color"} onClick={() => setVista("color")}>Color</Boton>
              <Boton small activo={vista === "simbolo"} onClick={() => setVista("simbolo")}>Símbolos</Boton>
              <Boton small activo={vista === "ambos"} onClick={() => setVista("ambos")}>Ambos</Boton>
            </div>
            <div style={{display: "flex", gap: 5, flexWrap: "wrap", alignItems: "center", marginBottom: 8}}>
              <Boton small onClick={deshacer} title="Ctrl+Z">↶ Deshacer</Boton>
              <Boton small onClick={rehacer} title="Ctrl+Y">↷ Rehacer</Boton>
              <Sep/>
              <Boton small onClick={voltearH}>Voltear ↔</Boton>
              <Boton small onClick={voltearV}>Voltear ↕</Boton>
              <Boton small onClick={limpiar}>Limpiar</Boton>
              <Sep/>
              <Boton small onClick={abrirImportar}>🖼 Importar imagen</Boton>
              <Sep/>
              <Boton small onClick={() => setZoom(z => clamp(z - 3, 8, 60))}>−</Boton>
              <input type="range" min="8" max="60" value={zoom} onChange={e => setZoom(Number(e.target.value))} style={{width: 90}}/>
              <Boton small onClick={() => setZoom(z => clamp(z + 3, 8, 60))}>+</Boton>
              <Boton small activo={numeros} onClick={() => setNumeros(!numeros)} title="Numeración">123</Boton>
              <span ref={coordRef} style={{fontSize: 11, color: T.inkLt, marginLeft: "auto"}}></span>
            </div>
            <div style={{display: "flex", gap: 5, flexWrap: "wrap", alignItems: "center", marginBottom: 8}}>
              <span style={{fontSize: 11, color: T.inkMid}}>Más puntos:</span>
              {[["relleno", "▦ Relleno"], ["margarita", "✿ Margarita"], ["feston", "⊓ Festón"], ["cadeneta", "○ Cadeneta"]].map(t => (
                <Boton key={t[0]} small activo={herr === t[0]} onClick={() => setHerr(t[0])}>{t[1]}</Boton>
              ))}
              {(herr === "margarita" || herr === "feston" || herr === "cadeneta") ? (
                <span style={{display: "inline-flex", gap: 4, alignItems: "center", marginLeft: 6}}>
                  <span style={{fontSize: 11, color: T.inkMid}}>{herr === "cadeneta" ? "Sentido" : "Hacia"}</span>
                  {(herr === "margarita" ? ["↑", "↗", "→", "↘", "↓", "↙", "←", "↖"] : (herr === "feston" ? ["↑", "→", "↓", "←"] : ["↔", "↕"])).map((f, i) => (
                    <Boton key={i} small activo={dir % (herr === "margarita" ? 8 : (herr === "feston" ? 4 : 2)) === i} onClick={() => setDir(i)}>{f}</Boton>
                  ))}
                </span>
              ) : null}
            </div>
            {herr === "seleccion" ? (
              <div style={{display: "flex", gap: 5, flexWrap: "wrap", alignItems: "center", marginBottom: 8, padding: "6px 8px", background: T.bg, borderRadius: 4}}>
                <Boton small onClick={copiar} disabled={!sel}>Copiar</Boton>
                <Boton small onClick={cortar} disabled={!sel}>Cortar</Boton>
                <Boton small onClick={pegar} disabled={!portap}>Pegar</Boton>
                <Boton small onClick={borrarSel} disabled={!sel}>Borrar</Boton>
                <Boton small onClick={voltearSel} disabled={!sel}>Voltear ↔</Boton>
                <Boton small onClick={selTodo}>Todo</Boton>
                <span style={{fontSize: 10, color: T.inkLt}}>{sel ? (sel.x1 - sel.x0 + 1) + "×" + (sel.y1 - sel.y0 + 1) + " casilleros. Pegar lo coloca desde la esquina superior izquierda de la selección." : "Arrastrá sobre el bordado para seleccionar."}</span>
              </div>
            ) : null}
            <div ref={contRef} onPointerDownCapture={selDown} onPointerMoveCapture={selMove} onPointerUpCapture={selUp} onPointerCancelCapture={selUp} style={{overflow: "auto", maxHeight: mob ? "55vh" : "68vh", border: "1px solid " + T.border, background: "#f4f1ea", position: "relative"}}>
              {sel && herr === "seleccion" ? (
                <div style={{position: "absolute", left: geo.mL + sel.x0 * geo.cw, top: geo.mT + sel.y0 * geo.ch, width: (sel.x1 - sel.x0 + 1) * geo.cw, height: (sel.y1 - sel.y0 + 1) * geo.ch, border: "2px dashed #1e1c18", boxShadow: "0 0 0 1px #fff", boxSizing: "border-box", pointerEvents: "none", zIndex: 2}}/>
              ) : null}
              <canvas ref={canvasRef} onPointerDown={alBajar} onPointerMove={alMover} onPointerUp={alSoltar} onPointerCancel={alSoltar}
                style={{display: "block", cursor: cursor, touchAction: herr === "vista" ? "auto" : "none"}}/>
            </div>
            <div style={{fontSize: 10, color: T.inkLt, marginTop: 6, lineHeight: 1.5}}>
              Las líneas gruesas marcan cada 10 puntos. El punto atrás se dibuja arrastrando de una esquina de casillero a otra. Atajos: X cruz · M y N medias cruces · K nudo · L punto atrás · T borrar línea · E borrar · G rellenar · I gotero · H mover vista · 1-9 hilo · Ctrl+Z/Y · Ctrl+rueda para el zoom. En el celular usá ✋ para desplazarte.
            </div>
          </Tarjeta>
        </div>

        <div>
          <Tarjeta titulo="Hilos del bordado">
            {colores.length === 0 ? <div style={{fontSize: 12, color: T.warn, background: T.warnLt, padding: "8px 10px", borderRadius: 2, marginBottom: 8}}>Agregá un hilo para empezar a bordar.</div> : null}
            {hilosColor.map((h, i) => {
              const usados = colores.filter((_, j) => j !== i);
              const opciones = hilos.filter(x => !usados.includes(x.id));
              const cu = cuentas[i] || {cruz: 0, media: 0, nudo: 0, atras: 0};
              const total = cu.cruz + cu.media + cu.nudo;
              return (
                <div key={i} style={{display: "flex", alignItems: "center", gap: 8, padding: "5px 7px", border: activo === i + 1 ? "2px solid " + T.green : "1px solid " + T.border, background: activo === i + 1 ? T.greenLt : T.bgCard, borderRadius: 4, marginBottom: 6}}>
                  <div onClick={() => setActivo(i + 1)} title={"Usar este hilo (" + (i + 1) + ")"} style={{cursor: "pointer", flexShrink: 0}}><SimboloHilo i={i} size={26} hex={h.hex}/></div>
                  <select value={colores[i]} onChange={e => cambiarColor(i, Number(e.target.value))} style={{flex: 1, minWidth: 0, padding: "5px 6px", border: "1px solid " + T.border, borderRadius: 2, fontSize: 12, fontFamily: "inherit", background: T.bgCard}}>
                    {opciones.map(x => <option key={x.id} value={x.id}>{x.nombre}{x.codigo ? " (" + x.codigo + ")" : ""}</option>)}
                  </select>
                  <span style={{fontSize: 10, color: T.inkLt, whiteSpace: "nowrap"}}>{total} pts</span>
                  <button onClick={() => quitarColor(i)} style={{border: "none", background: "none", cursor: "pointer", color: T.danger, fontSize: 14}}>✕</button>
                </div>
              );
            })}
            <Boton small onClick={agregarColor}>+ Agregar hilo</Boton>
          </Tarjeta>

          <Tarjeta titulo="Base y tamaño">
            <div style={{display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 10}}>
              <Boton small activo={base === "aida"} onClick={() => { setBase("aida"); setSucio(true); }}>Sobre tela (aida)</Boton>
              <Boton small activo={base === "tejido"} onClick={() => { setBase("tejido"); setSucio(true); }}>Sobre prenda tejida</Boton>
            </div>
            {base === "aida" ? (
              <Campo label="Puntos por pulgada de la tela (ej: 14)" type="number" min="6" max="32" value={count} onChange={e => { setCount(e.target.value); setSucio(true); }}/>
            ) : (
              <div style={{display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8}}>
                <Campo label="Puntos en 10 cm" type="number" min="0" placeholder="ej: 22" value={ptos10} onChange={e => { setPtos10(e.target.value); setSucio(true); }}/>
                <Campo label="Vueltas en 10 cm" type="number" min="0" placeholder="ej: 28" value={vueltas10} onChange={e => { setVueltas10(e.target.value); setSucio(true); }}/>
              </div>
            )}
            <div style={{display: "grid", gridTemplateColumns: "1fr 1fr auto", gap: 8, alignItems: "end"}}>
              <Campo label="Puntos (ancho)" type="number" min="4" max="200" value={nuevoAncho} onChange={e => setNuevoAncho(e.target.value)}/>
              <Campo label="Filas (alto)" type="number" min="4" max="200" value={nuevoAlto} onChange={e => setNuevoAlto(e.target.value)}/>
              <div style={{marginBottom: 10}}><Boton small onClick={aplicarTamano}>Aplicar</Boton></div>
            </div>
            <div style={{fontSize: 11, color: T.inkMid}}>Tamaño aproximado: <strong>{cmAncho.toFixed(1)} × {cmAlto.toFixed(1)} cm</strong></div>
          </Tarjeta>

          <Tarjeta titulo="Cantidad de hilo">
            <div style={{display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8}}>
              <Campo label="Hebras (cruces)" type="number" min="1" value={hebras} onChange={e => { setHebras(e.target.value); setSucio(true); }}/>
              <Campo label="Hebras (punto atrás)" type="number" min="1" value={hebrasAtras} onChange={e => { setHebrasAtras(e.target.value); setSucio(true); }}/>
              <Campo label="Metros por madeja" type="number" min="1" value={madeja} onChange={e => { setMadeja(e.target.value); setSucio(true); }}/>
              <Campo label="Hebras de la madeja" type="number" min="1" value={hebrasMadeja} onChange={e => { setHebrasMadeja(e.target.value); setSucio(true); }}/>
            </div>
            <table style={{width: "100%", borderCollapse: "collapse", fontSize: 11}}>
              <thead>
                <tr>{["Hilo", "Metros", "Madejas"].map(t => <th key={t} style={{textAlign: "left", padding: "4px 3px", borderBottom: "1px solid " + T.border, fontSize: 10, color: T.inkLt, textTransform: "uppercase"}}>{t}</th>)}</tr>
              </thead>
              <tbody>
                {hilosColor.map((h, i) => {
                  const cu = cuentas[i];
                  if (!cu) return null;
                  const co = consumo(cu, cellMm, cfg);
                  return (
                    <tr key={i}>
                      <td style={{padding: "5px 3px", borderBottom: "1px solid " + T.borderLt}}>
                        <span style={{display: "inline-block", width: 10, height: 10, background: h.hex, border: "1px solid rgba(0,0,0,0.3)", borderRadius: 2, marginRight: 5, verticalAlign: "middle"}}/>{h.nombre}
                        <div style={{fontSize: 10, color: T.inkLt}}>{textoPunto(cu, cellMm) || "sin puntos"}</div>
                      </td>
                      <td style={{padding: "5px 3px", borderBottom: "1px solid " + T.borderLt}}>{co.metros.toFixed(1)}</td>
                      <td style={{padding: "5px 3px", borderBottom: "1px solid " + T.borderLt, fontWeight: 500}}>{co.madejas.toFixed(1)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <div style={{fontSize: 10, color: T.inkLt, margin: "8px 0", lineHeight: 1.5}}>Estimación con 20% de margen. Varía según el hilo, la tela y cada bordadora.</div>
            <Boton small onClick={copiarResumen}>Copiar resumen</Boton>
          </Tarjeta>

          <Tarjeta titulo="Datos">
            <Campo label="Etiquetas (separadas por coma)" value={etiquetas} onChange={e => { setEtiquetas(e.target.value); setSucio(true); }} placeholder="Ej: flores, cuello, kids"/>
            <div style={{marginBottom: 10}}>
              <label style={{fontSize: 11, color: T.inkMid, display: "block", marginBottom: 4}}>Prenda asociada (opcional)</label>
              <select value={prenda} onChange={e => { setPrenda(e.target.value); setSucio(true); }} style={{width: "100%", padding: "7px 10px", border: "1px solid " + T.border, borderRadius: 2, fontSize: 13, fontFamily: "inherit", background: T.bgCard}}>
                <option value="">— ninguna —</option>
                {prendas.map(n => <option key={n} value={n}>{n}</option>)}
              </select>
            </div>
            <Campo label="Notas" value={notas} onChange={e => { setNotas(e.target.value); setSucio(true); }} placeholder="Ej: bordar después de lavar la prenda"/>
          </Tarjeta>

          <Tarjeta titulo="Para la bordadora">
            <div style={{fontSize: 12, color: T.inkMid, marginBottom: 10, lineHeight: 1.5}}>PDF con el bordado terminado, el gráfico con símbolos, la leyenda y la cantidad de hilo.</div>
            <div style={{display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center"}}>
              <Boton primario onClick={generarPdf} disabled={generando}>{generando ? "Generando…" : (pdf ? "Volver a generar" : "Generar PDF")}</Boton>
              {pdf ? <Boton onClick={descargarPdf}>⬇ Descargar</Boton> : null}
              {puedeCompartir ? <Boton onClick={compartirPdf}>Compartir</Boton> : null}
              <Boton onClick={descargarPng}>⬇ Imagen</Boton>
            </div>
            {pdf ? <div style={{fontSize: 11, color: T.ok, marginTop: 8}}>✓ PDF listo: {pdf.nombre} ({pdf.kb} KB)</div> : null}
          </Tarjeta>
        </div>
      </div>

      {importando ? <ImportarImagen paleta={hilos} aspecto={asp} onAgregarPaleta={onAgregarHilos} onAplicar={aplicarImportacion} onCerrar={() => setImportando(false)}/> : null}
    </div>
  );
}

// ═══════════════════════ PANTALLA PRINCIPAL ═══════════════════════
export default function Bordados({ prendas, mob, onModo }) {
  const [data, setData] = useState(null);
  const [errorCarga, setErrorCarga] = useState(false);
  const [intento, setIntento] = useState(0);
  const [estado, setEstado] = useState("ok");
  const [vista, setVista] = useState("lista");
  const [editando, setEditando] = useState(null);
  const [busqueda, setBusqueda] = useState("");
  const [filtroTag, setFiltroTag] = useState("");
  const [nuevoAbierto, setNuevoAbierto] = useState(false);

  useEffect(() => {
    let vivo = true;
    setErrorCarga(false);
    dbGet("bordados").then(d => {
      if (!vivo) return;
      if (d === undefined) { setErrorCarga(true); return; }
      setData({hilos: (d && d.hilos) || [], disenos: (d && d.disenos) || []});
    });
    return () => { vivo = false; };
  }, [intento]);

  const todasTags = useMemo(() => {
    const s = {};
    (data ? data.disenos : []).forEach(b => { (b.etiquetas || []).forEach(t => { s[t] = true; }); });
    return Object.keys(s).sort();
  }, [data]);

  const guardarData = nuevo => {
    setData(nuevo);
    setEstado("saving");
    dbSet("bordados", nuevo).then(ok => setEstado(ok ? "ok" : "error"));
  };

  if (errorCarga) {
    return (
      <div>
        {onModo ? <div style={{marginBottom: 16}}><TabsModo modo="bordados" onModo={onModo}/></div> : null}
        <div style={{textAlign: "center", padding: "3rem 1rem"}}>
          <div style={{fontSize: 36, marginBottom: 10}}>⚠️</div>
          <div style={{fontSize: 16, color: T.danger, marginBottom: 8}}>No se pudieron cargar los bordados</div>
          <div style={{fontSize: 13, color: T.inkMid, maxWidth: 420, margin: "0 auto 16px"}}>Verificá que hayas creado la tabla <strong>bordados</strong> en Supabase (paso del SQL) y reintentá.</div>
          <Boton primario onClick={() => setIntento(intento + 1)}>Reintentar</Boton>
        </div>
      </div>
    );
  }
  if (data === null) return <div style={{padding: "3rem", textAlign: "center", color: T.inkLt, fontSize: 13}}>Cargando…</div>;

  const crear = r => {
    let hs = data.hilos;
    if (hs.length === 0) {
      const base = Date.now();
      hs = HILOS_BASE.map((h, i) => ({id: base + i, nombre: h.nombre, codigo: "", hex: h.hex}));
      guardarData({...data, hilos: hs});
    }
    setEditando({
      id: Date.now(), nombre: r.nombre, prenda: "", etiquetas: [], base: r.base, count: 14, ptos10: "", vueltas10: "",
      hebras: 2, hebrasAtras: 1, madeja: 8, hebrasMadeja: 6, ancho: r.ancho, alto: r.alto,
      celdas: codificar(crearGrilla(r.ancho, r.alto)), lineas: [], colores: hs.slice(0, 2).map(h => h.id), notas: ""
    });
    setNuevoAbierto(false);
    setVista("editor");
  };
  const guardarBordado = b => {
    const existe = data.disenos.some(x => x.id === b.id);
    guardarData({...data, disenos: existe ? data.disenos.map(x => x.id === b.id ? b : x) : data.disenos.concat([b])});
  };
  const agregarHilos = nuevos => guardarData({...data, hilos: data.hilos.concat(nuevos)});
  const duplicar = b => guardarData({...data, disenos: data.disenos.concat([{...b, id: Date.now(), nombre: b.nombre + " (copia)", actualizado: new Date().toISOString()}])});
  const eliminar = b => {
    if (!window.confirm("¿Eliminar el bordado \"" + b.nombre + "\"?")) return;
    guardarData({...data, disenos: data.disenos.filter(x => x.id !== b.id)});
  };

  if (vista === "hilos") {
    return <PaletaHilos data={data} estado={estado} onGuardar={lista => guardarData({...data, hilos: lista})} onVolver={() => setVista("lista")}/>;
  }
  if (vista === "editor" && editando) {
    return (
      <Editor key={editando.id} bordado={editando} hilos={data.hilos} prendas={prendas || []} mob={mob} estado={estado}
        onGuardar={guardarBordado} onAgregarHilos={agregarHilos} onVolver={() => { setVista("lista"); setEditando(null); }}/>
    );
  }

  const q = busqueda.trim().toLowerCase();
  const visibles = data.disenos
    .filter(b => (!filtroTag || (b.etiquetas || []).includes(filtroTag)) && (!q || [b.nombre, b.prenda, (b.etiquetas || []).join(" ")].join(" ").toLowerCase().includes(q)))
    .slice()
    .sort((a, b) => String(b.actualizado || "").localeCompare(String(a.actualizado || "")));

  return (
    <div>
      <div style={{display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20, paddingBottom: 10, borderBottom: "1px solid " + T.borderLt, gap: 10, flexWrap: "wrap"}}>
        <div style={{display: "flex", alignItems: "center", gap: 14, flexWrap: "wrap"}}>
          <h2 style={{margin: 0, fontSize: 13, fontWeight: 500, letterSpacing: "0.1em", textTransform: "uppercase", color: T.inkMid}}>Bordados</h2>
          {onModo ? <TabsModo modo="bordados" onModo={onModo}/> : null}
        </div>
        <div style={{display: "flex", gap: 8, alignItems: "center"}}>
          <span style={{fontSize: 11, color: estado === "error" ? T.danger : T.inkLt}}>{estado === "saving" ? "☁ Guardando…" : (estado === "error" ? "⚠ Error al guardar" : "")}</span>
          <Boton onClick={() => setVista("hilos")}>🧵 Hilos ({data.hilos.length})</Boton>
          <Boton primario onClick={() => setNuevoAbierto(true)}>+ Nuevo bordado</Boton>
        </div>
      </div>

      {data.disenos.length === 0 ? (
        <div style={{textAlign: "center", padding: "3rem 1.5rem", color: T.inkLt}}>
          <div style={{fontSize: 40, marginBottom: 12, opacity: 0.35}}>🪡</div>
          <div style={{fontSize: 15, fontWeight: 500, color: T.inkMid, marginBottom: 6}}>Todavía no hay bordados</div>
          <div style={{fontSize: 13, maxWidth: 400, margin: "0 auto 18px"}}>Diseñá bordados con punto cruz, medias cruces, nudos francés y punto atrás, y calculá cuánto hilo lleva cada color.</div>
          <Boton primario onClick={() => setNuevoAbierto(true)}>+ Crear el primer bordado</Boton>
        </div>
      ) : (
        <div style={{display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", marginBottom: 14}}>
          <input value={busqueda} onChange={e => setBusqueda(e.target.value)} placeholder={"Buscar entre " + data.disenos.length + " bordados…"} style={{flex: 1, minWidth: 180, maxWidth: 320, padding: "8px 12px", border: "1px solid " + T.border, borderRadius: 2, fontSize: 13, fontFamily: "inherit"}}/>
          {todasTags.length > 0 ? <Boton small activo={filtroTag === ""} onClick={() => setFiltroTag("")}>Todos</Boton> : null}
          {todasTags.map(t => <Boton key={t} small activo={filtroTag === t} onClick={() => setFiltroTag(filtroTag === t ? "" : t)}>{t}</Boton>)}
        </div>
      )}
      {data.disenos.length > 0 && visibles.length === 0 ? <div style={{padding: "2rem", textAlign: "center", fontSize: 13, color: T.inkLt}}>Sin resultados.</div> : null}

      <div style={{display: "grid", gridTemplateColumns: "repeat(auto-fill,minmax(220px,1fr))", gap: 12}}>
        {visibles.map(b => (
          <div key={b.id} style={{background: T.bgCard, border: "1px solid " + T.border, borderRadius: 4, padding: "1rem"}}>
            <div style={{height: 116, display: "flex", alignItems: "center", justifyContent: "center", background: T.bg, borderRadius: 2, marginBottom: 10}}>
              <Miniatura b={b} hilos={data.hilos}/>
            </div>
            <div style={{fontSize: 14, fontWeight: 500, marginBottom: 2}}>{b.nombre}</div>
            <div style={{fontSize: 11, color: T.inkMid, marginBottom: 6}}>
              {b.ancho}×{b.alto} · {b.base === "tejido" ? "sobre prenda tejida" : "sobre tela"} · {(b.colores || []).length} hilos{b.prenda ? " · " + b.prenda : ""}
            </div>
            {(b.etiquetas || []).length > 0 ? (
              <div style={{display: "flex", gap: 4, flexWrap: "wrap", marginBottom: 8}}>
                {b.etiquetas.map(t => <span key={t} onClick={() => setFiltroTag(t)} style={{fontSize: 10, padding: "1px 8px", borderRadius: 99, background: T.violetLt, color: T.violet, cursor: "pointer"}}>{t}</span>)}
              </div>
            ) : <div style={{height: 8}}/>}
            <div style={{display: "flex", gap: 6, flexWrap: "wrap"}}>
              <Boton small primario onClick={() => { setEditando(b); setVista("editor"); }}>Abrir</Boton>
              <Boton small onClick={() => duplicar(b)}>Duplicar</Boton>
              <Boton small onClick={() => eliminar(b)}>✕</Boton>
            </div>
          </div>
        ))}
      </div>

      {nuevoAbierto ? <NuevoModal onCrear={crear} onCerrar={() => setNuevoAbierto(false)}/> : null}
    </div>
  );
}
