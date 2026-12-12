import React from "react";
import {
  Platform,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { LogOut, ShieldCheck } from "lucide-react-native";
import { useThemeTokens } from "../constants/theme";

const TOP_INSET = Platform.OS === "android" ? StatusBar.currentHeight || 28 : 12;

export default function HeaderBar({
  subtitulo = "Prevención CRED y Vacunación · MINSA",
  onLogout = null,
}) {
  const { COLORS, styles } = useThemeTokens(makeStyles);
  return (
    <View style={styles.container}>
      <View style={styles.row}>
        <View style={styles.brandGroup}>
          <View style={styles.logoBadge} accessible={false}>
            <Text style={styles.logoText}>CM</Text>
          </View>
          <View style={styles.brandText}>
            <Text style={styles.title} accessibilityRole="header">
              CuidaMás
            </Text>
            <Text style={styles.subtitle} numberOfLines={2}>
              {subtitulo}
            </Text>
          </View>
        </View>

        <View style={styles.rightGroup}>
          <View
            style={styles.odsPill}
            accessible
            accessibilityLabel="Objetivo de Desarrollo Sostenible 3: Salud y bienestar"
          >
            <ShieldCheck size={15} color={COLORS.onPrimary} />
            <Text style={styles.odsText}>ODS 3</Text>
          </View>

          {onLogout && (
            <TouchableOpacity
              style={styles.logoutBtn}
              onPress={onLogout}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityLabel="Cerrar sesión"
            >
              <LogOut size={20} color={COLORS.onPrimary} />
            </TouchableOpacity>
          )}
        </View>
      </View>
    </View>
  );
}

const makeStyles = ({ COLORS, RADIUS, TYPE }) =>
  StyleSheet.create({
    container: {
      backgroundColor: COLORS.primary,
      paddingTop: TOP_INSET + 10,
      paddingBottom: 14,
      paddingHorizontal: 16,
    },
    row: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 12,
    },
    brandGroup: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
    },
    brandText: {
      flex: 1,
    },
    logoBadge: {
      width: 40,
      height: 40,
      borderRadius: RADIUS.md,
      backgroundColor: COLORS.emerald,
      alignItems: "center",
      justifyContent: "center",
    },
    logoText: {
      color: COLORS.onPrimary,
      fontSize: 16,
      fontWeight: "800",
      letterSpacing: 0.5,
    },
    title: {
      ...TYPE.title,
      fontWeight: "800",
      color: COLORS.onPrimary,
    },
    subtitle: {
      ...TYPE.caption,
      fontWeight: "500",
      color: COLORS.onPrimary,
      opacity: 0.9,
    },
    rightGroup: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
    },
    odsPill: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      backgroundColor: COLORS.primaryDark,
      paddingHorizontal: 10,
      minHeight: 32,
      borderRadius: RADIUS.full,
      borderWidth: 1,
      borderColor: `${COLORS.onPrimary}33`,
    },
    odsText: {
      ...TYPE.caption,
      fontWeight: "700",
      color: COLORS.onPrimary,
    },
    logoutBtn: {
      width: 44,
      height: 44,
      borderRadius: RADIUS.full,
      backgroundColor: COLORS.primaryDark,
      alignItems: "center",
      justifyContent: "center",
      borderWidth: 1,
      borderColor: `${COLORS.onPrimary}33`,
    },
  });
