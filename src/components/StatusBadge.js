import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { COLORS, RADIUS } from "../constants/theme";

const VARIANTES = {
  success: {
    bg: COLORS.emeraldSoft,
    text: COLORS.emeraldDark,
    border: "#A7F3D0",
  },
  warning: {
    bg: COLORS.warningSoft,
    text: COLORS.warning,
    border: "#FDE68A",
  },
  danger: {
    bg: COLORS.dangerSoft,
    text: COLORS.danger,
    border: "#FECACA",
  },
  info: {
    bg: COLORS.infoSoft,
    text: COLORS.info,
    border: "#BAE6FD",
  },
  neutral: {
    bg: "#F1F5F9",
    text: COLORS.textSecondary,
    border: COLORS.border,
  },
};

export default function StatusBadge({ label, variant = "neutral", icon = null }) {
  const palette = VARIANTES[variant] || VARIANTES.neutral;

  return (
    <View
      style={[
        styles.badge,
        { backgroundColor: palette.bg, borderColor: palette.border },
      ]}
    >
      {icon}
      <Text style={[styles.text, { color: palette.text }]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: RADIUS.full,
    borderWidth: 1,
    alignSelf: "flex-start",
  },
  text: {
    fontSize: 11,
    fontWeight: "700",
  },
});
