import { useState } from "react";
import { dbGet, dbSet } from "./supabase.js";

// ═══════════════════════ TABLAS ═══════════════════════
const TABLAS = [
  {clave: "artesanas", nombre: "Artesanas"},
  {clave: "clientes", nombre: "Clientes"},
  {clave: "pedidos", nombre: "Pedidos"},
  {clave: "lanas", nombre: "Lanas (stock)"},
  {clave: "stock_prendas", nombre: "Stock de prendas"},
  {clave: "proveedores", nombre: "Proveedores"},
  {clave: "comprobantes", nombre: "Comprobantes"},
  {clave: "pagos_artesanas", nombre: "Pagos a artesanas"},
  {clave: "talles", nombre: "Talles"},
  {clave: "configuracion", nombre: "Configuración"},
  {clave: "catalogo", nombre: "Catálogo"},
  {clave: "motivos", nombre: "Motivos de colorwork", opcional: true},
  {clave: "puntos", nombre: "Gráficos de puntos y crochet", opcional: true},
  {clave: "bordados", nombre: "Bordados", opcional: true},
  {clave: "pedidos_eliminados", nombre: "Pedidos eliminados", opcional: true}
];
// Tablas de lista que se pueden cargar desde Excel
const IMPORTABLES = ["artesanas", "clientes", "lanas", "proveedores"];

const T = {bg:"#faf7f2",bgCard:"#fff",ink:"#1e1c18",inkMid:"#5a5750",inkLt:"#9a9690",border:"#ddd8cf",borderLt:"#eae5dc",green:"#3d5a3e",greenLt:"#e8f0e8",danger:"#b03a2e",dangerLt:"#fdf0ee",warn:"#916a00",warnLt:"#fef8e6",ok:"#2d6a4f",okLt:"#e8f5ee",info:"#2c5f8a",infoLt:"#eaf2f8"};
const nombreDe = clave => (TABLAS.find(t => t.clave === clave) || {nombre: clave}).nombre;
const hoy = () => new Date().toISOString().split("T")[0];
const CLAVE_ULTIMO = "jv_ultimo_respaldo";

function Boton({ children, onClick, primario, peligro, disabled, small }) {
  let bg = "transparent", col = T.ink, bor = "1px solid " + T.border;
  if (primario) { bg = T.green; col = "#fff"; bor = "none"; }
  if (peligro) { bg = T.danger; col = "#fff"; bor = "none"; }
  return (
    <button onClick={onClick} disabled={disabled} style={{padding: small ? "5px 12px" : "8px 16px", borderRadius: 2, border: bor, background: bg, color: col, cursor: disabled ? "not-allowed" : "pointer", opacity: disabled ? 0.5 : 1, fontSize: small ? 11 : 13, fontWeight: 500, fontFamily: "inherit", whiteSpace: "nowrap"}}>{children}</button>
  );
}
function Tarjeta({ titulo, children }) {
  return (
    <div style={{background: T.bgCard, border: "1px solid " + T.border, borderRadius: 4, padding: "1.1rem 1.2rem", marginBottom: 14}}>
      <div style={{fontSize: 11, color: T.inkMid, letterSpacing: "0.08em", textTransform: "uppercase", marginBottom: 12, fontWeight: 500}}>{titulo}</div>
      {children}
    </div>
  );
}
function Aviso({ tipo, children }) {
  const c = {ok: [T.okLt, T.ok], error: [T.dangerLt, T.danger], warn: [T.warnLt, T.warn], info: [T.infoLt, T.info]}[tipo];
  return <div style={{background: c[0], border: "1px solid " + c[1], color: c[1], borderRadius: 2, padding: "9px 12px", fontSize: 12, lineHeight: 1.5, marginTop: 10}}>{children}</div>;
}

// ═══════════════════════ ARCHIVOS ═══════════════════════
function descargarTexto(texto, nombre, tipo) {
  const blob = new Blob([texto], {type: tipo});
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = nombre;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
const leerArchivo = file => new Promise((res, rej) => {
  const r = new FileReader();
  r.onload = () => res(String(r.result));
  r.onerror = () => rej(new Error("No se pudo leer el archivo"));
  r.readAsText(file);
});
const resumenDe = d => (Array.isArray(d) ? d.length + " registros" : (d ? "datos cargados" : "vacía"));

// Lee todas las tablas. Si falla una de las principales, no se arma la copia (para no dar una falsa seguridad).
async function leerTodo() {
  const tablas = {};
  const omitidas = [];
  const errores = [];
  for (let i = 0; i < TABLAS.length; i++) {
    const t = TABLAS[i];
    const d = await dbGet(t.clave);
    if (d === undefined) {
      if (t.opcional) omitidas.push(t.nombre); else errores.push(t.nombre);
      tablas[t.clave] = null;
    } else {
      tablas[t.clave] = d;
    }
  }
  return {tablas: tablas, omitidas: omitidas, errores: errores};
}
const armarCopia = tablas => JSON.stringify({app: "junco-verde-taller", version: 1, fecha: new Date().toISOString(), tablas: tablas}, null, 1);

// ═══════════════════════ CSV ═══════════════════════
function parsearCSV(texto) {
  const t = texto.replace(/^\ufeff/, "");
  const primera = t.split(/\r?\n/)[0] || "";
  const cuentas = {";": 0, ",": 0, "\t": 0};
  let enComillas = false;
  for (let i = 0; i < primera.length; i++) {
    const ch = primera[i];
    if (ch === '"') enComillas = !enComillas;
    else if (!enComillas && cuentas[ch] !== undefined) cuentas[ch]++;
  }
  const sep = Object.keys(cuentas).sort((a, b) => cuentas[b] - cuentas[a])[0];
  const filas = [];
  let fila = [], cel = "", comillas = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (comillas) {
      if (c === '"') { if (t[i + 1] === '"') { cel += '"'; i++; } else comillas = false; }
      else cel += c;
    } else if (c === '"') comillas = true;
    else if (c === sep) { fila.push(cel); cel = ""; }
    else if (c === "\n") { fila.push(cel); filas.push(fila); fila = []; cel = ""; }
    else if (c === "\r") { /* se ignora */ }
    else cel += c;
  }
  if (cel !== "" || fila.length) { fila.push(cel); filas.push(fila); }
  return filas.filter(f => f.some(x => String(x).trim() !== ""));
}
function aCSV(registros) {
  const claves = [];
  registros.forEach(r => Object.keys(r).forEach(k => { if (claves.indexOf(k) < 0) claves.push(k); }));
  const esc = v => {
    let s;
    if (v === null || v === undefined) s = "";
    else if (typeof v === "number") s = String(v).replace(".", ",");
    else if (typeof v === "object") s = JSON.stringify(v);
    else s = String(v);
    if (/[;"\n\r]/.test(s)) s = '"' + s.replace(/"/g, '""') + '"';
    return s;
  };
  return "\ufeff" + [claves.map(esc).join(";")].concat(registros.map(r => claves.map(k => esc(r[k])).join(";"))).join("\r\n");
}
const clavesDe = lista => { const c = []; lista.forEach(r => Object.keys(r).forEach(k => { if (c.indexOf(k) < 0) c.push(k); })); return c; };
const muestraDe = (lista, clave) => { for (let i = 0; i < lista.length; i++) { if (lista[i][clave] !== undefined && lista[i][clave] !== null) return lista[i][clave]; } return ""; };
const defectoDe = m => (Array.isArray(m) ? [] : (typeof m === "number" ? 0 : (typeof m === "boolean" ? false : (m && typeof m === "object" ? {} : ""))));

// Convierte el texto de una celda al tipo que tiene ese campo en la app. Devuelve {ok, valor}
function convertir(texto, muestra) {
  const v = String(texto === undefined ? "" : texto).trim();
  if (typeof muestra === "number") {
    if (v === "") return {ok: true, valor: 0};
    const n = Number(v.indexOf(",") >= 0 ? v.replace(/\./g, "").replace(",", ".") : v);
    return isNaN(n) ? {ok: false} : {ok: true, valor: n};
  }
  if (typeof muestra === "boolean") return {ok: true, valor: /^(si|sí|true|1|x|verdadero)$/i.test(v)};
  if (muestra && typeof muestra === "object") {
    if (v === "") return {ok: true, valor: Array.isArray(muestra) ? [] : {}};
    try { return {ok: true, valor: JSON.parse(v)}; } catch (e) { return {ok: false}; }
  }
  return {ok: true, valor: v};
}

// ═══════════════════════ PANTALLA ═══════════════════════
export default function Respaldo({ mob }) {
  const [copia, setCopia] = useState(null);
  const [haciendo, setHaciendo] = useState(false);
  const [msgCopia, setMsgCopia] = useState(null);
  const [ultimo, setUltimo] = useState(() => { try { return window.localStorage.getItem(CLAVE_ULTIMO) || ""; } catch (e) { return ""; } });

  const [rest, setRest] = useState(null);
  const [confirmacion, setConfirmacion] = useState("");
  const [restaurando, setRestaurando] = useState(false);
  const [msgRest, setMsgRest] = useState(null);

  const [tablaCsv, setTablaCsv] = useState("clientes");
  const [msgCsv, setMsgCsv] = useState(null);
  const [imp, setImp] = useState(null);
  const [modoImp, setModoImp] = useState("nuevos");
  const [importando, setImportando] = useState(false);
  const [msgImp, setMsgImp] = useState(null);

  const diasDesde = ultimo ? Math.floor((Date.now() - new Date(ultimo).getTime()) / 86400000) : null;

  // ── copia de seguridad ──
  const hacerCopia = async () => {
    setHaciendo(true);
    setMsgCopia(null);
    setCopia(null);
    try {
      const r = await leerTodo();
      if (r.errores.length > 0) {
        setMsgCopia({tipo: "error", texto: "No se pudo leer: " + r.errores.join(", ") + ". No se armó la copia para no darte una falsa seguridad. Probá de nuevo."});
      } else {
        const texto = armarCopia(r.tablas);
        const nombre = "junco-verde-respaldo-" + hoy() + ".json";
        const blob = new Blob([texto], {type: "application/json"});
        setCopia({blob: blob, nombre: nombre, file: new File([blob], nombre, {type: "application/json"}), tablas: r.tablas, omitidas: r.omitidas, kb: Math.round(blob.size / 1024)});
        try { window.localStorage.setItem(CLAVE_ULTIMO, new Date().toISOString()); } catch (e) { /* sin almacenamiento */ }
        setUltimo(new Date().toISOString());
      }
    } catch (e) {
      setMsgCopia({tipo: "error", texto: "Ocurrió un error al leer los datos: " + e.message});
    }
    setHaciendo(false);
  };
  const descargarCopia = () => {
    const url = URL.createObjectURL(copia.blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = copia.nombre;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  };
  const compartirCopia = async () => { try { await navigator.share({files: [copia.file], title: "Respaldo Junco Verde"}); } catch (e) { /* cancelado */ } };
  const puedeCompartir = !!(copia && typeof navigator !== "undefined" && navigator.canShare && navigator.canShare({files: [copia.file]}));

  // ── restaurar ──
  const alElegirRestaurar = async e => {
    const f = e.target.files && e.target.files[0];
    e.target.value = "";
    if (!f) return;
    setMsgRest(null);
    setRest(null);
    setConfirmacion("");
    try {
      const d = JSON.parse(await leerArchivo(f));
      if (!d || d.app !== "junco-verde-taller" || !d.tablas || typeof d.tablas !== "object") throw new Error("formato");
      const sel = {};
      TABLAS.forEach(t => { sel[t.clave] = d.tablas[t.clave] !== undefined && d.tablas[t.clave] !== null; });
      setRest({nombre: f.name, fecha: d.fecha, tablas: d.tablas, sel: sel});
    } catch (err) {
      setMsgRest({tipo: "error", texto: "Ese archivo no es una copia de seguridad de la app. Elegí un archivo .json que hayas descargado desde acá."});
    }
  };
  const restaurar = async () => {
    setRestaurando(true);
    setMsgRest(null);
    try {
      const actual = await leerTodo();
      if (actual.errores.length > 0) throw new Error("No se pudieron leer los datos actuales (" + actual.errores.join(", ") + "), por eso no se restauró nada.");
      descargarTexto(armarCopia(actual.tablas), "junco-verde-antes-de-restaurar-" + hoy() + ".json", "application/json");
      const resultados = [];
      for (let i = 0; i < TABLAS.length; i++) {
        const t = TABLAS[i];
        if (!rest.sel[t.clave]) continue;
        const ok = await dbSet(t.clave, rest.tablas[t.clave]);
        resultados.push({nombre: t.nombre, ok: ok});
      }
      const fallos = resultados.filter(r => !r.ok);
      if (fallos.length > 0) {
        setMsgRest({tipo: "error", texto: "No se pudieron restaurar: " + fallos.map(f => f.nombre).join(", ") + ". Las demás sí se restauraron."});
      } else {
        setMsgRest({tipo: "ok", texto: "Listo: se restauraron " + resultados.length + " tablas. La app se va a recargar para mostrar los datos."});
        setTimeout(() => window.location.reload(), 2500);
      }
    } catch (err) {
      setMsgRest({tipo: "error", texto: err.message});
    }
    setRestaurando(false);
  };

  // ── exportar a Excel (CSV) ──
  const exportarCsv = async () => {
    setMsgCsv(null);
    const d = await dbGet(tablaCsv);
    if (d === undefined) { setMsgCsv({tipo: "error", texto: "No se pudo leer la tabla."}); return; }
    if (!Array.isArray(d) || d.length === 0) { setMsgCsv({tipo: "warn", texto: "Esa tabla todavía no tiene registros para exportar. Cargá al menos uno desde la app y volvé a probar: así el archivo sale con las columnas correctas."}); return; }
    descargarTexto(aCSV(d), "junco-verde-" + tablaCsv + "-" + hoy() + ".csv", "text/csv;charset=utf-8");
    setMsgCsv({tipo: "ok", texto: "Se descargó " + d.length + " registros. Podés abrirlo con Excel, completarlo y volver a importarlo."});
  };

  // ── importar desde Excel (CSV) ──
  const alElegirCsv = async e => {
    const f = e.target.files && e.target.files[0];
    e.target.value = "";
    if (!f) return;
    setMsgImp(null);
    setImp(null);
    try {
      const actual = await dbGet(tablaCsv);
      if (actual === undefined) throw new Error("No se pudo leer la tabla actual.");
      const existentes = Array.isArray(actual) ? actual : [];
      if (existentes.length === 0) {
        setMsgImp({tipo: "warn", texto: "Esa tabla todavía no tiene registros. Cargá uno a mano desde la app, usá \"Exportar a Excel\" para obtener el archivo con las columnas correctas, completalo y recién ahí importalo. Es para que los campos coincidan exactamente con los de la app."});
        return;
      }
      const filas = parsearCSV(await leerArchivo(f));
      if (filas.length < 2) throw new Error("El archivo no tiene datos (necesita una fila de títulos y al menos un registro).");
      const encabezados = filas[0].map(h => String(h).trim());
      const conocidas = clavesDe(existentes);
      const desconocidas = encabezados.filter(h => h && conocidas.indexOf(h) < 0);
      const usadas = encabezados.filter(h => conocidas.indexOf(h) >= 0);
      if (usadas.length === 0) throw new Error("Ninguna columna coincide con los campos de la app. Los títulos tienen que ser iguales a los del archivo que da \"Exportar a Excel\".");
      const errores = [];
      const registros = filas.slice(1).map((fila, n) => {
        const reg = {};
        conocidas.forEach(k => {
          const m = muestraDe(existentes, k);
          const idx = encabezados.indexOf(k);
          if (idx < 0) { reg[k] = defectoDe(m); return; }
          const r = convertir(fila[idx], m);
          if (!r.ok) { errores.push("Fila " + (n + 2) + ", columna \"" + k + "\": valor no válido (" + String(fila[idx]).slice(0, 30) + ")"); reg[k] = defectoDe(m); }
          else reg[k] = r.valor;
        });
        return {reg: reg, columnas: usadas};
      });
      setImp({archivo: f.name, existentes: existentes, conocidas: conocidas, desconocidas: desconocidas, usadas: usadas, registros: registros, errores: errores});
    } catch (err) {
      setMsgImp({tipo: "error", texto: err.message});
    }
  };
  const planImp = () => {
    if (!imp) return null;
    const tieneNombre = imp.conocidas.indexOf("nombre") >= 0;
    const tieneId = imp.conocidas.indexOf("id") >= 0;
    const lista = imp.existentes.slice();
    let nuevos = 0, actualizados = 0, omitidos = 0;
    imp.registros.forEach((r, i) => {
      const reg = {...r.reg};
      const pos = tieneNombre ? lista.findIndex(x => String(x.nombre || "").trim().toLowerCase() === String(reg.nombre || "").trim().toLowerCase()) : -1;
      if (pos >= 0) {
        if (modoImp === "actualizar") {
          const nuevo = {...lista[pos]};
          imp.usadas.forEach(k => { if (k !== "id") nuevo[k] = reg[k]; });
          lista[pos] = nuevo;
          actualizados++;
        } else omitidos++;
        return;
      }
      if (tieneId && (!reg.id || imp.usadas.indexOf("id") < 0)) reg.id = Date.now() + i;
      lista.push(reg);
      nuevos++;
    });
    return {lista: lista, nuevos: nuevos, actualizados: actualizados, omitidos: omitidos};
  };
  const importar = async () => {
    const plan = planImp();
    if (!plan || imp.errores.length > 0) return;
    if (!window.confirm("Se van a agregar " + plan.nuevos + " y actualizar " + plan.actualizados + " registros en \"" + nombreDe(tablaCsv) + "\". Antes se descarga una copia de seguridad. ¿Continuar?")) return;
    setImportando(true);
    setMsgImp(null);
    try {
      const actual = await leerTodo();
      if (actual.errores.length > 0) throw new Error("No se pudo armar la copia previa (" + actual.errores.join(", ") + "), por eso no se importó nada.");
      descargarTexto(armarCopia(actual.tablas), "junco-verde-antes-de-importar-" + hoy() + ".json", "application/json");
      const ok = await dbSet(tablaCsv, plan.lista);
      if (!ok) throw new Error("No se pudo guardar. No se cambió nada.");
      setImp(null);
      setMsgImp({tipo: "ok", texto: "Importación lista: " + plan.nuevos + " agregados, " + plan.actualizados + " actualizados, " + plan.omitidos + " omitidos. La app se va a recargar para mostrar los datos."});
      setTimeout(() => window.location.reload(), 2500);
    } catch (err) {
      setMsgImp({tipo: "error", texto: err.message});
    }
    setImportando(false);
  };
  const plan = planImp();

  const selStyle = {padding: "8px 12px", border: "1px solid " + T.border, borderRadius: 2, fontSize: 13, fontFamily: "inherit", background: T.bgCard};

  return (
    <div style={{maxWidth: 760}}>
      <h2 style={{margin: "0 0 20px", fontSize: 13, fontWeight: 500, letterSpacing: "0.1em", textTransform: "uppercase", color: T.inkMid, paddingBottom: 10, borderBottom: "1px solid " + T.borderLt}}>Respaldo y datos</h2>

      <Tarjeta titulo="Copia de seguridad">
        <div style={{fontSize: 13, color: T.inkMid, lineHeight: 1.6, marginBottom: 12}}>
          Descarga un archivo con <strong>todos los datos del taller</strong>: pedidos, artesanas, clientes, stock, pagos, catálogo, motivos, puntos y bordados. Guardalo en Drive o mandátelo por mail.
        </div>
        {diasDesde === null ? <Aviso tipo="warn">Todavía no hiciste ninguna copia de seguridad desde este dispositivo.</Aviso> : (
          <Aviso tipo={diasDesde > 7 ? "warn" : "ok"}>Última copia desde este dispositivo: {diasDesde === 0 ? "hoy" : "hace " + diasDesde + (diasDesde === 1 ? " día" : " días")}.{diasDesde > 7 ? " Conviene hacer una nueva." : ""}</Aviso>
        )}
        <div style={{display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", marginTop: 12}}>
          <Boton primario onClick={hacerCopia} disabled={haciendo}>{haciendo ? "Leyendo datos…" : "Preparar copia de seguridad"}</Boton>
          {copia ? <Boton onClick={descargarCopia}>⬇ Descargar ({copia.kb} KB)</Boton> : null}
          {puedeCompartir ? <Boton onClick={compartirCopia}>Compartir</Boton> : null}
        </div>
        {msgCopia ? <Aviso tipo={msgCopia.tipo}>{msgCopia.texto}</Aviso> : null}
        {copia ? (
          <div style={{marginTop: 12, fontSize: 12, color: T.inkMid}}>
            <div style={{marginBottom: 6, color: T.ok}}>✓ Copia lista: {copia.nombre}</div>
            <div style={{display: "grid", gridTemplateColumns: mob ? "1fr" : "1fr 1fr", gap: "2px 16px"}}>
              {TABLAS.map(t => <div key={t.clave}>{t.nombre}: <strong>{resumenDe(copia.tablas[t.clave])}</strong></div>)}
            </div>
            {copia.omitidas.length > 0 ? <div style={{marginTop: 6, color: T.warn}}>No incluidas (todavía no existen en Supabase): {copia.omitidas.join(", ")}.</div> : null}
          </div>
        ) : null}
      </Tarjeta>

      <Tarjeta titulo="Exportar a Excel (CSV)">
        <div style={{fontSize: 13, color: T.inkMid, lineHeight: 1.6, marginBottom: 12}}>Descarga una tabla en un archivo que se abre con Excel. Sirve para revisar, completar o corregir datos, y también como modelo para importar.</div>
        <div style={{display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center"}}>
          <select value={tablaCsv} onChange={e => { setTablaCsv(e.target.value); setImp(null); setMsgCsv(null); setMsgImp(null); }} style={selStyle}>
            {TABLAS.filter(t => ["artesanas", "clientes", "pedidos", "lanas", "stock_prendas", "proveedores", "comprobantes", "pagos_artesanas"].indexOf(t.clave) >= 0).map(t => <option key={t.clave} value={t.clave}>{t.nombre}</option>)}
          </select>
          <Boton onClick={exportarCsv}>⬇ Exportar a Excel</Boton>
        </div>
        {msgCsv ? <Aviso tipo={msgCsv.tipo}>{msgCsv.texto}</Aviso> : null}
      </Tarjeta>

      <Tarjeta titulo="Importar desde Excel (CSV)">
        <div style={{fontSize: 13, color: T.inkMid, lineHeight: 1.6, marginBottom: 12}}>
          Cargá muchos registros de una vez. Cómo hacerlo: (1) cargá un registro de ejemplo en la app, (2) exportá esa tabla a Excel, (3) completá las filas con tus datos sin cambiar los títulos de las columnas, (4) guardalo como <strong>CSV</strong> y subilo acá.
        </div>
        <div style={{display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", marginBottom: 10}}>
          <select value={tablaCsv} onChange={e => { setTablaCsv(e.target.value); setImp(null); setMsgImp(null); }} style={selStyle}>
            {IMPORTABLES.map(c => <option key={c} value={c}>{nombreDe(c)}</option>)}
          </select>
          <input type="file" accept=".csv,text/csv" onChange={alElegirCsv} style={{fontSize: 12}}/>
        </div>
        {IMPORTABLES.indexOf(tablaCsv) < 0 ? <Aviso tipo="info">La importación está disponible para: {IMPORTABLES.map(nombreDe).join(", ")}. Elegí una de esas tablas.</Aviso> : null}
        {msgImp ? <Aviso tipo={msgImp.tipo}>{msgImp.texto}</Aviso> : null}

        {imp && IMPORTABLES.indexOf(tablaCsv) >= 0 ? (
          <div style={{marginTop: 12}}>
            <div style={{fontSize: 12, color: T.inkMid, marginBottom: 8}}>Archivo: <strong>{imp.archivo}</strong> · {imp.registros.length} filas · {imp.usadas.length} columnas reconocidas</div>
            {imp.desconocidas.length > 0 ? <Aviso tipo="warn">Columnas que no existen en la app (se ignoran): {imp.desconocidas.join(", ")}.</Aviso> : null}
            {imp.errores.length > 0 ? (
              <Aviso tipo="error">
                <strong>Hay datos para corregir antes de importar:</strong>
                {imp.errores.slice(0, 6).map((e, i) => <div key={i}>• {e}</div>)}
                {imp.errores.length > 6 ? <div>… y {imp.errores.length - 6} más.</div> : null}
              </Aviso>
            ) : null}
            {imp.conocidas.indexOf("nombre") >= 0 ? (
              <div style={{margin: "12px 0 8px", fontSize: 12, color: T.inkMid}}>
                Si ya existe alguien con el mismo nombre:
                <div style={{display: "flex", gap: 14, flexWrap: "wrap", marginTop: 6}}>
                  <label style={{cursor: "pointer"}}><input type="radio" checked={modoImp === "nuevos"} onChange={() => setModoImp("nuevos")}/> Dejarlo como está (omitir)</label>
                  <label style={{cursor: "pointer"}}><input type="radio" checked={modoImp === "actualizar"} onChange={() => setModoImp("actualizar")}/> Actualizar con los datos del archivo</label>
                </div>
              </div>
            ) : null}
            <div style={{overflowX: "auto", border: "1px solid " + T.borderLt, borderRadius: 2, marginBottom: 10}}>
              <table style={{borderCollapse: "collapse", fontSize: 11, width: "100%"}}>
                <thead><tr>{imp.usadas.map(k => <th key={k} style={{textAlign: "left", padding: "5px 8px", background: T.bg, borderBottom: "1px solid " + T.border, whiteSpace: "nowrap"}}>{k}</th>)}</tr></thead>
                <tbody>
                  {imp.registros.slice(0, 5).map((r, i) => (
                    <tr key={i}>{imp.usadas.map(k => <td key={k} style={{padding: "4px 8px", borderBottom: "1px solid " + T.borderLt, whiteSpace: "nowrap"}}>{typeof r.reg[k] === "object" ? JSON.stringify(r.reg[k]) : String(r.reg[k])}</td>)}</tr>
                  ))}
                </tbody>
              </table>
            </div>
            {imp.registros.length > 5 ? <div style={{fontSize: 10, color: T.inkLt, marginBottom: 8}}>Se muestran las primeras 5 filas.</div> : null}
            {plan ? <div style={{fontSize: 12, color: T.inkMid, marginBottom: 10}}>Resultado: <strong>{plan.nuevos}</strong> nuevos · <strong>{plan.actualizados}</strong> actualizados · <strong>{plan.omitidos}</strong> omitidos.</div> : null}
            <Boton primario onClick={importar} disabled={importando || imp.errores.length > 0}>{importando ? "Importando…" : "Importar " + (plan ? plan.nuevos + plan.actualizados : 0) + " registros"}</Boton>
            <div style={{fontSize: 10, color: T.inkLt, marginTop: 8}}>Antes de importar se descarga una copia de seguridad de todo, por si hace falta volver atrás.</div>
          </div>
        ) : null}
      </Tarjeta>

      <Tarjeta titulo="Restaurar desde una copia">
        <Aviso tipo="warn"><strong>Ojo:</strong> restaurar reemplaza los datos actuales por los de la copia. Antes se descarga automáticamente una copia de lo que hay ahora.</Aviso>
        <div style={{marginTop: 12}}>
          <input type="file" accept=".json,application/json" onChange={alElegirRestaurar} style={{fontSize: 12}}/>
        </div>
        {msgRest ? <Aviso tipo={msgRest.tipo}>{msgRest.texto}</Aviso> : null}
        {rest ? (
          <div style={{marginTop: 12}}>
            <div style={{fontSize: 12, color: T.inkMid, marginBottom: 8}}>Copia: <strong>{rest.nombre}</strong>{rest.fecha ? " · hecha el " + new Date(rest.fecha).toLocaleString("es-UY") : ""}</div>
            <div style={{fontSize: 11, color: T.inkMid, marginBottom: 6}}>Qué restaurar:</div>
            <div style={{display: "grid", gridTemplateColumns: mob ? "1fr" : "1fr 1fr", gap: "4px 16px", marginBottom: 12}}>
              {TABLAS.map(t => {
                const hay = rest.tablas[t.clave] !== undefined && rest.tablas[t.clave] !== null;
                return (
                  <label key={t.clave} style={{fontSize: 12, color: hay ? T.ink : T.inkLt, cursor: hay ? "pointer" : "default"}}>
                    <input type="checkbox" disabled={!hay} checked={!!rest.sel[t.clave]} onChange={e => setRest({...rest, sel: {...rest.sel, [t.clave]: e.target.checked}})}/> {t.nombre} <span style={{color: T.inkLt}}>({hay ? resumenDe(rest.tablas[t.clave]) : "no está en la copia"})</span>
                  </label>
                );
              })}
            </div>
            <div style={{fontSize: 12, color: T.inkMid, marginBottom: 6}}>Para confirmar, escribí <strong>RESTAURAR</strong>:</div>
            <div style={{display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center"}}>
              <input value={confirmacion} onChange={e => setConfirmacion(e.target.value)} style={{padding: "8px 12px", border: "1px solid " + T.border, borderRadius: 2, fontSize: 13, fontFamily: "inherit", width: 160}}/>
              <Boton peligro onClick={restaurar} disabled={restaurando || confirmacion.trim().toUpperCase() !== "RESTAURAR" || !Object.keys(rest.sel).some(k => rest.sel[k])}>{restaurando ? "Restaurando…" : "Restaurar"}</Boton>
            </div>
          </div>
        ) : null}
      </Tarjeta>
    </div>
  );
}
