import React, { useCallback, useMemo, useState } from "react";
import {
  FlatList,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import {
  AlertTriangle,
  Check,
  MapPin,
  Sparkles,
  User,
} from "lucide-react-native";
import datosAbiertos from "../data/cuidamas_datos_abiertos.json";
import StatusBadge from "../components/StatusBadge";
import { useThemeTokens } from "../constants/theme";
import { lugar, meses, titulo } from "../utils/formato";

const TOTAL_CONTROLES = 11;

const FILTROS = [
  { id: "TODOS", label: "Todos" },
  { id: "INCOMPLETOS", label: "Incompletos" },
  { id: "COMPLETOS", label: "Completos" },
  { id: "DENGUE", label: "Zona dengue", Icon: AlertTriangle },
];

// Cantidad que muestra cada chip (solo presentación; el filtrado no cambia).
const PACIENTES = datosAbiertos.pacientes_demo;
const CONTEO_FILTRO = {
  TODOS: PACIENTES.length,
  INCOMPLETOS: PACIENTES.filter((p) => p.estado_cred === "INCOMPLETO").length,
  COMPLETOS: PACIENTES.filter((p) => p.estado_cred === "COMPLETO").length,
  DENGUE: PACIENTES.filter((p) => p.zona_priorizada_dengue).length,
};

function Dato({ etiqueta, valor, styles }) {
  return (
    <View style={styles.dato}>
      <Text style={styles.datoLabel}>{etiqueta}</Text>
      <Text style={styles.datoValor} numberOfLines={2}>
        {valor}
      </Text>
    </View>
  );
}

const PacienteCard = React.memo(function PacienteCard({
  item,
  onAnalizarPaciente,
  onVerPerfilPaciente,
}) {
  const { COLORS, SHADOW, styles } = useThemeTokens(makeStyles);
  const esIncompleto = item.estado_cred === "INCOMPLETO";
  const pendientes = item.historial_cred
    .filter((c) => !c.completado)
    .map((c) => c.mes);

  return (
    <View style={[styles.card, SHADOW.card]}>
      {/* Encabezado: nombre, lugar y estado */}
      <View style={styles.cardHeader}>
        <View style={{ flex: 1 }}>
          <Text style={styles.patientName}>{item.alias}</Text>
          <Text style={styles.patientId}>{item.id}</Text>
          <View style={styles.locationRow}>
            <MapPin size={14} color={COLORS.textMuted} />
            <Text style={styles.locationText} numberOfLines={1}>
              {lugar(item.distrito, item.provincia)}
            </Text>
          </View>
        </View>

        <StatusBadge
          label={esIncompleto ? "Incompleto" : "Completo"}
          variant={esIncompleto ? "warning" : "success"}
          icon={
            esIncompleto ? (
              <AlertTriangle size={12} color={COLORS.warning} />
            ) : (
              <Check size={12} color={COLORS.emeraldDark} />
            )
          }
        />
      </View>

      {/* Datos de la ficha en pares etiqueta/valor */}
      <View style={styles.datosGrid}>
        <Dato etiqueta="Edad" valor={meses(item.edad_meses)} styles={styles} />
        <Dato etiqueta="Seguro" valor={titulo(item.seguro)} styles={styles} />
        <Dato
          etiqueta="Establecimiento de origen"
          valor={titulo(item.establecimiento_origen)}
          styles={styles}
        />
        <Dato
          etiqueta="Categoría"
          valor={item.categoria_establecimiento}
          styles={styles}
        />
      </View>

      {item.zona_priorizada_dengue && (
        <StatusBadge
          label="Zona de dengue y fiebre amarilla"
          variant="danger"
          icon={<AlertTriangle size={12} color={COLORS.danger} />}
        />
      )}

      {/* Tira de los 11 controles mensuales CRED */}
      <View
        style={styles.timelineBlock}
        accessible
        accessibilityLabel={`Controles CRED: ${item.controles_completados} de ${TOTAL_CONTROLES}.${
          pendientes.length
            ? ` Pendientes los meses ${pendientes.join(", ")}.`
            : " Todos al día."
        }`}
      >
        <View style={styles.timelineHeader}>
          <Text style={styles.timelineTitle}>Controles CRED</Text>
          <Text style={styles.timelineCount}>
            {item.controles_completados} de {TOTAL_CONTROLES}
          </Text>
        </View>

        <View style={styles.timelineRow}>
          {item.historial_cred.map((ctrl) => (
            <View
              key={ctrl.mes}
              style={[
                styles.monthCell,
                ctrl.completado ? styles.monthDone : styles.monthMissing,
              ]}
            >
              <Text
                style={[
                  styles.monthText,
                  ctrl.completado
                    ? styles.monthTextDone
                    : styles.monthTextMissing,
                ]}
              >
                {ctrl.mes}
              </Text>
            </View>
          ))}
        </View>

        <View style={styles.legendRow}>
          <Text style={styles.legendText}>Mes de vida 1 al 11</Text>
          <View style={styles.legendItems}>
            <View style={styles.legendItem}>
              <View style={[styles.legendSwatch, styles.monthDone]} />
              <Text style={styles.legendText}>Hecho</Text>
            </View>
            <View style={styles.legendItem}>
              <View style={[styles.legendSwatch, styles.monthMissing]} />
              <Text style={styles.legendText}>Pendiente</Text>
            </View>
          </View>
        </View>
      </View>

      <View style={styles.actionsRow}>
        <TouchableOpacity
          style={styles.profileButton}
          onPress={() => onVerPerfilPaciente?.(item)}
          activeOpacity={0.85}
          accessibilityRole="button"
          accessibilityLabel={`Ver ficha de ${item.alias}`}
        >
          <User size={18} color={COLORS.primary} />
          <Text style={styles.profileButtonText}>Ver ficha</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.aiButton}
          onPress={() => onAnalizarPaciente(item)}
          activeOpacity={0.85}
          accessibilityRole="button"
          accessibilityLabel={`Plan con IA para ${item.alias}`}
        >
          <Sparkles size={18} color={COLORS.onPrimary} />
          <Text style={styles.aiButtonText}>Plan con IA</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
});

export default function PacientesScreen({
  onAnalizarPaciente,
  onVerPerfilPaciente,
}) {
  const { COLORS, styles } = useThemeTokens(makeStyles);
  const [filtro, setFiltro] = useState("TODOS");

  const pacientesFiltrados = useMemo(() => {
    const lista = datosAbiertos.pacientes_demo;
    if (filtro === "INCOMPLETOS") {
      return lista.filter((p) => p.estado_cred === "INCOMPLETO");
    }
    if (filtro === "COMPLETOS") {
      return lista.filter((p) => p.estado_cred === "COMPLETO");
    }
    if (filtro === "DENGUE") {
      return lista.filter((p) => p.zona_priorizada_dengue);
    }
    return lista;
  }, [filtro]);

  const renderPaciente = useCallback(
    ({ item }) => (
      <PacienteCard
        item={item}
        onAnalizarPaciente={onAnalizarPaciente}
        onVerPerfilPaciente={onVerPerfilPaciente}
      />
    ),
    [onAnalizarPaciente, onVerPerfilPaciente]
  );

  return (
    <View style={styles.container}>
      <View style={styles.filterContainer}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterScroll}
        >
          {FILTROS.map((f) => {
            const activo = filtro === f.id;
            const Icon = f.Icon;
            return (
              <TouchableOpacity
                key={f.id}
                style={[styles.chip, activo && styles.chipActive]}
                onPress={() => setFiltro(f.id)}
                activeOpacity={0.8}
                accessibilityRole="button"
                accessibilityState={{ selected: activo }}
              >
                {Icon && (
                  <Icon
                    size={14}
                    color={activo ? COLORS.onPrimary : COLORS.textSecondary}
                  />
                )}
                <Text style={[styles.chipText, activo && styles.chipTextActive]}>
                  {f.label}
                </Text>
                <Text
                  style={[styles.chipCount, activo && styles.chipTextActive]}
                >
                  {CONTEO_FILTRO[f.id]}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      <FlatList
        data={pacientesFiltrados}
        keyExtractor={(item) => item.id}
        renderItem={renderPaciente}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={Platform.OS === "web"}
        initialNumToRender={5}
        maxToRenderPerBatch={5}
        windowSize={5}
        removeClippedSubviews={Platform.OS === "android"}
      />
    </View>
  );
}

const makeStyles = ({ theme, COLORS, RADIUS, TYPE }) => {
  const chipAlto = theme.touch.min >= 56 ? 44 : 36;
  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: COLORS.background,
    },

    // Filtros
    filterContainer: {
      backgroundColor: COLORS.surface,
      borderBottomWidth: 1,
      borderBottomColor: COLORS.border,
      paddingVertical: 12,
    },
    filterScroll: {
      paddingHorizontal: 16,
      gap: 8,
    },
    chip: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      minHeight: chipAlto,
      paddingHorizontal: 14,
      borderRadius: RADIUS.full,
      backgroundColor: COLORS.surface,
      borderWidth: 1,
      borderColor: COLORS.border,
    },
    chipActive: {
      backgroundColor: COLORS.primary,
      borderColor: COLORS.primary,
    },
    chipText: {
      ...TYPE.label,
      color: COLORS.textSecondary,
    },
    chipTextActive: {
      color: COLORS.onPrimary,
    },
    chipCount: {
      ...TYPE.caption,
      fontWeight: "700",
      color: COLORS.textMuted,
    },

    listContent: {
      padding: 16,
      paddingBottom: 28,
      gap: 12,
    },

    // Tarjeta
    card: {
      backgroundColor: COLORS.surface,
      borderRadius: RADIUS.lg,
      padding: 16,
      borderWidth: 1,
      borderColor: COLORS.border,
      gap: 12,
    },
    cardHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "flex-start",
      gap: 8,
    },
    patientName: {
      ...TYPE.subtitle,
      color: COLORS.textPrimary,
    },
    patientId: {
      ...TYPE.caption,
      color: COLORS.textMuted,
    },
    locationRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      marginTop: 4,
    },
    locationText: {
      ...TYPE.caption,
      flexShrink: 1,
      color: COLORS.textSecondary,
    },

    // Pares etiqueta/valor (grilla de 2 columnas)
    datosGrid: {
      flexDirection: "row",
      flexWrap: "wrap",
      rowGap: 10,
      paddingVertical: 12,
      borderTopWidth: 1,
      borderBottomWidth: 1,
      borderColor: COLORS.surfaceMuted,
    },
    dato: {
      width: "50%",
      paddingRight: 8,
    },
    datoLabel: {
      ...TYPE.caption,
      color: COLORS.textMuted,
    },
    datoValor: {
      ...TYPE.bodyStrong,
      color: COLORS.textPrimary,
    },

    // Tira CRED
    timelineBlock: {
      gap: 8,
    },
    timelineHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "baseline",
      gap: 8,
    },
    timelineTitle: {
      ...TYPE.label,
      color: COLORS.textPrimary,
    },
    timelineCount: {
      ...TYPE.bodyStrong,
      fontWeight: "700",
      color: COLORS.textPrimary,
    },
    timelineRow: {
      flexDirection: "row",
      gap: 3,
    },
    monthCell: {
      flex: 1,
      height: 32,
      borderRadius: RADIUS.sm,
      alignItems: "center",
      justifyContent: "center",
      borderWidth: 1,
    },
    monthDone: {
      backgroundColor: COLORS.emeraldSoft,
      borderColor: COLORS.emeraldDark,
    },
    monthMissing: {
      backgroundColor: COLORS.surface,
      borderColor: COLORS.danger,
      borderStyle: "dashed",
    },
    monthText: {
      ...TYPE.caption,
      fontWeight: "700",
    },
    monthTextDone: {
      color: COLORS.emeraldDark,
    },
    monthTextMissing: {
      color: COLORS.danger,
    },
    legendRow: {
      flexDirection: "row",
      flexWrap: "wrap",
      justifyContent: "space-between",
      alignItems: "center",
      gap: 8,
    },
    legendItems: {
      flexDirection: "row",
      gap: 12,
    },
    legendItem: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
    },
    legendSwatch: {
      width: 14,
      height: 14,
      borderRadius: 3,
      borderWidth: 1,
    },
    legendText: {
      ...TYPE.caption,
      color: COLORS.textMuted,
    },

    // Acciones
    actionsRow: {
      flexDirection: "row",
      gap: 12,
    },
    profileButton: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      minHeight: theme.touch.min,
      backgroundColor: COLORS.primarySoft,
      borderRadius: RADIUS.md,
    },
    profileButtonText: {
      ...TYPE.label,
      fontWeight: "700",
      color: COLORS.primary,
    },
    aiButton: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      minHeight: theme.touch.min,
      backgroundColor: COLORS.primary,
      borderRadius: RADIUS.md,
    },
    aiButtonText: {
      ...TYPE.label,
      fontWeight: "700",
      color: COLORS.onPrimary,
    },
  });
};
