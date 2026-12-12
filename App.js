import React, { useMemo, useState } from "react";
import {
  Platform,
  SafeAreaView,
  StyleSheet,
  Text,
  TouchableOpacity,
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
import { COLORS } from "./src/constants/theme";
import datosAbiertos from "./src/data/cuidamas_datos_abiertos.json";
import LoginScreen from "./src/screens/LoginScreen";
import RegisterScreen from "./src/screens/RegisterScreen";
import DashboardScreen from "./src/screens/DashboardScreen";
import MiSaludScreen from "./src/screens/MiSaludScreen";
import PacientesScreen from "./src/screens/PacientesScreen";
import PerfilPacienteScreen from "./src/screens/PerfilPacienteScreen";
import AsistenteIAScreen from "./src/screens/AsistenteIAScreen";
import CentrosScreen from "./src/screens/CentrosScreen";

const TABS_ADMIN = [
  { id: "inicio", label: "Inicio", Icon: BarChart3 },
  { id: "pacientes", label: "Pacientes", Icon: Baby },
  { id: "ia", label: "IA", Icon: Sparkles },
  { id: "centros", label: "Centros", Icon: Hospital },
];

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

  const pacientePersonal = useMemo(() => {
    if (!usuario) return datosAbiertos.pacientes_demo[0];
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
      <SafeAreaView style={styles.authRoot}>
        <StatusBar style="dark" />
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
      </SafeAreaView>
    );
  }

  const esModoPaciente = usuario.rol === "paciente";
  const tabsVisibles = esModoPaciente ? TABS_PACIENTE : TABS_ADMIN;

  return (
    <SafeAreaView style={styles.root}>
      <StatusBar style="light" />
      <HeaderBar
        subtitulo={`${esModoPaciente ? "Modo Paciente" : "Modo Promotor"} · ${
          usuario.nombre
        }`}
        onLogout={manejarCerrarSesion}
      />

      <View style={styles.body}>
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
          />
        )}

        {tabActiva === "centros" && <CentrosScreen />}
      </View>

      <View style={styles.tabBar}>
        {tabsVisibles.map(({ id, label, Icon }) => {
          const activa = tabActiva === id;
          return (
            <TouchableOpacity
              key={id}
              style={styles.tabItem}
              onPress={() => {
                if (id !== "pacientes") setPacientePerfil(null);
                setTabActiva(id);
              }}
              activeOpacity={0.8}
            >
              <Icon
                size={21}
                color={activa ? COLORS.primary : COLORS.textMuted}
              />
              <Text style={[styles.tabLabel, activa && styles.tabLabelActive]}>
                {label}
              </Text>
              {activa && <View style={styles.activeIndicator} />}
            </TouchableOpacity>
          );
        })}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  authRoot: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  root: {
    flex: 1,
    backgroundColor: COLORS.primary,
  },
  body: {
    flex: 1,
    backgroundColor: COLORS.background,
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
    fontSize: 11,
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
