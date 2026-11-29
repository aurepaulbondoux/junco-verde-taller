// Punto de entrada común: elige la biblioteca de tejido o de crochet según la técnica.
import * as T from "./puntosLib.js";
import * as C from "./crochetLib.js";

// Los puntos de crochet quedan registrados en POR_ID al cargar crochetLib.js
export const POR_ID = T.POR_ID;
export const dibujarPunto = T.dibujarPunto;
export const dibujarGrafico = T.dibujarGrafico;
export const margenes = T.margenes;
export const codificar = T.codificar;
export const decodificar = T.decodificar;
export const espejarId = T.espejarId;
export const POR_CLAVE_PALETA = Object.assign({}, T.POR_CLAVE_PALETA, C.POR_CLAVE_PALETA);

// Un gráfico es de crochet si lo indica su técnica o, si no se indica, si usa puntos de crochet (identificadores desde 100)
export function esCrochet(grid) {
  for (let y = 0; y < grid.length; y++) {
    for (let x = 0; x < grid[y].length; x++) {
      if (grid[y][x] >= 100) return true;
    }
  }
  return false;
}
const usaCrochet = (grid, tecnica) => (tecnica ? tecnica === "crochet" : esCrochet(grid));

export function generar(grid, modo, tecnica) {
  return usaCrochet(grid, tecnica) ? C.generar(grid, modo) : T.generar(grid, modo);
}
export function leyendaDe(grid, tecnica) {
  return usaCrochet(grid, tecnica) ? C.leyendaDe(grid) : T.leyendaDe(grid);
}
export function paletaDe(tecnica) { return tecnica === "crochet" ? C.PALETA : T.PALETA; }
export function gruposDe(tecnica) { return tecnica === "crochet" ? C.GRUPOS : T.GRUPOS; }
export function plantillasDe(tecnica) { return tecnica === "crochet" ? C.PLANTILLAS : T.PLANTILLAS; }
export function construirPlantilla(pl, ancho) {
  return pl.tecnica === "crochet" ? C.construirPlantilla(pl, ancho) : T.construirPlantilla(pl, ancho);
}
// Punto con el que se rellena un gráfico en blanco
export function idBase(tecnica) { return tecnica === "crochet" ? C.ID_BASE : 0; }

// Texto sobre cómo se lee el gráfico
export function notaLectura(tecnica, modo) {
  if (tecnica === "crochet") {
    return modo === "redondo"
      ? "Fila 1 = la de abajo. Los puntos se numeran de derecha a izquierda. Todas las vueltas se trabajan de derecha a izquierda."
      : "Fila 1 = la de abajo. Los puntos se numeran de derecha a izquierda. Las filas impares se trabajan de derecha a izquierda y las pares, de izquierda a derecha (se gira la labor al terminar cada fila).";
  }
  return modo === "redondo"
    ? "Fila 1 = la de abajo. Los puntos se numeran de derecha a izquierda. Todas las vueltas se leen de derecha a izquierda."
    : "Fila 1 = la de abajo. Los puntos se numeran de derecha a izquierda. Las filas del derecho (impares) se leen de derecha a izquierda y las del revés (pares), de izquierda a derecha.";
}
