import datosAbiertos from "../data/cuidamas_datos_abiertos.json";
import { DATOS_ODS3, METAS_ODS3, REFERENCIAS } from "../constants/referencias";

const API_KEY = process.env.EXPO_PUBLIC_GEMINI_API_KEY;

// Modelo principal: rápido (~2-4 s) y con memoria de conversación en el servidor.
export const MODEL = "gemini-3.5-flash-lite";
// Respaldo si el principal falla o está saturado.
export const FALLBACK_MODEL = "gemma-4-31b-it";

// Interactions API: guarda la conversación en el servidor. Desde el segundo
// mensaje solo se envía la pregunta nueva + previous_interaction_id.
const API_URL = "https://generativelanguage.googleapis.com/v1beta/interactions";
const TIMEOUT_MS = 20000;
const TIMEOUT_RESPALDO_MS = 30000;
// Turnos que se reenvían cuando no hay memoria en el servidor (respaldo).
const MAX_TURNOS_HISTORIAL = 6;

const PROVINCIAS_JUNIN = [
  "HUANCAYO",
  "SATIPO",
  "CHANCHAMAYO",
  "TARMA",
  "JAUJA",
  "CHUPACA",
  "CONCEPCION",
  "JUNIN",
  "YAULI",
];

const DISTRITO_A_PROVINCIA = {
  "LA MERCED": "CHANCHAMAYO",
  PICHANAQUI: "CHANCHAMAYO",
  "SAN RAMON": "CHANCHAMAYO",
  PERENE: "CHANCHAMAYO",
  MAZAMARI: "SATIPO",
  PANGOA: "SATIPO",
  "RIO NEGRO": "SATIPO",
  "RIO TAMBO": "SATIPO",
  "EL TAMBO": "HUANCAYO",
  CHILCA: "HUANCAYO",
  PILCOMAYO: "HUANCAYO",
  HUANCAN: "HUANCAYO",
  "LA OROYA": "YAULI",
};

const PRIORIDAD_CATEGORIA = {
  "II-2": 6,
  "II-1": 5,
  "I-4": 4,
  "I-3": 3,
  "I-2": 2,
  "I-1": 1,
};

const ESQUEMA_MINSA_REFERENCIA = `
ESQUEMA CRED Y VACUNACIÓN MINSA PERÚ (0 a 15 meses):
- Recién nacido: BCG (tuberculosis grave) + HVB (hepatitis B).
- Meses 1 a 11: 1 control CRED mensual obligatorio (11 controles en el primer año de vida).
- 2 meses y 4 meses: Pentavalente (1ra y 2da), IPV/Polio inyectable (1ra y 2da), Rotavirus (1ra y 2da), Neumococo (1ra y 2da).
- 6 meses: Pentavalente (3ra), APO/Polio oral (3ra), Influenza pediátrica (1ra dosis).
- 7 meses: Influenza pediátrica (2da dosis).
- 12 meses: SPR (Sarampión, Paperas, Rubéola - 1ra), Neumococo (3ra dosis), Varicela (1ra dosis), Influenza anual.
- 15 meses: Antiamarílica (Fiebre Amarilla, dosis única obligatoria en zonas endémicas como Satipo y Chanchamayo).
`.trim();

const IDS_REFERENCIAS = Object.keys(REFERENCIAS);
const IDS_METAS = Object.keys(METAS_ODS3);

// Instrucciones de sistema: cortas, se envían en cada turno.
const INSTRUCCIONES = `
Eres el asistente de CuidaMás: orientas a familias y promotores de salud de Junín (Perú) sobre controles CRED y vacunas del esquema MINSA. Contribuyes al ODS 3 (Salud y bienestar).
Habla en español sencillo, cálido y concreto. Frases cortas.

REGLAS:
1. Responde exactamente lo que pregunta el último mensaje del usuario. Usa la conversación previa como memoria; no repitas un plan ya entregado salvo que lo pidan.
2. "tipo": "plan" solo si el usuario pide un plan, un análisis completo o qué controles o vacunas le faltan. En ese caso llena las listas.
   "tipo": "respuesta" para cualquier otra pregunta: contesta en "respuesta" (máximo 6 oraciones o viñetas con "• ") y deja las listas vacías.
3. No diagnostiques ni recetes medicamentos. Ante signos de alarma (fiebre alta, convulsiones, dificultad para respirar, no quiere lactar, decaimiento) indica ir de inmediato a emergencia.
4. Recomienda solo establecimientos que aparezcan en el contexto, con su nombre real.
5. En SATIPO o CHANCHAMAYO, si es pertinente, menciona la prevención del dengue y la vacuna antiamarílica a los 15 meses.
6. Si hay foto del carné, usa los datos legibles; si no se lee, dilo.
7. "metas_ods": de 1 a 2 metas del ODS 3 a las que aporta DIRECTAMENTE tu respuesta (la principal primero), de esta lista: ${IDS_METAS.join(", ")}.
8. "referencias": de 1 a 3 ids que respalden tu respuesta, solo de esta lista: ${IDS_REFERENCIAS.join(", ")}.
9. "nivel_riesgo": ALTO, MEDIO o BAJO si evalúas a un niño; NINGUNO si es una pregunta general.
10. Si hay UBICACIÓN DEL USUARIO, recomienda primero los establecimientos cercanos de esa lista y menciona la distancia aproximada. Si preguntan dónde ir y NO hay ubicación, sugiere tocar «Compartir mi ubicación» para ver los centros más cercanos y la ruta.
11. "aviso_sugerido": déjalo vacío.

Devuelve solo un objeto JSON con las claves: tipo, respuesta, nivel_riesgo, controles_y_vacunas_pendientes, plan_catch_up, alerta_epidemiologica {activa, titulo, mensaje}, establecimientos_recomendados [{nombre, categoria, distrito, motivo}], recomendacion_final, metas_ods, referencias, aviso_sugerido.
`.trim();

// Modo administrativo: apoyo a promotores y gestores de DIRESA.
const INSTRUCCIONES_ADMIN = `
Eres el asistente administrativo de CuidaMás para promotores de salud y gestores de DIRESA Junín (Perú). Ayudas a priorizar, planificar y reportar el seguimiento CRED y de vacunación. Contribuyes al ODS 3.
Habla en español profesional y directo. Usa cifras del contexto; no inventes datos. Si un dato no está en el contexto, dilo.

REGLAS:
1. Responde exactamente lo que pide el último mensaje. Usa la conversación previa como memoria.
2. "tipo": "plan" cuando pidan priorizar, una ruta de visitas, un plan de trabajo o un informe: pon las acciones ordenadas en "plan_catch_up" (cada una con quién, dónde y cuándo si aplica) y un resumen en "respuesta". "tipo": "respuesta" para preguntas puntuales (máximo 6 oraciones o viñetas con "• "), con listas vacías.
3. Para priorizar usa: % de brecha por provincia, zona priorizada de dengue, controles pendientes y edad del niño (más cerca de los 12 meses = más urgente).
4. Los pacientes del contexto son perfiles de demostración anonimizados: refiérete a ellos por su alias.
5. Si piden un aviso o mensaje para familias, escríbelo en "aviso_sugerido": máximo 3 oraciones, cálido, sin datos personales, que indique qué hacer (acudir con el carné y DNI; atención gratuita con SIS). Si no lo piden, déjalo vacío.
6. "establecimientos_recomendados": solo del contexto, si ayudan a la respuesta.
7. "nivel_riesgo": NINGUNO salvo que evalúes a un paciente concreto.
8. "controles_y_vacunas_pendientes", "alerta_epidemiologica" y "recomendacion_final": úsalos solo si aportan.
9. "metas_ods": de 1 a 2 metas de esta lista: ${IDS_METAS.join(", ")}. "referencias": de 1 a 3 ids de esta lista: ${IDS_REFERENCIAS.join(", ")}.

Devuelve solo un objeto JSON con las claves: tipo, respuesta, nivel_riesgo, controles_y_vacunas_pendientes, plan_catch_up, alerta_epidemiologica {activa, titulo, mensaje}, establecimientos_recomendados [{nombre, categoria, distrito, motivo}], recomendacion_final, metas_ods, referencias, aviso_sugerido.
`.trim();

const LISTA_TEXTO = { type: "array", items: { type: "string" } };

const ESQUEMA_RESPUESTA = {
  type: "object",
  properties: {
    tipo: { type: "string", enum: ["plan", "respuesta"] },
    respuesta: { type: "string" },
    nivel_riesgo: { type: "string", enum: ["ALTO", "MEDIO", "BAJO", "NINGUNO"] },
    controles_y_vacunas_pendientes: LISTA_TEXTO,
    plan_catch_up: LISTA_TEXTO,
    alerta_epidemiologica: {
      type: "object",
      properties: {
        activa: { type: "boolean" },
        titulo: { type: "string" },
        mensaje: { type: "string" },
      },
    },
    establecimientos_recomendados: {
      type: "array",
      items: {
        type: "object",
        properties: {
          nombre: { type: "string" },
          categoria: { type: "string" },
          distrito: { type: "string" },
          motivo: { type: "string" },
        },
      },
    },
    recomendacion_final: { type: "string" },
    metas_ods: { type: "array", items: { type: "string", enum: IDS_METAS } },
    referencias: { type: "array", items: { type: "string", enum: IDS_REFERENCIAS } },
    aviso_sugerido: { type: "string" },
  },
  required: ["tipo", "respuesta", "nivel_riesgo", "metas_ods", "referencias"],
};

export function normalizarTexto(texto) {
  if (!texto) return "";
  return String(texto)
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toUpperCase()
    .trim();
}

/** Provincia mencionada en un texto (por nombre o por distrito), o null. */
export function detectarProvincia(texto) {
  const t = normalizarTexto(texto);
  if (!t) return null;
  for (const prov of PROVINCIAS_JUNIN) {
    if (t.includes(prov)) return prov;
  }
  for (const [distrito, prov] of Object.entries(DISTRITO_A_PROVINCIA)) {
    if (t.includes(distrito)) return prov;
  }
  return null;
}

function provinciaDelPaciente(perfil) {
  const p = normalizarTexto(perfil?.provincia);
  return PROVINCIAS_JUNIN.includes(p) ? p : null;
}

function obtenerCentrosCercanos(provincia) {
  return datosAbiertos.establecimientos_salud
    .filter((e) => normalizarTexto(e.provincia) === provincia)
    .sort(
      (a, b) =>
        (PRIORIDAD_CATEGORIA[b.categoria] || 0) -
        (PRIORIDAD_CATEGORIA[a.categoria] || 0)
    )
    .slice(0, 6);
}

/** Solo los datos del paciente que el modelo necesita (menos tokens). */
function compactarPaciente(p) {
  if (!p) return null;
  const hechos = (p.historial_cred || []).filter((h) => h.completado);
  return {
    // El nombre real de un bebé registrado no sale del dispositivo.
    alias: p.origen === "registro" ? "tu bebé" : p.alias,
    sexo: p.sexo,
    edad_meses: p.edad_meses,
    seguro: p.seguro,
    distrito: p.distrito,
    provincia: p.provincia,
    establecimiento_origen: p.establecimiento_origen,
    controles_cred: `${p.controles_completados} de 11`,
    meses_con_control: hechos.map((h) => h.mes),
    ultimo_control: hechos.length ? hechos[hechos.length - 1].fecha : null,
    zona_priorizada_dengue: Boolean(p.zona_priorizada_dengue),
  };
}

function contextoProvincia(provincia) {
  const stats = datosAbiertos.resumen_estadistico;
  const prov = stats.por_provincia.find(
    (p) => normalizarTexto(p.provincia) === provincia
  );
  const dengue = stats.zonas_priorizadas_dengue.includes(provincia);
  const centros = obtenerCentrosCercanos(provincia)
    .map((c) => `- ${c.nombre} (${c.categoria}, distrito ${c.distrito})`)
    .join("\n");
  return [
    `PROVINCIA ${provincia}: brecha CRED ${prov ? `${prov.porcentaje_brecha}% (${prov.incompletos} de ${prov.total} registros)` : "sin dato"}. Zona priorizada dengue y fiebre amarilla: ${dengue ? "SÍ" : "NO"}.`,
    `ESTABLECIMIENTOS EN ${provincia}:`,
    centros || "- Sin establecimientos registrados en la app",
  ].join("\n");
}

/** Contexto completo: se envía solo en el primer mensaje de la conversación. */
function contextoBase(perfil, provincia) {
  const stats = datosAbiertos.resumen_estadistico;
  const metas = Object.entries(METAS_ODS3)
    .map(([id, texto]) => `- ${id}: ${texto}`)
    .join("\n");
  return [
    "CONTEXTO (úsalo durante toda la conversación):",
    ESQUEMA_MINSA_REFERENCIA,
    `DATOS ABIERTOS DIRESA JUNÍN 2024-2025: ${stats.porcentaje_brecha}% de los registros de menores de 1 año tiene controles CRED incompletos (${stats.total_incompletos} de ${stats.total_registros}).`,
    contextoProvincia(provincia),
    `METAS ODS 3 RELACIONADAS:\n${metas}`,
    `DATOS ONU (Informe ODS 2023):\n${DATOS_ODS3.map((d) => `- ${d}`).join("\n")}`,
    perfil
      ? `PACIENTE:\n${JSON.stringify(compactarPaciente(perfil))}`
      : "MODO: consulta libre de una familia (sin paciente seleccionado).",
  ].join("\n\n");
}

function prepararImagen(imagenBase64) {
  if (!imagenBase64 || typeof imagenBase64 !== "string") return null;
  const match = imagenBase64.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,/);
  return {
    mime_type: match ? match[1] : "image/jpeg",
    data: imagenBase64.replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/, "").trim(),
  };
}

function lista(valor) {
  return Array.isArray(valor) ? valor.filter(Boolean) : [];
}

/** Convierte el texto del modelo en una respuesta con forma fija. */
export function parsearRespuestaIA(rawText) {
  const texto = (rawText || "").trim();
  const base = {
    tipo: "respuesta",
    respuesta: "",
    nivel_riesgo: "NINGUNO",
    controles_y_vacunas_pendientes: [],
    plan_catch_up: [],
    alerta_epidemiologica: { activa: false, titulo: "", mensaje: "" },
    establecimientos_recomendados: [],
    recomendacion_final: "",
    metas_ods: [],
    referencias: [],
    aviso_sugerido: "",
  };
  if (!texto) return { ...base, respuesta: "El modelo no devolvió contenido." };

  const sinFences = texto
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/```$/i, "")
    .trim();
  const intentos = [sinFences];
  const ini = sinFences.indexOf("{");
  const fin = sinFences.lastIndexOf("}");
  if (ini !== -1 && fin > ini) intentos.push(sinFences.slice(ini, fin + 1));

  for (const candidato of intentos) {
    try {
      const p = JSON.parse(candidato);
      if (!p || typeof p !== "object") continue;
      const esPlan = p.tipo === "plan";
      return {
        tipo: esPlan ? "plan" : "respuesta",
        respuesta: String(p.respuesta || p.resumen_estado || ""),
        nivel_riesgo: String(p.nivel_riesgo || "NINGUNO").toUpperCase(),
        controles_y_vacunas_pendientes: lista(p.controles_y_vacunas_pendientes),
        plan_catch_up: lista(p.plan_catch_up),
        alerta_epidemiologica: {
          activa: Boolean(p.alerta_epidemiologica?.activa),
          titulo: String(p.alerta_epidemiologica?.titulo || ""),
          mensaje: String(p.alerta_epidemiologica?.mensaje || ""),
        },
        establecimientos_recomendados: lista(p.establecimientos_recomendados),
        recomendacion_final: String(p.recomendacion_final || ""),
        metas_ods: lista(p.metas_ods).filter((m) => METAS_ODS3[m]),
        referencias: [...new Set(lista(p.referencias))].filter(
          (r) => REFERENCIAS[r]
        ),
        aviso_sugerido: String(p.aviso_sugerido || ""),
      };
    } catch {
      // siguiente variante
    }
  }
  return { ...base, respuesta: texto };
}

/** Resumen corto de una respuesta, para reenviar como memoria si hace falta. */
function resumirParaHistorial(r) {
  const partes = [r.respuesta];
  if (r.plan_catch_up.length) partes.push(`Plan: ${r.plan_catch_up.join("; ")}`);
  return partes.join(" ").slice(0, 600);
}

export function crearSesion(perfilPaciente = null, { modo = "familia" } = {}) {
  return {
    modo: modo === "admin" ? "admin" : "familia",
    perfilPaciente,
    interactionId: null, // id de la última interacción con memoria en el servidor
    provincia: provinciaDelPaciente(perfilPaciente),
    provinciasEnviadas: [],
    ubicacionEnviada: null, // firma de la última ubicación enviada al modelo
    historial: [], // [{ rol: "usuario" | "ia", texto }] versión corta
  };
}

/** Contexto para promotores: brecha por provincia, directorio y pacientes demo. */
function contextoAdmin() {
  const stats = datosAbiertos.resumen_estadistico;
  const provincias = [...stats.por_provincia]
    .sort((a, b) => b.porcentaje_brecha - a.porcentaje_brecha)
    .map(
      (p) =>
        `- ${p.provincia}: ${p.porcentaje_brecha}% (${p.incompletos} de ${p.total} registros incompletos)${p.zona_priorizada_dengue ? ", zona dengue" : ""}`
    )
    .join("\n");
  const porCategoria = {};
  for (const e of datosAbiertos.establecimientos_salud) {
    porCategoria[e.categoria] = (porCategoria[e.categoria] || 0) + 1;
  }
  const pacientes = datosAbiertos.pacientes_demo
    .map((p) => {
      const c = compactarPaciente(p);
      return `- ${c.alias}: ${c.edad_meses} meses, ${c.distrito}/${c.provincia}, CRED ${c.controles_cred}, último control ${c.ultimo_control || "sin registro"}, ${c.seguro}${c.zona_priorizada_dengue ? ", zona dengue" : ""}`;
    })
    .join("\n");
  const metas = Object.entries(METAS_ODS3)
    .map(([id, texto]) => `- ${id}: ${texto}`)
    .join("\n");
  return [
    "CONTEXTO ADMINISTRATIVO (úsalo durante toda la conversación):",
    `DATOS ABIERTOS DIRESA JUNÍN 2024-2025: ${stats.porcentaje_brecha}% de brecha regional (${stats.total_incompletos} de ${stats.total_registros} registros de menores de 1 año con CRED incompleto). Zonas priorizadas de dengue: ${stats.zonas_priorizadas_dengue.join(", ")}.`,
    `BRECHA POR PROVINCIA (mayor a menor):\n${provincias}`,
    `DIRECTORIO: ${datosAbiertos.establecimientos_salud.length} establecimientos. Por categoría: ${Object.entries(porCategoria).map(([k, v]) => `${k}: ${v}`).join(", ")}.`,
    `PACIENTES EN SEGUIMIENTO (demo anonimizada):\n${pacientes}`,
    ESQUEMA_MINSA_REFERENCIA,
    `METAS ODS 3 RELACIONADAS:\n${metas}`,
  ].join("\n\n");
}

function firmaUbicacion(u) {
  return u ? `${u.distrito}|${u.cercanos?.[0]?.renipress || ""}` : null;
}

/** Ubicación sin coordenadas: distrito aproximado y centros cercanos con distancia. */
function contextoUbicacion(u) {
  const centros = (u.cercanos || [])
    .map((c) => `- ${c.nombre} (${c.categoria}, distrito ${c.distrito}, ${c.provincia}) a ~${c.distanciaKm} km`)
    .join("\n");
  return [
    `UBICACIÓN DEL USUARIO (aproximada): distrito ${u.distrito || "desconocido"}, provincia ${u.provincia || "desconocida"}.${u.fueraDeJunin ? " Está fuera de Junín; estos son los establecimientos de Junín más cercanos." : ""}`,
    `ESTABLECIMIENTOS MÁS CERCANOS AL USUARIO:\n${centros}`,
  ].join("\n");
}

function construirEntrada({ sesion, texto, provincia, conMemoria, ubicacion }) {
  const bloques = [];
  const esAdmin = sesion.modo === "admin";
  const ubicacionNueva =
    ubicacion && (!conMemoria || firmaUbicacion(ubicacion) !== sesion.ubicacionEnviada);
  if (!conMemoria) {
    bloques.push(
      esAdmin ? contextoAdmin() : contextoBase(sesion.perfilPaciente, provincia)
    );
    const previos = sesion.historial.slice(-MAX_TURNOS_HISTORIAL);
    if (previos.length) {
      bloques.push(
        "CONVERSACIÓN PREVIA:\n" +
          previos
            .map((h) => `${h.rol === "usuario" ? "Usuario" : "Asistente"}: ${h.texto}`)
            .join("\n")
      );
    }
  } else if (!esAdmin && !sesion.provinciasEnviadas.includes(provincia)) {
    // El usuario habló de otra provincia: se agrega solo ese contexto.
    bloques.push(`CONTEXTO ADICIONAL:\n${contextoProvincia(provincia)}`);
  } else if (esAdmin && !sesion.provinciasEnviadas.includes(provincia) && texto && detectarProvincia(texto)) {
    bloques.push(`CONTEXTO ADICIONAL:\n${contextoProvincia(provincia)}`);
  }
  if (ubicacionNueva) bloques.push(contextoUbicacion(ubicacion));
  bloques.push(`MENSAJE DEL USUARIO:\n${texto}`);
  return bloques.join("\n\n");
}

/**
 * Envía un mensaje al asistente y devuelve la respuesta y la sesión actualizada.
 * La primera vez manda el contexto completo; después, solo la pregunta nueva.
 */
export async function enviarMensajeIA({
  sesion,
  mensaje,
  imagenBase64 = null,
  ubicacion = null,
}) {
  if (!API_KEY || API_KEY.includes("tu_api_key")) {
    throw new Error(
      "Falta configurar EXPO_PUBLIC_GEMINI_API_KEY en el archivo .env de cuidamas-app."
    );
  }

  // Sesiones guardadas antes de existir el modo admin se tratan como "familia".
  const actual = { ...crearSesion(null), ...(sesion || {}) };
  const texto =
    String(mensaje || "").trim() ||
    (imagenBase64
      ? "Revisa la foto del carné y dime qué controles o vacunas le faltan."
      : "Crea un plan para ponerse al día según su historial.");
  const provinciaUbicacion =
    ubicacion && !ubicacion.fueraDeJunin ? normalizarTexto(ubicacion.provincia) : null;
  const provincia =
    detectarProvincia(texto) ||
    (PROVINCIAS_JUNIN.includes(provinciaUbicacion) ? provinciaUbicacion : null) ||
    actual.provincia ||
    "HUANCAYO";
  const imagen = prepararImagen(imagenBase64);

  const intentos = [];
  if (actual.interactionId) {
    intentos.push({ modelo: MODEL, previo: actual.interactionId });
  }
  intentos.push({ modelo: MODEL, previo: null });
  intentos.push({ modelo: FALLBACK_MODEL, previo: null });

  let ultimoError = null;
  for (let i = 0; i < intentos.length; i++) {
    const intento = intentos[i];
    const conMemoria = Boolean(intento.previo);
    const entrada = construirEntrada({
      sesion: actual,
      texto,
      provincia,
      conMemoria,
      ubicacion,
    });
    try {
      const { id, texto: crudo } = await llamarInteraccion({
        modelo: intento.modelo,
        entrada,
        imagen,
        previo: intento.previo,
        modo: actual.modo,
      });
      const respuesta = parsearRespuestaIA(crudo);
      const usaMemoria = intento.modelo === MODEL;
      return {
        respuesta: {
          ...respuesta,
          modelo: intento.modelo,
          provincia,
          conMemoria,
        },
        sesion: {
          ...actual,
          // Tras usar el respaldo, el siguiente turno reenvía contexto + historial corto.
          interactionId: usaMemoria ? id : null,
          provincia,
          provinciasEnviadas: usaMemoria
            ? [...new Set([...(conMemoria ? actual.provinciasEnviadas : []), provincia])]
            : [],
          ubicacionEnviada: usaMemoria && ubicacion ? firmaUbicacion(ubicacion) : null,
          historial: [
            ...actual.historial,
            { rol: "usuario", texto: texto.slice(0, 400) },
            { rol: "ia", texto: resumirParaHistorial(respuesta) },
          ],
        },
      };
    } catch (error) {
      ultimoError = error;
      // La memoria del servidor expiró o no existe: se reintenta enviando el contexto.
      if (conMemoria && (error.status === 400 || error.status === 404)) continue;
      if (!error.reintentable) break;
      // Principal saturado o sin respuesta: pasa directo al modelo de respaldo.
      if (i < intentos.length - 2) i = intentos.length - 2;
    }
  }
  throw ultimoError;
}

async function llamarInteraccion({ modelo, entrada, imagen, previo, modo }) {
  const esPrincipal = modelo === MODEL;
  const body = {
    model: modelo,
    system_instruction: modo === "admin" ? INSTRUCCIONES_ADMIN : INSTRUCCIONES,
    input: imagen
      ? [{ type: "text", text: entrada }, { type: "image", ...imagen }]
      : entrada,
    generation_config: { temperature: 0.3 },
  };
  if (previo) body.previous_interaction_id = previo;
  if (esPrincipal) {
    body.response_mime_type = "application/json";
    body.response_format = ESQUEMA_RESPUESTA;
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(
    () => controller.abort(),
    esPrincipal ? TIMEOUT_MS : TIMEOUT_RESPALDO_MS
  );

  try {
    const res = await fetch(API_URL, {
      method: "POST",
      // La key va en header y no en la URL, para que no quede en logs ni historial.
      headers: { "Content-Type": "application/json", "x-goog-api-key": API_KEY },
      signal: controller.signal,
      body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));

    if (!res.ok) {
      const error = new Error(
        data.error?.message ||
          `Error de Google AI Studio (HTTP ${res.status}). Verifica tu API Key o cuota.`
      );
      error.status = res.status;
      error.reintentable = res.status === 429 || res.status >= 500;
      throw error;
    }

    // Solo el texto final del modelo (se ignoran los pasos de razonamiento).
    const pasos = Array.isArray(data.steps) ? data.steps : [];
    const texto = pasos
      .filter((s) => s.type === "model_output")
      .flatMap((s) => s.content || [])
      .concat((data.outputs || []).filter((o) => o.type === "text"))
      .filter((c) => c.type === "text" && c.text)
      .map((c) => c.text)
      .join("");
    return { id: data.id || null, texto };
  } catch (error) {
    if (error.name === "AbortError") {
      const agotado = new Error(
        "La consulta a CuidaMás IA tardó demasiado (tiempo agotado). Verifica tu conexión e intenta nuevamente."
      );
      agotado.reintentable = true;
      throw agotado;
    }
    if (error.status !== undefined) throw error;
    const red = new Error(
      error.message || "No se pudo conectar con el servicio de CuidaMás IA."
    );
    red.reintentable = true;
    throw red;
  } finally {
    clearTimeout(timeoutId);
  }
}
