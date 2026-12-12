import React, { useMemo, useState } from "react";
import {
  Image,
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
import { COLORS, RADIUS, SHADOW } from "../constants/theme";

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
      return { estado: "APLICADA", label: "Al día", variant: "success" };
    }
    if (paciente.edad_meses >= hito.edadMeses) {
      return {
        estado: "PENDIENTE",
        label: "Pendiente / Verificar",
        variant: "warning",
      };
    }
    return { estado: "PROXIMA", label: "Próxima", variant: "info" };
  }

  if (hito.soloEndemica && paciente.zona_priorizada_dengue) {
    return {
      estado: "PRIORITARIA",
      label: "Prioritaria (Zona Dengue/FA)",
      variant: "danger",
    };
  }

  return {
    estado: "PROXIMA",
    label: paciente.edad_meses >= hito.edadMeses ? "Por verificar" : "Programada",
    variant: paciente.edad_meses >= hito.edadMeses ? "warning" : "neutral",
  };
}

export default function PerfilPacienteScreen({
  paciente,
  onVolver = null,
  onAnalizarConIA,
  esVistaPersonal = false,
}) {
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
      showsVerticalScrollIndicator={false}
    >
      {/* Barra superior de regreso o título personal */}
      {onVolver ? (
        <TouchableOpacity
          style={styles.backBtn}
          onPress={onVolver}
          activeOpacity={0.8}
        >
          <ArrowLeft size={16} color={COLORS.primary} />
          <Text style={styles.backText}>Volver a pacientes</Text>
        </TouchableOpacity>
      ) : esVistaPersonal ? (
        <Text style={styles.personalBannerTitle}>
          Mi Carné Digital CRED y Vacunación
        </Text>
      ) : null}

      {/* Tarjeta de perfil con foto */}
      <View style={[styles.card, SHADOW.card]}>
        <View style={styles.profileTop}>
          <TouchableOpacity
            style={styles.avatarWrap}
            onPress={cambiarFoto}
            activeOpacity={0.85}
          >
            {fotoUri ? (
              <Image source={{ uri: fotoUri }} style={styles.avatarImg} />
            ) : (
              <View
                style={[
                  styles.avatarFallback,
                  {
                    backgroundColor: esF ? "#FCE7F3" : COLORS.primarySoft,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.avatarInitials,
                    { color: esF ? "#BE185D" : COLORS.primary },
                  ]}
                >
                  {iniciales}
                </Text>
              </View>
            )}
            <View style={styles.cameraPill}>
              <Camera size={12} color="#FFFFFF" />
            </View>
          </TouchableOpacity>

          <View style={styles.profileInfo}>
            <View style={styles.nameRow}>
              <Text style={styles.patientName}>{paciente.alias}</Text>
              <StatusBadge label={paciente.id} variant="neutral" />
            </View>
            <Text style={styles.profileMeta}>
              Edad: {paciente.edad_meses} meses · Sexo:{" "}
              {esF ? "Femenino" : "Masculino"}
            </Text>
            <Text style={styles.profileMeta}>
              Seguro: {paciente.seguro} · Peso nac.:{" "}
              {paciente.peso_nacimiento_g
                ? `${paciente.peso_nacimiento_g} g`
                : "N/D"}
            </Text>
            <View style={styles.locRow}>
              <MapPin size={12} color={COLORS.textMuted} />
              <Text style={styles.locText}>
                {paciente.provincia} · {paciente.distrito}
              </Text>
            </View>
          </View>
        </View>

        {paciente.zona_priorizada_dengue && (
          <StatusBadge
            label="Residencia en zona priorizada Dengue / Fiebre Amarilla"
            variant="danger"
            icon={<AlertTriangle size={12} color={COLORS.danger} />}
          />
        )}

        <Text style={styles.ipressText}>
          Establecimiento de origen: {paciente.establecimiento_origen} (
          {paciente.categoria_establecimiento})
        </Text>
      </View>

      {/* Diagrama de crecimiento y seguimiento CRED (SVG) */}
      <View style={[styles.card, SHADOW.card]}>
        <View style={styles.sectionHeader}>
          <View style={styles.titleIconRow}>
            <TrendingUp size={17} color={COLORS.emeraldDark} />
            <Text style={styles.sectionTitle}>
              Curva de seguimiento CRED (Mes 1–11)
            </Text>
          </View>
          <StatusBadge
            label={`${paciente.controles_completados}/11 (${porcentajeProgreso}%)`}
            variant={
              paciente.estado_cred === "COMPLETO" ? "success" : "warning"
            }
          />
        </View>

        <Svg width="100%" height={138} viewBox="0 0 305 138">
          {/* Ejes */}
          <Line x1="30" y1="20" x2="30" y2="114" stroke="#CBD5E1" strokeWidth="1.2" />
          <Line x1="30" y1="114" x2="290" y2="114" stroke="#CBD5E1" strokeWidth="1.2" />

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
                stroke="#FFFFFF"
                strokeWidth="1.2"
              />
              <SvgText
                x={pt.x - 3}
                y="129"
                fontSize="9"
                fontWeight="700"
                fill="#64748B"
              >
                {pt.mes}
              </SvgText>
            </React.Fragment>
          ))}

          <SvgText x="8" y="28" fontSize="8.5" fontWeight="700" fill="#64748B">
            11
          </SvgText>
          <SvgText x="12" y="114" fontSize="8.5" fontWeight="700" fill="#64748B">
            0
          </SvgText>
        </Svg>

        <View style={styles.diagramLegend}>
          <View style={styles.legendItem}>
            <View
              style={[styles.legendDot, { backgroundColor: COLORS.emerald }]}
            />
            <Text style={styles.legendText}>Meta MINSA / Control al día</Text>
          </View>
          <View style={styles.legendItem}>
            <View
              style={[styles.legendDot, { backgroundColor: COLORS.danger }]}
            />
            <Text style={styles.legendText}>Control faltante</Text>
          </View>
        </View>
      </View>

      {/* Esquema de vacunación MINSA */}
      <View style={[styles.card, SHADOW.card]}>
        <View style={styles.sectionHeader}>
          <View style={styles.titleIconRow}>
            <Syringe size={17} color={COLORS.primary} />
            <Text style={styles.sectionTitle}>Esquema de Vacunación MINSA</Text>
          </View>
        </View>

        <View style={styles.progressTrack}>
          <View
            style={[
              styles.progressFill,
              { width: `${porcentajeProgreso}%` },
            ]}
          />
        </View>

        {esquemaEvaluado.map((hito) => (
          <View key={hito.etiqueta} style={styles.hitoRow}>
            <View style={styles.hitoIcon}>
              {hito.estado === "APLICADA" ? (
                <CheckCircle2 size={16} color={COLORS.emerald} />
              ) : hito.estado === "PRIORITARIA" ? (
                <AlertTriangle size={16} color={COLORS.danger} />
              ) : (
                <Clock size={16} color={COLORS.warning} />
              )}
            </View>

            <View style={{ flex: 1 }}>
              <View style={styles.hitoTop}>
                <Text style={styles.hitoTitle}>{hito.etiqueta}</Text>
                <StatusBadge label={hito.label} variant={hito.variant} />
              </View>
              <Text style={styles.hitoVacunas}>{hito.vacunas}</Text>
            </View>
          </View>
        ))}
      </View>

      <TouchableOpacity
        style={styles.aiActionBtn}
        onPress={() => onAnalizarConIA(paciente)}
        activeOpacity={0.85}
      >
        <Sparkles size={17} color="#FFFFFF" />
        <Text style={styles.aiActionBtnText}>
          Generar plan catch-up con CuidaMás IA
        </Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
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
    paddingVertical: 4,
  },
  backText: {
    fontSize: 13,
    fontWeight: "700",
    color: COLORS.primary,
  },
  personalBannerTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: COLORS.primaryDark,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    padding: 15,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 10,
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
    borderWidth: 2,
    borderColor: COLORS.border,
  },
  avatarInitials: {
    fontSize: 22,
    fontWeight: "900",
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
    borderColor: "#FFFFFF",
  },
  profileInfo: {
    flex: 1,
    gap: 3,
  },
  nameRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flexWrap: "wrap",
  },
  patientName: {
    fontSize: 18,
    fontWeight: "800",
    color: COLORS.textPrimary,
  },
  profileMeta: {
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  locRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 1,
  },
  locText: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.primaryDark,
  },
  ipressText: {
    fontSize: 12,
    color: COLORS.textMuted,
    fontWeight: "600",
  },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  titleIconRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    flexShrink: 1,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: "800",
    color: COLORS.textPrimary,
  },
  diagramLegend: {
    flexDirection: "row",
    gap: 14,
  },
  legendItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  legendDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  legendText: {
    fontSize: 11,
    color: COLORS.textMuted,
    fontWeight: "600",
  },
  progressTrack: {
    height: 8,
    backgroundColor: "#E2E8F0",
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
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: "#F1F5F9",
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
    fontSize: 13,
    fontWeight: "800",
    color: COLORS.textPrimary,
  },
  hitoVacunas: {
    fontSize: 12,
    color: COLORS.textSecondary,
    lineHeight: 17,
    marginTop: 2,
  },
  aiActionBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: COLORS.primary,
    paddingVertical: 14,
    borderRadius: RADIUS.md,
  },
  aiActionBtnText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "800",
  },
});
