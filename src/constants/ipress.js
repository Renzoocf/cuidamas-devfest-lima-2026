/*
 * Niveles de atención IPRESS y servicios referenciales por categoría.
 *
 * El dataset de Datos Abiertos (DIRESA Junín) solo trae la categoría del
 * establecimiento (I-1 … II-2), no sus especialidades. Los servicios de abajo
 * son los que la norma de categorías del MINSA (NTS N° 021-MINSA) asocia a
 * cada nivel: sirven como guía, no garantizan que el servicio esté disponible
 * hoy. La UI lo indica y recomienda confirmar con el establecimiento.
 */

export const ORDEN_CATEGORIAS = ["I-1", "I-2", "I-3", "I-4", "II-1", "II-2"];

export function rangoCategoria(categoria) {
  const i = ORDEN_CATEGORIAS.indexOf(categoria);
  return i === -1 ? 0 : i;
}

// Lo que una familia o promotor necesita resolver, de lo más común a lo más complejo.
// `desde`: categoría mínima que normalmente ofrece el servicio.
export const SERVICIOS = [
  { id: "vacunas", label: "Vacunas y CRED", corto: "Vacunas y CRED", desde: "I-1" },
  { id: "medico", label: "Consulta médica", corto: "Médico", desde: "I-2" },
  { id: "laboratorio", label: "Laboratorio y nutrición", corto: "Laboratorio", desde: "I-3" },
  { id: "parto", label: "Parto e internamiento", corto: "Internamiento", desde: "I-4" },
  { id: "pediatria", label: "Pediatra y emergencia", corto: "Pediatra", desde: "II-1" },
];

export function serviciosDe(categoria) {
  const r = rangoCategoria(categoria);
  return SERVICIOS.filter((s) => r >= rangoCategoria(s.desde));
}

export function ofreceServicio(categoria, servicioId) {
  const s = SERVICIOS.find((x) => x.id === servicioId);
  return !s || rangoCategoria(categoria) >= rangoCategoria(s.desde);
}

// Grupos que se muestran como secciones de la lista (de mayor a menor capacidad).
export const TIPOS = [
  {
    id: "hospital",
    titulo: "Hospitales",
    detalle: "Pediatría, emergencia y casos que requieren especialista",
    categorias: ["II-1", "II-2"],
  },
  {
    id: "centro",
    titulo: "Centros de salud",
    detalle: "Médico, laboratorio y, en los I-4, internamiento y partos",
    categorias: ["I-3", "I-4"],
  },
  {
    id: "puesto",
    titulo: "Puestos de salud",
    detalle: "Vacunas y controles CRED cerca de casa",
    categorias: ["I-1", "I-2"],
  },
];

const DESCRIPCION = {
  "I-1": "Puesto de salud",
  "I-2": "Puesto de salud con médico",
  "I-3": "Centro de salud",
  "I-4": "Centro de salud con internamiento",
  "II-1": "Hospital general",
  "II-2": "Hospital especializado",
};

export function describirCategoria(categoria) {
  return DESCRIPCION[categoria] || "Establecimiento de salud";
}

export function tipoDe(categoria) {
  return TIPOS.find((t) => t.categorias.includes(categoria)) || TIPOS[2];
}

// Se mantiene el export para no romper imports existentes.
export { titulo } from "../utils/formato";
