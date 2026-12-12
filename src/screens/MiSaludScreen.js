import React, { useMemo } from "react";
import {
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  ChevronRight,
  Clock,
  FileText,
  MapPin,
  Sparkles,
  Syringe,
} from "lucide-react-native";
import StatusBadge from "../components/StatusBadge";
import { useThemeTokens } from "../constants/theme";
import { lugar, meses, titulo } from "../utils/formato";

const PROXIMAS_VACUNAS_MINSA = [
  { mes: 2, nombre: "Pentavalente 1ra, IPV 1ra, Rotavirus 1ra, Neumococo 1ra" },
  { mes: 4, nombre: "Pentavalente 2da, IPV 2da, Rotavirus 2da, Neumococo 2da" },
  { mes: 6, nombre: "Pentavalente 3ra, APO 3ra, Influenza pediátrica 1ra" },
  { mes: 7, nombre: "Influenza pediátrica 2da dosis" },
  { mes: 12, nombre: "SPR 1ra, Neumococo 3ra, Varicela 1ra" },
  { mes: 15, nombre: "Antiamarílica (Fiebre Amarilla, dosis única)" },
];

export default function MiSaludScreen({
  usuario,
  paciente,
  onIrCarne,
  onIrIA,
  onIrCentros,
}) {
  const { COLORS, SHADOW, styles } = useThemeTokens(makeStyles);
  const porcentaje = Math.round((paciente.controles_completados / 11) * 100);
  const credCompleto = paciente.estado_cred === "COMPLETO";

  const proximasDosis = useMemo(() => {
    const pendientes = [];
    for (const vac of PROXIMAS_VACUNAS_MINSA) {
      if (vac.mes <= 11) {
        const ctrl = paciente.historial_cred?.find((c) => c.mes === vac.mes);
        if (!ctrl?.completado) {
          pendientes.push({
            ...vac,
            estado: paciente.edad_meses >= vac.mes ? "Atrasada" : "Próxima",
            variant: paciente.edad_meses >= vac.mes ? "warning" : "info",
            motivo:
              paciente.edad_meses >= vac.mes
                ? "Verifica con tu establecimiento si ya fue aplicada."
                : null,
          });
        }
      } else {
        const prioritaria = vac.mes === 15 && paciente.zona_priorizada_dengue;
        pendientes.push({
          ...vac,
          estado: prioritaria ? "Prioritaria" : "Programada",
          variant: prioritaria ? "danger" : "neutral",
          motivo: prioritaria
            ? "Recomendada porque vives en zona de Dengue y Fiebre Amarilla."
            : null,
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
      showsVerticalScrollIndicator={Platform.OS === "web"}
    >
      {/* Saludo y tarjeta resumen del niño */}
      <View style={[styles.heroCard, SHADOW.card]}>
        <Text style={styles.greeting}>Hola, {usuario.nombre}</Text>

        <View style={styles.heroHeader}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={styles.childTitle}>{paciente.alias}</Text>
            <Text style={styles.childMeta}>
              {meses(paciente.edad_meses)} · Seguro {titulo(paciente.seguro)}
            </Text>
          </View>
          <StatusBadge
            label={credCompleto ? "Al día" : "Por completar"}
            variant={credCompleto ? "success" : "warning"}
            icon={
              credCompleto ? (
                <CheckCircle2 size={12} color={COLORS.emeraldDark} />
              ) : (
                <Clock size={12} color={COLORS.warning} />
              )
            }
          />
        </View>

        <View style={styles.locRow}>
          <MapPin size={14} color={COLORS.textMuted} />
          <Text style={styles.locText}>
            {lugar(paciente.distrito, paciente.provincia)}
          </Text>
        </View>

        <View style={styles.progressBox}>
          <View style={styles.progressHeader}>
            <Text style={styles.progressLabel}>Controles CRED</Text>
            <Text style={styles.progressValue}>
              {paciente.controles_completados} de 11 controles
            </Text>
          </View>
          <View
            style={styles.progressTrack}
            accessibilityRole="progressbar"
            accessibilityLabel={`${paciente.controles_completados} de 11 controles CRED completados`}
          >
            <View style={[styles.progressFill, { width: `${porcentaje}%` }]} />
          </View>
          {!credCompleto && paciente.controles_pendientes > 0 && (
            <Text style={styles.progressHint}>
              {paciente.controles_pendientes === 1
                ? "Falta 1 control para completar el primer año."
                : `Faltan ${paciente.controles_pendientes} controles para completar el primer año.`}
            </Text>
          )}
        </View>

        <View style={styles.actionsRow}>
          <TouchableOpacity
            style={styles.primaryBtn}
            onPress={onIrIA}
            activeOpacity={0.85}
            accessibilityRole="button"
          >
            <Sparkles size={16} color={COLORS.onPrimary} />
            <Text style={styles.primaryBtnText}>Plan con IA</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.secondaryBtn}
            onPress={onIrCarne}
            activeOpacity={0.85}
            accessibilityRole="button"
          >
            <FileText size={16} color={COLORS.primary} />
            <Text style={styles.secondaryBtnText}>Ver mi carné</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Alerta epidemiológica de su zona */}
      {paciente.zona_priorizada_dengue && (
        <View style={[styles.alertCard, SHADOW.card]}>
          <View style={styles.alertTitleRow}>
            <AlertTriangle size={18} color={COLORS.danger} />
            <Text style={styles.alertTitle}>
              Alerta preventiva en {titulo(paciente.provincia)}
            </Text>
          </View>
          <Text style={styles.alertDesc}>
            Tu provincia es zona priorizada de Dengue y Fiebre Amarilla. Elimina
            criaderos de agua y verifica la vacuna antiamarílica a los 15 meses.
          </Text>
        </View>
      )}

      {/* Próximo control CRED */}
      <View style={[styles.card, SHADOW.card]}>
        <View style={styles.sectionHeader}>
          <Calendar size={18} color={COLORS.emeraldDark} />
          <Text style={styles.sectionTitle}>Tu próximo control</Text>
        </View>
        {primerMesPendiente ? (
          <View style={{ gap: 2 }}>
            <Text style={styles.nextControlTitle}>
              Control CRED del mes {primerMesPendiente.mes}
            </Text>
            <Text style={styles.nextControlText}>
              Pendiente de registro en tu establecimiento:{" "}
              {titulo(paciente.establecimiento_origen)}.
            </Text>
          </View>
        ) : (
          <Text style={styles.nextControlText}>
            ¡Felicitaciones! Completaste los 11 controles CRED del primer año.
          </Text>
        )}
      </View>

      {/* Próximas vacunas / pendientes */}
      <View style={[styles.card, SHADOW.card]}>
        <View style={styles.sectionHeader}>
          <Syringe size={18} color={COLORS.primary} />
          <Text style={styles.sectionTitle}>Próximas vacunas</Text>
        </View>

        {proximasDosis.map((dosis) => (
          <View key={dosis.mes} style={styles.doseRow}>
            <View style={styles.doseTop}>
              <Text style={styles.doseAge}>A los {meses(dosis.mes)}</Text>
              <StatusBadge label={dosis.estado} variant={dosis.variant} />
            </View>
            <Text style={styles.doseDesc}>{dosis.nombre}</Text>
            {dosis.motivo ? (
              <Text style={styles.doseMotivo}>{dosis.motivo}</Text>
            ) : null}
          </View>
        ))}

        <TouchableOpacity
          style={styles.linkBtn}
          onPress={onIrCarne}
          activeOpacity={0.8}
          accessibilityRole="button"
        >
          <FileText size={16} color={COLORS.primary} />
          <Text style={styles.linkBtnText}>Ver carné completo</Text>
        </TouchableOpacity>
      </View>

      {/* Acceso rápido a centros cercanos */}
      <TouchableOpacity
        style={[styles.centrosBanner, SHADOW.card]}
        onPress={onIrCentros}
        activeOpacity={0.85}
        accessibilityRole="button"
      >
        <View style={styles.centrosIcon}>
          <MapPin size={20} color={COLORS.emeraldDark} />
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={styles.centrosTitle}>
            Centros de salud en {titulo(paciente.provincia)}
          </Text>
          <Text style={styles.centrosSub}>
            Mira el mapa y cómo llegar al más cercano.
          </Text>
        </View>
        <ChevronRight size={20} color={COLORS.emeraldDark} />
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
      paddingBottom: 28,
      gap: 12,
    },
    heroCard: {
      backgroundColor: COLORS.surface,
      borderRadius: RADIUS.lg,
      padding: 16,
      borderWidth: 1,
      borderColor: COLORS.border,
      gap: 12,
    },
    greeting: {
      ...TYPE.label,
      color: COLORS.textSecondary,
    },
    heroHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "flex-start",
      gap: 8,
    },
    childTitle: {
      ...TYPE.title,
      fontWeight: "800",
      color: COLORS.textPrimary,
    },
    childMeta: {
      ...TYPE.body,
      color: COLORS.textSecondary,
    },
    locRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
    },
    locText: {
      ...TYPE.caption,
      color: COLORS.textSecondary,
    },
    progressBox: {
      gap: 6,
    },
    progressHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "baseline",
      gap: 8,
    },
    progressLabel: {
      ...TYPE.label,
      color: COLORS.textSecondary,
    },
    progressValue: {
      ...TYPE.label,
      fontWeight: "700",
      color: COLORS.emeraldDark,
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
    progressHint: {
      ...TYPE.caption,
      color: COLORS.textMuted,
    },
    actionsRow: {
      flexDirection: "row",
      gap: 10,
    },
    primaryBtn: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      backgroundColor: COLORS.primary,
      minHeight: theme.touch.min,
      paddingHorizontal: 12,
      borderRadius: RADIUS.md,
    },
    primaryBtnText: {
      ...TYPE.label,
      fontWeight: "700",
      color: COLORS.onPrimary,
    },
    secondaryBtn: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      backgroundColor: COLORS.primarySoft,
      minHeight: theme.touch.min,
      paddingHorizontal: 12,
      borderRadius: RADIUS.md,
    },
    secondaryBtnText: {
      ...TYPE.label,
      fontWeight: "700",
      color: COLORS.primary,
    },
    alertCard: {
      backgroundColor: COLORS.dangerSoft,
      borderRadius: RADIUS.lg,
      padding: 16,
      borderWidth: 1,
      borderColor: `${COLORS.danger}40`,
      gap: 6,
    },
    alertTitleRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
    },
    alertTitle: {
      ...TYPE.subtitle,
      flexShrink: 1,
      color: COLORS.danger,
    },
    alertDesc: {
      ...TYPE.body,
      color: COLORS.textPrimary,
    },
    card: {
      backgroundColor: COLORS.surface,
      borderRadius: RADIUS.lg,
      padding: 16,
      borderWidth: 1,
      borderColor: COLORS.border,
      gap: 12,
    },
    sectionHeader: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
    },
    sectionTitle: {
      ...TYPE.subtitle,
      flexShrink: 1,
      color: COLORS.textPrimary,
    },
    nextControlTitle: {
      ...TYPE.bodyStrong,
      color: COLORS.primary,
    },
    nextControlText: {
      ...TYPE.body,
      color: COLORS.textSecondary,
    },
    doseRow: {
      gap: 4,
      paddingTop: 12,
      borderTopWidth: 1,
      borderTopColor: COLORS.surfaceMuted,
    },
    doseTop: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      gap: 8,
      flexWrap: "wrap",
    },
    doseAge: {
      ...TYPE.bodyStrong,
      color: COLORS.textPrimary,
    },
    doseDesc: {
      ...TYPE.body,
      color: COLORS.textSecondary,
    },
    doseMotivo: {
      ...TYPE.caption,
      color: COLORS.textMuted,
    },
    linkBtn: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      backgroundColor: COLORS.primarySoft,
      minHeight: altoSecundario,
      paddingHorizontal: 12,
      borderRadius: RADIUS.md,
    },
    linkBtnText: {
      ...TYPE.label,
      fontWeight: "700",
      color: COLORS.primary,
    },
    centrosBanner: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      backgroundColor: COLORS.emeraldSoft,
      borderRadius: RADIUS.lg,
      padding: 16,
      borderWidth: 1,
      borderColor: `${COLORS.emeraldDark}40`,
    },
    centrosIcon: {
      width: 40,
      height: 40,
      borderRadius: RADIUS.md,
      backgroundColor: COLORS.surface,
      alignItems: "center",
      justifyContent: "center",
    },
    centrosTitle: {
      ...TYPE.bodyStrong,
      fontWeight: "700",
      color: COLORS.emeraldDark,
    },
    centrosSub: {
      ...TYPE.caption,
      color: COLORS.textSecondary,
    },
  });
};
