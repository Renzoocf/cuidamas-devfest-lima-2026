import React, { useMemo } from "react";
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import {
  AlertTriangle,
  Calendar,
  FileText,
  HeartPulse,
  MapPin,
  Sparkles,
  Syringe,
} from "lucide-react-native";
import StatusBadge from "../components/StatusBadge";
import { COLORS, RADIUS, SHADOW } from "../constants/theme";

const PROXIMAS_VACUNAS_MINSA = [
  { mes: 2, nombre: "Pentavalente 1ra, IPV 1ra, Rotavirus 1ra, Neumococo 1ra" },
  { mes: 4, nombre: "Pentavalente 2da, IPV 2da, Rotavirus 2da, Neumococo 2da" },
  { mes: 6, nombre: "Pentavalente 3ra, APO 3ra, Influenza pediátrica 1ra" },
  { mes: 7, nombre: "Influenza pediátrica 2da dosis" },
  { mes: 12, nombre: "SPR 1ra, Neumococo 3ra, Varicela 1ra" },
  { mes: 15, nombre: "Antiamarílica (Fiebre Amarilla - dosis única)" },
];

export default function MiSaludScreen({
  usuario,
  paciente,
  onIrCarne,
  onIrIA,
  onIrCentros,
}) {
  const porcentaje = Math.round((paciente.controles_completados / 11) * 100);

  const proximasDosis = useMemo(() => {
    const pendientes = [];
    for (const vac of PROXIMAS_VACUNAS_MINSA) {
      if (vac.mes <= 11) {
        const ctrl = paciente.historial_cred?.find((c) => c.mes === vac.mes);
        if (!ctrl?.completado) {
          pendientes.push({
            ...vac,
            estado:
              paciente.edad_meses >= vac.mes ? "Atrasada / Verificar" : "Próxima",
            variant: paciente.edad_meses >= vac.mes ? "warning" : "info",
          });
        }
      } else {
        pendientes.push({
          ...vac,
          estado:
            vac.mes === 15 && paciente.zona_priorizada_dengue
              ? "Prioritaria (Zona endémica)"
              : "Programada",
          variant:
            vac.mes === 15 && paciente.zona_priorizada_dengue
              ? "danger"
              : "neutral",
        });
      }
    }
    return pendientes.slice(0, 3);
  }, [paciente]);

  const primerMesPendiente = paciente.historial_cred?.find((c) => !c.completado);

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      {/* Saludo y tarjeta resumen del niño */}
      <View style={[styles.heroCard, SHADOW.card]}>
        <View style={styles.heroHeader}>
          <View style={{ flex: 1 }}>
            <Text style={styles.greeting}>Hola, {usuario.nombre}</Text>
            <Text style={styles.childTitle}>
              Seguimiento de {paciente.alias} ({paciente.edad_meses} meses)
            </Text>
          </View>
          <StatusBadge
            label={
              paciente.estado_cred === "COMPLETO"
                ? "CRED al día"
                : `${paciente.controles_pendientes} pendientes`
            }
            variant={
              paciente.estado_cred === "COMPLETO" ? "success" : "warning"
            }
          />
        </View>

        <View style={styles.locRow}>
          <MapPin size={13} color={COLORS.primary} />
          <Text style={styles.locText}>
            {paciente.provincia} · {paciente.distrito} · Seguro {paciente.seguro}
          </Text>
        </View>

        <View style={styles.progressHeader}>
          <Text style={styles.progressLabel}>Controles CRED completados</Text>
          <Text style={styles.progressValue}>
            {paciente.controles_completados}/11 ({porcentaje}%)
          </Text>
        </View>
        <View style={styles.progressTrack}>
          <View style={[styles.progressFill, { width: `${porcentaje}%` }]} />
        </View>

        <View style={styles.actionsRow}>
          <TouchableOpacity
            style={styles.primaryBtn}
            onPress={onIrIA}
            activeOpacity={0.85}
          >
            <Sparkles size={16} color="#FFFFFF" />
            <Text style={styles.primaryBtnText}>Plan IA Catch-up</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.secondaryBtn}
            onPress={onIrCarne}
            activeOpacity={0.85}
          >
            <FileText size={16} color={COLORS.primary} />
            <Text style={styles.secondaryBtnText}>Mi Carné</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Alerta epidemiológica de su zona */}
      {paciente.zona_priorizada_dengue && (
        <View style={[styles.alertCard, SHADOW.card]}>
          <View style={styles.alertTitleRow}>
            <AlertTriangle size={18} color={COLORS.danger} />
            <Text style={styles.alertTitle}>
              Alerta preventiva en {paciente.provincia}
            </Text>
          </View>
          <Text style={styles.alertDesc}>
            Tu provincia es zona priorizada de Dengue y Fiebre Amarilla. Elimina
            criaderos de agua y verifica la vacuna Antiamarílica a los 15 meses.
          </Text>
        </View>
      )}

      {/* Próximo control CRED */}
      <View style={[styles.card, SHADOW.card]}>
        <View style={styles.sectionHeader}>
          <Calendar size={17} color={COLORS.emeraldDark} />
          <Text style={styles.sectionTitle}>Tu próximo control CRED</Text>
        </View>
        {primerMesPendiente ? (
          <Text style={styles.nextControlText}>
            Control correspondiente al{" "}
            <Text style={{ fontWeight: "800", color: COLORS.primary }}>
              Mes {primerMesPendiente.mes}
            </Text>{" "}
            pendiente de registro en tu IPRESS ({paciente.establecimiento_origen}).
          </Text>
        ) : (
          <Text style={styles.nextControlText}>
            ¡Felicitaciones! Completaste los 11 controles CRED del primer año.
          </Text>
        )}
      </View>

      {/* Próximas vacunas / pendientes */}
      <View style={[styles.card, SHADOW.card]}>
        <View style={styles.sectionHeader}>
          <Syringe size={17} color={COLORS.primary} />
          <Text style={styles.sectionTitle}>
            Próximas vacunas y dosis por verificar
          </Text>
        </View>

        {proximasDosis.map((dosis) => (
          <View key={dosis.mes} style={styles.doseRow}>
            <View style={styles.doseMonth}>
              <Text style={styles.doseMonthText}>{dosis.mes}m</Text>
            </View>
            <View style={{ flex: 1, gap: 4 }}>
              <View style={styles.doseTop}>
                <Text style={styles.doseAge}>Esquema {dosis.mes} meses</Text>
                <StatusBadge label={dosis.estado} variant={dosis.variant} />
              </View>
              <Text style={styles.doseDesc}>{dosis.nombre}</Text>
            </View>
          </View>
        ))}

        <TouchableOpacity
          style={styles.linkBtn}
          onPress={onIrCarne}
          activeOpacity={0.8}
        >
          <HeartPulse size={15} color={COLORS.primary} />
          <Text style={styles.linkBtnText}>
            Ver historial completo y curva de crecimiento
          </Text>
        </TouchableOpacity>
      </View>

      {/* Acceso rápido a centros cercanos */}
      <TouchableOpacity
        style={[styles.centrosBanner, SHADOW.card]}
        onPress={onIrCentros}
        activeOpacity={0.85}
      >
        <View style={{ flex: 1 }}>
          <Text style={styles.centrosTitle}>
            Establecimientos IPRESS en {paciente.provincia}
          </Text>
          <Text style={styles.centrosSub}>
            Ver mapa de centros de salud cercanos y cómo llegar.
          </Text>
        </View>
        <MapPin size={20} color={COLORS.emeraldDark} />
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
    gap: 12,
  },
  heroCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 10,
  },
  heroHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 8,
  },
  greeting: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.textMuted,
  },
  childTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: COLORS.textPrimary,
    marginTop: 2,
  },
  locRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  locText: {
    fontSize: 12,
    fontWeight: "600",
    color: COLORS.textSecondary,
  },
  progressHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 2,
  },
  progressLabel: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.textSecondary,
  },
  progressValue: {
    fontSize: 12,
    fontWeight: "800",
    color: COLORS.emeraldDark,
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
  actionsRow: {
    flexDirection: "row",
    gap: 10,
    marginTop: 4,
  },
  primaryBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: COLORS.primary,
    paddingVertical: 11,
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
    gap: 6,
    backgroundColor: COLORS.primarySoft,
    paddingVertical: 11,
    borderRadius: RADIUS.md,
  },
  secondaryBtnText: {
    color: COLORS.primary,
    fontSize: 13,
    fontWeight: "700",
  },
  alertCard: {
    backgroundColor: COLORS.dangerSoft,
    borderRadius: RADIUS.lg,
    padding: 14,
    borderWidth: 1,
    borderColor: "#FECACA",
    gap: 5,
  },
  alertTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
  },
  alertTitle: {
    fontSize: 14,
    fontWeight: "800",
    color: COLORS.danger,
  },
  alertDesc: {
    fontSize: 12,
    color: COLORS.textPrimary,
    lineHeight: 18,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    padding: 15,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 10,
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: "800",
    color: COLORS.textPrimary,
  },
  nextControlText: {
    fontSize: 13,
    color: COLORS.textSecondary,
    lineHeight: 19,
  },
  doseRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: "#F1F5F9",
  },
  doseMonth: {
    width: 36,
    height: 36,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.primarySoft,
    alignItems: "center",
    justifyContent: "center",
  },
  doseMonthText: {
    fontSize: 12,
    fontWeight: "800",
    color: COLORS.primary,
  },
  doseTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
    flexWrap: "wrap",
  },
  doseAge: {
    fontSize: 13,
    fontWeight: "800",
    color: COLORS.textPrimary,
  },
  doseDesc: {
    fontSize: 12,
    color: COLORS.textSecondary,
    lineHeight: 17,
  },
  linkBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: COLORS.primarySoft,
    paddingVertical: 10,
    borderRadius: RADIUS.md,
    marginTop: 2,
  },
  linkBtnText: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.primary,
  },
  centrosBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: COLORS.emeraldSoft,
    borderRadius: RADIUS.lg,
    padding: 15,
    borderWidth: 1,
    borderColor: "#A7F3D0",
  },
  centrosTitle: {
    fontSize: 14,
    fontWeight: "800",
    color: COLORS.emeraldDark,
  },
  centrosSub: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
});
