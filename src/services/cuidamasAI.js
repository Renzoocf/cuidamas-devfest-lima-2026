import datosAbiertos from "../data/cuidamas_datos_abiertos.json";

const API_KEY = process.env.EXPO_PUBLIC_GEMINI_API_KEY;
// Usa "gemma-4-31b-it" (razonamiento + fotos + JSON), "gemma-4-26b-a4b-it" (más rápido) o "gemini-2.5-flash"
export const MODEL = "gemma-4-31b-it";

const TIMEOUT_MS = 25000;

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

export function normalizarTexto(texto) {
  if (!texto) return "";
  return String(texto)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase()
    .trim();
}

export function resolverProvincia(perfilPaciente, consultaUsuario) {
  if (perfilPaciente?.provincia) {
    const provPerfil = normalizarTexto(perfilPaciente.provincia);
    if (PROVINCIAS_JUNIN.includes(provPerfil)) return provPerfil;
  }

  const consultaNorm = normalizarTexto(consultaUsuario);
  if (consultaNorm) {
    for (const prov of PROVINCIAS_JUNIN) {
      if (consultaNorm.includes(prov)) return prov;
    }
    for (const [distrito, prov] of Object.entries(DISTRITO_A_PROVINCIA)) {
      if (consultaNorm.includes(distrito)) return prov;
    }
  }

  return "HUANCAYO";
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

function limpiarImagenBase64(imagenBase64) {
  if (!imagenBase64 || typeof imagenBase64 !== "string") return null;
  return imagenBase64.replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/, "").trim();
}

function parsearRespuestaIA(rawText, provinciaDetectada, modeloUsado = MODEL) {
  const texto = (rawText || "").trim();
  if (!texto) {
    return {
      estructurado: false,
      textoPlano: "El modelo no devolvió contenido.",
      provinciaDetectada,
      modeloUsado,
    };
  }

  // Extrae JSON incluso si viene envuelto en bloques markdown ```json ... ``` o con texto alrededor
  const sinFences = texto
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/```$/i, "")
    .trim();

  const intentos = [sinFences];
  const inicioLlave = sinFences.indexOf("{");
  const finLlave = sinFences.lastIndexOf("}");
  if (inicioLlave !== -1 && finLlave > inicioLlave) {
    intentos.push(sinFences.slice(inicioLlave, finLlave + 1));
  }

  for (const candidato of intentos) {
    try {
      const parsed = JSON.parse(candidato);
      if (parsed && typeof parsed === "object" && parsed.resumen_estado) {
        return {
          estructurado: true,
          data: {
            resumen_estado: String(parsed.resumen_estado || ""),
            nivel_riesgo: String(parsed.nivel_riesgo || "MEDIO").toUpperCase(),
            controles_y_vacunas_pendientes: Array.isArray(
              parsed.controles_y_vacunas_pendientes
            )
              ? parsed.controles_y_vacunas_pendientes
              : [],
            plan_catch_up: Array.isArray(parsed.plan_catch_up)
              ? parsed.plan_catch_up
              : [],
            alerta_epidemiologica: {
              activa: Boolean(parsed.alerta_epidemiologica?.activa),
              titulo: String(
                parsed.alerta_epidemiologica?.titulo || "Vigilancia preventiva"
              ),
              mensaje: String(parsed.alerta_epidemiologica?.mensaje || ""),
            },
            establecimientos_recomendados: Array.isArray(
              parsed.establecimientos_recomendados
            )
              ? parsed.establecimientos_recomendados
              : [],
            recomendacion_final: String(parsed.recomendacion_final || ""),
          },
          provinciaDetectada,
          modeloUsado,
        };
      }
    } catch {
      // Intenta la siguiente variante o cae en texto plano
    }
  }

  return {
    estructurado: false,
    textoPlano: texto,
    provinciaDetectada,
    modeloUsado,
  };
}

export async function analizarPerfilConIA({
  perfilPaciente = null,
  consultaUsuario = "",
  imagenBase64 = null,
  modelo = MODEL,
}) {
  if (!API_KEY || API_KEY.includes("tu_api_key")) {
    throw new Error(
      "Falta configurar EXPO_PUBLIC_GEMINI_API_KEY en el archivo .env de cuidamas-app."
    );
  }

  const modeloActivo = modelo || MODEL;
  const provincia = resolverProvincia(perfilPaciente, consultaUsuario);
  const centrosCercanos = obtenerCentrosCercanos(provincia);
  const statsRegionales = datosAbiertos.resumen_estadistico;
  const statsProvincia = statsRegionales.por_provincia.find(
    (p) => normalizarTexto(p.provincia) === provincia
  );
  const esZonaDengue =
    statsRegionales.zonas_priorizadas_dengue.includes(provincia);
  const soportaMultimodalYJson =
    modeloActivo.startsWith("gemini") || modeloActivo.startsWith("gemma-4");

  const formatoSalida = soportaMultimodalYJson
    ? `
DEVUELVE ÚNICAMENTE UN OBJETO JSON VÁLIDO (sin texto extra fuera del JSON) con esta estructura exacta:
{
  "resumen_estado": "Resumen claro en 2-3 líneas del estado CRED/vacunación y contexto del niño o consulta",
  "nivel_riesgo": "BAJO | MEDIO | ALTO",
  "controles_y_vacunas_pendientes": ["Lista breve y concreta de controles CRED o vacunas MINSA faltantes o por verificar"],
  "plan_catch_up": ["Pasos accionables de puesta al día (catch-up) ordenados por prioridad"],
  "alerta_epidemiologica": {
    "activa": ${esZonaDengue ? "true" : "false"},
    "titulo": "Título de la alerta (ej. Alerta Dengue y Fiebre Amarilla)",
    "mensaje": "Orientación preventiva específica para la provincia"
  },
  "establecimientos_recomendados": [
    {
      "nombre": "Nombre exacto del establecimiento de la lista",
      "categoria": "Categoría (ej. II-1, I-4)",
      "distrito": "Distrito",
      "motivo": "Por qué acudir allí"
    }
  ],
  "recomendacion_final": "Mensaje empático y práctico para el padre/madre o cuidador"
}`
    : `Responde en español claro, breve y estructurado con estas 4 secciones: Estado actual, Pendientes y plan catch-up MINSA, Alerta epidemiológica, y Dónde acudir.`;

  const prompt = `
Eres el motor clínico-preventivo de IA de CuidaMás, asistente ciudadano de seguimiento CRED y vacunación en Perú (ODS 3: Salud y Bienestar).
Analiza el caso cruzando Datos Abiertos oficiales de DIRESA Junín (2024-2025) y el esquema oficial del MINSA.

${ESQUEMA_MINSA_REFERENCIA}

CONTEXTO EPIDEMIOLÓGICO Y DATOS ABIERTOS (DIRESA JUNÍN):
- Brecha regional de controles CRED incompletos: ${statsRegionales.porcentaje_brecha}% (${statsRegionales.total_incompletos} de ${statsRegionales.total_registros} menores de 1 año).
- Provincia evaluada: ${provincia} (Zona priorizada Dengue/Fiebre Amarilla: ${esZonaDengue ? "SÍ" : "NO"}).
- Estadística provincial: ${JSON.stringify(statsProvincia || {})}

REGLAS OBLIGATORIAS:
1. No diagnostiques enfermedades ni recetes fármacos; brinda orientación preventiva y de puesta al día (catch-up) según MINSA.
2. Si el paciente o consulta corresponde a SATIPO o CHANCHAMAYO, activa alerta preventiva de Dengue (eliminación de criaderos, signos de alarma) y recuerda la vacuna Antiamarílica (Fiebre Amarilla) a los 15 meses.
3. Recomienda 1 o 2 establecimientos reales de la lista ESTABLECIMIENTOS EN LA PROVINCIA (usa su nombre, distrito y categoría reales).
4. Si se adjunta una imagen (carné de vacunación o CRED), extrae los datos visibles e intégralos en el análisis; si no es legible, indícalo con claridad.
5. ${formatoSalida}

DATOS DEL PACIENTE:
${JSON.stringify(perfilPaciente || { modo: "Consulta libre ciudadana", provincia_detectada: provincia }, null, 2)}

ESTABLECIMIENTOS IPRESS DISPONIBLES EN ${provincia}:
${JSON.stringify(centrosCercanos, null, 2)}

CONSULTA DEL USUARIO:
"${consultaUsuario || "Analiza el historial CRED, indica qué controles o vacunas del esquema MINSA faltan, emite alertas si corresponde y recomienda un establecimiento cercano."}"
`.trim();

  const parts = [{ text: prompt }];
  const base64Limpio = limpiarImagenBase64(imagenBase64);

  if (base64Limpio && soportaMultimodalYJson) {
    parts.push({
      inline_data: {
        mime_type: "image/jpeg",
        data: base64Limpio,
      },
    });
  }

  const generationConfig = { temperature: 0.3 };
  if (soportaMultimodalYJson) {
    generationConfig.responseMimeType = "application/json";
  }

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${modeloActivo}:generateContent?key=${API_KEY}`;
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: controller.signal,
      body: JSON.stringify({
        contents: [{ parts }],
        generationConfig,
      }),
    });

    const data = await res.json().catch(() => ({}));

    if (!res.ok) {
      throw new Error(
        data.error?.message ||
          `Error de Google AI Studio (HTTP ${res.status}). Verifica tu API Key o cuota.`
      );
    }

    const textoRespuesta =
      data.candidates?.[0]?.content?.parts?.[0]?.text || "";

    return parsearRespuestaIA(textoRespuesta, provincia, modeloActivo);
  } catch (error) {
    if (error.name === "AbortError") {
      throw new Error(
        "La consulta a CuidaMás IA tardó demasiado (tiempo agotado). Verifica tu conexión e intenta nuevamente."
      );
    }
    throw new Error(
      error.message || "No se pudo conectar con el servicio de CuidaMás IA."
    );
  } finally {
    clearTimeout(timeoutId);
  }
}
