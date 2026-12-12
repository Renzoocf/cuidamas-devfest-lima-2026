import React, { useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import * as Location from "expo-location";
import {
  ArrowLeft,
  Baby,
  Calendar,
  Check,
  Eye,
  EyeOff,
  IdCard,
  Info,
  LocateFixed,
  Lock,
  Minus,
  Phone,
  Plus,
  Square,
  User,
  UserPlus,
} from "lucide-react-native";
import { useThemeTokens } from "../constants/theme";
import datosAbiertos from "../data/cuidamas_datos_abiertos.json";
import { lugar, titulo } from "../utils/formato";
import { resumirUbicacion } from "../utils/geo";
import {
  CONTROLES_PRIMER_ANO,
  SEGUROS,
  formatearFechaEscrita,
  validarBebe,
} from "../utils/perfilBebe";
import {
  TIPOS_DOCUMENTO,
  documentoValido,
  registrarUsuario,
  telefonoValido,
} from "../services/usuarios";

const PROVINCIAS_JUNIN = [
  "HUANCAYO",
  "SATIPO",
  "CHANCHAMAYO",
  "TARMA",
  "JAUJA",
  "CHUPACA",
  "CONCEPCION",
  "JUNIN",
  "YAULI",
];

// Distritos únicos por provincia, según los establecimientos de salud del
// dataset. La capital (mismo nombre que la provincia) va primero.
const DISTRITOS_POR_PROVINCIA = (() => {
  const mapa = {};
  for (const e of datosAbiertos.establecimientos_salud || []) {
    if (!e.provincia || !e.distrito) continue;
    (mapa[e.provincia] = mapa[e.provincia] || new Set()).add(e.distrito);
  }
  const resultado = {};
  for (const prov of Object.keys(mapa)) {
    resultado[prov] = [...mapa[prov]].sort((a, b) => {
      if (a === prov) return -1;
      if (b === prov) return 1;
      return a.localeCompare(b, "es");
    });
  }
  return resultado;
})();

const redondear2 = (n) => Math.round(n * 100) / 100;
const soloDigitos = (t) => String(t || "").replace(/\D/g, "");

export default function RegisterScreen({ onRegisterSuccess, onGoLogin }) {
  const { theme, COLORS, SHADOW, styles } = useThemeTokens(makeStyles);
  const [nombre, setNombre] = useState("");
  const [tipoDocumento, setTipoDocumento] = useState("DNI");
  const [documento, setDocumento] = useState("");
  const [telefono, setTelefono] = useState("");
  const [aceptaAvisos, setAceptaAvisos] = useState(false);
  const [provincia, setProvincia] = useState(null);
  const [distrito, setDistrito] = useState(null);
  const [ubicacionAproximada, setUbicacionAproximada] = useState(null);
  const [ubicando, setUbicando] = useState(false);
  const [avisoUbicacion, setAvisoUbicacion] = useState(null); // { tipo: "ok" | "error", texto }
  const [contrasena, setContrasena] = useState("");
  const [confirmar, setConfirmar] = useState("");
  // Datos del bebé (se guardan solo en este dispositivo)
  const [bebeNombre, setBebeNombre] = useState("");
  const [bebeSexo, setBebeSexo] = useState(null);
  const [bebeFecha, setBebeFecha] = useState("");
  const [bebeControles, setBebeControles] = useState(0);
  const [bebeSeguro, setBebeSeguro] = useState(null);
  const [verContrasena, setVerContrasena] = useState(false);
  const [verConfirmar, setVerConfirmar] = useState(false);
  const [errores, setErrores] = useState({});
  const [errorGeneral, setErrorGeneral] = useState("");
  const [guardando, setGuardando] = useState(false);

  const esDni = tipoDocumento === "DNI";
  const distritos = provincia ? DISTRITOS_POR_PROVINCIA[provincia] || [] : [];
  const iconoSize = theme.touch.min >= 56 ? 20 : 18;

  function limpiarError(campo) {
    if (errores[campo]) setErrores((prev) => ({ ...prev, [campo]: null }));
    if (errorGeneral) setErrorGeneral("");
  }

  function elegirTipoDocumento(tipo) {
    setTipoDocumento(tipo);
    setDocumento((prev) => (tipo === "DNI" ? soloDigitos(prev).slice(0, 8) : prev));
    limpiarError("documento");
  }

  function elegirProvincia(prov) {
    if (prov === provincia) return;
    setProvincia(prov);
    setDistrito(null);
    // La ubicación guardada ya no corresponde a la provincia elegida a mano.
    setUbicacionAproximada(null);
    setAvisoUbicacion(null);
    limpiarError("provincia");
  }

  function elegirDistrito(dist) {
    setDistrito(dist);
    limpiarError("distrito");
  }

  async function usarMiUbicacion() {
    setUbicando(true);
    setAvisoUbicacion(null);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        setAvisoUbicacion({
          tipo: "error",
          texto:
            "No diste permiso para usar tu ubicación. Elige tu provincia y distrito abajo.",
        });
        return;
      }
      const pos = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      const resumen = resumirUbicacion({
        lat: pos.coords.latitude,
        lng: pos.coords.longitude,
      });
      if (resumen.fueraDeJunin || !resumen.provincia) {
        setAvisoUbicacion({
          tipo: "error",
          texto:
            "Tu ubicación parece estar fuera de Junín. Elige tu provincia y distrito abajo.",
        });
        return;
      }
      setProvincia(resumen.provincia);
      setDistrito(resumen.distrito);
      setUbicacionAproximada({
        lat: redondear2(pos.coords.latitude),
        lng: redondear2(pos.coords.longitude),
      });
      setErrores((prev) => ({ ...prev, provincia: null, distrito: null }));
      setAvisoUbicacion({
        tipo: "ok",
        texto: `Te ubicamos en ${lugar(resumen.distrito, resumen.provincia)}. Si no es correcto, cámbialo abajo.`,
      });
    } catch {
      setAvisoUbicacion({
        tipo: "error",
        texto:
          "No pudimos obtener tu ubicación. Revisa que el GPS esté activo o elige abajo.",
      });
    } finally {
      setUbicando(false);
    }
  }

  function validar() {
    const e = {};
    const nombreLimpio = nombre.trim();
    if (!nombreLimpio) {
      e.nombre = "Escribe tus nombres y apellidos.";
    } else if (nombreLimpio.split(/\s+/).length < 2) {
      e.nombre = "Escribe tu nombre y al menos un apellido.";
    }

    if (!documento.trim()) {
      e.documento = `Escribe tu número de ${tipoDocumento}.`;
    } else if (!documentoValido(tipoDocumento, documento)) {
      e.documento = esDni
        ? "El DNI debe tener 8 dígitos."
        : `El ${tipoDocumento} debe tener de 6 a 12 letras o números.`;
    }

    if (!telefono.trim()) {
      e.telefono = "Escribe tu número de celular.";
    } else if (!telefonoValido(telefono)) {
      e.telefono = "El celular debe tener 9 dígitos y empezar con 9.";
    }

    if (!provincia) {
      e.provincia = "Elige tu provincia.";
    } else if (!distrito && distritos.length > 0) {
      e.distrito = "Elige tu distrito.";
    }

    const eb = validarBebe({
      nombre: bebeNombre,
      sexo: bebeSexo,
      fechaNacimiento: bebeFecha,
      controles: bebeControles,
      seguro: bebeSeguro,
    });
    if (eb.nombre) e.bebeNombre = eb.nombre;
    if (eb.sexo) e.bebeSexo = eb.sexo;
    if (eb.fecha) e.bebeFecha = eb.fecha;
    if (eb.controles) e.bebeControles = eb.controles;
    if (eb.seguro) e.bebeSeguro = eb.seguro;

    if (contrasena.length < 6) {
      e.contrasena = "La contraseña debe tener al menos 6 caracteres.";
    }
    if (!confirmar) {
      e.confirmar = "Vuelve a escribir tu contraseña.";
    } else if (confirmar !== contrasena) {
      e.confirmar = "Las contraseñas no coinciden.";
    }
    return e;
  }

  async function manejarRegistro() {
    if (guardando) return;
    const e = validar();
    setErrores(e);
    if (Object.values(e).some(Boolean)) {
      setErrorGeneral("Revisa los campos marcados en rojo.");
      return;
    }
    setErrorGeneral("");
    setGuardando(true);
    let usuario;
    try {
      usuario = await registrarUsuario({
        nombre: nombre.trim(),
        tipoDocumento,
        documento,
        telefono,
        provincia,
        distrito,
        ubicacionAproximada,
        contrasena,
        aceptaAvisos,
        bebe: {
          nombre: bebeNombre.trim(),
          sexo: bebeSexo,
          fechaNacimiento: bebeFecha,
          controles: bebeControles,
          seguro: bebeSeguro,
        },
      });
    } catch (err) {
      setErrorGeneral(
        err?.message || "No pudimos crear la cuenta. Intenta de nuevo."
      );
      setGuardando(false);
      return;
    }
    onRegisterSuccess(usuario);
  }

  // Funciones de render (no componentes) para no remontar en cada render.
  function renderError(texto) {
    return texto ? (
      <Text style={styles.fieldError} accessibilityLiveRegion="polite">
        {texto}
      </Text>
    ) : null;
  }

  function renderChip({ key, etiqueta, activo, onPress, accesible }) {
    return (
      <TouchableOpacity
        key={key}
        style={[styles.chip, activo && styles.chipActive]}
        onPress={onPress}
        activeOpacity={0.8}
        accessibilityRole="button"
        accessibilityLabel={accesible || etiqueta}
        accessibilityState={{ selected: activo }}
      >
        {activo ? <Check size={14} color={COLORS.onPrimary} /> : null}
        <Text style={[styles.chipText, activo && styles.chipTextActive]}>
          {etiqueta}
        </Text>
      </TouchableOpacity>
    );
  }

  return (
    <KeyboardAvoidingView
      style={styles.root}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={Platform.OS === "web"}
      >
        <View style={[styles.card, SHADOW.card]}>
          <TouchableOpacity
            style={styles.backRow}
            onPress={onGoLogin}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel="Volver al inicio de sesión"
          >
            <ArrowLeft size={18} color={COLORS.primary} />
            <Text style={styles.backText}>Volver al inicio de sesión</Text>
          </TouchableOpacity>

          <View style={styles.titleRow}>
            <View style={styles.iconCircle}>
              <UserPlus size={20} color={COLORS.onPrimary} />
            </View>
            <View style={styles.titleTexts}>
              <Text style={styles.heading}>Crear cuenta</Text>
              <Text style={styles.sub}>Para madre, padre o cuidador</Text>
            </View>
          </View>

          {/* Nombre */}
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Nombres y apellidos</Text>
            <View style={[styles.inputBox, errores.nombre && styles.inputBoxError]}>
              <User size={iconoSize} color={COLORS.textMuted} />
              <TextInput
                style={styles.input}
                placeholder="Ej: María Elena Quispe"
                placeholderTextColor={COLORS.textMuted}
                autoCapitalize="words"
                autoComplete="name"
                value={nombre}
                onChangeText={(t) => {
                  setNombre(t);
                  limpiarError("nombre");
                }}
                accessibilityLabel="Nombres y apellidos"
              />
            </View>
            {renderError(errores.nombre)}
          </View>

          {/* Documento */}
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Documento de identidad</Text>
            <View style={styles.chipRow}>
              {TIPOS_DOCUMENTO.map((tipo) => (
                renderChip({
                  key: tipo,
                  etiqueta: tipo,
                  accesible: `Tipo de documento: ${tipo}`,
                  activo: tipoDocumento === tipo,
                  onPress: () => elegirTipoDocumento(tipo),
                })
              ))}
            </View>
            <View style={[styles.inputBox, errores.documento && styles.inputBoxError]}>
              <IdCard size={iconoSize} color={COLORS.textMuted} />
              <TextInput
                style={styles.input}
                placeholder={esDni ? "Ej: 71234567" : "Número de documento"}
                placeholderTextColor={COLORS.textMuted}
                keyboardType={esDni ? "number-pad" : "default"}
                autoCapitalize="characters"
                autoCorrect={false}
                maxLength={esDni ? 8 : 12}
                value={documento}
                onChangeText={(t) => {
                  setDocumento(esDni ? soloDigitos(t) : t);
                  limpiarError("documento");
                }}
                accessibilityLabel={`Número de ${tipoDocumento}`}
              />
            </View>
            {renderError(errores.documento)}
          </View>

          {/* Teléfono */}
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Celular</Text>
            <View style={[styles.inputBox, errores.telefono && styles.inputBoxError]}>
              <Phone size={iconoSize} color={COLORS.textMuted} />
              <Text style={styles.prefijo}>+51</Text>
              <View style={styles.prefijoDivider} />
              <TextInput
                style={styles.input}
                placeholder="987 654 321"
                placeholderTextColor={COLORS.textMuted}
                keyboardType="phone-pad"
                autoComplete="tel"
                maxLength={9}
                value={telefono}
                onChangeText={(t) => {
                  setTelefono(soloDigitos(t));
                  limpiarError("telefono");
                }}
                accessibilityLabel="Número de celular, 9 dígitos"
              />
            </View>
            {renderError(errores.telefono)}
            <Text style={styles.help}>
              Lo usamos para que un promotor de salud o el asistente CuidaMás
              te avise de controles y vacunas.
            </Text>
            <TouchableOpacity
              style={styles.checkRow}
              onPress={() => setAceptaAvisos((v) => !v)}
              activeOpacity={0.8}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: aceptaAvisos }}
              accessibilityLabel="Acepto recibir avisos de CuidaMás por WhatsApp o SMS. Opcional."
            >
              {aceptaAvisos ? (
                <View style={styles.checkBoxOn}>
                  <Check size={16} color={COLORS.onPrimary} strokeWidth={3} />
                </View>
              ) : (
                <Square size={26} color={COLORS.textMuted} />
              )}
              <Text style={styles.checkText}>
                Acepto recibir avisos de CuidaMás por WhatsApp o SMS{" "}
                <Text style={styles.optional}>(opcional)</Text>
              </Text>
            </TouchableOpacity>
          </View>

          {/* Ubicación */}
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>¿Dónde vives? (Junín)</Text>
            <TouchableOpacity
              style={[styles.secondaryBtn, ubicando && styles.btnDisabled]}
              onPress={usarMiUbicacion}
              disabled={ubicando}
              activeOpacity={0.85}
              accessibilityRole="button"
              accessibilityLabel="Usar mi ubicación para completar provincia y distrito"
              accessibilityState={{ disabled: ubicando, busy: ubicando }}
            >
              {ubicando ? (
                <ActivityIndicator size="small" color={COLORS.primary} />
              ) : (
                <LocateFixed size={iconoSize} color={COLORS.primary} />
              )}
              <Text style={styles.secondaryBtnText}>
                {ubicando ? "Buscando tu ubicación…" : "Usar mi ubicación"}
              </Text>
            </TouchableOpacity>
            {avisoUbicacion ? (
              <View
                style={[
                  styles.aviso,
                  avisoUbicacion.tipo === "ok" ? styles.avisoOk : styles.avisoError,
                ]}
                accessibilityLiveRegion="polite"
              >
                <Info
                  size={16}
                  color={
                    avisoUbicacion.tipo === "ok" ? COLORS.emeraldDark : COLORS.danger
                  }
                />
                <Text
                  style={[
                    styles.avisoText,
                    avisoUbicacion.tipo === "ok"
                      ? styles.avisoTextOk
                      : styles.avisoTextError,
                  ]}
                >
                  {avisoUbicacion.texto}
                </Text>
              </View>
            ) : null}

            <Text style={styles.subLabel}>Provincia</Text>
            <View style={styles.chipRow}>
              {PROVINCIAS_JUNIN.map((prov) => (
                renderChip({
                  key: prov,
                  etiqueta: titulo(prov),
                  accesible: `Provincia ${titulo(prov)}`,
                  activo: provincia === prov,
                  onPress: () => elegirProvincia(prov),
                })
              ))}
            </View>
            {renderError(errores.provincia)}

            {provincia && distritos.length > 0 ? (
              <>
                <Text style={styles.subLabel}>Distrito</Text>
                <View style={styles.chipRow}>
                  {distritos.map((dist) => (
                    renderChip({
                      key: dist,
                      etiqueta: titulo(dist),
                      accesible: `Distrito ${titulo(dist)}`,
                      activo: distrito === dist,
                      onPress: () => elegirDistrito(dist),
                    })
                  ))}
                </View>
                {renderError(errores.distrito)}
              </>
            ) : null}
          </View>

          {/* Datos del bebé */}
          <View style={styles.seccionBebe}>
            <View style={styles.seccionBebeHeader}>
              <Baby size={20} color={COLORS.primary} />
              <Text style={styles.seccionBebeTitulo}>Datos de tu bebé</Text>
            </View>
            <Text style={styles.help}>
              Con esto armamos su carné y su plan de controles. El nombre no se
              envía al asistente de IA.
            </Text>

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Nombre de tu bebé</Text>
              <View style={[styles.inputBox, errores.bebeNombre && styles.inputBoxError]}>
                <Baby size={iconoSize} color={COLORS.textMuted} />
                <TextInput
                  style={styles.input}
                  placeholder="Ej: Luana"
                  placeholderTextColor={COLORS.textMuted}
                  autoCapitalize="words"
                  value={bebeNombre}
                  onChangeText={(t) => {
                    setBebeNombre(t);
                    limpiarError("bebeNombre");
                  }}
                  accessibilityLabel="Nombre de tu bebé"
                />
              </View>
              {renderError(errores.bebeNombre)}
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Es</Text>
              <View style={styles.chipRow}>
                {[
                  { id: "F", etiqueta: "Niña" },
                  { id: "M", etiqueta: "Niño" },
                ].map((o) =>
                  renderChip({
                    key: o.id,
                    etiqueta: o.etiqueta,
                    activo: bebeSexo === o.id,
                    onPress: () => {
                      setBebeSexo(o.id);
                      limpiarError("bebeSexo");
                    },
                    accesible: `Sexo del bebé: ${o.etiqueta}`,
                  })
                )}
              </View>
              {renderError(errores.bebeSexo)}
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Fecha de nacimiento</Text>
              <View style={[styles.inputBox, errores.bebeFecha && styles.inputBoxError]}>
                <Calendar size={iconoSize} color={COLORS.textMuted} />
                <TextInput
                  style={styles.input}
                  placeholder="DD/MM/AAAA"
                  placeholderTextColor={COLORS.textMuted}
                  keyboardType="number-pad"
                  maxLength={10}
                  value={bebeFecha}
                  onChangeText={(t) => {
                    setBebeFecha(formatearFechaEscrita(t));
                    limpiarError("bebeFecha");
                    limpiarError("bebeControles");
                  }}
                  accessibilityLabel="Fecha de nacimiento del bebé, día, mes y año"
                />
              </View>
              {renderError(errores.bebeFecha)}
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>¿Cuántos controles CRED mensuales ya tuvo?</Text>
              <View style={styles.stepper}>
                <TouchableOpacity
                  style={[styles.stepperBtn, bebeControles <= 0 && styles.stepperBtnOff]}
                  onPress={() => {
                    setBebeControles((n) => Math.max(0, n - 1));
                    limpiarError("bebeControles");
                  }}
                  disabled={bebeControles <= 0}
                  accessibilityRole="button"
                  accessibilityLabel="Un control menos"
                >
                  <Minus size={20} color={COLORS.primary} />
                </TouchableOpacity>
                <View style={styles.stepperValor} accessibilityLiveRegion="polite">
                  <Text style={styles.stepperNumero}>{bebeControles}</Text>
                  <Text style={styles.stepperDe}>de {CONTROLES_PRIMER_ANO}</Text>
                </View>
                <TouchableOpacity
                  style={[
                    styles.stepperBtn,
                    bebeControles >= CONTROLES_PRIMER_ANO && styles.stepperBtnOff,
                  ]}
                  onPress={() => {
                    setBebeControles((n) => Math.min(CONTROLES_PRIMER_ANO, n + 1));
                    limpiarError("bebeControles");
                  }}
                  disabled={bebeControles >= CONTROLES_PRIMER_ANO}
                  accessibilityRole="button"
                  accessibilityLabel="Un control más"
                >
                  <Plus size={20} color={COLORS.primary} />
                </TouchableOpacity>
              </View>
              <Text style={styles.help}>
                Si no estás segura o seguro, revisa su carné. Puedes dejarlo en 0.
              </Text>
              {renderError(errores.bebeControles)}
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Seguro de salud</Text>
              <View style={styles.chipRow}>
                {SEGUROS.map((o) =>
                  renderChip({
                    key: o.id,
                    etiqueta: o.etiqueta,
                    activo: bebeSeguro === o.id,
                    onPress: () => {
                      setBebeSeguro(o.id);
                      limpiarError("bebeSeguro");
                    },
                    accesible: `Seguro: ${o.etiqueta}`,
                  })
                )}
              </View>
              {renderError(errores.bebeSeguro)}
            </View>
          </View>

          {/* Contraseña */}
          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Contraseña</Text>
            <View style={[styles.inputBox, errores.contrasena && styles.inputBoxError]}>
              <Lock size={iconoSize} color={COLORS.textMuted} />
              <TextInput
                style={styles.input}
                placeholder="Mínimo 6 caracteres"
                placeholderTextColor={COLORS.textMuted}
                secureTextEntry={!verContrasena}
                autoCapitalize="none"
                autoComplete="new-password"
                value={contrasena}
                onChangeText={(t) => {
                  setContrasena(t);
                  limpiarError("contrasena");
                }}
                accessibilityLabel="Contraseña, mínimo 6 caracteres"
              />
              <TouchableOpacity
                onPress={() => setVerContrasena((v) => !v)}
                style={styles.eyeBtn}
                accessibilityRole="button"
                accessibilityLabel={
                  verContrasena ? "Ocultar contraseña" : "Mostrar contraseña"
                }
              >
                {verContrasena ? (
                  <EyeOff size={iconoSize} color={COLORS.textMuted} />
                ) : (
                  <Eye size={iconoSize} color={COLORS.textMuted} />
                )}
              </TouchableOpacity>
            </View>
            {renderError(errores.contrasena)}
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Confirmar contraseña</Text>
            <View style={[styles.inputBox, errores.confirmar && styles.inputBoxError]}>
              <Lock size={iconoSize} color={COLORS.textMuted} />
              <TextInput
                style={styles.input}
                placeholder="Repite tu contraseña"
                placeholderTextColor={COLORS.textMuted}
                secureTextEntry={!verConfirmar}
                autoCapitalize="none"
                autoComplete="new-password"
                value={confirmar}
                onChangeText={(t) => {
                  setConfirmar(t);
                  limpiarError("confirmar");
                }}
                accessibilityLabel="Confirmar contraseña"
              />
              <TouchableOpacity
                onPress={() => setVerConfirmar((v) => !v)}
                style={styles.eyeBtn}
                accessibilityRole="button"
                accessibilityLabel={
                  verConfirmar ? "Ocultar confirmación" : "Mostrar confirmación"
                }
              >
                {verConfirmar ? (
                  <EyeOff size={iconoSize} color={COLORS.textMuted} />
                ) : (
                  <Eye size={iconoSize} color={COLORS.textMuted} />
                )}
              </TouchableOpacity>
            </View>
            {renderError(errores.confirmar)}
          </View>

          {errorGeneral ? (
            <View style={[styles.aviso, styles.avisoError]} accessibilityLiveRegion="polite">
              <Info size={16} color={COLORS.danger} />
              <Text style={[styles.avisoText, styles.avisoTextError]}>
                {errorGeneral}
              </Text>
            </View>
          ) : null}

          <TouchableOpacity
            style={[styles.primaryBtn, guardando && styles.btnDisabled]}
            onPress={manejarRegistro}
            disabled={guardando}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityLabel="Crear cuenta"
            accessibilityState={{ disabled: guardando, busy: guardando }}
          >
            {guardando ? <ActivityIndicator size="small" color={COLORS.onPrimary} /> : null}
            <Text style={styles.primaryBtnText}>
              {guardando ? "Creando cuenta…" : "Crear cuenta"}
            </Text>
          </TouchableOpacity>

          <View style={styles.privacyRow}>
            <Lock size={14} color={COLORS.textMuted} />
            <Text style={styles.privacyText}>
              Tus datos se guardan solo en este dispositivo.
            </Text>
          </View>

          <TouchableOpacity
            style={styles.switchRow}
            onPress={onGoLogin}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel="Ya tengo cuenta. Iniciar sesión"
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

const makeStyles = ({ theme, COLORS, RADIUS, TYPE }) => {
  const chipMin = theme.touch.min >= 56 ? 44 : 36;
  return StyleSheet.create({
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
      gap: 16,
    },
    backRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      minHeight: chipMin,
      alignSelf: "flex-start",
    },
    backText: {
      ...TYPE.label,
      color: COLORS.primary,
    },
    titleRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
    },
    titleTexts: {
      flex: 1,
    },
    iconCircle: {
      width: 44,
      height: 44,
      borderRadius: RADIUS.md,
      backgroundColor: COLORS.primary,
      alignItems: "center",
      justifyContent: "center",
    },
    heading: {
      ...TYPE.title,
      color: COLORS.textPrimary,
    },
    sub: {
      ...TYPE.caption,
      color: COLORS.textMuted,
    },
    fieldGroup: {
      gap: 8,
    },
    label: {
      ...TYPE.label,
      color: COLORS.textPrimary,
    },
    subLabel: {
      ...TYPE.caption,
      fontWeight: "600",
      color: COLORS.textSecondary,
      marginTop: 4,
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
      minHeight: theme.touch.min,
    },
    inputBoxError: {
      borderColor: COLORS.danger,
      borderWidth: 1.5,
    },
    input: {
      flex: 1,
      fontSize: TYPE.body.fontSize,
      color: COLORS.textPrimary,
      paddingVertical: 8,
    },
    prefijo: {
      ...TYPE.bodyStrong,
      color: COLORS.textSecondary,
    },
    prefijoDivider: {
      width: 1,
      alignSelf: "stretch",
      marginVertical: 10,
      backgroundColor: COLORS.border,
    },
    eyeBtn: {
      minWidth: chipMin,
      minHeight: chipMin,
      alignItems: "center",
      justifyContent: "center",
    },
    fieldError: {
      ...TYPE.caption,
      fontWeight: "600",
      color: COLORS.danger,
    },
    help: {
      ...TYPE.caption,
      color: COLORS.textMuted,
    },
    checkRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
      minHeight: theme.touch.min,
    },
    checkBoxOn: {
      width: 26,
      height: 26,
      borderRadius: RADIUS.sm,
      backgroundColor: COLORS.primary,
      alignItems: "center",
      justifyContent: "center",
    },
    checkText: {
      flex: 1,
      ...TYPE.body,
      color: COLORS.textPrimary,
    },
    optional: {
      ...TYPE.caption,
      color: COLORS.textMuted,
    },
    seccionBebe: {
      gap: 14,
      paddingTop: 16,
      borderTopWidth: 1,
      borderTopColor: COLORS.border,
    },
    seccionBebeHeader: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
    },
    seccionBebeTitulo: {
      ...TYPE.subtitle,
      color: COLORS.textPrimary,
    },
    stepper: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
    },
    stepperBtn: {
      width: theme.touch.min,
      height: theme.touch.min,
      borderRadius: RADIUS.md,
      borderWidth: 1,
      borderColor: COLORS.border,
      backgroundColor: COLORS.primarySoft,
      alignItems: "center",
      justifyContent: "center",
    },
    stepperBtnOff: {
      opacity: 0.4,
    },
    stepperValor: {
      minWidth: 72,
      alignItems: "center",
    },
    stepperNumero: {
      ...TYPE.title,
      color: COLORS.textPrimary,
    },
    stepperDe: {
      ...TYPE.caption,
      color: COLORS.textMuted,
    },
    chipRow: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 8,
    },
    chip: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      minHeight: chipMin,
      paddingHorizontal: 12,
      borderRadius: RADIUS.full,
      backgroundColor: COLORS.surfaceMuted,
      borderWidth: 1,
      borderColor: COLORS.border,
    },
    chipActive: {
      backgroundColor: COLORS.primary,
      borderColor: COLORS.primary,
    },
    chipText: {
      ...TYPE.label,
      color: COLORS.textSecondary,
    },
    chipTextActive: {
      color: COLORS.onPrimary,
    },
    secondaryBtn: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
      minHeight: theme.touch.min,
      borderRadius: RADIUS.md,
      borderWidth: 1,
      borderColor: COLORS.primary,
      backgroundColor: COLORS.primarySoft,
      paddingHorizontal: 14,
    },
    secondaryBtnText: {
      ...TYPE.bodyStrong,
      color: COLORS.primary,
    },
    aviso: {
      flexDirection: "row",
      alignItems: "flex-start",
      gap: 8,
      padding: 10,
      borderRadius: RADIUS.md,
    },
    avisoOk: {
      backgroundColor: COLORS.emeraldSoft,
    },
    avisoError: {
      backgroundColor: COLORS.dangerSoft,
    },
    avisoText: {
      flex: 1,
      ...TYPE.caption,
    },
    avisoTextOk: {
      color: COLORS.emeraldDark,
    },
    avisoTextError: {
      color: COLORS.danger,
      fontWeight: "600",
    },
    primaryBtn: {
      flexDirection: "row",
      gap: 8,
      backgroundColor: COLORS.primary,
      minHeight: theme.touch.min,
      borderRadius: RADIUS.md,
      alignItems: "center",
      justifyContent: "center",
      marginTop: 4,
    },
    primaryBtnText: {
      ...TYPE.subtitle,
      color: COLORS.onPrimary,
    },
    btnDisabled: {
      opacity: 0.6,
    },
    privacyRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
    },
    privacyText: {
      ...TYPE.caption,
      color: COLORS.textMuted,
    },
    switchRow: {
      alignItems: "center",
      justifyContent: "center",
      minHeight: chipMin,
    },
    switchText: {
      ...TYPE.body,
      color: COLORS.textSecondary,
    },
    switchLink: {
      color: COLORS.primary,
      fontWeight: "700",
    },
  });
};
