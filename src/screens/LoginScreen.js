import React, { useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { Eye, EyeOff, Lock, Mail, ShieldCheck, Stethoscope, User } from "lucide-react-native";
import { COLORS, RADIUS, SHADOW } from "../constants/theme";

export default function LoginScreen({ onLoginSuccess, onGoRegister }) {
  const [rol, setRol] = useState("paciente");
  const [identificador, setIdentificador] = useState("familia.satipo@cuidamas.pe");
  const [password, setPassword] = useState("123456");
  const [verPassword, setVerPassword] = useState(false);
  const [error, setError] = useState("");

  function cambiarRol(nuevoRol) {
    setRol(nuevoRol);
    setIdentificador(
      nuevoRol === "paciente"
        ? "familia.satipo@cuidamas.pe"
        : "promotor.junin@minsa.gob.pe"
    );
  }

  function manejarIngreso() {
    if (!identificador.trim()) {
      setError("Ingresa tu correo o DNI para continuar.");
      return;
    }
    setError("");
    onLoginSuccess({
      nombre: identificador.includes("@")
        ? identificador.split("@")[0]
        : `Usuario ${identificador.trim()}`,
      identificador: identificador.trim(),
      provincia: rol === "paciente" ? "SATIPO" : "HUANCAYO",
      rol,
    });
  }

  function manejarGoogleDemo() {
    setError("");
    onLoginSuccess({
      nombre: rol === "paciente" ? "Madre / Cuidador (Demo)" : "Promotor DIRESA (Demo)",
      identificador: "demo@cuidamas.pe",
      provincia: "SATIPO",
      rol,
    });
  }

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={[styles.card, SHADOW.card]}>
          {/* Logo Institucional CM */}
          <View style={styles.brandBlock}>
            <View style={styles.logoBadge}>
              <Text style={styles.logoText}>CM</Text>
            </View>
            <Text style={styles.brandName}>
              <Text style={{ color: COLORS.primary }}>Cuida</Text>
              <Text style={{ color: COLORS.emerald }}>Más</Text>
            </Text>
            <Text style={styles.brandSub}>
              Prevención CRED y Vacunación · MINSA
            </Text>
          </View>

          <Text style={styles.heading}>Iniciar sesión</Text>

          <View style={styles.roleSwitch}>
            <TouchableOpacity
              style={[
                styles.roleOption,
                rol === "paciente" && styles.roleOptionActive,
              ]}
              onPress={() => cambiarRol("paciente")}
              activeOpacity={0.85}
            >
              <User
                size={15}
                color={rol === "paciente" ? "#FFFFFF" : COLORS.textSecondary}
              />
              <Text
                style={[
                  styles.roleText,
                  rol === "paciente" && styles.roleTextActive,
                ]}
              >
                Soy Paciente
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.roleOption,
                rol === "admin" && styles.roleOptionActive,
              ]}
              onPress={() => cambiarRol("admin")}
              activeOpacity={0.85}
            >
              <Stethoscope
                size={15}
                color={rol === "admin" ? "#FFFFFF" : COLORS.textSecondary}
              />
              <Text
                style={[
                  styles.roleText,
                  rol === "admin" && styles.roleTextActive,
                ]}
              >
                Promotor / Admin
              </Text>
            </TouchableOpacity>
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Correo institucional / DNI</Text>
            <View style={styles.inputBox}>
              <Mail size={17} color={COLORS.textMuted} />
              <TextInput
                style={styles.input}
                placeholder="Ej: usuario@minsa.gob.pe o DNI"
                placeholderTextColor={COLORS.textMuted}
                autoCapitalize="none"
                value={identificador}
                onChangeText={setIdentificador}
              />
            </View>
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Contraseña</Text>
            <View style={styles.inputBox}>
              <Lock size={17} color={COLORS.textMuted} />
              <TextInput
                style={styles.input}
                placeholder="••••••••"
                placeholderTextColor={COLORS.textMuted}
                secureTextEntry={!verPassword}
                value={password}
                onChangeText={setPassword}
              />
              <TouchableOpacity
                onPress={() => setVerPassword(!verPassword)}
                style={styles.eyeBtn}
              >
                {verPassword ? (
                  <EyeOff size={18} color={COLORS.textMuted} />
                ) : (
                  <Eye size={18} color={COLORS.textMuted} />
                )}
              </TouchableOpacity>
            </View>
          </View>

          {error ? <Text style={styles.errorText}>{error}</Text> : null}

          <TouchableOpacity
            style={styles.primaryBtn}
            onPress={manejarIngreso}
            activeOpacity={0.85}
          >
            <Text style={styles.primaryBtnText}>Aceptar</Text>
          </TouchableOpacity>

          <View style={styles.dividerRow}>
            <View style={styles.dividerLine} />
            <Text style={styles.dividerText}>o</Text>
            <View style={styles.dividerLine} />
          </View>

          <TouchableOpacity
            style={styles.googleBtn}
            onPress={manejarGoogleDemo}
            activeOpacity={0.85}
          >
            <Text style={styles.googleG}>G</Text>
            <Text style={styles.googleBtnText}>
              Iniciar sesión con Google (Demo)
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.switchRow}
            onPress={onGoRegister}
            activeOpacity={0.8}
          >
            <Text style={styles.switchText}>
              ¿No tienes cuenta?{" "}
              <Text style={styles.switchLink}>Regístrate</Text>
            </Text>
          </TouchableOpacity>
        </View>

        <View style={styles.footerOds}>
          <ShieldCheck size={14} color={COLORS.emeraldDark} />
          <Text style={styles.footerOdsText}>
            Perú · Salud y Bienestar (ODS 3) · DIRESA Junín
          </Text>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: "center",
    padding: 20,
    gap: 18,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    padding: 22,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 14,
  },
  brandBlock: {
    alignItems: "center",
    gap: 4,
    marginBottom: 4,
  },
  logoBadge: {
    width: 60,
    height: 60,
    borderRadius: 18,
    backgroundColor: COLORS.primary,
    alignItems: "center",
    justifyContent: "center",
    borderBottomWidth: 4,
    borderBottomColor: COLORS.emerald,
    marginBottom: 4,
  },
  logoText: {
    color: "#FFFFFF",
    fontSize: 24,
    fontWeight: "900",
    letterSpacing: 0.5,
  },
  brandName: {
    fontSize: 26,
    fontWeight: "900",
  },
  brandSub: {
    fontSize: 12,
    color: COLORS.textMuted,
    fontWeight: "600",
  },
  heading: {
    fontSize: 19,
    fontWeight: "800",
    color: COLORS.textPrimary,
    marginTop: 4,
  },
  roleSwitch: {
    flexDirection: "row",
    backgroundColor: "#F1F5F9",
    padding: 4,
    borderRadius: RADIUS.md,
    gap: 4,
  },
  roleOption: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 9,
    borderRadius: RADIUS.sm,
  },
  roleOptionActive: {
    backgroundColor: COLORS.primary,
  },
  roleText: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.textSecondary,
  },
  roleTextActive: {
    color: "#FFFFFF",
  },
  fieldGroup: {
    gap: 6,
  },
  label: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.textSecondary,
  },
  inputBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
    paddingHorizontal: 12,
    height: 46,
  },
  input: {
    flex: 1,
    fontSize: 14,
    color: COLORS.textPrimary,
  },
  eyeBtn: {
    padding: 4,
  },
  errorText: {
    fontSize: 12,
    color: COLORS.danger,
    fontWeight: "600",
  },
  primaryBtn: {
    backgroundColor: COLORS.primary,
    height: 46,
    borderRadius: RADIUS.md,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 4,
  },
  primaryBtnText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "800",
  },
  dividerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: COLORS.border,
  },
  dividerText: {
    fontSize: 12,
    color: COLORS.textMuted,
    fontWeight: "600",
  },
  googleBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    height: 44,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
  },
  googleG: {
    fontSize: 16,
    fontWeight: "900",
    color: "#EA4335",
  },
  googleBtnText: {
    fontSize: 13,
    fontWeight: "700",
    color: COLORS.textPrimary,
  },
  switchRow: {
    alignItems: "center",
    paddingTop: 4,
  },
  switchText: {
    fontSize: 13,
    color: COLORS.textSecondary,
  },
  switchLink: {
    color: COLORS.primary,
    fontWeight: "800",
  },
  footerOds: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  footerOdsText: {
    fontSize: 12,
    fontWeight: "600",
    color: COLORS.textMuted,
  },
});
