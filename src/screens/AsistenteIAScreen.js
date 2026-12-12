import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import * as ImagePicker from "expo-image-picker";
import {
  AlertTriangle,
  Building2,
  Camera,
  CheckCircle2,
  Clock,
  RefreshCw,
  Send,
  Sparkles,
  X,
} from "lucide-react-native";
import StatusBadge from "../components/StatusBadge";
import { COLORS, RADIUS, SHADOW } from "../constants/theme";
import { analizarPerfilConIA, MODEL } from "../services/cuidamasAI";

const PROMPTS_RAPIDOS = [
  "Generar plan catch-up MINSA según su historial",
  "¿Qué vacunas le faltan y dónde vacunarse?",
  "Vivo en Satipo y mi bebé tiene 10 meses sin controles recientes",
];

function getRiesgoVariant(nivel) {
  if (nivel === "ALTO") return "danger";
  if (nivel === "BAJO") return "success";
  return "warning";
}

export default function AsistenteIAScreen({
  pacienteSeleccionado,
  onLimpiarPaciente,
}) {
  const [consulta, setConsulta] = useState("");
  const [imagen, setImagen] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [resultado, setResultado] = useState(null);

  useEffect(() => {
    if (pacienteSeleccionado) {
      setResultado(null);
      setError("");
    }
  }, [pacienteSeleccionado?.id]);

  async function adjuntarFotoCarne() {
    try {
      const permiso = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permiso.granted) {
        setError("Permiso denegado para acceder a la galería de fotos.");
        return;
      }

      const pick = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        quality: 0.4,
        base64: true,
      });

      if (!pick.canceled && pick.assets?.[0]) {
        const asset = pick.assets[0];
        setImagen({
          uri: asset.uri,
          base64: asset.base64 || null,
        });
        setError("");
      }
    } catch {
      setError("No se pudo abrir la galería en este dispositivo.");
    }
  }

  async function ejecutarAnalisis(textoOpcional) {
    const consultaFinal =
      typeof textoOpcional === "string" ? textoOpcional : consulta;

    if (!pacienteSeleccionado && !consultaFinal.trim() && !imagen?.base64) {
      setError(
        "Escribe una consulta, selecciona un paciente demo o adjunta la foto de un carné."
      );
      return;
    }

    setLoading(true);
    setError("");

    try {
      const resp = await analizarPerfilConIA({
        perfilPaciente: pacienteSeleccionado,
        consultaUsuario: consultaFinal.trim(),
        imagenBase64: imagen?.base64 || null,
      });
      setResultado(resp);
    } catch (err) {
      setError(
        err?.message || "Ocurrió un error al consultar el motor de IA."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      {/* Contexto del paciente o consulta libre */}
      <View style={[styles.card, SHADOW.card]}>
        <View style={styles.contextHeader}>
          <View style={styles.titleIconRow}>
            <Sparkles size={18} color={COLORS.primary} />
            <Text style={styles.cardTitle}>Motor Clínico-Preventivo IA</Text>
          </View>
          <StatusBadge label={MODEL} variant="info" />
        </View>

        {pacienteSeleccionado ? (
          <View style={styles.selectedPatientBox}>
            <View style={{ flex: 1 }}>
              <Text style={styles.selectedName}>
                Paciente activo: {pacienteSeleccionado.alias} (
                {pacienteSeleccionado.id})
              </Text>
              <Text style={styles.selectedMeta}>
                {pacienteSeleccionado.provincia} ·{" "}
                {pacienteSeleccionado.distrito} ·{" "}
                {pacienteSeleccionado.controles_completados}/11 controles CRED
              </Text>
            </View>
            <TouchableOpacity
              style={styles.clearBtn}
              onPress={onLimpiarPaciente}
              activeOpacity={0.8}
            >
              <X size={15} color={COLORS.textSecondary} />
              <Text style={styles.clearBtnText}>Consulta libre</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <Text style={styles.freeModeHint}>
            Modo consulta libre: escribe el caso del niño, su distrito/provincia
            o selecciona un paciente desde la pestaña Pacientes.
          </Text>
        )}

        {/* Prompts rápidos */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.promptsRow}
        >
          {PROMPTS_RAPIDOS.map((p) => (
            <TouchableOpacity
              key={p}
              style={styles.promptChip}
              onPress={() => {
                setConsulta(p);
                ejecutarAnalisis(p);
              }}
              activeOpacity={0.8}
            >
              <Text style={styles.promptChipText}>{p}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        <TextInput
          style={styles.input}
          placeholder="Ej: Mi bebé tiene 8 meses, vive en Chanchamayo y le faltan controles..."
          placeholderTextColor={COLORS.textMuted}
          multiline
          numberOfLines={3}
          value={consulta}
          onChangeText={setConsulta}
        />

        {imagen?.uri && (
          <View style={styles.previewBox}>
            <Image source={{ uri: imagen.uri }} style={styles.previewImg} />
            <View style={{ flex: 1 }}>
              <Text style={styles.previewTitle}>Carné / foto adjunta</Text>
              <Text style={styles.previewSub}>
                Se enviará a {MODEL} para lectura multimodal
              </Text>
            </View>
            <TouchableOpacity
              onPress={() => setImagen(null)}
              style={styles.removeImgBtn}
            >
              <X size={16} color={COLORS.danger} />
            </TouchableOpacity>
          </View>
        )}

        <View style={styles.actionsRow}>
          <TouchableOpacity
            style={styles.attachBtn}
            onPress={adjuntarFotoCarne}
            disabled={loading}
            activeOpacity={0.8}
          >
            <Camera size={17} color={COLORS.primary} />
            <Text style={styles.attachBtnText}>Foto carné</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.analyzeBtn, loading && styles.btnDisabled]}
            onPress={() => ejecutarAnalisis()}
            disabled={loading}
            activeOpacity={0.85}
          >
            <Send size={16} color="#FFFFFF" />
            <Text style={styles.analyzeBtnText}>
              {loading ? "Analizando..." : "Analizar con IA"}
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Estado de carga */}
      {loading && (
        <View style={[styles.stateCard, SHADOW.card]}>
          <ActivityIndicator size="large" color={COLORS.primary} />
          <Text style={styles.loadingTitle}>
            Evaluando esquema MINSA y Datos Abiertos...
          </Text>
          <Text style={styles.loadingSub}>
            Cruzando historial CRED, riesgo epidemiológico e IPRESS disponibles.
          </Text>
        </View>
      )}

      {/* Manejo de errores con Reintentar */}
      {!loading && error ? (
        <View style={[styles.errorCard, SHADOW.card]}>
          <View style={styles.errorHeader}>
            <AlertTriangle size={18} color={COLORS.danger} />
            <Text style={styles.errorTitle}>No se pudo completar el análisis</Text>
          </View>
          <Text style={styles.errorMsg}>{error}</Text>
          <TouchableOpacity
            style={styles.retryBtn}
            onPress={() => ejecutarAnalisis()}
            activeOpacity={0.85}
          >
            <RefreshCw size={15} color="#FFFFFF" />
            <Text style={styles.retryBtnText}>Reintentar</Text>
          </TouchableOpacity>
        </View>
      ) : null}

      {/* Resultado estructurado */}
      {!loading && resultado?.estructurado && (
        <View style={styles.resultContainer}>
          {/* Resumen y nivel de riesgo */}
          <View style={[styles.card, SHADOW.card]}>
            <View style={styles.resultHeader}>
              <Text style={styles.sectionTitle}>Evaluación preventiva</Text>
              <StatusBadge
                label={`Riesgo ${resultado.data.nivel_riesgo}`}
                variant={getRiesgoVariant(resultado.data.nivel_riesgo)}
              />
            </View>
            <Text style={styles.bodyText}>{resultado.data.resumen_estado}</Text>
            <Text style={styles.metaFooter}>
              Provincia evaluada: {resultado.provinciaDetectada}
            </Text>
          </View>

          {/* Alerta epidemiológica */}
          {resultado.data.alerta_epidemiologica?.mensaje ? (
            <View
              style={[
                styles.alertCard,
                resultado.data.alerta_epidemiologica.activa
                  ? styles.alertDanger
                  : styles.alertInfo,
                SHADOW.card,
              ]}
            >
              <View style={styles.alertTitleRow}>
                <AlertTriangle
                  size={18}
                  color={
                    resultado.data.alerta_epidemiologica.activa
                      ? COLORS.danger
                      : COLORS.info
                  }
                />
                <Text
                  style={[
                    styles.alertTitle,
                    {
                      color: resultado.data.alerta_epidemiologica.activa
                        ? COLORS.danger
                        : COLORS.info,
                    },
                  ]}
                >
                  {resultado.data.alerta_epidemiologica.titulo}
                </Text>
              </View>
              <Text style={styles.bodyText}>
                {resultado.data.alerta_epidemiologica.mensaje}
              </Text>
            </View>
          ) : null}

          {/* Controles y vacunas pendientes */}
          {resultado.data.controles_y_vacunas_pendientes.length > 0 && (
            <View style={[styles.card, SHADOW.card]}>
              <View style={styles.titleIconRow}>
                <Clock size={17} color={COLORS.warning} />
                <Text style={styles.sectionTitle}>
                  Controles y vacunas pendientes
                </Text>
              </View>
              {resultado.data.controles_y_vacunas_pendientes.map(
                (item, index) => (
                  <View key={index} style={styles.bulletRow}>
                    <View style={styles.bulletDotWarning} />
                    <Text style={styles.bulletText}>{item}</Text>
                  </View>
                )
              )}
            </View>
          )}

          {/* Plan catch-up MINSA */}
          {resultado.data.plan_catch_up.length > 0 && (
            <View style={[styles.card, SHADOW.card]}>
              <View style={styles.titleIconRow}>
                <CheckCircle2 size={17} color={COLORS.emerald} />
                <Text style={styles.sectionTitle}>
                  Plan de puesta al día (Catch-up MINSA)
                </Text>
              </View>
              {resultado.data.plan_catch_up.map((paso, index) => (
                <View key={index} style={styles.stepRow}>
                  <View style={styles.stepNumber}>
                    <Text style={styles.stepNumberText}>{index + 1}</Text>
                  </View>
                  <Text style={styles.bulletText}>{paso}</Text>
                </View>
              ))}
            </View>
          )}

          {/* Establecimientos recomendados */}
          {resultado.data.establecimientos_recomendados.length > 0 && (
            <View style={[styles.card, SHADOW.card]}>
              <View style={styles.titleIconRow}>
                <Building2 size={17} color={COLORS.primary} />
                <Text style={styles.sectionTitle}>
                  Establecimientos IPRESS recomendados
                </Text>
              </View>
              {resultado.data.establecimientos_recomendados.map(
                (est, index) => (
                  <View key={index} style={styles.ipressBox}>
                    <View style={styles.ipressHeader}>
                      <Text style={styles.ipressName}>{est.nombre}</Text>
                      {est.categoria ? (
                        <StatusBadge label={est.categoria} variant="info" />
                      ) : null}
                    </View>
                    {est.distrito ? (
                      <Text style={styles.ipressDistrict}>
                        Distrito: {est.distrito}
                      </Text>
                    ) : null}
                    {est.motivo ? (
                      <Text style={styles.ipressReason}>{est.motivo}</Text>
                    ) : null}
                  </View>
                )
              )}
            </View>
          )}

          {/* Recomendación final */}
          {resultado.data.recomendacion_final ? (
            <View style={[styles.finalTipBox, SHADOW.card]}>
              <Text style={styles.finalTipLabel}>Orientación al cuidador</Text>
              <Text style={styles.bodyText}>
                {resultado.data.recomendacion_final}
              </Text>
            </View>
          ) : null}
        </View>
      )}

      {/* Fallback a texto plano (ej. Gemma o respuesta no JSON) */}
      {!loading && resultado && !resultado.estructurado && (
        <View style={[styles.card, SHADOW.card]}>
          <View style={styles.resultHeader}>
            <Text style={styles.sectionTitle}>Respuesta de CuidaMás IA</Text>
            <StatusBadge
              label={resultado.provinciaDetectada}
              variant="info"
            />
          </View>
          <Text style={styles.bodyText}>{resultado.textoPlano}</Text>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  content: {
    padding: 16,
    paddingBottom: 32,
    gap: 14,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    padding: 15,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 10,
  },
  contextHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  titleIconRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    flexShrink: 1,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: "800",
    color: COLORS.textPrimary,
  },
  selectedPatientBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: COLORS.primarySoft,
    borderRadius: RADIUS.md,
    padding: 10,
    borderWidth: 1,
    borderColor: "#BFDBFE",
  },
  selectedName: {
    fontSize: 13,
    fontWeight: "800",
    color: COLORS.primaryDark,
  },
  selectedMeta: {
    fontSize: 11,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  clearBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: RADIUS.sm,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  clearBtnText: {
    fontSize: 11,
    fontWeight: "700",
    color: COLORS.textSecondary,
  },
  freeModeHint: {
    fontSize: 12,
    color: COLORS.textSecondary,
    lineHeight: 17,
  },
  promptsRow: {
    gap: 8,
    paddingVertical: 2,
  },
  promptChip: {
    backgroundColor: "#F1F5F9",
    borderRadius: RADIUS.full,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  promptChipText: {
    fontSize: 11,
    fontWeight: "700",
    color: COLORS.primary,
  },
  input: {
    backgroundColor: COLORS.background,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
    padding: 12,
    minHeight: 78,
    textAlignVertical: "top",
    fontSize: 13,
    color: COLORS.textPrimary,
  },
  previewBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: COLORS.emeraldSoft,
    padding: 8,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: "#A7F3D0",
  },
  previewImg: {
    width: 48,
    height: 48,
    borderRadius: RADIUS.sm,
  },
  previewTitle: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.emeraldDark,
  },
  previewSub: {
    fontSize: 11,
    color: COLORS.textSecondary,
  },
  removeImgBtn: {
    padding: 6,
  },
  actionsRow: {
    flexDirection: "row",
    gap: 10,
  },
  attachBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: COLORS.primarySoft,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: RADIUS.md,
  },
  attachBtnText: {
    color: COLORS.primary,
    fontSize: 13,
    fontWeight: "700",
  },
  analyzeBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: COLORS.primary,
    paddingVertical: 12,
    borderRadius: RADIUS.md,
  },
  btnDisabled: {
    opacity: 0.65,
  },
  analyzeBtnText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "700",
  },
  stateCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    padding: 24,
    alignItems: "center",
    gap: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  loadingTitle: {
    fontSize: 14,
    fontWeight: "800",
    color: COLORS.textPrimary,
    marginTop: 4,
    textAlign: "center",
  },
  loadingSub: {
    fontSize: 12,
    color: COLORS.textMuted,
    textAlign: "center",
  },
  errorCard: {
    backgroundColor: COLORS.dangerSoft,
    borderRadius: RADIUS.lg,
    padding: 15,
    borderWidth: 1,
    borderColor: "#FECACA",
    gap: 8,
  },
  errorHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  errorTitle: {
    fontSize: 14,
    fontWeight: "800",
    color: COLORS.danger,
  },
  errorMsg: {
    fontSize: 13,
    color: COLORS.textPrimary,
    lineHeight: 18,
  },
  retryBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: COLORS.danger,
    paddingVertical: 10,
    borderRadius: RADIUS.md,
    marginTop: 2,
  },
  retryBtnText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "700",
  },
  resultContainer: {
    gap: 12,
  },
  resultHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: "800",
    color: COLORS.textPrimary,
  },
  bodyText: {
    fontSize: 13,
    color: COLORS.textSecondary,
    lineHeight: 19,
  },
  metaFooter: {
    fontSize: 11,
    fontWeight: "700",
    color: COLORS.textMuted,
  },
  alertCard: {
    borderRadius: RADIUS.lg,
    padding: 15,
    borderWidth: 1,
    gap: 6,
  },
  alertDanger: {
    backgroundColor: COLORS.dangerSoft,
    borderColor: "#FECACA",
  },
  alertInfo: {
    backgroundColor: COLORS.infoSoft,
    borderColor: "#BAE6FD",
  },
  alertTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
  },
  alertTitle: {
    fontSize: 14,
    fontWeight: "800",
    flexShrink: 1,
  },
  bulletRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
  },
  bulletDotWarning: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: COLORS.warning,
    marginTop: 6,
  },
  bulletText: {
    flex: 1,
    fontSize: 13,
    color: COLORS.textSecondary,
    lineHeight: 19,
  },
  stepRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 9,
  },
  stepNumber: {
    width: 21,
    height: 21,
    borderRadius: 11,
    backgroundColor: COLORS.emerald,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 1,
  },
  stepNumberText: {
    color: "#FFFFFF",
    fontSize: 11,
    fontWeight: "800",
  },
  ipressBox: {
    backgroundColor: COLORS.background,
    borderRadius: RADIUS.md,
    padding: 11,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 4,
  },
  ipressHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  ipressName: {
    flex: 1,
    fontSize: 13,
    fontWeight: "800",
    color: COLORS.primaryDark,
  },
  ipressDistrict: {
    fontSize: 12,
    fontWeight: "600",
    color: COLORS.textMuted,
  },
  ipressReason: {
    fontSize: 12,
    color: COLORS.textSecondary,
    lineHeight: 17,
  },
  finalTipBox: {
    backgroundColor: COLORS.emeraldSoft,
    borderRadius: RADIUS.lg,
    padding: 15,
    borderWidth: 1,
    borderColor: "#A7F3D0",
    gap: 4,
  },
  finalTipLabel: {
    fontSize: 13,
    fontWeight: "800",
    color: COLORS.emeraldDark,
  },
});
