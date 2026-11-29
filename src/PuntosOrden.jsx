import { useState, useEffect, useRef } from "react";
import { dbGet } from "./supabase.js";
import { decodificar, generar, leyendaDe, dibujarGrafico, dibujarPunto, notaLectura } from "./libPuntos.js";

const T = {bg:"#faf7f2",bgCard:"#fff",ink:"#1e1c18",inkMid:"#5a5750",inkLt:"#9a9690",border:"#ddd8cf",borderLt:"#eae5dc",green:"#3d5a3e",greenLt:"#e8f0e8",danger:"#b03a2e",warn:"#916a00",warnLt:"#fef8e6",violet:"#5b3f7a"};
const UBICACIONES = ["Canesú", "Pecho", "Frente", "Espalda", "Mangas", "Puños", "Ruedo", "Cuello", "Capucha"];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// ═══════════════════════ DATOS PARA EL PDF ═══════════════════════
// Lee los gráficos de puntos asociados a un pedido y arma lo necesario para el PDF
export async function cargarPuntosDe(pedido) {
  const vs = (pedido && pedido.puntos) || [];
  if (vs.length === 0) return [];
  const d = await dbGet("puntos");
  if (d === undefined) throw new Error("No se pudieron leer los gráficos de puntos");
  const graficos = (d && d.graficos) || [];
  const out = [];
  vs.forEach(v => {
    const g = graficos.find(x => x.id === v.puntoId);
    if (!g) return;
    const grid = decodificar(g.celdas, g.ancho, g.alto);
    const r = generar(grid, g.modo);
    out.push({
      nombre: g.nombre, ubicacion: v.ubicacion || "", modo: g.modo, ancho: g.ancho, alto: g.alto,
      grid: grid, filas: r.filas, leyenda: leyendaDe(grid, g.tecnica), tecnica: g.tecnica || "tejido", repH: g.repH || 1, repV: g.repV || 1, notas: g.notas || ""
    });
  });
  return out;
}

// Agrega al PDF de la orden las páginas de cada gráfico de puntos.
// h: { M, W, PIE, texto, encabezado } (los mismos ayudantes que usa el PDF de la orden)
export function agregarPuntosPDF(doc, lista, h) {
  const M = h.M, W = h.W, PIE = h.PIE, texto = h.texto;
  const S = 6;
  const GRIS = [154, 150, 144];
  const GRIS2 = [90, 87, 80];
  lista.forEach((g, idx) => {
    const tit = "Gráfico de puntos " + (idx + 1) + " de " + lista.length;
    let y = 0;
    const seccion = t => {
      y += 3;
      texto(t.toUpperCase(), M, y, 8.5, true, [61, 90, 62]);
      doc.setDrawColor(221, 216, 207);
      doc.line(M, y + 1.8, W - M, y + 1.8);
      y += 7;
    };
    const asegurar = alto => {
      if (y + alto > PIE - 6) { doc.addPage(); y = h.encabezado(tit); }
    };

    doc.addPage();
    y = h.encabezado(tit);
    texto(g.nombre, M, y + 1, 17, true);
    y += 8;
    if (g.ubicacion) { texto("Ubicación en la prenda: " + g.ubicacion, M, y, 10.5, true, [61, 90, 62]); y += 6; }
    texto((g.tecnica === "crochet" ? (g.modo === "redondo" ? "Crochet en redondo" : "Crochet en filas (con vuelta)") : (g.modo === "redondo" ? "Tejido en redondo" : "Tejido plano (dos agujas)")) + "  -  " + g.ancho + " puntos x " + g.alto + " vueltas", M, y, 10, false, GRIS2);
    y += 5;
    if (g.repH > 1 || g.repV > 1) { texto("Se repite " + g.repH + " veces a lo ancho y " + g.repV + " veces a lo alto", M, y, 10); y += 5; }
    const nota = g.tecnica === "crochet" ? notaLectura("crochet", g.modo) : g.modo === "redondo"
      ? "Fila 1 = la de abajo. Los puntos se numeran de derecha a izquierda. Todas las vueltas se leen de derecha a izquierda."
      : "Fila 1 = la de abajo. Los puntos se numeran de derecha a izquierda. Las filas del derecho (impares) se leen de derecha a izquierda y las del revés (pares), de izquierda a derecha.";
    const ln = doc.splitTextToSize(nota, W - 2 * M);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(GRIS2[0], GRIS2[1], GRIS2[2]);
    doc.text(ln, M, y);
    y += ln.length * 4 + 3;

    // gráfico, de abajo hacia arriba, en una o más páginas
    const cellMm = Math.min(7, (W - 2 * M - 12) / g.ancho);
    const cellPx = Math.max(5, Math.floor(cellMm * S));
    const cellReal = cellPx / S;
    let hasta = g.alto;
    while (hasta > 0) {
      let disp = PIE - 8 - y;
      let filas = Math.floor((disp - 4) / cellReal);
      if (filas < 4) { doc.addPage(); y = h.encabezado(tit); disp = PIE - 8 - y; filas = Math.floor((disp - 4) / cellReal); }
      filas = Math.min(filas, hasta);
      const desde = hasta - filas;
      const cv = document.createElement("canvas");
      dibujarGrafico(cv, g.grid, {cell: cellPx, modo: g.modo, numeros: true, desde: desde, hasta: hasta});
      doc.addImage(cv.toDataURL("image/png"), "PNG", M, y, cv.width / S, cv.height / S);
      y += cv.height / S + 4;
      hasta = desde;
    }

    // leyenda
    asegurar(30);
    seccion("Leyenda de símbolos");
    g.leyenda.forEach(item => {
      const lineas = doc.splitTextToSize(item.exp, W - M - (M + 50));
      const alto = Math.max(10, lineas.length * 4.2 + 6);
      asegurar(alto);
      const cv = document.createElement("canvas");
      const cs = 40;
      cv.width = cs * item.ids.length;
      cv.height = cs;
      const ctx = cv.getContext("2d");
      item.ids.forEach((id, i) => { dibujarPunto(ctx, id, i * cs, 0, cs, cs); });
      ctx.strokeStyle = "#8d887c";
      ctx.lineWidth = 2;
      ctx.strokeRect(1, 1, cv.width - 2, cv.height - 2);
      doc.addImage(cv.toDataURL("image/png"), "PNG", M, y, 7 * item.ids.length, 7);
      texto(item.abrev + "  -  " + item.nombre, M + 50, y + 3.5, 10, true);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9);
      doc.setTextColor(60, 58, 52);
      doc.text(lineas, M + 50, y + 8);
      y += alto;
    });

    // instrucciones escritas
    asegurar(30);
    seccion("Instrucciones escritas");
    g.filas.forEach(f => {
      const lineas = doc.splitTextToSize(f.texto, W - M - (M + 34) - 16);
      const alto = lineas.length * 4.4 + 3;
      asegurar(alto);
      texto(f.etiqueta, M, y + 3.5, 9, true);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9.5);
      doc.setTextColor(30, 28, 24);
      doc.text(lineas, M + 34, y + 3.5);
      texto("(" + f.puntos + " pts)", W - M, y + 3.5, 8.5, false, GRIS, {align: "right"});
      y += alto;
    });
    if (g.notas) {
      const ln2 = doc.splitTextToSize("Notas: " + g.notas, W - 2 * M);
      asegurar(ln2.length * 5 + 8);
      y += 4;
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9.5);
      doc.setTextColor(30, 28, 24);
      doc.text(ln2, M, y);
    }
  });
}

// ═══════════════════════ SECCIÓN EN LA ORDEN ═══════════════════════
function MiniPuntos({ g }) {
  const ref = useRef(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const grid = decodificar(g.celdas, g.ancho, g.alto);
    dibujarGrafico(c, grid, {cell: clamp(Math.floor(70 / Math.max(g.ancho, g.alto)), 3, 10), modo: g.modo, numeros: false});
  }, [g]);
  return <canvas ref={ref} style={{maxWidth: 72, maxHeight: 72, border: "1px solid " + T.border, borderRadius: 2, background: "#fff", flexShrink: 0}}/>;
}

export function SeccionPuntos({ p, app, onCambio }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState(false);
  const [vinculos, setVinculos] = useState((p.puntos || []).map(v => ({...v})));

  useEffect(() => {
    let vivo = true;
    dbGet("puntos").then(d => {
      if (!vivo) return;
      if (d === undefined) { setError(true); return; }
      setData({graficos: (d && d.graficos) || []});
    });
    return () => { vivo = false; };
  }, []);

  const persistir = nuevos => {
    app.sp(app.pedidos.map(x => x.id === p.id ? {...x, puntos: nuevos} : x));
    if (onCambio) onCambio();
  };
  const cambiar = nuevos => { setVinculos(nuevos); persistir(nuevos); };
  const agregar = () => {
    if (!data || data.graficos.length === 0) return;
    cambiar(vinculos.concat([{puntoId: data.graficos[0].id, ubicacion: ""}]));
  };

  return (
    <div style={{borderTop: "1px solid " + T.borderLt, paddingTop: 14, marginTop: 16}}>
      <div style={{fontSize: 11, color: T.inkLt, textTransform: "uppercase", letterSpacing: "0.08em", marginBottom: 10, fontWeight: 500}}>Gráficos de puntos de esta prenda</div>
      {error ? <div style={{fontSize: 12, color: T.danger}}>No se pudieron cargar los gráficos de puntos. Verificá que exista la tabla <strong>puntos</strong> en Supabase.</div> : null}
      {!error && data === null ? <div style={{fontSize: 12, color: T.inkLt}}>Cargando…</div> : null}
      {data && data.graficos.length === 0 ? (
        <div style={{fontSize: 12, color: T.warn, background: T.warnLt, padding: "8px 12px", borderRadius: 2}}>Todavía no hay gráficos de puntos. Creá uno en <strong>Motivos → 🧶 Puntos</strong> y después volvé acá.</div>
      ) : null}
      {data && data.graficos.length > 0 ? (
        <div>
          {vinculos.length === 0 ? <div style={{fontSize: 12, color: T.inkMid, marginBottom: 10}}>Esta orden no tiene gráficos de puntos asociados.</div> : null}
          <datalist id="ubicaciones-puntos">{UBICACIONES.map(u => <option key={u} value={u}/>)}</datalist>
          {vinculos.map((v, i) => {
            const g = data.graficos.find(x => x.id === v.puntoId);
            return (
              <div key={i} style={{display: "flex", gap: 10, alignItems: "flex-start", flexWrap: "wrap", padding: "10px", border: "1px solid " + T.border, borderLeft: "4px solid " + T.violet, borderRadius: 4, marginBottom: 8, background: T.bgCard}}>
                {g ? <MiniPuntos g={g}/> : <div style={{width: 72, height: 72, border: "1px dashed " + T.danger, borderRadius: 2, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 10, color: T.danger, textAlign: "center", flexShrink: 0}}>no existe</div>}
                <div style={{flex: 1, minWidth: 200}}>
                  <select value={v.puntoId} onChange={e => cambiar(vinculos.map((x, j) => j === i ? {...x, puntoId: Number(e.target.value)} : x))} style={{width: "100%", padding: "7px 10px", border: "1px solid " + T.border, borderRadius: 2, fontSize: 13, fontFamily: "inherit", marginBottom: 6, background: T.bgCard}}>
                    {g ? null : <option value={v.puntoId}>(gráfico eliminado)</option>}
                    {data.graficos.map(x => <option key={x.id} value={x.id}>{x.nombre}</option>)}
                  </select>
                  <input list="ubicaciones-puntos" value={v.ubicacion || ""}
                    onChange={e => setVinculos(vinculos.map((x, j) => j === i ? {...x, ubicacion: e.target.value} : x))}
                    onBlur={() => persistir(vinculos)}
                    placeholder="Dónde va en la prenda (ej: puños, ruedo)"
                    style={{width: "100%", padding: "7px 10px", border: "1px solid " + T.border, borderRadius: 2, fontSize: 13, fontFamily: "inherit", boxSizing: "border-box"}}/>
                  {g ? <div style={{fontSize: 11, color: T.inkMid, marginTop: 6}}>{g.ancho}×{g.alto} · {g.modo === "redondo" ? "en redondo" : "tejido plano"}{(g.repH > 1 || g.repV > 1) ? " · se repite " + g.repH + "×" + g.repV : ""}</div> : null}
                </div>
                <button onClick={() => cambiar(vinculos.filter((_, j) => j !== i))} style={{border: "none", background: "none", cursor: "pointer", color: T.danger, fontSize: 16}}>✕</button>
              </div>
            );
          })}
          <button onClick={agregar} style={{padding: "4px 10px", borderRadius: 2, border: "1px solid " + T.border, background: "transparent", cursor: "pointer", fontSize: 11, fontFamily: "inherit", color: T.ink}}>+ Agregar gráfico de puntos</button>
          <div style={{fontSize: 10, color: T.inkLt, marginTop: 6}}>Los cambios se guardan solos. Aparecen en el PDF de la artesana con el gráfico, la leyenda y las instrucciones.</div>
        </div>
      ) : null}
    </div>
  );
}
