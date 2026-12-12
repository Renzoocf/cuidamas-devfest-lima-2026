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
import { ArrowLeft, Lock, Mail, User, UserPlus } from "lucide-react-native";
import { COLORS, RADIUS, SHADOW } from "../constants/theme";

const PROVINCIAS_RAPIDAS = [
  "HUANCAYO",
  "SATIPO",
  "CHANCHAMAYO",
  "TARMA",
  "JAUJA",
  "CHUPACA",
];

export default function RegisterScreen({ onRegisterSuccess, onGoLogin }) {
  const [nombre, setNombre] = useState("");
  const [identificador, setIdentificador] = useState("");
  const [provincia, setProvincia] = useState("HUANCAYO");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  function manejarRegistro() {
    if (!nombre.trim() || !identificador.trim()) {
      setError("Completa tu nombre y correo/DNI para crear la cuenta demo.");
      return;
    }
    setError("");
    onRegisterSuccess({
      nombre: nombre.trim(),
      identificador: identificador.trim(),
      provincia,
      rol: "paciente",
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
          <TouchableOpacity
            style={styles.backRow}
            onPress={onGoLogin}
            activeOpacity={0.8}
          >
            <ArrowLeft size={16} color={COLORS.primary} />
            <Text style={styles.backText}>Volver al inicio de sesión</Text>
          </TouchableOpacity>

          <View style={styles.titleRow}>
            <View style={styles.iconCircle}>
              <UserPlus size={20} color="#FFFFFF" />
            </View>
            <View>
              <Text style={styles.heading}>Crear cuenta</Text>
              <Text style={styles.sub}>
                Registro rápido de padre, madre o cuidador
              </Text>
            </View>
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Nombres y apellidos</Text>
            <View style={styles.inputBox}>
              <User size={17} color={COLORS.textMuted} />
              <TextInput
                style={styles.input}
                placeholder="Ej: María Elena Quispe"
                placeholderTextColor={COLORS.textMuted}
                value={nombre}
                onChangeText={setNombre}
              />
            </View>
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Correo o DNI</Text>
            <View style={styles.inputBox}>
              <Mail size={17} color={COLORS.textMuted} />
              <TextInput
                style={styles.input}
                placeholder="Ej: maria.quispe@gmail.com o 71234567"
                placeholderTextColor={COLORS.textMuted}
                autoCapitalize="none"
                value={identificador}
                onChangeText={setIdentificador}
              />
            </View>
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Provincia de residencia (Junín)</Text>
            <View style={styles.provGrid}>
              {PROVINCIAS_RAPIDAS.map((prov) => {
                const activa = provincia === prov;
                return (
                  <TouchableOpacity
                    key={prov}
                    style={[styles.provChip, activa && styles.provChipActive]}
                    onPress={() => setProvincia(prov)}
                    activeOpacity={0.8}
                  >
                    <Text
                      style={[
                        styles.provChipText,
                        activa && styles.provChipTextActive,
                      ]}
                    >
                      {prov}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Contraseña</Text>
            <View style={styles.inputBox}>
              <Lock size={17} color={COLORS.textMuted} />
              <TextInput
                style={styles.input}
                placeholder="Mínimo 6 caracteres"
                placeholderTextColor={COLORS.textMuted}
                secureTextEntry
                value={password}
                onChangeText={setPassword}
              />
            </View>
          </View>

          {error ? <Text style={styles.errorText}>{error}</Text> : null}

          <TouchableOpacity
            style={styles.primaryBtn}
            onPress={manejarRegistro}
            activeOpacity={0.85}
          >
            <Text style={styles.primaryBtnText}>Crear cuenta y entrar</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.switchRow}
            onPress={onGoLogin}
            activeOpacity={0.8}
          >
            <Text style={styles.switchText}>
              ¿Ya tienes cuenta?{" "}
              <Text style={styles.switchLink}>Inicia sesión</Text>
            </Text>
          </TouchableOpacity>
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
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    padding: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 13,
  },
  backRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  backText: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.primary,
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginTop: 2,
  },
  iconCircle: {
    width: 42,
    height: 42,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.emerald,
    alignItems: "center",
    justifyContent: "center",
  },
  heading: {
    fontSize: 20,
    fontWeight: "800",
    color: COLORS.textPrimary,
  },
  sub: {
    fontSize: 12,
    color: COLORS.textMuted,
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
    height: 44,
  },
  input: {
    flex: 1,
    fontSize: 13,
    color: COLORS.textPrimary,
  },
  provGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 7,
  },
  provChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADIUS.full,
    backgroundColor: "#F1F5F9",
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  provChipActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  provChipText: {
    fontSize: 11,
    fontWeight: "700",
    color: COLORS.textSecondary,
  },
  provChipTextActive: {
    color: "#FFFFFF",
  },
  errorText: {
    fontSize: 12,
    color: COLORS.danger,
    fontWeight: "600",
  },
  primaryBtn: {
    backgroundColor: COLORS.emerald,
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
  switchRow: {
    alignItems: "center",
    paddingTop: 2,
  },
  switchText: {
    fontSize: 13,
    color: COLORS.textSecondary,
  },
  switchLink: {
    color: COLORS.primary,
    fontWeight: "800",
  },
});
