import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Linking,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from "react-native";
import * as ImagePicker from "expo-image-picker";
import * as Location from "expo-location";
import {
  AlertTriangle,
  BookOpen,
  Building2,
  Camera,
  CheckCircle2,
  Clock,
  ExternalLink,
  Globe2,
  HeartHandshake,
  History,
  LocateFixed,
  MapPin,
  Megaphone,
  MessageCircle,
  MessagesSquare,
  Plus,
  RefreshCw,
  RotateCcw,
  Send,
  Sparkles,
  X,
} from "lucide-react-native";
import MapaUbicacion from "../components/MapaUbicacion";
import StatusBadge from "../components/StatusBadge";
import { useThemeTokens } from "../constants/theme";
import { METAS_ODS3, referenciaDe } from "../constants/referencias";
import { crearSesion, enviarMensajeIA, MODEL } from "../services/cuidamasAI";
import {
  cargarChats,
  fechaCorta,
  guardarChats,
  nuevoChat,
  tituloDesde,
} from "../services/historialChats";
import { abrirWhatsApp } from "../utils/avisos";
import { lugar, titulo } from "../utils/formato";
import {
  buscarCentroPorNombre,
  centrosDeZona,
  coordsDeCentro,
  distanciaKm,
  resumirUbicacion,
} from "../utils/geo";

const PROMPTS_INICIO = [
  "Crear un plan para ponerse al día según su historial",
  "¿Qué vacunas le faltan y dónde vacunarse?",
  "Vivo en Satipo y mi bebé tiene 10 meses sin controles recientes",
];

const PROMPTS_SEGUIMIENTO = [
  "¿Qué signos de alarma debo vigilar?",
  "¿Qué debo llevar al control CRED?",
  "¿Cómo ayuda esto al ODS 3?",
];

const PROMPTS_ADMIN = [
  "¿Qué provincias necesitan intervención primero?",
  "Arma la ruta de visitas de esta semana",
  "Resumen para el informe mensual a DIRESA",
  "Redacta un aviso para familias con controles pendientes",
];

const TEXTO_POR_DEFECTO = "Crear un plan para ponerse al día según su historial";
const TEXTO_CARNE = "Revisa la foto del carné y dime qué controles o vacunas le faltan";
const ANCHO_CON_PANEL = 900;

function getRiesgoVariant(nivel) {
  if (nivel === "ALTO") return "danger";
  if (nivel === "BAJO") return "success";
  return "warning";
}

function tituloChat(chat) {
  if (chat.titulo) return chat.titulo;
  return chat.ubicacion ? "Centros cerca de ti" : "Conversación nueva";
}

/**
 * Traduce el mensaje de error (del servicio o de la pantalla) a un texto claro:
 * qué pasó, qué hacer y si tiene sentido reintentar. Solo presentación.
 */
function describirError(mensaje = "") {
  const m = String(mensaje);
  if (/API_KEY|\.env/i.test(m)) {
    return {
      titulo: "El asistente no está configurado",
      mensaje:
        "Este dispositivo todavía no tiene activado el servicio de IA. Pide al equipo técnico que lo configure y vuelve a abrir la app.",
      detalle: "Para soporte técnico: falta EXPO_PUBLIC_GEMINI_API_KEY en el archivo .env.",
      reintentar: false,
    };
  }
  if (/tiempo agotado|tard[oó] demasiado/i.test(m)) {
    return {
      titulo: "La respuesta tardó demasiado",
      mensaje: "Revisa tu conexión a internet e inténtalo de nuevo.",
      reintentar: true,
    };
  }
  if (/network|failed to fetch|no se pudo conectar/i.test(m)) {
    return {
      titulo: "Sin conexión con el asistente",
      mensaje:
        "No pudimos comunicarnos con el servicio. Revisa tu conexión a internet e inténtalo de nuevo.",
      reintentar: true,
    };
  }
  if (/HTTP|cuota|quota|api key|permission|exhausted|google ai|demand/i.test(m)) {
    return {
      titulo: "El servicio de IA no respondió",
      mensaje:
        "Puede estar ocupado o con un límite de uso. Espera unos minutos e inténtalo de nuevo.",
      detalle: `Para soporte técnico: ${m}`,
      reintentar: true,
    };
  }
  if (/galer[ií]a|permiso/i.test(m)) {
    return { titulo: "No se pudo adjuntar la foto", mensaje: m, reintentar: false };
  }
  if (/escribe tu consulta/i.test(m)) {
    return { titulo: "Falta tu consulta", mensaje: m, reintentar: false };
  }
  return {
    titulo: "No se pudo completar la respuesta",
    mensaje: m || "Ocurrió un problema inesperado. Inténtalo de nuevo.",
    reintentar: true,
  };
}

function SeccionTitulo({ Icon, color, children }) {
  const { styles } = useThemeTokens(makeStyles);
  return (
    <View style={styles.titleIconRow}>
      <Icon size={20} color={color} />
      <Text style={styles.sectionTitle} accessibilityRole="header">
        {children}
      </Text>
    </View>
  );
}

/**
 * Busca en el directorio los establecimientos que recomendó la IA (descarta los
 * que no encuentra) y, si la familia compartió su ubicación, usa su distancia.
 */
function resolverCentros(establecimientos, ubicacion) {
  const vistos = new Set();
  const lista = [];
  const origen = ubicacion && !ubicacion.fueraDeJunin ? ubicacion : null;
  const agregar = (c, motivo) => {
    const clave = c.renipress || c.nombre;
    if (vistos.has(clave)) return;
    vistos.add(clave);
    const cerca = (ubicacion?.cercanos || []).find(
      (x) => (c.renipress && x.renipress === c.renipress) || x.nombre === c.nombre
    );
    lista.push({
      renipress: c.renipress,
      nombre: c.nombre,
      categoria: c.categoria,
      distrito: c.distrito,
      provincia: c.provincia,
      distanciaKm:
        cerca?.distanciaKm ??
        (origen ? Math.round(distanciaKm(origen, coordsDeCentro(c)) * 10) / 10 : null),
      motivo,
    });
  };
  for (const est of establecimientos || []) {
    const motivo = String(est?.motivo || "").trim();
    const c = buscarCentroPorNombre(est?.nombre, est?.distrito);
    if (c) {
      agregar(c, motivo);
      continue;
    }
    // La IA a veces nombra el distrito y no el establecimiento: se buscan los
    // centros de esa zona (los más cercanos si hay ubicación).
    const zona = centrosDeZona(
      est?.distrito || est?.nombre,
      est?.provincia,
      origen,
      2
    );
    zona.forEach((z, i) => agregar(z, i === 0 ? motivo : ""));
  }
  // Sin recomendaciones utilizables pero con ubicación: los más cercanos.
  if (!lista.length && (establecimientos || []).length && ubicacion?.cercanos?.length) {
    ubicacion.cercanos.slice(0, 3).forEach((c) => agregar(c, ""));
  }
  return lista.slice(0, 5);
}

/** Invita a compartir la ubicación para ordenar los centros por cercanía. */
function BotonUbicar({ onPress, cargando }) {
  const { COLORS, styles } = useThemeTokens(makeStyles);
  return (
    <TouchableOpacity
      style={[styles.ubicarBtn, cargando && styles.btnDisabled]}
      onPress={onPress}
      disabled={cargando}
      activeOpacity={0.85}
      accessibilityRole="button"
      accessibilityLabel="Usar mi ubicación para ver el centro más cercano"
    >
      {cargando ? (
        <ActivityIndicator size="small" color={COLORS.info} />
      ) : (
        <LocateFixed size={18} color={COLORS.info} />
      )}
      <View style={{ flex: 1 }}>
        <Text style={styles.ubicarTitulo}>
          {cargando ? "Buscando tu ubicación…" : "Usar mi ubicación"}
        </Text>
        <Text style={styles.ubicarSub}>
          Te mostramos la distancia y el centro más cercano a ti.
        </Text>
      </View>
    </TouchableOpacity>
  );
}

/** Respuesta del asistente: texto + plan (si lo hay) + metas ODS y fuentes. */
function RespuestaIA({ r, ubicacion, modo, onUbicar, ubicando }) {
  const { COLORS, SHADOW, styles } = useThemeTokens(makeStyles);
  const esAdmin = modo === "admin";
  const esPlan = r.tipo === "plan";
  const riesgo = ["ALTO", "MEDIO", "BAJO"].includes(r.nivel_riesgo)
    ? r.nivel_riesgo
    : null;
  const pendientes = r.controles_y_vacunas_pendientes || [];
  const plan = r.plan_catch_up || [];
  const establecimientos = r.establecimientos_recomendados || [];
  const metas = r.metas_ods || [];
  const referencias = (r.referencias || []).map(referenciaDe).filter(Boolean);
  const alerta = r.alerta_epidemiologica;
  const aviso = esAdmin ? String(r.aviso_sugerido || "").trim() : "";
  // La IA usa "• " para viñetas; a veces llegan en una sola línea.
  const lineas = String(r.respuesta || "")
    .split(/\s*•\s+/)
    .map((l) => l.trim())
    .filter(Boolean);

  const centrosMapa = useMemo(
    () => resolverCentros(r.establecimientos_recomendados, ubicacion),
    [r, ubicacion]
  );
  const hayMotivos = centrosMapa.some((c) => c.motivo);

  return (
    <View style={styles.resultContainer}>
      <View style={[styles.bubbleIA, SHADOW.card]}>
        <View style={styles.resultHeader}>
          <View style={styles.titleIconRow}>
            <Sparkles size={16} color={COLORS.primary} />
            <Text style={styles.iaLabel}>CuidaMás</Text>
          </View>
          {riesgo ? (
            <StatusBadge
              label={`Riesgo ${riesgo.toLowerCase()}`}
              variant={getRiesgoVariant(riesgo)}
              icon={
                riesgo === "BAJO" ? (
                  <CheckCircle2 size={14} color={COLORS.emeraldDark} />
                ) : (
                  <AlertTriangle
                    size={14}
                    color={riesgo === "ALTO" ? COLORS.danger : COLORS.warning}
                  />
                )
              }
            />
          ) : null}
        </View>
        {lineas.length > 1 ? (
          <View style={styles.listGap}>
            {lineas.map((linea, index) => (
              <View key={index} style={styles.bulletRow}>
                <View style={styles.bulletDotPrimary} />
                <Text style={styles.bulletText}>{linea}</Text>
              </View>
            ))}
          </View>
        ) : r.respuesta ? (
          <Text style={styles.bodyText}>{r.respuesta}</Text>
        ) : null}
        {r.provincia ? (
          <View style={styles.metaRow}>
            <MapPin size={15} color={COLORS.textMuted} />
            <Text style={styles.caption}>Zona evaluada: {titulo(r.provincia)}</Text>
          </View>
        ) : null}
      </View>

      {esPlan && alerta?.mensaje ? (
        <View
          style={[
            styles.alertCard,
            alerta.activa ? styles.alertDanger : styles.alertInfo,
            SHADOW.card,
          ]}
        >
          <SeccionTitulo
            Icon={AlertTriangle}
            color={alerta.activa ? COLORS.danger : COLORS.info}
          >
            {alerta.titulo || "Vigilancia preventiva"}
          </SeccionTitulo>
          <Text style={styles.bodyText}>{alerta.mensaje}</Text>
        </View>
      ) : null}

      {esPlan && pendientes.length > 0 && (
        <View style={[styles.card, SHADOW.card]}>
          <SeccionTitulo Icon={Clock} color={COLORS.warning}>
            Controles y vacunas pendientes
          </SeccionTitulo>
          <View style={styles.listGap}>
            {pendientes.map((item, index) => (
              <View key={index} style={styles.bulletRow}>
                <View style={styles.bulletDotWarning} />
                <Text style={styles.bulletText}>{item}</Text>
              </View>
            ))}
          </View>
        </View>
      )}

      {esPlan && plan.length > 0 && (
        <View style={[styles.card, SHADOW.card]}>
          <SeccionTitulo Icon={CheckCircle2} color={COLORS.emeraldDark}>
            {esAdmin ? "Acciones recomendadas" : "Plan para ponerse al día"}
          </SeccionTitulo>
          <Text style={styles.caption}>
            {esAdmin
              ? "En orden de prioridad."
              : "Sigue estos pasos en orden, según el esquema MINSA."}
          </Text>
          <View style={styles.listGap}>
            {plan.map((paso, index) => (
              <View
                key={index}
                style={styles.stepRow}
                accessibilityLabel={`Paso ${index + 1}: ${paso}`}
              >
                <View style={styles.stepNumber}>
                  <Text style={styles.stepNumberText}>{index + 1}</Text>
                </View>
                <Text style={styles.bulletText}>{paso}</Text>
              </View>
            ))}
          </View>
        </View>
      )}

      {centrosMapa.length > 0 ? (
        <>
          <MapaUbicacion
            ubicacion={ubicacion}
            centros={centrosMapa}
            titulo={ubicacion ? "Dónde acudir · cerca de ti" : "Dónde acudir"}
          />
          {!esAdmin && !ubicacion && onUbicar ? (
            <BotonUbicar onPress={onUbicar} cargando={ubicando} />
          ) : null}
          {hayMotivos ? (
            <View style={[styles.card, SHADOW.card]}>
              <Text style={styles.groupLabel}>
                {esAdmin ? "Por qué se recomiendan" : "Por qué te los recomendamos"}
              </Text>
              <View style={styles.listGapSm}>
                {centrosMapa.map((c, index) =>
                  c.motivo ? (
                    <View key={`${c.renipress || c.nombre}-${index}`} style={styles.bulletRow}>
                      <View style={styles.motivoNum}>
                        <Text style={styles.motivoNumText}>{index + 1}</Text>
                      </View>
                      <Text style={styles.bulletText}>
                        <Text style={styles.motivoNombre}>{titulo(c.nombre)}: </Text>
                        {c.motivo}
                      </Text>
                    </View>
                  ) : null
                )}
              </View>
            </View>
          ) : null}
        </>
      ) : establecimientos.length > 0 ? (
        // Ninguno se encontró en el directorio: se muestra lo que dijo la IA.
        <View style={[styles.card, SHADOW.card]}>
          <SeccionTitulo Icon={Building2} color={COLORS.primary}>
            Dónde acudir
          </SeccionTitulo>
          {establecimientos.map((est, index) => (
            <View key={index} style={styles.ipressBox}>
              <View style={styles.ipressHeader}>
                <Text style={styles.ipressName}>{titulo(est.nombre)}</Text>
                {est.categoria ? (
                  <StatusBadge label={est.categoria} variant="info" />
                ) : null}
              </View>
              {est.distrito ? (
                <View style={styles.metaRow}>
                  <MapPin size={15} color={COLORS.textMuted} />
                  <Text style={styles.ipressDistrict}>
                    {lugar(est.distrito, est.provincia)}
                  </Text>
                </View>
              ) : null}
              {est.motivo ? <Text style={styles.ipressReason}>{est.motivo}</Text> : null}
            </View>
          ))}
        </View>
      ) : null}

      {!esAdmin && esPlan && r.recomendacion_final ? (
        <View style={[styles.finalTipBox, SHADOW.card]}>
          <SeccionTitulo Icon={HeartHandshake} color={COLORS.emeraldDark}>
            Consejo para la familia
          </SeccionTitulo>
          <Text style={styles.bodyText}>{r.recomendacion_final}</Text>
        </View>
      ) : null}

      {aviso ? (
        <View style={[styles.card, SHADOW.card]}>
          <SeccionTitulo Icon={Megaphone} color={COLORS.primary}>
            Aviso sugerido para familias
          </SeccionTitulo>
          <View style={styles.avisoTexto}>
            <Text style={styles.bodyText} selectable>
              {aviso}
            </Text>
          </View>
          <TouchableOpacity
            style={styles.whatsBtn}
            onPress={() => abrirWhatsApp("", aviso).catch(() => {})}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityLabel="Enviar el aviso por WhatsApp"
          >
            <MessageCircle size={18} color={COLORS.onPrimary} />
            <Text style={styles.whatsBtnText}>Enviar por WhatsApp</Text>
          </TouchableOpacity>
          <Text style={styles.caption}>
            Se abre WhatsApp con el texto listo. Tú eliges el contacto y lo envías.
          </Text>
        </View>
      ) : null}

      {metas.length > 0 || referencias.length > 0 ? (
        <View style={styles.fuentesBox}>
          {metas.length > 0 ? (
            <View style={styles.listGapSm}>
              <View style={styles.titleIconRow}>
                <Globe2 size={16} color={COLORS.primary} />
                <Text style={styles.groupLabel}>Aporta al ODS 3</Text>
              </View>
              {metas.map((id) => (
                <View key={id} style={styles.odsRow}>
                  <View style={styles.odsTag}>
                    <Text style={styles.odsTagText}>Meta {id}</Text>
                  </View>
                  <Text style={styles.odsText}>{METAS_ODS3[id]}</Text>
                </View>
              ))}
            </View>
          ) : null}
          {referencias.length > 0 ? (
            <View style={styles.listGapSm}>
              <View style={styles.titleIconRow}>
                <BookOpen size={16} color={COLORS.primary} />
                <Text style={styles.groupLabel}>Fuentes</Text>
              </View>
              {referencias.map((ref) =>
                ref.url ? (
                  <TouchableOpacity
                    key={ref.id}
                    style={styles.fuenteRow}
                    onPress={() => Linking.openURL(ref.url)}
                    accessibilityRole="link"
                    accessibilityLabel={`Abrir fuente: ${ref.titulo}`}
                  >
                    <ExternalLink size={14} color={COLORS.primary} />
                    <Text style={styles.fuenteLink}>{ref.titulo}</Text>
                  </TouchableOpacity>
                ) : (
                  <View key={ref.id} style={styles.fuenteRow}>
                    <BookOpen size={14} color={COLORS.textMuted} />
                    <Text style={styles.fuenteText}>{ref.titulo}</Text>
                  </View>
                )
              )}
            </View>
          ) : null}
        </View>
      ) : null}

      <Text style={styles.modelCaption}>
        {r.modelo}
        {r.conMemoria ? " · con memoria de la conversación" : ""}
      </Text>
    </View>
  );
}

export default function AsistenteIAScreen({
  pacienteSeleccionado,
  onLimpiarPaciente,
  usuarioId = "anonimo",
  modo = "familia",
}) {
  const { COLORS, SHADOW, styles } = useThemeTokens(makeStyles);
  const { width } = useWindowDimensions();
  const esAncho = width >= ANCHO_CON_PANEL;
  const esAdmin = modo === "admin";

  const [chats, setChats] = useState([]);
  const [chatActivoId, setChatActivoId] = useState(null);
  const [cargadoPara, setCargadoPara] = useState(null);
  const [mostrarHistorial, setMostrarHistorial] = useState(false);
  const [consulta, setConsulta] = useState("");
  const [imagen, setImagen] = useState(null);
  const [cargandoChatId, setCargandoChatId] = useState(null);
  const [error, setError] = useState("");
  const [ubicando, setUbicando] = useState(false);
  const [errorUbicacion, setErrorUbicacion] = useState("");

  // Refs para leer el estado más reciente desde funciones asíncronas.
  const chatsRef = useRef(chats);
  chatsRef.current = chats;
  const chatActivoIdRef = useRef(chatActivoId);
  chatActivoIdRef.current = chatActivoId;
  const ultimoEnvioRef = useRef(null);
  const scrollRef = useRef(null);
  const inputRef = useRef(null);
  const bajarRef = useRef(false);

  const listo = cargadoPara === usuarioId;
  const loading = cargandoChatId !== null;
  const chatActivo = chats.find((c) => c.id === chatActivoId) || null;
  const mensajes = chatActivo?.mensajes || [];
  // La tarjeta muestra el paciente de la conversación abierta, no el de la pestaña.
  const perfilChat = chatActivo?.sesion?.perfilPaciente || null;
  const ubicacionChat = chatActivo?.ubicacion || null;
  const historial = useMemo(
    () =>
      chats
        .filter((c) => c.mensajes?.length)
        .sort((a, b) => b.actualizado - a.actualizado),
    [chats]
  );

  const actualizarChat = useCallback((id, cambio) => {
    setChats((prev) =>
      prev.map((c) =>
        c.id === id ? { ...c, ...cambio(c), actualizado: Date.now() } : c
      )
    );
  }, []);

  function limpiarComposer() {
    setError("");
    setConsulta("");
    setImagen(null);
    setErrorUbicacion("");
  }

  /** Abre un borrador vacío; los borradores sin mensajes no se guardan. */
  function crearBorrador(perfil) {
    const chat = nuevoChat(perfil, crearSesion(perfil, { modo }));
    setChats((prev) => [chat, ...prev.filter((c) => c.mensajes?.length)]);
    setChatActivoId(chat.id);
  }

  /** Abre la conversación más reciente del paciente (o sin paciente) o un borrador. */
  function abrirParaPaciente(perfil) {
    const pid = perfil?.id || null;
    const existente = chatsRef.current
      .filter((c) => c.mensajes?.length && (c.pacienteId || null) === pid)
      .sort((a, b) => b.actualizado - a.actualizado)[0];
    limpiarComposer();
    bajarRef.current = true;
    if (existente) {
      setChats((prev) => prev.filter((c) => c.mensajes?.length));
      setChatActivoId(existente.id);
    } else {
      crearBorrador(perfil);
    }
  }

  function seleccionarChat(id) {
    limpiarComposer();
    bajarRef.current = true;
    setChats((prev) => prev.filter((c) => c.mensajes?.length || c.id === id));
    setChatActivoId(id);
    if (!esAncho) setMostrarHistorial(false);
  }

  function nuevaConversacion() {
    limpiarComposer();
    if (!esAncho) setMostrarHistorial(false);
    if (chatActivo && !chatActivo.mensajes?.length) return; // ya es un borrador
    crearBorrador(perfilChat || pacienteSeleccionado || null);
  }

  function consultaLibre() {
    if (pacienteSeleccionado && onLimpiarPaciente) {
      onLimpiarPaciente(); // el efecto de paciente abre la consulta libre
    } else {
      abrirParaPaciente(null);
    }
  }

  function alternarHistorial() {
    bajarRef.current = false;
    const abrir = !mostrarHistorial;
    if (abrir) scrollRef.current?.scrollTo({ y: 0, animated: true });
    setMostrarHistorial(abrir);
  }

  // Carga las conversaciones guardadas de este usuario.
  useEffect(() => {
    let vigente = true;
    setCargadoPara(null);
    cargarChats(usuarioId).then((lista) => {
      if (!vigente) return;
      setChats(lista);
      setChatActivoId(null);
      setCargadoPara(usuarioId);
    });
    return () => {
      vigente = false;
    };
  }, [usuarioId]);

  // Al cargar o al cambiar de paciente: su conversación más reciente o un borrador.
  useEffect(() => {
    if (cargadoPara !== usuarioId) return;
    abrirParaPaciente(pacienteSeleccionado || null);
  }, [pacienteSeleccionado?.id, cargadoPara, usuarioId]);

  // Cada cambio se guarda en el dispositivo (solo conversaciones con mensajes).
  useEffect(() => {
    if (cargadoPara !== usuarioId) return;
    guardarChats(usuarioId, chats);
  }, [chats, cargadoPara, usuarioId]);

  // Baja al final cuando llega un mensaje nuevo o se abre otra conversación.
  useEffect(() => {
    bajarRef.current = true;
  }, [chatActivoId, mensajes.length, cargandoChatId]);

  async function adjuntarFotoCarne() {
    try {
      const permiso = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permiso.granted) {
        setError(
          "No diste permiso para ver tus fotos. Actívalo en los ajustes del teléfono para adjuntar el carné."
        );
        return;
      }
      const pick = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        quality: 0.4,
        base64: true,
      });
      if (!pick.canceled && pick.assets?.[0]) {
        const asset = pick.assets[0];
        setImagen({ uri: asset.uri, base64: asset.base64 || null });
        setError("");
      }
    } catch {
      setError("No se pudo abrir la galería de fotos en este dispositivo.");
    }
  }

  /**
   * Pide permiso y lee la posición (web: navigator.geolocation; móvil: GPS).
   * Devuelve la ubicación resumida o null; los errores se muestran al usuario.
   */
  async function leerUbicacion() {
    setUbicando(true);
    setErrorUbicacion("");
    try {
      const permiso = await Location.requestForegroundPermissionsAsync();
      if (!permiso.granted) {
        setErrorUbicacion(
          "No diste permiso para usar tu ubicación. Puedes activarlo en los ajustes del navegador o del teléfono."
        );
        return null;
      }
      const pos = await Promise.race([
        Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
        new Promise((_, rechazar) =>
          setTimeout(() => rechazar(new Error("timeout")), 12000)
        ),
      ]);
      return resumirUbicacion({
        lat: pos.coords.latitude,
        lng: pos.coords.longitude,
        precisionM: pos.coords.accuracy,
      });
    } catch {
      setErrorUbicacion(
        "No pudimos obtener tu ubicación. Revisa que el GPS esté activo e inténtalo de nuevo."
      );
      return null;
    } finally {
      setUbicando(false);
    }
  }

  async function compartirUbicacion() {
    if (!chatActivo || ubicando) return;
    const chatId = chatActivo.id;
    const u = await leerUbicacion();
    actualizarChat(chatId, (c) => ({
      ubicacionPedida: true,
      ...(u
        ? {
            ubicacion: u,
            mensajes: [
              ...c.mensajes,
              { id: `mapa-${Date.now()}`, rol: "mapa", ubicacion: u },
            ],
          }
        : {}),
    }));
  }

  async function procesar(envio) {
    let chat = chatsRef.current.find((c) => c.id === envio.chatId);
    if (!chat) return;
    setCargandoChatId(envio.chatId);
    setError("");
    // Familias: la primera vez en cada conversación se pide la ubicación para
    // recomendar centros cercanos. Si no la dan, se responde igual.
    if (!esAdmin && !chat.ubicacion && !chat.ubicacionPedida) {
      const u = await leerUbicacion();
      actualizarChat(envio.chatId, (c) => ({
        ubicacionPedida: true,
        ...(u ? { ubicacion: u } : {}),
      }));
      chat = { ...chat, ubicacion: u || null };
    }
    try {
      const { respuesta, sesion } = await enviarMensajeIA({
        sesion: chat.sesion || crearSesion(null, { modo }),
        mensaje: envio.texto,
        imagenBase64: envio.imagenBase64,
        ubicacion: chat.ubicacion || null,
      });
      ultimoEnvioRef.current = null;
      actualizarChat(envio.chatId, (c) => ({
        sesion,
        mensajes: [...c.mensajes, { id: `ia-${Date.now()}`, rol: "ia", respuesta }],
      }));
    } catch (err) {
      // Si la persona ya cambió de conversación, no se le muestra el error ajeno.
      if (chatActivoIdRef.current === envio.chatId) {
        setError(err?.message || "Ocurrió un error al consultar el asistente.");
      }
    } finally {
      setCargandoChatId(null);
    }
  }

  const turnos = mensajes.filter((m) => m.rol === "usuario").length;
  const hayConversacion = turnos > 0;
  const hayMensajes = mensajes.length > 0;

  function enviar() {
    if (loading || !chatActivo) return;
    let texto = consulta.trim();
    const imagenBase64 = imagen?.base64 || null;
    if (!texto && imagenBase64) texto = TEXTO_CARNE;
    if (!texto && perfilChat && !hayConversacion) {
      texto = TEXTO_POR_DEFECTO;
    }
    if (!texto) {
      setError(
        "Escribe tu consulta, elige una sugerencia o adjunta la foto del carné."
      );
      return;
    }

    const envio = { chatId: chatActivo.id, texto, imagenBase64 };
    ultimoEnvioRef.current = envio;
    actualizarChat(chatActivo.id, (c) => ({
      titulo: c.titulo || tituloDesde(texto),
      mensajes: [
        ...c.mensajes,
        { id: `u-${Date.now()}`, rol: "usuario", texto, imagenUri: imagen?.uri },
      ],
    }));
    setConsulta("");
    setImagen(null);
    procesar(envio);
  }

  function usarSugerencia(texto) {
    setConsulta(texto);
    setError("");
    inputRef.current?.focus();
  }

  function manejarTecla(e) {
    // En web: Enter envía, Shift+Enter hace salto de línea.
    if (
      Platform.OS === "web" &&
      e.nativeEvent.key === "Enter" &&
      !e.nativeEvent.shiftKey
    ) {
      e.preventDefault?.();
      enviar();
    }
  }

  if (!listo || !chatActivo) {
    return (
      <View style={[styles.container, styles.centrado]} accessibilityLiveRegion="polite">
        <ActivityIndicator size="small" color={COLORS.primary} />
        <Text style={styles.loadingSub}>Cargando tus conversaciones…</Text>
      </View>
    );
  }

  const errorInfo = error ? describirError(error) : null;
  const sugerencias = esAdmin
    ? PROMPTS_ADMIN
    : hayConversacion
      ? PROMPTS_SEGUIMIENTO
      : PROMPTS_INICIO;
  const respondiendoAqui = cargandoChatId === chatActivoId;
  const puedeReintentar =
    errorInfo?.reintentar && ultimoEnvioRef.current?.chatId === chatActivoId;

  const listaHistorial = (
    <>
      <View style={styles.titleIconRow}>
        <MessagesSquare size={18} color={COLORS.primary} />
        <Text style={styles.panelTitle} accessibilityRole="header">
          Conversaciones
        </Text>
      </View>
      <TouchableOpacity
        style={styles.nuevaBtn}
        onPress={nuevaConversacion}
        activeOpacity={0.85}
        accessibilityRole="button"
        accessibilityLabel="Empezar una conversación nueva"
      >
        <Plus size={18} color={COLORS.onPrimary} />
        <Text style={styles.nuevaBtnText}>Nueva conversación</Text>
      </TouchableOpacity>
      {historial.length === 0 ? (
        <Text style={styles.historialVacio}>Tus conversaciones aparecerán aquí</Text>
      ) : (
        <View style={styles.listGapSm}>
          {historial.map((c) => {
            const activo = c.id === chatActivoId;
            const meta = [
              c.pacienteAlias,
              cargandoChatId === c.id ? "respondiendo…" : fechaCorta(c.actualizado),
            ]
              .filter(Boolean)
              .join(" · ");
            return (
              <TouchableOpacity
                key={c.id}
                style={[styles.chatItem, activo && styles.chatItemActivo]}
                onPress={() => seleccionarChat(c.id)}
                activeOpacity={0.85}
                accessibilityRole="button"
                accessibilityState={{ selected: activo }}
                accessibilityLabel={`Abrir conversación: ${tituloChat(c)}`}
              >
                <Text
                  style={[styles.chatItemTitulo, activo && styles.chatItemTituloActivo]}
                  numberOfLines={2}
                >
                  {tituloChat(c)}
                </Text>
                <Text style={styles.caption} numberOfLines={1}>
                  {meta}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      )}
      <Text style={styles.caption}>Se guardan solo en este dispositivo.</Text>
    </>
  );

  const textoUbicacion = ubicacionChat
    ? ubicacionChat.fueraDeJunin
      ? "Ubicación compartida · fuera de Junín"
      : ubicacionChat.distrito
        ? `Ubicación compartida · distrito ${titulo(ubicacionChat.distrito)}`
        : "Ubicación compartida"
    : "";

  const chatVista = (
    <ScrollView
      ref={scrollRef}
      style={styles.container}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={Platform.OS === "web"}
      onContentSizeChange={() => {
        if (bajarRef.current && hayMensajes) {
          bajarRef.current = false;
          scrollRef.current?.scrollToEnd({ animated: true });
        }
      }}
    >
      {/* Encabezado: contexto del paciente */}
      <View style={[styles.card, SHADOW.card]}>
        <View style={styles.titleIconRow}>
          <View style={styles.titleIconBox}>
            <Sparkles size={20} color={COLORS.primary} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.cardTitle} accessibilityRole="header">
              {esAdmin ? "Asistente para promotores" : "Asistente CuidaMás"}
            </Text>
            <Text style={styles.caption}>
              {esAdmin
                ? "Prioriza visitas, prepara informes y redacta avisos para familias"
                : "Controles CRED y vacunas del esquema MINSA, alineado al ODS 3"}
            </Text>
          </View>
        </View>

        {!esAncho ? (
          <View style={styles.headerActions}>
            <TouchableOpacity
              style={[styles.clearBtn, mostrarHistorial && styles.clearBtnActivo]}
              onPress={alternarHistorial}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityState={{ expanded: mostrarHistorial }}
              accessibilityLabel={
                mostrarHistorial ? "Ocultar historial" : "Ver historial de conversaciones"
              }
            >
              <History
                size={16}
                color={mostrarHistorial ? COLORS.primary : COLORS.textSecondary}
              />
              <Text
                style={[styles.clearBtnText, mostrarHistorial && styles.clearBtnTextActivo]}
              >
                Historial ({historial.length})
              </Text>
            </TouchableOpacity>
            {hayMensajes ? (
              <TouchableOpacity
                style={styles.clearBtn}
                onPress={nuevaConversacion}
                activeOpacity={0.8}
                accessibilityRole="button"
                accessibilityLabel="Empezar una conversación nueva"
              >
                <RotateCcw size={16} color={COLORS.textSecondary} />
                <Text style={styles.clearBtnText}>Nueva</Text>
              </TouchableOpacity>
            ) : null}
          </View>
        ) : null}

        {perfilChat ? (
          <View style={styles.selectedPatientBox}>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={styles.caption}>Paciente de esta conversación</Text>
              <Text style={styles.selectedName}>{perfilChat.alias}</Text>
              <Text style={styles.selectedMeta}>
                {[
                  lugar(perfilChat.distrito, perfilChat.provincia),
                  perfilChat.controles_completados != null
                    ? `${perfilChat.controles_completados} de 11 controles CRED`
                    : null,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </Text>
            </View>
            <TouchableOpacity
              style={styles.clearBtn}
              onPress={consultaLibre}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityLabel="Quitar paciente y hacer una consulta libre"
            >
              <X size={16} color={COLORS.textSecondary} />
              <Text style={styles.clearBtnText}>Consulta libre</Text>
            </TouchableOpacity>
          </View>
        ) : !hayConversacion ? (
          <Text style={styles.freeModeHint}>
            {esAdmin
              ? "Pregunta por provincias, distritos o metas del mes. Para un caso puntual, elige un paciente en la pestaña Pacientes."
              : "Cuéntanos el caso: edad del niño o niña, distrito o provincia y qué controles le faltan. También puedes elegir un paciente en la pestaña Pacientes."}
          </Text>
        ) : null}

        {!esAdmin ? (
          <View style={styles.ubicacionBox}>
            {ubicacionChat ? (
              <View style={styles.ubicacionFila}>
                <LocateFixed size={18} color={COLORS.info} />
                <Text style={styles.ubicacionTexto}>{textoUbicacion}</Text>
                <TouchableOpacity
                  style={[styles.clearBtn, ubicando && styles.btnDisabled]}
                  onPress={compartirUbicacion}
                  disabled={ubicando}
                  activeOpacity={0.8}
                  accessibilityRole="button"
                  accessibilityLabel="Actualizar mi ubicación"
                  accessibilityState={{ disabled: ubicando, busy: ubicando }}
                >
                  {ubicando ? (
                    <ActivityIndicator size="small" color={COLORS.textSecondary} />
                  ) : (
                    <RotateCcw size={16} color={COLORS.textSecondary} />
                  )}
                  <Text style={styles.clearBtnText}>Actualizar</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <TouchableOpacity
                style={[styles.ubicacionBtn, ubicando && styles.btnDisabled]}
                onPress={compartirUbicacion}
                disabled={ubicando}
                activeOpacity={0.85}
                accessibilityRole="button"
                accessibilityState={{ disabled: ubicando, busy: ubicando }}
              >
                {ubicando ? (
                  <ActivityIndicator size="small" color={COLORS.primary} />
                ) : (
                  <LocateFixed size={18} color={COLORS.primary} />
                )}
                <Text style={styles.ubicacionBtnText}>
                  {ubicando ? "Buscando tu ubicación…" : "Compartir mi ubicación"}
                </Text>
              </TouchableOpacity>
            )}
            <Text style={styles.caption}>
              Solo la usamos para mostrarte los centros más cercanos. Al asistente le
              enviamos tu distrito aproximado, no tu ubicación exacta.
            </Text>
            {errorUbicacion ? (
              <View style={styles.bulletRow} accessibilityLiveRegion="polite">
                <AlertTriangle size={16} color={COLORS.danger} />
                <Text style={styles.errorInline}>{errorUbicacion}</Text>
              </View>
            ) : null}
          </View>
        ) : null}

        {hayConversacion ? (
          <Text style={styles.caption}>
            Recuerda la conversación ({turnos}{" "}
            {turnos === 1 ? "pregunta" : "preguntas"}): solo se envía tu mensaje
            nuevo.
          </Text>
        ) : null}
      </View>

      {!esAncho && mostrarHistorial ? (
        <View style={[styles.card, SHADOW.card]}>{listaHistorial}</View>
      ) : null}

      {/* Conversación */}
      {mensajes.map((m) => {
        if (m.rol === "usuario") {
          return (
            <View key={m.id} style={styles.bubbleUserWrap}>
              <View style={styles.bubbleUser}>
                {m.imagenUri ? (
                  <Image
                    source={{ uri: m.imagenUri }}
                    style={styles.bubbleUserImg}
                    accessibilityLabel="Foto del carné enviada"
                  />
                ) : m.conFoto ? (
                  <View style={styles.metaRow}>
                    <Camera size={14} color={COLORS.onPrimary} />
                    <Text style={styles.bubbleUserNota}>Incluía una foto del carné</Text>
                  </View>
                ) : null}
                <Text style={styles.bubbleUserText}>{m.texto}</Text>
              </View>
            </View>
          );
        }
        if (m.rol === "mapa" && m.ubicacion) {
          return (
            <View key={m.id} style={styles.listGapSm}>
              {m.ubicacion.fueraDeJunin ? (
                <View style={styles.avisoInfo}>
                  <MapPin size={16} color={COLORS.info} />
                  <Text style={styles.avisoInfoText}>
                    Estás fuera de Junín; te mostramos los centros de Junín más
                    cercanos.
                  </Text>
                </View>
              ) : null}
              <MapaUbicacion
                ubicacion={m.ubicacion}
                centros={m.ubicacion.cercanos}
                titulo="Centros más cercanos a ti"
              />
            </View>
          );
        }
        if (m.rol === "ia" && m.respuesta) {
          return (
            <RespuestaIA
              key={m.id}
              r={m.respuesta}
              ubicacion={ubicacionChat}
              modo={modo}
              onUbicar={compartirUbicacion}
              ubicando={ubicando}
            />
          );
        }
        return null;
      })}

      {respondiendoAqui && (
        <View style={[styles.bubbleIA, styles.loadingRow, SHADOW.card]} accessibilityLiveRegion="polite">
          <ActivityIndicator size="small" color={COLORS.primary} />
          <Text style={styles.loadingSub}>
            {turnos > 1
              ? "Pensando la respuesta…"
              : esAdmin
                ? "Revisando datos de Junín, alertas y establecimientos…"
                : "Revisando controles, vacunas, alertas de la zona y establecimientos…"}
          </Text>
        </View>
      )}

      {!respondiendoAqui && errorInfo ? (
        <View style={[styles.errorCard, SHADOW.card]} accessibilityLiveRegion="polite">
          <View style={styles.titleIconRow}>
            <AlertTriangle size={20} color={COLORS.danger} />
            <Text style={styles.errorTitle}>{errorInfo.titulo}</Text>
          </View>
          <Text style={styles.errorMsg}>{errorInfo.mensaje}</Text>
          {errorInfo.detalle ? (
            <Text style={styles.caption}>{errorInfo.detalle}</Text>
          ) : null}
          {puedeReintentar ? (
            <TouchableOpacity
              style={[styles.retryBtn, loading && styles.btnDisabled]}
              onPress={() => procesar(ultimoEnvioRef.current)}
              disabled={loading}
              activeOpacity={0.85}
              accessibilityRole="button"
            >
              <RefreshCw size={18} color={COLORS.onPrimary} />
              <Text style={styles.retryBtnText}>Intentar de nuevo</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      ) : null}

      {/* Composer */}
      <View style={[styles.card, SHADOW.card]}>
        <View style={styles.promptsBox}>
          <Text style={styles.groupLabel}>
            {hayConversacion && !esAdmin ? "Sigue preguntando" : "Sugerencias"}
          </Text>
          {sugerencias.map((p) => (
            <TouchableOpacity
              key={p}
              style={[styles.promptChip, loading && styles.btnDisabled]}
              onPress={() => usarSugerencia(p)}
              disabled={loading}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityLabel={`Usar sugerencia: ${p}`}
            >
              <MessageCircle size={16} color={COLORS.primary} />
              <Text style={styles.promptChipText}>{p}</Text>
            </TouchableOpacity>
          ))}
        </View>

        <View style={{ gap: 6 }}>
          <Text style={styles.groupLabel}>Tu mensaje</Text>
          <TextInput
            ref={inputRef}
            style={styles.input}
            placeholder={
              hayConversacion
                ? "Escribe otra pregunta…"
                : esAdmin
                  ? "Ej.: ¿Qué distritos de Satipo tienen más controles pendientes?"
                  : "Ej.: Mi bebé tiene 8 meses, vive en Chanchamayo y le faltan controles."
            }
            placeholderTextColor={COLORS.textMuted}
            multiline
            numberOfLines={3}
            value={consulta}
            onChangeText={setConsulta}
            onKeyPress={manejarTecla}
            editable={!loading}
            accessibilityLabel="Escribe tu mensaje para el asistente"
          />
        </View>

        {imagen?.uri && (
          <View style={styles.previewBox}>
            <Image
              source={{ uri: imagen.uri }}
              style={styles.previewImg}
              accessibilityLabel="Foto del carné adjunta"
            />
            <View style={{ flex: 1 }}>
              <Text style={styles.previewTitle}>Foto del carné adjunta</Text>
              <Text style={styles.caption}>Se enviará con tu próximo mensaje.</Text>
            </View>
            <TouchableOpacity
              onPress={() => setImagen(null)}
              style={styles.removeImgBtn}
              accessibilityRole="button"
              accessibilityLabel="Quitar foto del carné"
            >
              <X size={20} color={COLORS.danger} />
            </TouchableOpacity>
          </View>
        )}

        <View style={styles.actionsRow}>
          <TouchableOpacity
            style={styles.attachBtn}
            onPress={adjuntarFotoCarne}
            disabled={loading}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel="Adjuntar foto del carné"
          >
            <Camera size={18} color={COLORS.primary} />
            <Text style={styles.attachBtnText}>Carné</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.analyzeBtn, loading && styles.btnDisabled]}
            onPress={enviar}
            disabled={loading}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityState={{ disabled: loading, busy: loading }}
          >
            <Send size={18} color={COLORS.onPrimary} />
            <Text style={styles.analyzeBtnText}>
              {loading ? "Enviando…" : "Enviar"}
            </Text>
          </TouchableOpacity>
        </View>
        {Platform.OS === "web" ? (
          <Text style={styles.caption}>Enter envía · Shift + Enter, nueva línea</Text>
        ) : null}
      </View>

      <Text style={styles.disclaimer}>
        Orientación preventiva generada con IA ({MODEL}, con respaldo Gemma 4).
        No reemplaza la atención en un establecimiento de salud.
      </Text>
    </ScrollView>
  );

  if (!esAncho) return chatVista;

  return (
    <View style={styles.layoutAncho}>
      <ScrollView
        style={styles.panel}
        contentContainerStyle={styles.panelContent}
        showsVerticalScrollIndicator={Platform.OS === "web"}
      >
        {listaHistorial}
      </ScrollView>
      {chatVista}
    </View>
  );
}

const makeStyles = ({ theme, COLORS, RADIUS, TYPE }) => {
  const chipAlto = theme.touch.min >= 56 ? 44 : 36;
  const iconoAlto = Math.max(44, chipAlto);
  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: COLORS.background,
    },
    content: {
      padding: 16,
      paddingBottom: 32,
      gap: 12,
    },
    card: {
      backgroundColor: COLORS.surface,
      borderRadius: RADIUS.lg,
      padding: 16,
      borderWidth: 1,
      borderColor: COLORS.border,
      gap: 12,
    },
    titleIconRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      flexShrink: 1,
    },
    titleIconBox: {
      width: 40,
      height: 40,
      borderRadius: RADIUS.md,
      backgroundColor: COLORS.primarySoft,
      alignItems: "center",
      justifyContent: "center",
    },
    cardTitle: {
      ...TYPE.title,
      color: COLORS.textPrimary,
    },
    caption: {
      ...TYPE.caption,
      color: COLORS.textMuted,
    },
    groupLabel: {
      ...TYPE.label,
      color: COLORS.textPrimary,
    },
    selectedPatientBox: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      backgroundColor: COLORS.primarySoft,
      borderRadius: RADIUS.md,
      padding: 12,
      borderWidth: 1,
      borderColor: `${COLORS.primary}33`,
    },
    selectedName: {
      ...TYPE.subtitle,
      color: COLORS.primaryDark,
    },
    selectedMeta: {
      ...TYPE.caption,
      color: COLORS.textSecondary,
    },
    clearBtn: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      backgroundColor: COLORS.surface,
      paddingHorizontal: 12,
      minHeight: iconoAlto,
      borderRadius: RADIUS.md,
      borderWidth: 1,
      borderColor: COLORS.border,
    },
    clearBtnText: {
      ...TYPE.label,
      color: COLORS.textSecondary,
    },
    freeModeHint: {
      ...TYPE.body,
      color: COLORS.textSecondary,
    },
    promptsBox: {
      gap: 8,
    },
    promptChip: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      backgroundColor: COLORS.surface,
      borderRadius: RADIUS.md,
      paddingHorizontal: 12,
      paddingVertical: 8,
      minHeight: iconoAlto,
      borderWidth: 1,
      borderColor: COLORS.border,
    },
    promptChipText: {
      ...TYPE.label,
      flex: 1,
      color: COLORS.primary,
    },
    input: {
      ...TYPE.body,
      backgroundColor: COLORS.background,
      borderWidth: 1,
      borderColor: COLORS.border,
      borderRadius: RADIUS.md,
      padding: 12,
      minHeight: 96,
      textAlignVertical: "top",
      color: COLORS.textPrimary,
    },
    previewBox: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      backgroundColor: COLORS.emeraldSoft,
      padding: 10,
      borderRadius: RADIUS.md,
      borderWidth: 1,
      borderColor: `${COLORS.emeraldDark}40`,
    },
    previewImg: {
      width: 52,
      height: 52,
      borderRadius: RADIUS.sm,
    },
    previewTitle: {
      ...TYPE.label,
      color: COLORS.emeraldDark,
    },
    removeImgBtn: {
      width: iconoAlto,
      height: iconoAlto,
      alignItems: "center",
      justifyContent: "center",
    },
    actionsRow: {
      flexDirection: "row",
      gap: 10,
    },
    attachBtn: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      backgroundColor: COLORS.primarySoft,
      paddingHorizontal: 14,
      minHeight: theme.touch.min,
      borderRadius: RADIUS.md,
    },
    attachBtnText: {
      ...TYPE.label,
      color: COLORS.primary,
    },
    analyzeBtn: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      backgroundColor: COLORS.primary,
      paddingHorizontal: 14,
      minHeight: theme.touch.min,
      borderRadius: RADIUS.md,
    },
    btnDisabled: {
      opacity: 0.6,
    },
    analyzeBtnText: {
      ...TYPE.bodyStrong,
      fontWeight: "700",
      color: COLORS.onPrimary,
    },
    stateCard: {
      backgroundColor: COLORS.surface,
      borderRadius: RADIUS.lg,
      padding: 24,
      alignItems: "center",
      gap: 8,
      borderWidth: 1,
      borderColor: COLORS.border,
    },
    loadingTitle: {
      ...TYPE.subtitle,
      color: COLORS.textPrimary,
      marginTop: 4,
      textAlign: "center",
    },
    loadingSub: {
      ...TYPE.body,
      color: COLORS.textSecondary,
      textAlign: "center",
    },
    errorCard: {
      backgroundColor: COLORS.dangerSoft,
      borderRadius: RADIUS.lg,
      padding: 16,
      borderWidth: 1,
      borderColor: `${COLORS.danger}40`,
      gap: 10,
    },
    errorTitle: {
      ...TYPE.subtitle,
      flexShrink: 1,
      color: COLORS.danger,
    },
    errorMsg: {
      ...TYPE.body,
      color: COLORS.textPrimary,
    },
    retryBtn: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      backgroundColor: COLORS.danger,
      minHeight: theme.touch.min,
      borderRadius: RADIUS.md,
      marginTop: 2,
    },
    retryBtnText: {
      ...TYPE.bodyStrong,
      fontWeight: "700",
      color: COLORS.onPrimary,
    },
    resultContainer: {
      gap: 12,
    },
    resultHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      flexWrap: "wrap",
      gap: 8,
    },
    sectionTitle: {
      ...TYPE.subtitle,
      flexShrink: 1,
      color: COLORS.textPrimary,
    },
    bodyText: {
      ...TYPE.body,
      color: COLORS.textPrimary,
    },
    metaRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
    },
    alertCard: {
      borderRadius: RADIUS.lg,
      padding: 16,
      borderWidth: 1,
      gap: 10,
    },
    alertDanger: {
      backgroundColor: COLORS.dangerSoft,
      borderColor: `${COLORS.danger}40`,
    },
    alertInfo: {
      backgroundColor: COLORS.infoSoft,
      borderColor: `${COLORS.info}40`,
    },
    listGap: {
      gap: 10,
    },
    bulletRow: {
      flexDirection: "row",
      alignItems: "flex-start",
      gap: 10,
    },
    bulletDotPrimary: {
      width: 8,
      height: 8,
      borderRadius: 4,
      backgroundColor: COLORS.primary,
      marginTop: (TYPE.body.lineHeight - 8) / 2,
    },
    bulletDotWarning: {
      width: 8,
      height: 8,
      borderRadius: 4,
      backgroundColor: COLORS.warningFill,
      marginTop: (TYPE.body.lineHeight - 8) / 2,
    },
    bulletText: {
      ...TYPE.body,
      flex: 1,
      color: COLORS.textPrimary,
    },
    stepRow: {
      flexDirection: "row",
      alignItems: "flex-start",
      gap: 10,
    },
    stepNumber: {
      width: 26,
      height: 26,
      borderRadius: 13,
      backgroundColor: COLORS.emeraldDark,
      alignItems: "center",
      justifyContent: "center",
      marginTop: (TYPE.body.lineHeight - 26) / 2,
    },
    stepNumberText: {
      ...TYPE.label,
      fontWeight: "700",
      color: COLORS.onPrimary,
    },
    ipressBox: {
      backgroundColor: COLORS.background,
      borderRadius: RADIUS.md,
      padding: 12,
      borderWidth: 1,
      borderColor: COLORS.border,
      gap: 6,
    },
    ipressHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "flex-start",
      gap: 8,
    },
    ipressName: {
      ...TYPE.bodyStrong,
      fontWeight: "700",
      flex: 1,
      color: COLORS.primaryDark,
    },
    ipressDistrict: {
      ...TYPE.caption,
      flex: 1,
      color: COLORS.textSecondary,
    },
    ipressReason: {
      ...TYPE.body,
      color: COLORS.textSecondary,
    },
    finalTipBox: {
      backgroundColor: COLORS.emeraldSoft,
      borderRadius: RADIUS.lg,
      padding: 16,
      borderWidth: 1,
      borderColor: `${COLORS.emeraldDark}40`,
      gap: 10,
    },
    finalTipLabel: {
      ...TYPE.subtitle,
      flexShrink: 1,
      color: COLORS.emeraldDark,
    },
    disclaimer: {
      ...TYPE.caption,
      color: COLORS.textMuted,
      textAlign: "center",
      paddingHorizontal: 8,
    },
    listGapSm: {
      gap: 8,
    },
    bubbleUserWrap: {
      alignItems: "flex-end",
    },
    bubbleUser: {
      maxWidth: "85%",
      backgroundColor: COLORS.primary,
      borderRadius: RADIUS.lg,
      borderBottomRightRadius: RADIUS.sm,
      paddingHorizontal: 14,
      paddingVertical: 10,
      gap: 8,
    },
    bubbleUserText: {
      ...TYPE.body,
      color: COLORS.onPrimary,
    },
    bubbleUserImg: {
      width: 120,
      height: 120,
      borderRadius: RADIUS.md,
    },
    bubbleIA: {
      backgroundColor: COLORS.surface,
      borderRadius: RADIUS.lg,
      borderBottomLeftRadius: RADIUS.sm,
      padding: 14,
      borderWidth: 1,
      borderColor: COLORS.border,
      gap: 10,
    },
    iaLabel: {
      ...TYPE.label,
      fontWeight: "700",
      color: COLORS.primary,
    },
    loadingRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
    },
    fuentesBox: {
      backgroundColor: COLORS.surfaceMuted,
      borderRadius: RADIUS.md,
      padding: 12,
      gap: 12,
    },
    odsRow: {
      flexDirection: "row",
      alignItems: "flex-start",
      gap: 8,
    },
    odsTag: {
      backgroundColor: COLORS.primary,
      borderRadius: RADIUS.sm,
      paddingHorizontal: 6,
      paddingVertical: 2,
    },
    odsTagText: {
      ...TYPE.caption,
      fontWeight: "700",
      color: COLORS.onPrimary,
    },
    odsText: {
      ...TYPE.caption,
      flex: 1,
      color: COLORS.textSecondary,
    },
    fuenteRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      minHeight: 32,
    },
    fuenteLink: {
      ...TYPE.label,
      flex: 1,
      color: COLORS.primary,
      textDecorationLine: "underline",
    },
    fuenteText: {
      ...TYPE.label,
      flex: 1,
      color: COLORS.textSecondary,
    },
    modelCaption: {
      ...TYPE.caption,
      color: COLORS.textMuted,
      paddingHorizontal: 4,
    },
    centrado: {
      alignItems: "center",
      justifyContent: "center",
      gap: 10,
      padding: 24,
    },
    // Historial de conversaciones
    layoutAncho: {
      flex: 1,
      flexDirection: "row",
      backgroundColor: COLORS.background,
    },
    panel: {
      width: 260,
      flexGrow: 0,
      flexShrink: 0,
      backgroundColor: COLORS.surface,
      borderRightWidth: 1,
      borderColor: COLORS.border,
    },
    panelContent: {
      padding: 16,
      gap: 12,
    },
    panelTitle: {
      ...TYPE.subtitle,
      flexShrink: 1,
      color: COLORS.textPrimary,
    },
    nuevaBtn: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      backgroundColor: COLORS.primary,
      paddingHorizontal: 12,
      minHeight: theme.touch.min,
      borderRadius: RADIUS.md,
    },
    nuevaBtnText: {
      ...TYPE.label,
      fontWeight: "700",
      color: COLORS.onPrimary,
    },
    historialVacio: {
      ...TYPE.body,
      color: COLORS.textMuted,
      textAlign: "center",
      paddingVertical: 12,
    },
    chatItem: {
      borderRadius: RADIUS.md,
      paddingHorizontal: 12,
      paddingVertical: 8,
      minHeight: theme.touch.min,
      justifyContent: "center",
      gap: 2,
      borderWidth: 1,
      borderColor: COLORS.border,
      backgroundColor: COLORS.surface,
    },
    chatItemActivo: {
      backgroundColor: COLORS.primarySoft,
      borderColor: COLORS.primary,
    },
    chatItemTitulo: {
      ...TYPE.label,
      color: COLORS.textPrimary,
    },
    chatItemTituloActivo: {
      fontWeight: "700",
      color: COLORS.primaryDark,
    },
    headerActions: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 8,
    },
    clearBtnActivo: {
      backgroundColor: COLORS.primarySoft,
      borderColor: COLORS.primary,
    },
    clearBtnTextActivo: {
      color: COLORS.primary,
    },
    // Ubicación
    ubicacionBox: {
      gap: 6,
      borderTopWidth: 1,
      borderColor: COLORS.border,
      paddingTop: 12,
    },
    ubicacionFila: {
      flexDirection: "row",
      alignItems: "center",
      flexWrap: "wrap",
      gap: 8,
    },
    ubicacionTexto: {
      ...TYPE.label,
      flex: 1,
      minWidth: 160,
      color: COLORS.textPrimary,
    },
    ubicarBtn: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      backgroundColor: COLORS.surface,
      paddingHorizontal: 16,
      paddingVertical: 12,
      minHeight: theme.touch.min,
      borderRadius: RADIUS.lg,
      borderWidth: 1,
      borderStyle: "dashed",
      borderColor: COLORS.info,
    },
    ubicarTitulo: {
      ...TYPE.bodyStrong,
      color: COLORS.info,
    },
    ubicarSub: {
      ...TYPE.caption,
      color: COLORS.textMuted,
    },
    ubicacionBtn: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      backgroundColor: COLORS.primarySoft,
      paddingHorizontal: 14,
      minHeight: theme.touch.min,
      borderRadius: RADIUS.md,
      borderWidth: 1,
      borderColor: `${COLORS.primary}33`,
    },
    ubicacionBtnText: {
      ...TYPE.label,
      fontWeight: "700",
      color: COLORS.primary,
    },
    errorInline: {
      ...TYPE.label,
      flex: 1,
      color: COLORS.danger,
    },
    avisoInfo: {
      flexDirection: "row",
      alignItems: "flex-start",
      gap: 8,
      backgroundColor: COLORS.infoSoft,
      borderRadius: RADIUS.md,
      padding: 12,
      borderWidth: 1,
      borderColor: `${COLORS.info}40`,
    },
    avisoInfoText: {
      ...TYPE.label,
      flex: 1,
      color: COLORS.textPrimary,
    },
    bubbleUserNota: {
      ...TYPE.caption,
      color: COLORS.onPrimary,
    },
    // Dónde acudir: motivos numerados igual que en el mapa
    motivoNum: {
      width: 24,
      height: 24,
      borderRadius: 12,
      backgroundColor: COLORS.primary,
      alignItems: "center",
      justifyContent: "center",
      marginTop: (TYPE.body.lineHeight - 24) / 2,
    },
    motivoNumText: {
      ...TYPE.caption,
      fontWeight: "700",
      color: COLORS.onPrimary,
    },
    motivoNombre: {
      fontWeight: "700",
      color: COLORS.primaryDark,
    },
    // Aviso sugerido (modo promotor)
    avisoTexto: {
      backgroundColor: COLORS.surfaceMuted,
      borderRadius: RADIUS.md,
      padding: 12,
      borderLeftWidth: 3,
      borderLeftColor: COLORS.primary,
    },
    whatsBtn: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      backgroundColor: COLORS.primary,
      minHeight: theme.touch.min,
      borderRadius: RADIUS.md,
      paddingHorizontal: 14,
    },
    whatsBtnText: {
      ...TYPE.bodyStrong,
      fontWeight: "700",
      color: COLORS.onPrimary,
    },
  });
};
