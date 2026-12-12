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
import { AlertTriangle, MapPin, Sparkles, User } from "lucide-react-native";
import datosAbiertos from "../data/cuidamas_datos_abiertos.json";
import StatusBadge from "../components/StatusBadge";
import { COLORS, RADIUS, SHADOW } from "../constants/theme";

const FILTROS = [
  { id: "TODOS", label: "Todos (20)" },
  { id: "INCOMPLETOS", label: "Incompletos (12)" },
  { id: "COMPLETOS", label: "Completos (8)" },
  { id: "DENGUE", label: "Zona Dengue" },
];

const PacienteCard = React.memo(function PacienteCard({
  item,
  onAnalizarPaciente,
  onVerPerfilPaciente,
}) {
  const esIncompleto = item.estado_cred === "INCOMPLETO";

  return (
    <View style={[styles.card, SHADOW.card]}>
      <View style={styles.cardHeader}>
        <View style={{ flex: 1 }}>
          <Text style={styles.patientName}>
            {item.alias} <Text style={styles.patientId}>({item.id})</Text>
          </Text>
          <View style={styles.locationRow}>
            <MapPin size={13} color={COLORS.textMuted} />
            <Text style={styles.locationText}>
              {item.provincia} · {item.distrito}
            </Text>
          </View>
        </View>

        <StatusBadge
          label={esIncompleto ? "CRED Incompleto" : "CRED Completo"}
          variant={esIncompleto ? "warning" : "success"}
        />
      </View>

      <View style={styles.metaRow}>
        <Text style={styles.metaText}>
          Seguro: <Text style={styles.metaBold}>{item.seguro}</Text>
        </Text>
        <Text style={styles.metaText}>
          Edad: <Text style={styles.metaBold}>{item.edad_meses} meses</Text>
        </Text>
        <Text style={styles.metaText}>
          Controles:{" "}
          <Text style={styles.metaBold}>{item.controles_completados}/11</Text>
        </Text>
      </View>

      <Text style={styles.estText} numberOfLines={1}>
        IPRESS origen: {item.establecimiento_origen} (
        {item.categoria_establecimiento})
      </Text>

      {item.zona_priorizada_dengue && (
        <View style={styles.dengueWrap}>
          <StatusBadge
            label="Zona priorizada Dengue / Fiebre Amarilla"
            variant="danger"
            icon={<AlertTriangle size={12} color={COLORS.danger} />}
          />
        </View>
      )}

      {/* Tira visual de 11 controles mensuales CRED */}
      <View style={styles.timelineBlock}>
        <Text style={styles.timelineLabel}>Historial CRED (Mes 1 al 11)</Text>
        <View style={styles.timelineRow}>
          {item.historial_cred.map((ctrl) => (
            <View
              key={ctrl.mes}
              style={[
                styles.monthPill,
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
      </View>

      <View style={styles.actionsRow}>
        <TouchableOpacity
          style={styles.profileButton}
          onPress={() => onVerPerfilPaciente?.(item)}
          activeOpacity={0.85}
        >
          <User size={15} color={COLORS.primary} />
          <Text style={styles.profileButtonText}>Ficha CRED</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.aiButton}
          onPress={() => onAnalizarPaciente(item)}
          activeOpacity={0.85}
        >
          <Sparkles size={15} color="#FFFFFF" />
          <Text style={styles.aiButtonText}>Plan IA</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
});

export default function PacientesScreen({
  onAnalizarPaciente,
  onVerPerfilPaciente,
}) {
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
            return (
              <TouchableOpacity
                key={f.id}
                style={[styles.chip, activo && styles.chipActive]}
                onPress={() => setFiltro(f.id)}
                activeOpacity={0.8}
              >
                <Text style={[styles.chipText, activo && styles.chipTextActive]}>
                  {f.label}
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
        showsVerticalScrollIndicator={false}
        initialNumToRender={5}
        maxToRenderPerBatch={5}
        windowSize={5}
        removeClippedSubviews={Platform.OS === "android"}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  filterContainer: {
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    paddingVertical: 10,
  },
  filterScroll: {
    paddingHorizontal: 16,
    gap: 8,
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: RADIUS.full,
    backgroundColor: "#F1F5F9",
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  chipActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  chipText: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.textSecondary,
  },
  chipTextActive: {
    color: "#FFFFFF",
  },
  listContent: {
    padding: 16,
    paddingBottom: 28,
    gap: 12,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    padding: 15,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 10,
  },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 8,
  },
  patientName: {
    fontSize: 16,
    fontWeight: "800",
    color: COLORS.textPrimary,
  },
  patientId: {
    fontSize: 12,
    fontWeight: "600",
    color: COLORS.textMuted,
  },
  locationRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 3,
  },
  locationText: {
    fontSize: 12,
    color: COLORS.textSecondary,
    fontWeight: "600",
  },
  metaRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
  },
  metaText: {
    fontSize: 12,
    color: COLORS.textMuted,
  },
  metaBold: {
    color: COLORS.textPrimary,
    fontWeight: "700",
  },
  estText: {
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  dengueWrap: {
    marginTop: -2,
  },
  timelineBlock: {
    gap: 6,
  },
  timelineLabel: {
    fontSize: 11,
    fontWeight: "700",
    color: COLORS.textMuted,
  },
  timelineRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 4,
  },
  monthPill: {
    flex: 1,
    height: 24,
    borderRadius: 6,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
  },
  monthDone: {
    backgroundColor: COLORS.emeraldSoft,
    borderColor: "#A7F3D0",
  },
  monthMissing: {
    backgroundColor: COLORS.dangerSoft,
    borderColor: "#FECACA",
  },
  monthText: {
    fontSize: 11,
    fontWeight: "700",
  },
  monthTextDone: {
    color: COLORS.emeraldDark,
  },
  monthTextMissing: {
    color: COLORS.danger,
  },
  actionsRow: {
    flexDirection: "row",
    gap: 10,
    marginTop: 2,
  },
  profileButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: COLORS.primarySoft,
    paddingVertical: 11,
    borderRadius: RADIUS.md,
  },
  profileButtonText: {
    color: COLORS.primary,
    fontSize: 13,
    fontWeight: "700",
  },
  aiButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: COLORS.primary,
    paddingVertical: 11,
    borderRadius: RADIUS.md,
  },
  aiButtonText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "700",
  },
});
