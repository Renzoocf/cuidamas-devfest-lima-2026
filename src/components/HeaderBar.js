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
import { COLORS, RADIUS } from "../constants/theme";

const TOP_INSET = Platform.OS === "android" ? StatusBar.currentHeight || 28 : 12;

export default function HeaderBar({
  subtitulo = "Prevención CRED y Vacunación · MINSA",
  onLogout = null,
}) {
  return (
    <View style={styles.container}>
      <View style={styles.row}>
        <View style={styles.brandGroup}>
          <View style={styles.logoBadge}>
            <Text style={styles.logoText}>CM</Text>
          </View>
          <View>
            <Text style={styles.title}>CuidaMás</Text>
            <Text style={styles.subtitle}>{subtitulo}</Text>
          </View>
        </View>

        <View style={styles.rightGroup}>
          <View style={styles.odsPill}>
            <ShieldCheck size={14} color={COLORS.emerald} />
            <Text style={styles.odsText}>ODS 3</Text>
          </View>

          {onLogout && (
            <TouchableOpacity
              style={styles.logoutBtn}
              onPress={onLogout}
              activeOpacity={0.8}
              accessibilityLabel="Cerrar sesión"
            >
              <LogOut size={15} color="#FFFFFF" />
            </TouchableOpacity>
          )}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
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
  },
  brandGroup: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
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
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "800",
    letterSpacing: 0.5,
  },
  title: {
    color: "#FFFFFF",
    fontSize: 19,
    fontWeight: "800",
  },
  subtitle: {
    color: "#CBD5E1",
    fontSize: 12,
    marginTop: 1,
  },
  rightGroup: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  odsPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: COLORS.primaryDark,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: RADIUS.full,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.16)",
  },
  odsText: {
    color: "#FFFFFF",
    fontSize: 11,
    fontWeight: "700",
  },
  logoutBtn: {
    width: 32,
    height: 32,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.primaryDark,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.16)",
  },
});
