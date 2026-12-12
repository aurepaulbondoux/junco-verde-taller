import { useState, useEffect, useRef } from "react";
import { dbGet } from "./supabase.js";
import { decodificar, dibujarBordado, simbolo, contar, consumo } from "./bordadosLib.js";

const T = {bg:"#faf7f2",bgCard:"#fff",ink:"#1e1c18",inkMid:"#5a5750",inkLt:"#9a9690",border:"#ddd8cf",borderLt:"#eae5dc",danger:"#b03a2e",warn:"#916a00",warnLt:"#fef8e6",tierra:"#8b6f47"};
const UBICACIONES = ["Canesú", "Pecho", "Frente", "Espalda", "Mangas", "Puños", "Ruedo", "Cuello", "Bolsillo"];
const num = v => Number(v) || 0;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// Tamaño real aproximado y proporción de cada casillero
function medidas(b) {
  const pp = num(b.ptos10), vv = num(b.vueltas10);
  const aspecto = b.base === "tejido" && pp > 0 && vv > 0 ? pp / vv : 1;
  const cellMm = b.base === "aida" ? 25.4 / (num(b.count) || 14) : (pp > 0 ? 100 / pp : 4.5);
  const cmAncho = b.ancho * cellMm / 10;
  const cmAlto = b.base === "aida" ? b.alto * cellMm / 10 : (vv > 0 ? b.alto * 100 / vv / 10 : b.alto * cellMm / 10);
  return {aspecto: aspecto, cellMm: cellMm, cmAncho: cmAncho, cmAlto: cmAlto};
}

// ═══════════════════════ DATOS PARA EL PDF ═══════════════════════
export async function cargarBordadosDe(pedido) {
  const vs = (pedido && pedido.bordados) || [];
  if (vs.length === 0) return [];
  const d = await dbGet("bordados");
  if (d === undefined) throw new Error("No se pudieron leer los bordados");
  const hilos = (d && d.hilos) || [];
  const disenos = (d && d.disenos) || [];
  const out = [];
  vs.forEach(v => {
    const b = disenos.find(x => x.id === v.bordadoId);
    if (!b) return;
    const grid = decodificar(b.celdas, b.ancho, b.alto);
    const hs = (b.colores || []).map(id => hilos.find(h => h.id === id) || {nombre: "(hilo eliminado)", hex: "#888888", codigo: ""});
    const m = medidas(b);
    out.push({
      nombre: b.nombre, ubicacion: v.ubicacion || "", base: b.base, count: num(b.count) || 14, ancho: b.ancho, alto: b.alto,
      aspecto: m.aspecto, cellMm: m.cellMm, cmAncho: m.cmAncho, cmAlto: m.cmAlto,
      grid: grid, lineas: b.lineas || [], hilos: hs, cuentas: contar(grid, b.lineas || [], hs.length, m.aspecto),
      cfg: {hebras: num(b.hebras) || 2, hebrasAtras: num(b.hebrasAtras) || 1, madeja: num(b.madeja) || 8, hebrasMadeja: num(b.hebrasMadeja) || 6},
      notas: b.notas || "", cantidad: (pedido && pedido.cantidad) || 1
    });
  });
  return out;
}

// Agrega al PDF de la orden las páginas de cada bordado.
// h: { M, W, PIE, texto, encabezado } (los mismos ayudantes que usa el PDF de la orden)
export function agregarBordadosPDF(doc, lista, h) {
  const M = h.M, W = h.W, PIE = h.PIE, texto = h.texto;
  const S = 6;
  const GRIS = [154, 150, 144];
  const GRIS2 = [90, 87, 80];
  lista.forEach((d, idx) => {
    const tit = "Bordado " + (idx + 1) + " de " + lista.length;
    let y = 0;
    const seccion = t => {
      y += 3;
      texto(t.toUpperCase(), M, y, 8.5, true, [61, 90, 62]);
      doc.setDrawColor(221, 216, 207);
      doc.line(M, y + 1.8, W - M, y + 1.8);
      y += 7;
    };
    const asegurar = alto => { if (y + alto > PIE - 6) { doc.addPage(); y = h.encabezado(tit); } };
    const datos = {grid: d.grid, lineas: d.lineas, hilos: d.hilos};

    doc.addPage();
    y = h.encabezado(tit);
    texto(d.nombre, M, y + 1, 17, true);
    y += 8;
    if (d.ubicacion) { texto("Ubicación en la prenda: " + d.ubicacion, M, y, 10.5, true, [61, 90, 62]); y += 6; }
    texto((d.base === "tejido" ? "Bordado sobre prenda tejida" : "Bordado sobre tela (aida de " + d.count + " puntos por pulgada)") + "  -  " + d.ancho + " puntos x " + d.alto + " filas", M, y, 10, false, GRIS2);
    y += 5;
    texto("Tamaño aproximado: " + d.cmAncho.toFixed(1) + " x " + d.cmAlto.toFixed(1) + " cm", M, y, 10);
    y += 5;
    texto("Hebras: " + d.cfg.hebras + " (punto atrás: " + d.cfg.hebrasAtras + ")  -  Prendas en este pedido: " + d.cantidad, M, y, 10);
    y += 7;

    // vista en color
    const cvc = document.createElement("canvas");
    dibujarBordado(cvc, datos, {cell: 10, aspecto: d.aspecto, vista: "color", numeros: false});
    const esc = Math.min(120 / cvc.width, 70 / cvc.height);
    texto("Así se ve el bordado terminado", M, y, 8, false, GRIS);
    y += 3;
    doc.addImage(cvc.toDataURL("image/png"), "PNG", M, y, cvc.width * esc, cvc.height * esc);
    y += cvc.height * esc + 4;
    if (d.notas) {
      const ln = doc.splitTextToSize("Notas: " + d.notas, W - 2 * M);
      asegurar(ln.length * 5 + 6);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9.5);
      doc.setTextColor(30, 28, 24);
      doc.text(ln, M, y);
      y += ln.length * 5 + 2;
    }

    // gráfico con símbolos, de arriba hacia abajo
    doc.addPage();
    y = h.encabezado("Gráfico con símbolos - " + d.nombre);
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
      if (filas < 4) { doc.addPage(); y = h.encabezado("Gráfico con símbolos - " + d.nombre); disp = PIE - 8 - y; filas = Math.floor((disp - 4) / chMm); }
      filas = Math.min(filas, d.alto - desde);
      const hasta = desde + filas;
      const cv = document.createElement("canvas");
      dibujarBordado(cv, datos, {cell: cellPx, aspecto: d.aspecto, vista: "simbolo", numeros: true, desde: desde, hasta: hasta});
      doc.addImage(cv.toDataURL("image/png"), "PNG", M, y, cv.width / S, cv.height / S);
      y += cv.height / S + 4;
      desde = hasta;
    }

    // leyenda y cantidad de hilo
    asegurar(40);
    seccion("Leyenda y cantidad de hilo");
    texto("Símbolo", M, y, 8, false, GRIS);
    texto("Hilo", M + 16, y, 8, false, GRIS);
    texto("Cruces", M + 92, y, 8, false, GRIS, {align: "right"});
    texto("Medias", M + 108, y, 8, false, GRIS, {align: "right"});
    texto("Nudos", M + 122, y, 8, false, GRIS, {align: "right"});
    texto("P. atrás cm", M + 142, y, 8, false, GRIS, {align: "right"});
    texto("m x prenda", M + 160, y, 8, false, GRIS, {align: "right"});
    texto("Madejas pedido", W - M, y, 8, false, GRIS, {align: "right"});
    y += 3;
    d.hilos.forEach((hl, i) => {
      const cu = d.cuentas[i];
      if (!cu || (cu.cruz + cu.media + cu.nudo === 0 && cu.atras === 0)) return;
      asegurar(10);
      const cs = 40;
      const sc = document.createElement("canvas");
      sc.width = cs;
      sc.height = cs;
      const sx = sc.getContext("2d");
      sx.fillStyle = "#fff";
      sx.fillRect(0, 0, cs, cs);
      simbolo(sx, i, cs / 2, cs / 2, cs * 0.3, "#1e1c18");
      sx.strokeStyle = hl.hex;
      sx.lineWidth = 4;
      sx.strokeRect(2, 2, cs - 4, cs - 4);
      doc.addImage(sc.toDataURL("image/png"), "PNG", M, y + 0.5, 7, 7);
      const cons = consumo(cu, d.cellMm, d.cfg);
      texto(doc.splitTextToSize(hl.nombre + (hl.codigo ? " (" + hl.codigo + ")" : ""), 70)[0], M + 16, y + 5, 9.5, true);
      texto(cu.cruz, M + 92, y + 5, 9.5, false, null, {align: "right"});
      texto(cu.media, M + 108, y + 5, 9.5, false, null, {align: "right"});
      texto(cu.nudo, M + 122, y + 5, 9.5, false, null, {align: "right"});
      texto((cu.atras * d.cellMm / 10).toFixed(0), M + 142, y + 5, 9.5, false, null, {align: "right"});
      texto(cons.metros.toFixed(1), M + 160, y + 5, 9.5, false, null, {align: "right"});
      texto((cons.madejas * d.cantidad).toFixed(1), W - M, y + 5, 9.5, true, null, {align: "right"});
      y += 8.5;
    });
    y += 2;
    const pieNota = doc.splitTextToSize("Cantidades estimadas con un 20% de margen, para madejas de " + d.cfg.madeja + " m de " + d.cfg.hebrasMadeja + " hebras. Los metros son por prenda; las madejas son para las " + d.cantidad + " prendas del pedido.", W - 2 * M);
    asegurar(pieNota.length * 4 + 4);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(GRIS[0], GRIS[1], GRIS[2]);
    doc.text(pieNota, M, y + 3);
  });
}

// ═══════════════════════ SECCIÓN EN LA ORDEN ═══════════════════════
function MiniBordado({ b, hilos }) {
  const ref = useRef(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const grid = decodificar(b.celdas, b.ancho, b.alto);
    const hs = (b.colores || []).map(id => hilos.find(h => h.id === id) || {hex: "#888"});
    const m = medidas(b);
    dibujarBordado(c, {grid: grid, lineas: b.lineas || [], hilos: hs}, {cell: clamp(Math.floor(70 / Math.max(b.ancho, b.alto)), 2, 10), aspecto: m.aspecto, vista: "color", numeros: false});
  }, [b, hilos]);
  return <canvas ref={ref} style={{maxWidth: 72, maxHeight: 72, border: "1px solid " + T.border, borderRadius: 2, background: "#fff", flexShrink: 0}}/>;
}

export function SeccionBordados({ p, app, onCambio }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState(false);
  const [vinculos, setVinculos] = useState((p.bordados || []).map(v => ({...v})));

  useEffect(() => {
    let vivo = true;
    dbGet("bordados").then(d => {
      if (!vivo) return;
      if (d === undefined) { setError(true); return; }
      setData({hilos: (d && d.hilos) || [], disenos: (d && d.disenos) || []});
    });
    return () => { vivo = false; };
  }, []);

  const persistir = nuevos => {
    app.sp(app.pedidos.map(x => x.id === p.id ? {...x, bordados: nuevos} : x));
    if (onCambio) onCambio();
  };
  const cambiar = nuevos => { setVinculos(nuevos); persistir(nuevos); };
  const agregar = () => {
    if (!data || data.disenos.length === 0) return;
    cambiar(vinculos.concat([{bordadoId: data.disenos[0].id, ubicacion: ""}]));
  };

  return (
    <div style={{borderTop: "1px solid " + T.borderLt, paddingTop: 14, marginTop: 16}}>
      <div style={{fontSize: 11, color: T.inkLt, textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 10, fontWeight: 500}}>Bordados de esta prenda</div>
      {error ? <div style={{fontSize: 12, color: T.danger}}>No se pudieron cargar los bordados. Verificá que exista la tabla <strong>bordados</strong> en Supabase.</div> : null}
      {!error && data === null ? <div style={{fontSize: 12, color: T.inkLt}}>Cargando…</div> : null}
      {data && data.disenos.length === 0 ? (
        <div style={{fontSize: 12, color: T.warn, background: T.warnLt, padding: "8px 12px", borderRadius: 2}}>Todavía no hay bordados. Creá uno en <strong>Motivos → 🪡 Bordados</strong> y después volvé acá.</div>
      ) : null}
      {data && data.disenos.length > 0 ? (
        <div>
          {vinculos.length === 0 ? <div style={{fontSize: 12, color: T.inkMid, marginBottom: 10}}>Esta orden no tiene bordados asociados.</div> : null}
          <datalist id="ubicaciones-bordados">{UBICACIONES.map(u => <option key={u} value={u}/>)}</datalist>
          {vinculos.map((v, i) => {
            const b = data.disenos.find(x => x.id === v.bordadoId);
            return (
              <div key={i} style={{display: "flex", gap: 10, alignItems: "flex-start", flexWrap: "wrap", padding: "10px", border: "1px solid " + T.border, borderLeft: "4px solid " + T.tierra, borderRadius: 4, marginBottom: 8, background: T.bgCard}}>
                {b ? <MiniBordado b={b} hilos={data.hilos}/> : <div style={{width: 72, height: 72, border: "1px dashed " + T.danger, borderRadius: 2, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 10, color: T.danger, textAlign: "center", flexShrink: 0}}>no existe</div>}
                <div style={{flex: 1, minWidth: 200}}>
                  <select value={v.bordadoId} onChange={e => cambiar(vinculos.map((x, j) => j === i ? {...x, bordadoId: Number(e.target.value)} : x))} style={{width: "100%", padding: "7px 10px", border: "1px solid " + T.border, borderRadius: 2, fontSize: 13, fontFamily: "inherit", marginBottom: 6, background: T.bgCard}}>
                    {b ? null : <option value={v.bordadoId}>(bordado eliminado)</option>}
                    {data.disenos.map(x => <option key={x.id} value={x.id}>{x.nombre}</option>)}
                  </select>
                  <input list="ubicaciones-bordados" value={v.ubicacion || ""}
                    onChange={e => setVinculos(vinculos.map((x, j) => j === i ? {...x, ubicacion: e.target.value} : x))}
                    onBlur={() => persistir(vinculos)}
                    placeholder="Dónde va en la prenda (ej: cuello, bolsillo)"
                    style={{width: "100%", padding: "7px 10px", border: "1px solid " + T.border, borderRadius: 2, fontSize: 13, fontFamily: "inherit", boxSizing: "border-box"}}/>
                  {b ? <div style={{fontSize: 11, color: T.inkMid, marginTop: 6}}>{b.ancho}×{b.alto} · {b.base === "tejido" ? "sobre prenda tejida" : "sobre tela"} · {(b.colores || []).length} hilos</div> : null}
                </div>
                <button onClick={() => cambiar(vinculos.filter((_, j) => j !== i))} style={{border: "none", background: "none", cursor: "pointer", color: T.danger, fontSize: 16}}>✕</button>
              </div>
            );
          })}
          <button onClick={agregar} style={{padding: "4px 10px", borderRadius: 2, border: "1px solid " + T.border, background: "transparent", cursor: "pointer", fontSize: 11, fontFamily: "inherit", color: T.ink}}>+ Agregar bordado</button>
          <div style={{fontSize: 10, color: T.inkLt, marginTop: 6}}>Los cambios se guardan solos. Aparecen en el PDF con el bordado terminado, el gráfico con símbolos y los hilos necesarios para el pedido.</div>
        </div>
      ) : null}
    </div>
  );
}
