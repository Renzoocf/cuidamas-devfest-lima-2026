import { createContext, useContext } from "react";

/*
 * CuidaMás · sistema de temas por rol
 *
 *  - "paciente" → Awana: la faja tejida. Tintes andinos (índigo, cochinilla,
 *    q'olle, chilca). Cada control CRED completado es un hilo de color.
 *  - "promotor" → Promotor de campo: alto contraste, semáforo claro y
 *    áreas táctiles grandes para trabajo en zonas sin señal.
 *
 * Ambos temas exponen las MISMAS claves de color que el tema anterior
 * (primary, emerald, danger, ...) para que las pantallas actuales sigan
 * funcionando sin cambios. Las claves nuevas (accent, onPrimary, threads...)
 * son opcionales y se adoptan pantalla por pantalla.
 *
 * Regla de contraste (WCAG 2.2 AA):
 *  - *Text / textPrimary / textSecondary / textMuted  ≥ 4.5:1 sobre surface
 *  - colores "fill" (emerald, warning, threads) ≥ 3:1 → solo para íconos,
 *    barras y fondos; nunca como color de texto sobre blanco.
 */

// ---------------------------------------------------------------------------
// Paletas base (valores crudos; no usarlos directo en pantallas)
// ---------------------------------------------------------------------------
const ANDINO = {
  indigo: "#1F3A5F",
  indigoDark: "#142844",
  indigoSoft: "#E8EDF4",
  cochinilla: "#A3193B",
  cochinillaSoft: "#F9E8ED",
  qolle: "#C28512", // dorado: solo relleno (3.15:1), NO texto sobre blanco
  qolleText: "#7A5200",
  qolleSoft: "#FDF4E1",
  chilca: "#5E8C31", // verde: relleno / íconos
  chilcaText: "#3F6620",
  chilcaSoft: "#EEF5E6",
  lana: "#FFFFFF",
  niebla: "#F4F6F9",
};

const CAMPO = {
  petroleo: "#0F4C5C",
  petroleoDark: "#0A3540",
  petroleoSoft: "#E1EDF0",
  senal: "#E8730C", // naranja: pendiente / sin señal (relleno)
  senalText: "#9A4A06",
  senalSoft: "#FDEEDF",
  vencido: "#B42318",
  vencidoSoft: "#FDE8E6",
  alDia: "#1E7B4A",
  alDiaSoft: "#E3F3EA",
  piedra: "#E7ECEE",
  blanco: "#FFFFFF",
};

// ---------------------------------------------------------------------------
// Tema paciente · Awana
// ---------------------------------------------------------------------------
const awana = {
  name: "awana",
  colors: {
    // --- claves compatibles con el tema anterior ---
    primary: ANDINO.indigo,
    primaryDark: ANDINO.indigoDark,
    primarySoft: ANDINO.indigoSoft,
    emerald: ANDINO.chilca,
    emeraldDark: ANDINO.chilcaText,
    emeraldSoft: ANDINO.chilcaSoft,
    // El peligro NO usa cochinilla (se reserva para marca e hilos):
    // así una alerta nunca se confunde con decoración.
    danger: "#B42318",
    dangerSoft: "#FDE8E6",
    warning: ANDINO.qolleText,
    warningSoft: ANDINO.qolleSoft,
    info: ANDINO.indigo,
    infoSoft: ANDINO.indigoSoft,
    background: ANDINO.niebla,
    surface: ANDINO.lana,
    border: "#DCE2EA",
    textPrimary: "#18243A",
    textSecondary: "#44506A",
    textMuted: "#5F6B80",

    // --- claves nuevas ---
    accent: ANDINO.cochinilla, // marca, logo, hilo destacado
    accentSoft: ANDINO.cochinillaSoft,
    onPrimary: "#FFFFFF",
    onAccent: "#FFFFFF",
    warningFill: ANDINO.qolle,
    threadPending: "#C9D1DC", // hilo aún no tejido (borde punteado)
    surfaceMuted: "#E9EDF2", // pistas de progreso, chips neutros
  },
  // Orden de hilos de la faja CRED (mes 1 → 11); se repite cíclicamente.
  threads: [ANDINO.cochinilla, ANDINO.indigo, ANDINO.qolle, ANDINO.chilca],
  radius: { sm: 6, md: 10, lg: 14, full: 999 },
  font: {
    family: "FamiljenGrotesk", // cargar con @expo-google-fonts/familjen-grotesk
    familyBold: "FamiljenGrotesk_700Bold",
  },
  // Escala tipográfica (usar TYPE.* en pantallas; nunca tamaños sueltos < 12).
  type: {
    display: { fontSize: 30, lineHeight: 36, fontWeight: "800" },
    title: { fontSize: 20, lineHeight: 26, fontWeight: "700" },
    subtitle: { fontSize: 16, lineHeight: 22, fontWeight: "700" },
    body: { fontSize: 15, lineHeight: 22, fontWeight: "400" },
    bodyStrong: { fontSize: 15, lineHeight: 22, fontWeight: "600" },
    label: { fontSize: 13, lineHeight: 18, fontWeight: "600" },
    caption: { fontSize: 12, lineHeight: 17, fontWeight: "400" },
  },
  touch: { min: 44 },
};

// ---------------------------------------------------------------------------
// Tema promotor / admin · Promotor de campo
// ---------------------------------------------------------------------------
const campo = {
  name: "campo",
  colors: {
    // --- claves compatibles con el tema anterior ---
    primary: CAMPO.petroleo,
    primaryDark: CAMPO.petroleoDark,
    primarySoft: CAMPO.petroleoSoft,
    emerald: CAMPO.alDia,
    emeraldDark: CAMPO.alDia,
    emeraldSoft: CAMPO.alDiaSoft,
    danger: CAMPO.vencido,
    dangerSoft: CAMPO.vencidoSoft,
    warning: CAMPO.senalText,
    warningSoft: CAMPO.senalSoft,
    info: CAMPO.petroleo,
    infoSoft: CAMPO.petroleoSoft,
    background: CAMPO.piedra,
    surface: CAMPO.blanco,
    border: "#7F9098", // 3.3:1 sobre blanco: visible bajo sol directo e inputs WCAG 1.4.11
    textPrimary: "#101820",
    textSecondary: "#334048",
    textMuted: "#4A5860",

    // --- claves nuevas ---
    accent: CAMPO.senal,
    accentSoft: CAMPO.senalSoft,
    onPrimary: "#FFFFFF",
    onAccent: "#101820", // texto oscuro sobre naranja (mejor contraste)
    warningFill: CAMPO.senal,
    offline: CAMPO.senal, // insignia "Sin señal · N por sincronizar"
    surfaceMuted: "#D5DEE1", // pistas de progreso, chips neutros
  },
  // Semáforo: siempre acompañado de ícono + texto, nunca solo color.
  status: {
    vencido: { fill: CAMPO.vencido, text: CAMPO.vencido, soft: CAMPO.vencidoSoft },
    pendiente: { fill: CAMPO.senal, text: CAMPO.senalText, soft: CAMPO.senalSoft },
    alDia: { fill: CAMPO.alDia, text: CAMPO.alDia, soft: CAMPO.alDiaSoft },
  },
  radius: { sm: 4, md: 8, lg: 12, full: 999 },
  font: {
    family: "AtkinsonHyperlegible", // cargar con @expo-google-fonts/atkinson-hyperlegible
    familyBold: "AtkinsonHyperlegible_700Bold",
  },
  // Escala algo mayor: lectura en campo, bajo sol y en gama baja.
  type: {
    display: { fontSize: 32, lineHeight: 38, fontWeight: "800" },
    title: { fontSize: 21, lineHeight: 27, fontWeight: "700" },
    subtitle: { fontSize: 17, lineHeight: 23, fontWeight: "700" },
    body: { fontSize: 16, lineHeight: 23, fontWeight: "400" },
    bodyStrong: { fontSize: 16, lineHeight: 23, fontWeight: "600" },
    label: { fontSize: 14, lineHeight: 19, fontWeight: "600" },
    caption: { fontSize: 13, lineHeight: 18, fontWeight: "400" },
  },
  touch: { min: 56 }, // áreas táctiles grandes (guantes, sol, gama baja)
};

// ---------------------------------------------------------------------------
// API
// ---------------------------------------------------------------------------
export const THEMES = { paciente: awana, admin: campo };

/** Devuelve el tema según el rol de sesión ("paciente" | "admin"). */
export function getTheme(rol) {
  return rol === "admin" ? campo : awana;
}

export const ThemeContext = createContext(awana);

/** Hook para pantallas migradas: const { colors, radius } = useTheme(); */
export function useTheme() {
  return useContext(ThemeContext);
}

/** Sombra de tarjeta derivada del color de texto del tema. */
export function cardShadow(theme) {
  return {
    shadowColor: theme.colors.textPrimary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  };
}

/** Tokens con los mismos nombres que usaban las pantallas (COLORS, RADIUS, SHADOW). */
export function tokensFor(theme) {
  return {
    theme,
    COLORS: theme.colors,
    RADIUS: theme.radius,
    SHADOW: { card: cardShadow(theme) },
    TYPE: theme.type,
  };
}

// Cache: un StyleSheet por (makeStyles, tema). Se crea una sola vez por tema.
const styleCache = new WeakMap();

/**
 * Hook para pantallas y componentes:
 *   const makeStyles = ({ COLORS, RADIUS, SHADOW }) => StyleSheet.create({...});
 *   const { COLORS, SHADOW, styles } = useThemeTokens(makeStyles);
 */
export function useThemeTokens(makeStyles) {
  return getThemedTokens(useTheme(), makeStyles);
}

/** Versión sin hook (para el componente que provee el tema, p. ej. App). */
export function getThemedTokens(theme, makeStyles) {
  let porTema = styleCache.get(makeStyles);
  if (!porTema) {
    porTema = new Map();
    styleCache.set(makeStyles, porTema);
  }
  let tokens = porTema.get(theme.name);
  if (!tokens) {
    const base = tokensFor(theme);
    tokens = { ...base, styles: makeStyles(base) };
    porTema.set(theme.name, tokens);
  }
  return tokens;
}

// ---------------------------------------------------------------------------
// Compatibilidad: exports estáticos (tema paciente). Las pantallas ya usan
// useThemeTokens(); estos quedan para código nuevo fuera de React o scripts.
// ---------------------------------------------------------------------------
export const COLORS = awana.colors;
export const RADIUS = awana.radius;
export const SHADOW = { card: cardShadow(awana) };
