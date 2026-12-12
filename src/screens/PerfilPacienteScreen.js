import React, { useMemo, useState } from "react";
import {
  Image,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import * as ImagePicker from "expo-image-picker";
import Svg, {
  Circle,
  Line,
  Path,
  Polyline,
  Text as SvgText,
} from "react-native-svg";
import {
  AlertTriangle,
  ArrowLeft,
  Camera,
  CheckCircle2,
  Clock,
  MapPin,
  Sparkles,
  Syringe,
  TrendingUp,
} from "lucide-react-native";
import StatusBadge from "../components/StatusBadge";
import { useThemeTokens } from "../constants/theme";
import { describirCategoria } from "../constants/ipress";
import { lugar, meses, num, titulo } from "../utils/formato";

const HITOS_VACUNACION_MINSA = [
  {
    edadMeses: 0,
    etiqueta: "Recién nacido",
    vacunas: "BCG · Hepatitis B (HVB)",
  },
  {
    edadMeses: 2,
    etiqueta: "A los 2 meses",
    vacunas: "Pentavalente 1ra · IPV 1ra · Rotavirus 1ra · Neumococo 1ra",
  },
  {
    edadMeses: 4,
    etiqueta: "A los 4 meses",
    vacunas: "Pentavalente 2da · IPV 2da · Rotavirus 2da · Neumococo 2da",
  },
  {
    edadMeses: 6,
    etiqueta: "A los 6 meses",
    vacunas: "Pentavalente 3ra · APO 3ra · Influenza pediátrica 1ra",
  },
  {
    edadMeses: 7,
    etiqueta: "A los 7 meses",
    vacunas: "Influenza pediátrica 2da dosis",
  },
  {
    edadMeses: 12,
    etiqueta: "A los 12 meses",
    vacunas: "SPR 1ra · Neumococo 3ra · Varicela 1ra · Influenza anual",
  },
  {
    edadMeses: 15,
    etiqueta: "A los 15 meses",
    vacunas: "Antiamarílica (Fiebre Amarilla)",
    soloEndemica: true,
  },
];

function evaluarEstadoHito(hito, paciente) {
  if (hito.edadMeses === 0) {
    return { estado: "APLICADA", label: "Aplicada", variant: "success" };
  }

  if (hito.edadMeses <= 11) {
    const ctrl = paciente.historial_cred?.find(
      (c) => c.mes === hito.edadMeses
    );
    if (ctrl?.completado) {
      return { estado: "APLICADA", label: "Aplicada", variant: "success" };
    }
    if (paciente.edad_meses >= hito.edadMeses) {
      return {
        estado: "PENDIENTE",
        label: "Pendiente",
        variant: "warning",
        motivo: "Verificar en el establecimiento si ya fue aplicada.",
      };
    }
    return { estado: "PROXIMA", label: "Próxima", variant: "info" };
  }

  if (hito.soloEndemica && paciente.zona_priorizada_dengue) {
    return {
      estado: "PRIORITARIA",
      label: "Prioritaria",
      variant: "danger",
      motivo: "Zona priorizada de Dengue y Fiebre Amarilla.",
    };
  }

  return {
    estado: "PROXIMA",
    label: paciente.edad_meses >= hito.edadMeses ? "Por verificar" : "Programada",
    variant: paciente.edad_meses >= hito.edadMeses ? "warning" : "neutral",
  };
}

// Par etiqueta / valor de la ficha (grilla de 2 columnas).
function Dato({ etiqueta, valor, detalle, ancho = false, styles }) {
  return (
    <View style={[styles.dato, ancho && styles.datoAncho]}>
      <Text style={styles.datoEtiqueta}>{etiqueta}</Text>
      <Text style={styles.datoValor}>{valor}</Text>
      {detalle ? <Text style={styles.datoDetalle}>{detalle}</Text> : null}
    </View>
  );
}

export default function PerfilPacienteScreen({
  paciente,
  onVolver = null,
  onAnalizarConIA,
  esVistaPersonal = false,
}) {
  const { COLORS, SHADOW, styles } = useThemeTokens(makeStyles);
  const [fotoUri, setFotoUri] = useState(null);

  const esquemaEvaluado = useMemo(
    () =>
      HITOS_VACUNACION_MINSA.map((hito) => ({
        ...hito,
        ...evaluarEstadoHito(hito, paciente),
      })),
    [paciente]
  );

  const porcentajeProgreso = Math.round(
    (paciente.controles_completados / 11) * 100
  );

  async function cambiarFoto() {
    try {
      const permiso = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permiso.granted) return;

      const pick = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.4,
      });

      if (!pick.canceled && pick.assets?.[0]?.uri) {
        setFotoUri(pick.assets[0].uri);
      }
    } catch {
      // Silencioso en caso de cancelación o falta de permisos
    }
  }

  // Coordenadas para el diagrama SVG (11 meses CRED acumulados vs meta ideal)
  const puntosPaciente = useMemo(() => {
    let acumulados = 0;
    return (paciente.historial_cred || []).map((ctrl, idx) => {
      if (ctrl.completado) acumulados++;
      const x = 32 + idx * 25;
      const y = 112 - (acumulados / 11) * 86;
      return { x, y, completado: ctrl.completado, mes: ctrl.mes };
    });
  }, [paciente]);

  const polylinePaciente = puntosPaciente
    .map((p) => `${p.x},${p.y}`)
    .join(" ");

  const esF = paciente.sexo === "F";
  const iniciales = paciente.alias
    .split(" ")
    .map((w) => w[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={Platform.OS === "web"}
    >
      {/* Barra superior de regreso o título personal */}
      {onVolver ? (
        <TouchableOpacity
          style={styles.backBtn}
          onPress={onVolver}
          activeOpacity={0.8}
          accessibilityRole="button"
        >
          <ArrowLeft size={18} color={COLORS.primary} />
          <Text style={styles.backText}>Volver a pacientes</Text>
        </TouchableOpacity>
      ) : esVistaPersonal ? (
        <Text style={styles.personalBannerTitle}>Mi carné de salud</Text>
      ) : null}

      {/* Tarjeta de perfil con foto */}
      <View style={[styles.card, SHADOW.card]}>
        <View style={styles.profileTop}>
          <TouchableOpacity
            style={styles.avatarWrap}
            onPress={cambiarFoto}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityLabel="Cambiar foto"
          >
            {fotoUri ? (
              <Image source={{ uri: fotoUri }} style={styles.avatarImg} />
            ) : (
              <View style={styles.avatarFallback}>
                <Text style={styles.avatarInitials}>{iniciales}</Text>
              </View>
            )}
            <View style={styles.cameraPill}>
              <Camera size={12} color={COLORS.onPrimary} />
            </View>
          </TouchableOpacity>

          <View style={styles.profileInfo}>
            <Text style={styles.patientName}>{paciente.alias}</Text>
            <View style={styles.locRow}>
              <MapPin size={14} color={COLORS.textMuted} />
              <Text style={styles.locText}>
                {lugar(paciente.distrito, paciente.provincia)}
              </Text>
            </View>
            <StatusBadge label={paciente.id} variant="neutral" />
          </View>
        </View>

        <View style={styles.datosGrid}>
          <Dato styles={styles} etiqueta="Edad" valor={meses(paciente.edad_meses)} />
          <Dato styles={styles} etiqueta="Sexo" valor={esF ? "Femenino" : "Masculino"} />
          <Dato styles={styles} etiqueta="Seguro" valor={titulo(paciente.seguro)} />
          <Dato
            styles={styles}
            etiqueta="Peso al nacer"
            valor={
              paciente.peso_nacimiento_g
                ? `${num(paciente.peso_nacimiento_g)} g`
                : "Sin dato"
            }
          />
          <Dato
            styles={styles}
            ancho
            etiqueta="Establecimiento de origen"
            valor={titulo(paciente.establecimiento_origen)}
            detalle={
              paciente.categoria_establecimiento
                ? `${describirCategoria(paciente.categoria_establecimiento)} · ${paciente.categoria_establecimiento}`
                : null
            }
          />
        </View>

        {paciente.zona_priorizada_dengue && (
          <View style={styles.zonaAlerta}>
            <AlertTriangle size={16} color={COLORS.danger} />
            <Text style={styles.zonaAlertaText}>
              Vive en zona priorizada de Dengue y Fiebre Amarilla.
            </Text>
          </View>
        )}
      </View>

      {/* Diagrama de seguimiento CRED (SVG) */}
      <View style={[styles.card, SHADOW.card]}>
        <View style={styles.sectionHeader}>
          <View style={styles.titleIconRow}>
            <TrendingUp size={18} color={COLORS.emeraldDark} />
            <View style={{ flexShrink: 1 }}>
              <Text style={styles.sectionTitle}>Controles CRED</Text>
              <Text style={styles.sectionSub}>
                Del mes 1 al 11, frente a la meta MINSA
              </Text>
            </View>
          </View>
          <StatusBadge
            label={`${paciente.controles_completados} de 11`}
            variant={
              paciente.estado_cred === "COMPLETO" ? "success" : "warning"
            }
          />
        </View>

        <Svg
          width="100%"
          height={150}
          viewBox="0 0 305 140"
          accessibilityLabel={`Curva de controles CRED: ${paciente.controles_completados} de 11 completados`}
        >
          {/* Ejes */}
          <Line x1="30" y1="20" x2="30" y2="114" stroke={COLORS.border} strokeWidth="1.2" />
          <Line x1="30" y1="114" x2="290" y2="114" stroke={COLORS.border} strokeWidth="1.2" />

          {/* Banda de referencia ideal OMS/MINSA */}
          <Path
            d="M 32 104 L 282 26 L 282 40 L 32 112 Z"
            fill={COLORS.emeraldSoft}
          />

          {/* Línea meta ideal 11/11 */}
          <Line
            x1="32"
            y1="104"
            x2="282"
            y2="26"
            stroke={COLORS.emerald}
            strokeWidth="1.5"
            strokeDasharray="4,3"
          />

          {/* Curva real del paciente */}
          {polylinePaciente ? (
            <Polyline
              points={polylinePaciente}
              fill="none"
              stroke={COLORS.primary}
              strokeWidth="2.5"
            />
          ) : null}

          {/* Puntos mes a mes */}
          {puntosPaciente.map((pt) => (
            <React.Fragment key={pt.mes}>
              <Circle
                cx={pt.x}
                cy={pt.y}
                r="4"
                fill={pt.completado ? COLORS.emerald : COLORS.danger}
                stroke={COLORS.surface}
                strokeWidth="1.2"
              />
              <SvgText
                x={pt.x}
                y="132"
                fontSize="13"
                fontWeight="600"
                textAnchor="middle"
                fill={COLORS.textSecondary}
              >
                {pt.mes}
              </SvgText>
            </React.Fragment>
          ))}

          <SvgText x="24" y="30" fontSize="13" fontWeight="600" textAnchor="end" fill={COLORS.textSecondary}>
            11
          </SvgText>
          <SvgText x="24" y="118" fontSize="13" fontWeight="600" textAnchor="end" fill={COLORS.textSecondary}>
            0
          </SvgText>
        </Svg>

        <View style={styles.diagramLegend}>
          <View style={styles.legendItem}>
            <View
              style={[styles.legendDot, { backgroundColor: COLORS.emerald }]}
            />
            <Text style={styles.legendText}>Control hecho</Text>
          </View>
          <View style={styles.legendItem}>
            <View
              style={[styles.legendDot, { backgroundColor: COLORS.danger }]}
            />
            <Text style={styles.legendText}>Control faltante</Text>
          </View>
          <View style={styles.legendItem}>
            <View style={styles.legendDash} />
            <Text style={styles.legendText}>Meta MINSA</Text>
          </View>
        </View>
      </View>

      {/* Esquema de vacunación MINSA */}
      <View style={[styles.card, SHADOW.card]}>
        <View style={styles.titleIconRow}>
          <Syringe size={18} color={COLORS.primary} />
          <View style={{ flexShrink: 1 }}>
            <Text style={styles.sectionTitle}>Vacunas</Text>
            <Text style={styles.sectionSub}>Esquema nacional MINSA</Text>
          </View>
        </View>

        <View style={styles.progressBox}>
          <Text style={styles.progressLabel}>
            Avance de controles: {paciente.controles_completados} de 11
          </Text>
          <View style={styles.progressTrack}>
            <View
              style={[
                styles.progressFill,
                { width: `${porcentajeProgreso}%` },
              ]}
            />
          </View>
        </View>

        {esquemaEvaluado.map((hito) => (
          <View key={hito.etiqueta} style={styles.hitoRow}>
            <View style={styles.hitoIcon}>
              {hito.estado === "APLICADA" ? (
                <CheckCircle2 size={18} color={COLORS.emeraldDark} />
              ) : hito.estado === "PRIORITARIA" ? (
                <AlertTriangle size={18} color={COLORS.danger} />
              ) : (
                <Clock size={18} color={COLORS.warning} />
              )}
            </View>

            <View style={{ flex: 1, gap: 2 }}>
              <View style={styles.hitoTop}>
                <Text style={styles.hitoTitle}>{hito.etiqueta}</Text>
                <StatusBadge label={hito.label} variant={hito.variant} />
              </View>
              <Text style={styles.hitoVacunas}>{hito.vacunas}</Text>
              {hito.motivo ? (
                <Text style={styles.hitoMotivo}>{hito.motivo}</Text>
              ) : null}
            </View>
          </View>
        ))}
      </View>

      <TouchableOpacity
        style={styles.aiActionBtn}
        onPress={() => onAnalizarConIA(paciente)}
        activeOpacity={0.85}
        accessibilityRole="button"
      >
        <Sparkles size={18} color={COLORS.onPrimary} />
        <Text style={styles.aiActionBtnText}>
          Generar plan para ponerse al día
        </Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const makeStyles = ({ theme, COLORS, RADIUS, TYPE }) => {
  const altoSecundario = theme.touch.min >= 56 ? 44 : 36;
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
    backBtn: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      alignSelf: "flex-start",
      minHeight: altoSecundario,
      paddingRight: 8,
    },
    backText: {
      ...TYPE.label,
      fontWeight: "700",
      color: COLORS.primary,
    },
    personalBannerTitle: {
      ...TYPE.title,
      color: COLORS.primaryDark,
    },
    card: {
      backgroundColor: COLORS.surface,
      borderRadius: RADIUS.lg,
      padding: 16,
      borderWidth: 1,
      borderColor: COLORS.border,
      gap: 12,
    },
    profileTop: {
      flexDirection: "row",
      alignItems: "center",
      gap: 14,
    },
    avatarWrap: {
      position: "relative",
    },
    avatarImg: {
      width: 68,
      height: 68,
      borderRadius: 34,
      borderWidth: 2,
      borderColor: COLORS.emerald,
    },
    avatarFallback: {
      width: 68,
      height: 68,
      borderRadius: 34,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: COLORS.primarySoft,
      borderWidth: 2,
      borderColor: COLORS.border,
    },
    avatarInitials: {
      ...TYPE.title,
      fontWeight: "800",
      color: COLORS.primaryDark,
    },
    cameraPill: {
      position: "absolute",
      bottom: 0,
      right: 0,
      width: 24,
      height: 24,
      borderRadius: 12,
      backgroundColor: COLORS.primary,
      alignItems: "center",
      justifyContent: "center",
      borderWidth: 2,
      borderColor: COLORS.surface,
    },
    profileInfo: {
      flex: 1,
      gap: 4,
    },
    patientName: {
      ...TYPE.title,
      fontWeight: "800",
      color: COLORS.textPrimary,
    },
    locRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
    },
    locText: {
      ...TYPE.caption,
      flexShrink: 1,
      color: COLORS.textSecondary,
    },
    datosGrid: {
      flexDirection: "row",
      flexWrap: "wrap",
      rowGap: 12,
      paddingTop: 12,
      borderTopWidth: 1,
      borderTopColor: COLORS.surfaceMuted,
    },
    dato: {
      width: "50%",
      paddingRight: 8,
      gap: 2,
    },
    datoAncho: {
      width: "100%",
    },
    datoEtiqueta: {
      ...TYPE.caption,
      color: COLORS.textMuted,
    },
    datoValor: {
      ...TYPE.bodyStrong,
      color: COLORS.textPrimary,
    },
    datoDetalle: {
      ...TYPE.caption,
      color: COLORS.textSecondary,
    },
    zonaAlerta: {
      flexDirection: "row",
      alignItems: "flex-start",
      gap: 8,
      backgroundColor: COLORS.dangerSoft,
      borderWidth: 1,
      borderColor: `${COLORS.danger}40`,
      borderRadius: RADIUS.md,
      paddingHorizontal: 12,
      paddingVertical: 10,
    },
    zonaAlertaText: {
      ...TYPE.label,
      flex: 1,
      color: COLORS.danger,
    },
    sectionHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "flex-start",
      gap: 8,
    },
    titleIconRow: {
      flexDirection: "row",
      alignItems: "flex-start",
      gap: 8,
      flexShrink: 1,
    },
    sectionTitle: {
      ...TYPE.subtitle,
      color: COLORS.textPrimary,
    },
    sectionSub: {
      ...TYPE.caption,
      color: COLORS.textSecondary,
    },
    diagramLegend: {
      flexDirection: "row",
      flexWrap: "wrap",
      columnGap: 16,
      rowGap: 6,
    },
    legendItem: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
    },
    legendDot: {
      width: 10,
      height: 10,
      borderRadius: 5,
    },
    legendDash: {
      width: 16,
      height: 0,
      borderTopWidth: 2,
      borderStyle: "dashed",
      borderColor: COLORS.emerald,
    },
    legendText: {
      ...TYPE.caption,
      color: COLORS.textSecondary,
    },
    progressBox: {
      gap: 6,
    },
    progressLabel: {
      ...TYPE.caption,
      color: COLORS.textSecondary,
    },
    progressTrack: {
      height: 8,
      backgroundColor: COLORS.surfaceMuted,
      borderRadius: RADIUS.full,
      overflow: "hidden",
    },
    progressFill: {
      height: "100%",
      backgroundColor: COLORS.emerald,
      borderRadius: RADIUS.full,
    },
    hitoRow: {
      flexDirection: "row",
      alignItems: "flex-start",
      gap: 10,
      paddingTop: 12,
      borderTopWidth: 1,
      borderTopColor: COLORS.surfaceMuted,
    },
    hitoIcon: {
      marginTop: 2,
    },
    hitoTop: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      gap: 8,
      flexWrap: "wrap",
    },
    hitoTitle: {
      ...TYPE.bodyStrong,
      color: COLORS.textPrimary,
    },
    hitoVacunas: {
      ...TYPE.caption,
      fontSize: TYPE.label.fontSize,
      lineHeight: TYPE.label.lineHeight,
      color: COLORS.textSecondary,
    },
    hitoMotivo: {
      ...TYPE.caption,
      color: COLORS.textMuted,
    },
    aiActionBtn: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      backgroundColor: COLORS.primary,
      minHeight: theme.touch.min,
      paddingHorizontal: 16,
      paddingVertical: 12,
      borderRadius: RADIUS.md,
    },
    aiActionBtnText: {
      ...TYPE.bodyStrong,
      fontWeight: "700",
      flexShrink: 1,
      textAlign: "center",
      color: COLORS.onPrimary,
    },
  });
};
