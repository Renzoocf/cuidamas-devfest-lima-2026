import datosAbiertos from "../data/cuidamas_datos_abiertos.json";
import { COORD_DISTRITOS, centrosDeZona } from "./geo";

// Controles CRED mensuales del primer año (mes 1 a 11), como en los datos demo.
export const CONTROLES_PRIMER_ANO = 11;
export const EDAD_MAXIMA_MESES = 59; // CRED acompaña a menores de 5 años

export const SEGUROS = [
  { id: "SIS", etiqueta: "SIS" },
  { id: "ESSALUD", etiqueta: "EsSalud" },
  { id: "PRIVADO", etiqueta: "Privado" },
  { id: "NINGUNO", etiqueta: "Sin seguro" },
];

/** "05/01/2024" o "5-1-2024" → Date (00:00 local) o null si no es válida. */
export function parsearFecha(texto) {
  const m = /^\s*(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{4})\s*$/.exec(String(texto || ""));
  if (!m) return null;
  const [d, mes, a] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const f = new Date(a, mes - 1, d);
  if (f.getFullYear() !== a || f.getMonth() !== mes - 1 || f.getDate() !== d) return null;
  return f;
}

/** Meses cumplidos entre el nacimiento y hoy. */
export function edadEnMeses(nacimiento, hoy = new Date()) {
  let meses =
    (hoy.getFullYear() - nacimiento.getFullYear()) * 12 +
    (hoy.getMonth() - nacimiento.getMonth());
  if (hoy.getDate() < nacimiento.getDate()) meses -= 1;
  return meses;
}

/** Escribe la fecha como DD/MM/AAAA mientras la persona teclea. */
export function formatearFechaEscrita(texto) {
  const d = String(texto || "").replace(/\D/g, "").slice(0, 8);
  if (d.length <= 2) return d;
  if (d.length <= 4) return `${d.slice(0, 2)}/${d.slice(2)}`;
  return `${d.slice(0, 2)}/${d.slice(2, 4)}/${d.slice(4)}`;
}

/**
 * Valida los datos del bebé. Devuelve { campo: mensaje } con los errores
 * (vacío si todo está bien).
 */
export function validarBebe({ nombre, sexo, fechaNacimiento, controles, seguro }) {
  const errores = {};
  if (String(nombre || "").trim().length < 2) {
    errores.nombre = "Escribe el nombre de tu bebé.";
  }
  if (!sexo) errores.sexo = "Elige niña o niño.";
  const f = parsearFecha(fechaNacimiento);
  if (!f) {
    errores.fecha = "Escribe la fecha como DD/MM/AAAA.";
  } else {
    const edad = edadEnMeses(f);
    if (f > new Date()) errores.fecha = "La fecha no puede ser futura.";
    else if (edad > EDAD_MAXIMA_MESES) {
      errores.fecha = "CuidaMás acompaña a menores de 5 años.";
    } else if (controles > Math.min(CONTROLES_PRIMER_ANO, Math.max(edad, 0))) {
      errores.controles = `Con ${edad} ${edad === 1 ? "mes" : "meses"} puede tener como máximo ${Math.min(
        CONTROLES_PRIMER_ANO,
        Math.max(edad, 0)
      )} controles mensuales.`;
    }
  }
  if (!seguro) errores.seguro = "Elige el tipo de seguro.";
  return errores;
}

/**
 * Perfil del bebé con la misma forma que los pacientes demo, para que todas
 * las pantallas lo usen igual. La edad se calcula hoy, no al registrarse.
 */
export function perfilDesdeUsuario(usuario) {
  const b = usuario?.bebe;
  if (!b) return null;
  const nacimiento = parsearFecha(b.fechaNacimiento);
  if (!nacimiento) return null;
  const edad = Math.max(0, edadEnMeses(nacimiento));
  const completados = Math.min(CONTROLES_PRIMER_ANO, Math.max(0, Number(b.controles) || 0));
  const provincia = String(usuario.provincia || "").toUpperCase();
  const distrito = String(usuario.distrito || "").toUpperCase() || null;
  // Establecimiento de referencia: el de mayor categoría del propio distrito;
  // si el distrito no tiene ninguno, el más cercano de la provincia.
  const lista = datosAbiertos.establecimientos_salud;
  const hayEnDistrito = distrito && lista.some((c) => c.distrito === distrito);
  const origen = COORD_DISTRITOS[distrito] || null;
  const centro =
    (hayEnDistrito
      ? centrosDeZona(distrito, provincia, null, 1)[0]
      : centrosDeZona(provincia, provincia, origen, 1)[0]) || null;
  const dengue =
    Boolean(centro?.zona_priorizada_dengue) ||
    (datosAbiertos.resumen_estadistico?.zonas_priorizadas_dengue || []).includes(provincia);

  return {
    id: `BEB-${String(usuario.id || usuario.documento || "").slice(0, 8)}`,
    origen: "registro",
    alias: String(b.nombre).trim(),
    sexo: b.sexo,
    fecha_nac: b.fechaNacimiento,
    edad_meses: edad,
    peso_nacimiento_g: null,
    seguro: b.seguro,
    provincia,
    distrito: distrito || centro?.distrito || null,
    establecimiento_origen: centro?.nombre || null,
    categoria_establecimiento: centro?.categoria || null,
    zona_priorizada_dengue: dengue,
    controles_completados: completados,
    controles_pendientes: CONTROLES_PRIMER_ANO - completados,
    estado_cred: completados >= CONTROLES_PRIMER_ANO ? "COMPLETO" : "INCOMPLETO",
    // Se asume que los controles hechos son los primeros meses; sin fecha exacta.
    historial_cred: Array.from({ length: CONTROLES_PRIMER_ANO }, (_, i) => ({
      mes: i + 1,
      completado: i < completados,
      fecha: null,
    })),
  };
}
