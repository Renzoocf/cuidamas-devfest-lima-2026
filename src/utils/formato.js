/*
 * Formato de datos para mostrar en pantalla.
 * El dataset de Datos Abiertos viene en MAYÚSCULAS y con números crudos:
 * estas funciones lo vuelven legible y consistente en toda la app.
 */

const MINUSCULAS = new Set(["de", "del", "la", "las", "los", "y", "el", "en"]);
const SIGLAS = new Set(["SIS", "CRED", "IPRESS", "MINSA", "DIRESA", "ESSALUD", "II", "I", "SPR", "APO", "IPV", "HVB", "BCG", "DPT", "AMA"]);

/** "LA LIBERTAD" → "La Libertad"; respeta siglas como SIS o CRED. */
export function titulo(texto = "") {
  return String(texto)
    .trim()
    .split(/\s+/)
    .map((palabra, i) => {
      if (SIGLAS.has(palabra.toUpperCase())) return palabra.toUpperCase();
      const p = palabra.toLowerCase();
      if (i > 0 && MINUSCULAS.has(p)) return p;
      return p.charAt(0).toUpperCase() + p.slice(1);
    })
    .join(" ");
}

/** "MAZAMARI", "SATIPO" → "Mazamari, Satipo". */
export function lugar(distrito, provincia) {
  return [distrito, provincia].filter(Boolean).map(titulo).join(", ");
}

/** 19686 → "19,686" (formato es-PE). */
export function num(valor) {
  const n = Number(valor);
  return Number.isFinite(n) ? n.toLocaleString("es-PE") : "—";
}

/** Porcentaje con un decimal siempre: 36 → "36.0%", 0.396 (ratio) no: pasar 39.6. */
export function pct(valor, decimales = 1) {
  const n = Number(valor);
  return Number.isFinite(n) ? `${n.toFixed(decimales)}%` : "—";
}

/** "11 meses", "1 mes". */
export function meses(n) {
  return `${n} ${Number(n) === 1 ? "mes" : "meses"}`;
}
