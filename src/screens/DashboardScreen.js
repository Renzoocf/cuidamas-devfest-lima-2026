import React from "react";
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Baby,
  Sparkles,
} from "lucide-react-native";
import datosAbiertos from "../data/cuidamas_datos_abiertos.json";
import StatusBadge from "../components/StatusBadge";
import { COLORS, RADIUS, SHADOW } from "../constants/theme";

export default function DashboardScreen({ onNavigateTab }) {
  const stats = datosAbiertos.resumen_estadistico;
  const provincias = stats.por_provincia;

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      {/* Hero Card con Brecha Oficial */}
      <View style={[styles.heroCard, SHADOW.card]}>
        <View style={styles.heroTop}>
          <StatusBadge
            label="Datos Abiertos · DIRESA Junín 2024–2025"
            variant="info"
          />
        </View>
        <Text style={styles.heroValue}>{stats.porcentaje_brecha}%</Text>
        <Text style={styles.heroTitle}>
          Brecha de controles CRED incompletos
        </Text>
        <Text style={styles.heroDesc}>
          {stats.total_incompletos.toLocaleString("es-PE")} menores de 1 año de{" "}
          {stats.total_registros.toLocaleString("es-PE")} registros analizados
          no completaron sus 11 controles mensuales.
        </Text>

        <View style={styles.actionsRow}>
          <TouchableOpacity
            style={styles.primaryBtn}
            onPress={() => onNavigateTab("ia")}
            activeOpacity={0.85}
          >
            <Sparkles size={16} color="#FFFFFF" />
            <Text style={styles.primaryBtnText}>Evaluar con IA</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.secondaryBtn}
            onPress={() => onNavigateTab("pacientes")}
            activeOpacity={0.85}
          >
            <Baby size={16} color={COLORS.primary} />
            <Text style={styles.secondaryBtnText}>Pacientes demo</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* KPIs rápidos */}
      <View style={styles.kpiRow}>
        <View style={[styles.kpiCard, SHADOW.card]}>
          <Activity size={18} color={COLORS.primary} />
          <Text style={styles.kpiNumber}>
            {stats.total_registros.toLocaleString("es-PE")}
          </Text>
          <Text style={styles.kpiLabel}>Registros totales</Text>
        </View>

        <View style={[styles.kpiCard, SHADOW.card]}>
          <AlertTriangle size={18} color={COLORS.danger} />
          <Text style={[styles.kpiNumber, { color: COLORS.danger }]}>
            {stats.total_incompletos.toLocaleString("es-PE")}
          </Text>
          <Text style={styles.kpiLabel}>CRED incompletos</Text>
        </View>

        <View style={[styles.kpiCard, SHADOW.card]}>
          <AlertTriangle size={18} color={COLORS.warning} />
          <Text style={[styles.kpiNumber, { color: COLORS.warning }]}>
            {stats.zonas_priorizadas_dengue.length}
          </Text>
          <Text style={styles.kpiLabel}>Zonas Dengue</Text>
        </View>
      </View>

      {/* Desglose por provincia */}
      <View style={[styles.sectionCard, SHADOW.card]}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Brecha por provincia (Junín)</Text>
          <Text style={styles.sectionSubtitle}>
            % de menores con menos de 11 controles CRED
          </Text>
        </View>

        {provincias.map((item) => (
          <View key={item.provincia} style={styles.barItem}>
            <View style={styles.barHeader}>
              <View style={styles.provLabelRow}>
                <Text style={styles.provName}>{item.provincia}</Text>
                {item.zona_priorizada_dengue && (
                  <StatusBadge label="Zona Dengue" variant="danger" />
                )}
              </View>
              <Text style={styles.provStats}>
                {item.porcentaje_brecha}% ({item.incompletos}/{item.total})
              </Text>
            </View>

            <View style={styles.barTrack}>
              <View
                style={[
                  styles.barFill,
                  {
                    width: `${Math.min(100, item.porcentaje_brecha)}%`,
                    backgroundColor: item.zona_priorizada_dengue
                      ? COLORS.danger
                      : COLORS.primary,
                  },
                ]}
              />
            </View>
          </View>
        ))}
      </View>

      {/* Acceso rápido al directorio */}
      <TouchableOpacity
        style={[styles.footerBanner, SHADOW.card]}
        onPress={() => onNavigateTab("centros")}
        activeOpacity={0.85}
      >
        <View style={{ flex: 1 }}>
          <Text style={styles.footerTitle}>
            {datosAbiertos.establecimientos_salud.length} Establecimientos IPRESS
            reales
          </Text>
          <Text style={styles.footerDesc}>
            Consulta los establecimientos autorizados en las 9 provincias de
            Junín.
          </Text>
        </View>
        <ArrowRight size={20} color={COLORS.primary} />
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
    paddingBottom: 28,
    gap: 14,
  },
  heroCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    padding: 18,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  heroTop: {
    marginBottom: 10,
  },
  heroValue: {
    fontSize: 40,
    fontWeight: "900",
    color: COLORS.primary,
    lineHeight: 44,
  },
  heroTitle: {
    fontSize: 17,
    fontWeight: "800",
    color: COLORS.textPrimary,
    marginTop: 4,
  },
  heroDesc: {
    fontSize: 13,
    color: COLORS.textSecondary,
    lineHeight: 19,
    marginTop: 6,
  },
  actionsRow: {
    flexDirection: "row",
    gap: 10,
    marginTop: 16,
  },
  primaryBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    backgroundColor: COLORS.primary,
    paddingVertical: 12,
    borderRadius: RADIUS.md,
  },
  primaryBtnText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "700",
  },
  secondaryBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    backgroundColor: COLORS.primarySoft,
    paddingVertical: 12,
    borderRadius: RADIUS.md,
  },
  secondaryBtnText: {
    color: COLORS.primary,
    fontSize: 13,
    fontWeight: "700",
  },
  kpiRow: {
    flexDirection: "row",
    gap: 10,
  },
  kpiCard: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    padding: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 4,
  },
  kpiNumber: {
    fontSize: 18,
    fontWeight: "800",
    color: COLORS.textPrimary,
    marginTop: 2,
  },
  kpiLabel: {
    fontSize: 11,
    color: COLORS.textMuted,
    fontWeight: "600",
  },
  sectionCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 12,
  },
  sectionHeader: {
    marginBottom: 2,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: COLORS.textPrimary,
  },
  sectionSubtitle: {
    fontSize: 12,
    color: COLORS.textMuted,
    marginTop: 2,
  },
  barItem: {
    gap: 6,
  },
  barHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  provLabelRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    flexShrink: 1,
  },
  provName: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.textPrimary,
  },
  provStats: {
    fontSize: 12,
    fontWeight: "600",
    color: COLORS.textSecondary,
  },
  barTrack: {
    height: 8,
    backgroundColor: "#E2E8F0",
    borderRadius: RADIUS.full,
    overflow: "hidden",
  },
  barFill: {
    height: "100%",
    borderRadius: RADIUS.full,
  },
  footerBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: COLORS.emeraldSoft,
    borderRadius: RADIUS.lg,
    padding: 16,
    borderWidth: 1,
    borderColor: "#A7F3D0",
  },
  footerTitle: {
    fontSize: 14,
    fontWeight: "800",
    color: COLORS.emeraldDark,
  },
  footerDesc: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
});
