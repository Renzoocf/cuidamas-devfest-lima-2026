import React, { useMemo, useState } from "react";
import {
  Platform,
  SafeAreaView,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from "react-native";
import { StatusBar } from "expo-status-bar";
import {
  Baby,
  BarChart3,
  FileText,
  HeartPulse,
  Hospital,
  Sparkles,
} from "lucide-react-native";
import HeaderBar from "./src/components/HeaderBar";
import {
  getTheme,
  getThemedTokens,
  ThemeContext,
} from "./src/constants/theme";
import datosAbiertos from "./src/data/cuidamas_datos_abiertos.json";
import LoginScreen from "./src/screens/LoginScreen";
import RegisterScreen from "./src/screens/RegisterScreen";
import DashboardScreen from "./src/screens/DashboardScreen";
import MiSaludScreen from "./src/screens/MiSaludScreen";
import PacientesScreen from "./src/screens/PacientesScreen";
import PerfilPacienteScreen from "./src/screens/PerfilPacienteScreen";
import { perfilDesdeUsuario } from "./src/utils/perfilBebe";
import AsistenteIAScreen from "./src/screens/AsistenteIAScreen";
import CentrosScreen from "./src/screens/CentrosScreen";

const TABS_ADMIN = [
  { id: "inicio", label: "Inicio", Icon: BarChart3 },
  { id: "pacientes", label: "Pacientes", Icon: Baby },
  { id: "ia", label: "IA", Icon: Sparkles },
  { id: "centros", label: "Centros", Icon: Hospital },
];

const BREAKPOINT_ANCHO = 900;
const ANCHO_CONTENIDO = 960;

const TABS_PACIENTE = [
  { id: "inicio", label: "Mi Salud", Icon: HeartPulse },
  { id: "carne", label: "Mi Carné", Icon: FileText },
  { id: "ia", label: "IA", Icon: Sparkles },
  { id: "centros", label: "Centros", Icon: Hospital },
];

export default function App() {
  const [usuario, setUsuario] = useState(null);
  const [authScreen, setAuthScreen] = useState("login");
  const [tabActiva, setTabActiva] = useState("inicio");
  const [pacienteSeleccionado, setPacienteSeleccionado] = useState(null);
  const [pacientePerfil, setPacientePerfil] = useState(null);

  const theme = getTheme(usuario?.rol);
  const { COLORS, styles } = getThemedTokens(theme, makeStyles);
  // Web de escritorio / tablet horizontal: menú lateral y contenido centrado.
  // En celular se mantiene la barra de pestañas inferior.
  const { width } = useWindowDimensions();
  const esAncho = width >= BREAKPOINT_ANCHO;

  const pacientePersonal = useMemo(() => {
    if (!usuario) return datosAbiertos.pacientes_demo[0];
    // Cuenta registrada con datos del bebé: su propio perfil.
    const propio = perfilDesdeUsuario(usuario);
    if (propio) return propio;
    const prov = (usuario.provincia || "SATIPO").toUpperCase();
    return (
      datosAbiertos.pacientes_demo.find(
        (p) => p.provincia === prov && p.estado_cred === "INCOMPLETO"
      ) ||
      datosAbiertos.pacientes_demo.find((p) => p.provincia === prov) ||
      datosAbiertos.pacientes_demo[0]
    );
  }, [usuario]);

  function manejarAuthExitosa(datosUsuario) {
    setUsuario(datosUsuario);
    setTabActiva("inicio");
    setPacientePerfil(null);
    if (datosUsuario.rol === "paciente") {
      const propio = perfilDesdeUsuario(datosUsuario);
      if (propio) {
        setPacienteSeleccionado(propio);
        return;
      }
      const prov = (datosUsuario.provincia || "SATIPO").toUpperCase();
      const asignado =
        datosAbiertos.pacientes_demo.find(
          (p) => p.provincia === prov && p.estado_cred === "INCOMPLETO"
        ) ||
        datosAbiertos.pacientes_demo.find((p) => p.provincia === prov) ||
        datosAbiertos.pacientes_demo[0];
      setPacienteSeleccionado(asignado);
    } else {
      setPacienteSeleccionado(null);
    }
  }

  function manejarCerrarSesion() {
    setUsuario(null);
    setPacientePerfil(null);
    setPacienteSeleccionado(null);
    setAuthScreen("login");
  }

  function manejarAnalisisPaciente(paciente) {
    setPacientePerfil(null);
    setPacienteSeleccionado(paciente);
    setTabActiva("ia");
  }

  if (!usuario) {
    return (
      <ThemeContext.Provider value={theme}>
      <SafeAreaView style={styles.authRoot}>
        <StatusBar style="dark" />
        <View style={[styles.authInner, esAncho && styles.authInnerAncho]}>
          {authScreen === "login" ? (
            <LoginScreen
              onLoginSuccess={manejarAuthExitosa}
              onGoRegister={() => setAuthScreen("register")}
            />
          ) : (
            <RegisterScreen
              onRegisterSuccess={manejarAuthExitosa}
              onGoLogin={() => setAuthScreen("login")}
            />
          )}
        </View>
      </SafeAreaView>
      </ThemeContext.Provider>
    );
  }

  const esModoPaciente = usuario.rol === "paciente";
  const tabsVisibles = esModoPaciente ? TABS_PACIENTE : TABS_ADMIN;

  function irATab(id) {
    if (id !== "pacientes") setPacientePerfil(null);
    setTabActiva(id);
  }

  // Navegación: barra inferior en celular, menú lateral en pantallas anchas.
  function renderNav(vertical) {
    return (
      <View
        style={vertical ? styles.sidebar : styles.tabBar}
        accessibilityRole="tablist"
      >
        {tabsVisibles.map(({ id, label, Icon }) => {
          const activa = tabActiva === id;
          return (
            <TouchableOpacity
              key={id}
              style={[
                vertical ? styles.sideItem : styles.tabItem,
                vertical && activa && styles.sideItemActive,
              ]}
              onPress={() => irATab(id)}
              activeOpacity={0.8}
              accessibilityRole="tab"
              accessibilityState={{ selected: activa }}
              accessibilityLabel={label}
            >
              <Icon
                size={vertical ? 20 : 21}
                color={activa ? COLORS.primary : COLORS.textMuted}
              />
              <Text
                style={[
                  vertical ? styles.sideLabel : styles.tabLabel,
                  activa && styles.tabLabelActive,
                ]}
              >
                {label}
              </Text>
              {activa && !vertical && <View style={styles.activeIndicator} />}
            </TouchableOpacity>
          );
        })}
      </View>
    );
  }

  return (
    <ThemeContext.Provider value={theme}>
    <SafeAreaView style={styles.root}>
      <StatusBar style="light" />
      <HeaderBar
        subtitulo={`${esModoPaciente ? "Modo Paciente" : "Modo Promotor"} · ${
          usuario.nombre
        }`}
        onLogout={manejarCerrarSesion}
      />

      <View style={[styles.shell, esAncho && styles.shellAncho]}>
        {esAncho && renderNav(true)}
        <View style={styles.body}>
          <View style={[styles.bodyInner, esAncho && styles.bodyInnerAncho]}>
        {tabActiva === "inicio" &&
          (esModoPaciente ? (
            <MiSaludScreen
              usuario={usuario}
              paciente={pacientePersonal}
              onIrCarne={() => setTabActiva("carne")}
              onIrIA={() => manejarAnalisisPaciente(pacientePersonal)}
              onIrCentros={() => setTabActiva("centros")}
            />
          ) : (
            <DashboardScreen
              onNavigateTab={(tab) => {
                setPacientePerfil(null);
                setTabActiva(tab);
              }}
            />
          ))}

        {tabActiva === "carne" && esModoPaciente && (
          <PerfilPacienteScreen
            paciente={pacientePersonal}
            esVistaPersonal
            onAnalizarConIA={manejarAnalisisPaciente}
          />
        )}

        {tabActiva === "pacientes" &&
          !esModoPaciente &&
          (pacientePerfil ? (
            <PerfilPacienteScreen
              paciente={pacientePerfil}
              onVolver={() => setPacientePerfil(null)}
              onAnalizarConIA={manejarAnalisisPaciente}
            />
          ) : (
            <PacientesScreen
              onAnalizarPaciente={manejarAnalisisPaciente}
              onVerPerfilPaciente={setPacientePerfil}
            />
          ))}

        {tabActiva === "ia" && (
          <AsistenteIAScreen
            pacienteSeleccionado={pacienteSeleccionado}
            onLimpiarPaciente={() => setPacienteSeleccionado(null)}
            usuarioId={`${usuario.rol}:${usuario.identificador || usuario.nombre}`}
            modo={esModoPaciente ? "familia" : "admin"}
          />
        )}

        {tabActiva === "centros" && <CentrosScreen />}
          </View>
        </View>
      </View>

      {!esAncho && renderNav(false)}
    </SafeAreaView>
    </ThemeContext.Provider>
  );
}

const makeStyles = ({ COLORS, RADIUS, SHADOW, TYPE }) =>
  StyleSheet.create({
  authRoot: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  root: {
    flex: 1,
    backgroundColor: COLORS.primary,
  },
  authInner: {
    flex: 1,
  },
  authInnerAncho: {
    width: "100%",
    maxWidth: 520,
    alignSelf: "center",
  },
  shell: {
    flex: 1,
  },
  shellAncho: {
    flexDirection: "row",
  },
  body: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  bodyInner: {
    flex: 1,
  },
  bodyInnerAncho: {
    width: "100%",
    maxWidth: ANCHO_CONTENIDO,
    alignSelf: "center",
  },
  sidebar: {
    width: 232,
    backgroundColor: COLORS.surface,
    borderRightWidth: 1,
    borderRightColor: COLORS.border,
    paddingVertical: 16,
    paddingHorizontal: 12,
    gap: 4,
  },
  sideItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minHeight: 44,
    paddingHorizontal: 12,
    borderRadius: RADIUS.md,
  },
  sideItemActive: {
    backgroundColor: COLORS.primarySoft,
  },
  sideLabel: {
    ...TYPE.body,
    fontWeight: "600",
    color: COLORS.textMuted,
  },
  tabBar: {
    flexDirection: "row",
    backgroundColor: COLORS.surface,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingTop: 8,
    paddingBottom: Platform.OS === "ios" ? 10 : 12,
  },
  tabItem: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 3,
    position: "relative",
  },
  tabLabel: {
    ...TYPE.caption,
    fontWeight: "600",
    color: COLORS.textMuted,
  },
  tabLabelActive: {
    color: COLORS.primary,
    fontWeight: "800",
  },
  activeIndicator: {
    marginTop: 2,
    width: 22,
    height: 3,
    borderRadius: 2,
    backgroundColor: COLORS.emerald,
  },
});
