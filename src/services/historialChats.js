import AsyncStorage from "@react-native-async-storage/async-storage";

// Las conversaciones se guardan solo en este dispositivo (localStorage en web).
const PREFIJO = "cuidamas.chats.v1";
const MAX_CHATS = 20;

function clave(usuarioId) {
  return `${PREFIJO}:${usuarioId || "anonimo"}`;
}

export async function cargarChats(usuarioId) {
  try {
    const raw = await AsyncStorage.getItem(clave(usuarioId));
    const lista = raw ? JSON.parse(raw) : [];
    return Array.isArray(lista) ? lista : [];
  } catch {
    return [];
  }
}

/** Guarda las conversaciones con mensajes, de la más reciente a la más antigua. */
export async function guardarChats(usuarioId, chats) {
  const conMensajes = chats
    .filter((c) => c.mensajes?.length)
    .sort((a, b) => b.actualizado - a.actualizado)
    .slice(0, MAX_CHATS)
    .map((c) => ({
      ...c,
      // Las fotos no se guardan: solo se marca que el mensaje tenía una.
      mensajes: c.mensajes.map(({ imagenUri, ...m }) =>
        imagenUri ? { ...m, conFoto: true } : m
      ),
    }));
  try {
    await AsyncStorage.setItem(clave(usuarioId), JSON.stringify(conMensajes));
  } catch {
    // Sin espacio o almacenamiento no disponible: la conversación sigue en memoria.
  }
}

export function nuevoChat(perfilPaciente, sesion) {
  const ahora = Date.now();
  return {
    id: `chat-${ahora}-${Math.random().toString(36).slice(2, 7)}`,
    titulo: "",
    pacienteId: perfilPaciente?.id || null,
    pacienteAlias: perfilPaciente?.alias || null,
    creado: ahora,
    actualizado: ahora,
    mensajes: [],
    sesion,
    ubicacion: null,
  };
}

export function tituloDesde(texto) {
  const t = String(texto || "").replace(/\s+/g, " ").trim();
  return t.length > 48 ? `${t.slice(0, 47)}…` : t;
}

export function fechaCorta(ms) {
  const d = new Date(ms);
  const hoy = new Date();
  const mismoDia = d.toDateString() === hoy.toDateString();
  return mismoDia
    ? d.toLocaleTimeString("es-PE", { hour: "2-digit", minute: "2-digit" })
    : d.toLocaleDateString("es-PE", { day: "numeric", month: "short" });
}
