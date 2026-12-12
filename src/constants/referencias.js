// Fuentes que el asistente puede citar. La IA solo devuelve los ids de esta
// lista, así no inventa enlaces. Metas y datos ODS 3 resumidos de la página de la ONU
// (https://www.un.org/sustainabledevelopment/es/health/), revisada el 12/12/2026.

export const REFERENCIAS = {
  ods3: {
    titulo: "ONU · Objetivo 3: Salud y bienestar",
    url: "https://www.un.org/sustainabledevelopment/es/health/",
  },
  informe_ods_2023: {
    titulo: "ONU · Informe de los ODS 2023",
    url: "https://unstats.un.org/sdgs/report/2023/The-Sustainable-Development-Goals-Report-2023_Spanish.pdf",
  },
  oms_ninez: {
    titulo: "OMS · Reducción de la mortalidad en la niñez",
    url: "https://www.who.int/es/news-room/fact-sheets/detail/children-reducing-mortality",
  },
  datos_cred: {
    titulo: "DIRESA Junín · Controles CRED en menores de 1 año (Datos Abiertos Perú, 2024-2025)",
    url: "https://www.datosabiertos.gob.pe/",
  },
  esquema_minsa: {
    titulo: "MINSA · Esquema nacional de vacunación (resumen incluido en la app)",
    url: null,
  },
};

// Metas del ODS 3 relacionadas con CuidaMás (resumen).
export const METAS_ODS3 = {
  "3.2": "Fin de las muertes evitables de recién nacidos y menores de 5 años (neonatal ≤ 12 y menores de 5 ≤ 25 por cada 1 000 nacidos vivos, al 2030)",
  "3.3": "Fin de las epidemias de enfermedades transmisibles y tropicales desatendidas, como el dengue",
  "3.8": "Cobertura sanitaria universal: servicios esenciales y vacunas seguras y asequibles para todos",
  "3.b": "Acceso a vacunas y medicamentos esenciales asequibles",
  "3.d": "Alerta temprana y gestión de riesgos para la salud",
};

// Datos destacados de la ONU (Informe de los ODS 2023), usados como contexto.
export const DATOS_ODS3 = [
  "146 de 200 países o zonas ya cumplen o van camino de cumplir la meta de mortalidad en menores de 5 años.",
  "La vacunación infantil tuvo el mayor descenso en unos 30 años, y deja a millones de niños expuestos a enfermedades prevenibles.",
  "Al menos una enfermedad tropical desatendida fue eliminada en 47 países.",
  "La cobertura de salud materna e infantil es mayor en hogares urbanos, con más ingresos y más educación.",
];

export function referenciaDe(id) {
  return REFERENCIAS[id] ? { id, ...REFERENCIAS[id] } : null;
}
