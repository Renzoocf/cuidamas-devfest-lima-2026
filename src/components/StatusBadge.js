import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { useThemeTokens } from "../constants/theme";

// El borde es el color del texto al 25 % (hex de 8 dígitos), así sigue al tema.
const makeVariantes = (COLORS) => ({
  success: { bg: COLORS.emeraldSoft, text: COLORS.emeraldDark, border: `${COLORS.emeraldDark}40` },
  warning: { bg: COLORS.warningSoft, text: COLORS.warning, border: `${COLORS.warning}40` },
  danger: { bg: COLORS.dangerSoft, text: COLORS.danger, border: `${COLORS.danger}40` },
  info: { bg: COLORS.infoSoft, text: COLORS.info, border: `${COLORS.info}40` },
  neutral: { bg: COLORS.background, text: COLORS.textSecondary, border: COLORS.border },
});

export default function StatusBadge({ label, variant = "neutral", icon = null }) {
  const { COLORS, styles } = useThemeTokens(makeStyles);
  const variantes = makeVariantes(COLORS);
  const palette = variantes[variant] || variantes.neutral;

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

const makeStyles = ({ RADIUS, TYPE }) =>
  StyleSheet.create({
    badge: {
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
      paddingHorizontal: 10,
      paddingVertical: 4,
      minHeight: 26,
      borderRadius: RADIUS.full,
      borderWidth: 1,
      alignSelf: "flex-start",
      flexShrink: 1,
      maxWidth: "100%",
    },
    text: {
      ...TYPE.caption,
      fontWeight: "600",
      flexShrink: 1,
    },
  });
