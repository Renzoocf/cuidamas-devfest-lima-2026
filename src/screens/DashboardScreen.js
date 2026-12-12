import React, { useEffect, useState } from "react";
import { perfilDesdeUsuario } from "../utils/perfilBebe";
import {
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from "react-native";
import {
  Activity,
  AlertTriangle,
  Baby,
  BellOff,
  Building2,
  ChevronRight,
  Clock,
  Database,
  MessageCircle,
  Percent,
  Sparkles,
  Users,
} from "lucide-react-native";
import datosAbiertos from "../data/cuidamas_datos_abiertos.json";
import StatusBadge from "../components/StatusBadge";
import { useThemeTokens } from "../constants/theme";
import { enmascararTelefono, listarUsuariosPublicos } from "../services/usuarios";
import { abrirWhatsApp, mensajeRecordatorio } from "../utils/avisos";
import { lugar, num, pct, titulo } from "../utils/formato";

// ---------------------------------------------------------------------------
// Cálculos sobre los datos (estáticos: se hacen una sola vez al cargar)
// ---------------------------------------------------------------------------
const RESUMEN = datosAbiertos.resumen_estadistico;
const ESTABLECIMIENTOS = datosAbiertos.establecimientos_salud || [];
const PACIENTES = datosAbiertos.pacientes_demo || [];
const FUENTE = datosAbiertos.fuente || {};

// Un menor de 1 año debe tener 11 controles CRED (uno por mes).
const CONTROLES_ESPERADOS = 11;
// Umbral para "sin control reciente", en meses.
const MESES_ALERTA = 3;
const ANCHO_DOS_COLUMNAS = 700;

const DESCRIPCION_CATEGORIA = {
  "I-1": "Puesto de salud",
  "I-2": "Puesto de salud con médico",
  "I-3": "Centro de salud",
  "I-4": "Centro de salud con internamiento",
  "II-1": "Hospital",
  "II-2": "Hospital de mayor complejidad",
};

const ROMANOS = { I: 1, II: 2, III: 3 };

/** "II-1" → 201: para ordenar I-1 … II-2 de forma natural. */
function ordenCategoria(cat = "") {
  const [nivel, sub] = String(cat).split("-");
  return (ROMANOS[nivel] || 9) * 100 + (Number(sub) || 0);
}

/** Cuenta elementos por una clave y devuelve [{ clave, n }] de mayor a menor. */
function contarPor(lista, obtenerClave) {
  const mapa = new Map();
  lista.forEach((item) => {
    const clave = obtenerClave(item);
    mapa.set(clave, (mapa.get(clave) || 0) + 1);
  });
  return [...mapa.entries()]
    .map(([clave, n]) => ({ clave, n }))
    .sort((a, b) => b.n - a.n);
}

/** Último mes de vida con control CRED registrado (0 si no tiene ninguno). */
function ultimoMesConControl(paciente) {
  return (paciente.historial_cred || []).reduce(
    (max, h) => (h.completado && h.mes > max ? h.mes : max),
    0
  );
}

/** Meses transcurridos desde su último control (según su edad actual). */
function mesesSinControl(paciente) {
  if ((paciente.controles_completados || 0) >= CONTROLES_ESPERADOS) return 0;
  return Math.max(
    0,
    (Number(paciente.edad_meses) || 0) - ultimoMesConControl(paciente)
  );
}

const TOP_PROVINCIAS = 5;
const PROVINCIAS = [...RESUMEN.por_provincia].sort(
  (a, b) => b.porcentaje_brecha - a.porcentaje_brecha
);
const MAX_BRECHA = Math.max(...PROVINCIAS.map((p) => p.porcentaje_brecha), 1);

const POR_CATEGORIA = contarPor(ESTABLECIMIENTOS, (e) => e.categoria || "—").sort(
  (a, b) => ordenCategoria(a.clave) - ordenCategoria(b.clave)
);
const MAX_CATEGORIA = Math.max(...POR_CATEGORIA.map((c) => c.n), 1);

const RANGOS_CONTROLES = [
  { id: "bajo", etiqueta: "0 a 3 controles", min: 0, max: 3, tono: "danger" },
  { id: "medio", etiqueta: "4 a 7 controles", min: 4, max: 7, tono: "warning" },
  { id: "alto", etiqueta: "8 a 11 controles", min: 8, max: 11, tono: "success" },
].map((r) => ({
  ...r,
  n: PACIENTES.filter(
    (p) => p.controles_completados >= r.min && p.controles_completados <= r.max
  ).length,
}));

const POR_SEGURO = contarPor(PACIENTES, (p) => p.seguro || "Sin dato");

const PACIENTES_COMPLETOS = PACIENTES.filter(
  (p) => (p.controles_completados || 0) >= CONTROLES_ESPERADOS
).length;
const PACIENTES_SIN_CONTROL = PACIENTES.filter(
  (p) => mesesSinControl(p) >= MESES_ALERTA
).length;
const PACIENTES_DENGUE = PACIENTES.filter((p) => p.zona_priorizada_dengue).length;

// Prioridad de visita: zona dengue primero; luego más controles pendientes;
// a igualdad, más meses sin control.
const PRIORIDAD = PACIENTES.filter((p) => (p.controles_pendientes || 0) > 0)
  .slice()
  .sort(
    (a, b) =>
      Number(Boolean(b.zona_priorizada_dengue)) -
        Number(Boolean(a.zona_priorizada_dengue)) ||
      (b.controles_pendientes || 0) - (a.controles_pendientes || 0) ||
      mesesSinControl(b) - mesesSinControl(a)
  )
  .slice(0, 5);

const DE_CADA_10 = Math.round(RESUMEN.porcentaje_brecha / 10);

function fechaCorta(ms) {
  if (!ms) return null;
  try {
    return new Date(ms).toLocaleDateString("es-PE", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// Pantalla
// ---------------------------------------------------------------------------
export default function DashboardScreen({ onNavigateTab }) {
  const { COLORS, SHADOW, styles } = useThemeTokens(makeStyles);
  const { width: anchoVentana } = useWindowDimensions();
  const [anchoContenido, setAnchoContenido] = useState(null);
  const ancho = (anchoContenido ?? anchoVentana) >= ANCHO_DOS_COLUMNAS;

  const [familias, setFamilias] = useState(null); // null = cargando
  const [errorAviso, setErrorAviso] = useState(null);
  const [verTodas, setVerTodas] = useState(false);

  useEffect(() => {
    let activo = true;
    listarUsuariosPublicos()
      .then((lista) => {
        if (!activo) return;
        const soloFamilias = lista
          .filter((u) => u.rol !== "admin")
          .sort((a, b) => (b.creado || 0) - (a.creado || 0));
        setFamilias(soloFamilias);
      })
      .catch(() => activo && setFamilias([]));
    return () => {
      activo = false;
    };
  }, []);

  const tonoColor = {
    danger: { fill: COLORS.danger, text: COLORS.danger },
    warning: { fill: COLORS.warningFill || COLORS.warning, text: COLORS.warning },
    success: { fill: COLORS.emerald, text: COLORS.emeraldDark },
    primary: { fill: COLORS.primary, text: COLORS.primary },
  };

  const avisar = (familia) => {
    setErrorAviso(null);
    abrirWhatsApp(
      familia.telefono,
      mensajeRecordatorio({
        nombre: familia.nombre,
        provincia: familia.provincia ? titulo(familia.provincia) : undefined,
      })
    ).catch(() =>
      setErrorAviso("No se pudo abrir WhatsApp en este dispositivo.")
    );
  };

  const acciones = [
    { tab: "pacientes", etiqueta: "Ver pacientes", Icono: Baby, principal: true },
    { tab: "ia", etiqueta: "Preguntar al asistente", Icono: Sparkles },
    { tab: "centros", etiqueta: "Ver centros", Icono: Building2 },
  ];

  const kpis = [
    {
      id: "registros",
      valor: num(RESUMEN.total_registros),
      etiqueta: "Registros analizados",
      Icono: Activity,
      color: COLORS.primary,
    },
    {
      id: "incompletos",
      valor: num(RESUMEN.total_incompletos),
      etiqueta: "Con CRED incompleto",
      Icono: AlertTriangle,
      color: COLORS.danger,
    },
    {
      id: "brecha",
      valor: pct(RESUMEN.porcentaje_brecha),
      etiqueta: "Brecha CRED",
      Icono: Percent,
      color: COLORS.danger,
    },
    {
      id: "dengue",
      valor: num(RESUMEN.zonas_priorizadas_dengue.length),
      etiqueta: "Provincias en zona dengue",
      Icono: AlertTriangle,
      color: COLORS.warning,
    },
    {
      id: "establecimientos",
      valor: num(ESTABLECIMIENTOS.length),
      etiqueta: "Establecimientos en el directorio",
      Icono: Building2,
      color: COLORS.emeraldDark,
    },
  ];

  const familiasPorProvincia = familias
    ? contarPor(familias, (f) => (f.provincia ? titulo(f.provincia) : "Sin provincia"))
    : [];
  const familiasConPermiso = familias
    ? familias.filter((f) => f.aceptaAvisos).length
    : 0;

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={Platform.OS === "web"}
      onLayout={(e) => setAnchoContenido(e.nativeEvent.layout.width)}
    >
      {/* Acciones rápidas */}
      <View style={styles.accionesRow}>
        {acciones.map(({ tab, etiqueta, Icono, principal }) => (
          <TouchableOpacity
            key={tab}
            style={[
              styles.accionBtn,
              ancho && styles.accionBtnAncho,
              principal ? styles.accionPrincipal : styles.accionSecundaria,
            ]}
            onPress={() => onNavigateTab(tab)}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityLabel={etiqueta}
          >
            <Icono size={24} color={principal ? COLORS.onPrimary : COLORS.primary} />
            <Text
              style={[
                styles.accionTexto,
                { color: principal ? COLORS.onPrimary : COLORS.primary },
              ]}
            >
              {etiqueta}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Titular */}
      <View style={[styles.heroCard, SHADOW.card]}>
        <StatusBadge
          label={`Datos Abiertos · DIRESA Junín ${FUENTE.periodo || "2024–2025"}`}
          variant="info"
        />
        <Text style={styles.heroTitle}>
          {DE_CADA_10} de cada 10 registros de menores de 1 año tienen controles
          CRED incompletos
        </Text>
        <Text style={styles.heroDesc}>
          {num(RESUMEN.total_incompletos)} de {num(RESUMEN.total_registros)}{" "}
          registros tienen menos de {CONTROLES_ESPERADOS} controles mensuales.
        </Text>
      </View>

      {/* Indicadores clave */}
      <View style={[styles.kpiGrid, ancho && styles.kpiGridAncho]}>
        {kpis.map(({ id, valor, etiqueta, Icono, color }) => (
          <View
            key={id}
            style={[styles.kpiCard, ancho && styles.kpiCardAncho, SHADOW.card]}
            accessible
            accessibilityLabel={`${etiqueta}: ${valor}`}
          >
            <Icono size={20} color={color} />
            <Text style={[styles.kpiNumber, { color }]}>{valor}</Text>
            <Text style={styles.kpiLabel}>{etiqueta}</Text>
          </View>
        ))}
      </View>

      {/* Brecha por provincia | Establecimientos por categoría */}
      <Columnas ancho={ancho}>
        <Seccion
          encabezado="Brecha por provincia"
          subtitulo={`Registros con menos de ${CONTROLES_ESPERADOS} controles CRED, de mayor a menor`}
        >
          {(verTodas ? PROVINCIAS : PROVINCIAS.slice(0, TOP_PROVINCIAS)).map((item) => {
            const tono = item.zona_priorizada_dengue ? "danger" : "primary";
            return (
              <Barra
                key={item.provincia}
                etiqueta={titulo(item.provincia)}
                valorTexto={pct(item.porcentaje_brecha)}
                proporcion={item.porcentaje_brecha / MAX_BRECHA}
                color={tonoColor[tono]}
                detalle={`${num(item.incompletos)} de ${num(item.total)} registros`}
                insignia={
                  item.zona_priorizada_dengue ? (
                    <StatusBadge
                      label="Dengue"
                      variant="danger"
                      icon={<AlertTriangle size={12} color={COLORS.danger} />}
                    />
                  ) : null
                }
                accesible={`${titulo(item.provincia)}: ${pct(
                  item.porcentaje_brecha
                )}, ${num(item.incompletos)} de ${num(item.total)} registros${
                  item.zona_priorizada_dengue ? ", zona priorizada por dengue" : ""
                }`}
              />
            );
          })}
          {PROVINCIAS.length > TOP_PROVINCIAS ? (
            <BotonTexto
              etiqueta={
                verTodas
                  ? "Ver solo las 5 con más brecha"
                  : `Ver las ${PROVINCIAS.length} provincias`
              }
              onPress={() => setVerTodas((v) => !v)}
            />
          ) : null}
        </Seccion>

        <Seccion
          encabezado="Establecimientos por categoría"
          subtitulo={`${num(ESTABLECIMIENTOS.length)} establecimientos (IPRESS) en el directorio`}
        >
          {POR_CATEGORIA.map(({ clave, n }) => (
            <Barra
              key={clave}
              etiqueta={clave}
              detalle={DESCRIPCION_CATEGORIA[clave] || "Otra categoría"}
              valorTexto={num(n)}
              valorSecundario={pct((n / ESTABLECIMIENTOS.length) * 100)}
              proporcion={n / MAX_CATEGORIA}
              color={tonoColor.primary}
              accesible={`Categoría ${clave}, ${
                DESCRIPCION_CATEGORIA[clave] || "otra categoría"
              }: ${num(n)} establecimientos`}
            />
          ))}
          <BotonTexto
            etiqueta="Ver centros"
            onPress={() => onNavigateTab("centros")}
          />
        </Seccion>
      </Columnas>

      {/* Pacientes en seguimiento | Prioridad de visita */}
      <Columnas ancho={ancho}>
        <Seccion
          encabezado="Pacientes en seguimiento"
          subtitulo={`${num(PACIENTES.length)} pacientes de demostración`}
        >
          <View style={styles.miniGrid}>
            <MiniDato
              valor={`${num(PACIENTES_COMPLETOS)} de ${num(PACIENTES.length)}`}
              etiqueta="Con CRED completo"
              color={COLORS.emeraldDark}
            />
            <MiniDato
              valor={num(PACIENTES_SIN_CONTROL)}
              etiqueta={`Sin control hace ${MESES_ALERTA} meses o más`}
              color={COLORS.danger}
            />
            <MiniDato
              valor={num(PACIENTES_DENGUE)}
              etiqueta="En zona dengue"
              color={COLORS.warning}
            />
          </View>

          <Text style={styles.subgrupo}>Controles completados</Text>
          {RANGOS_CONTROLES.map((r) => (
            <Barra
              key={r.id}
              etiqueta={r.etiqueta}
              valorTexto={num(r.n)}
              valorSecundario={pct(
                PACIENTES.length ? (r.n / PACIENTES.length) * 100 : 0
              )}
              proporcion={PACIENTES.length ? r.n / PACIENTES.length : 0}
              color={tonoColor[r.tono]}
              accesible={`${r.etiqueta}: ${num(r.n)} pacientes`}
            />
          ))}

          <Text style={styles.subgrupo}>Tipo de seguro</Text>
          {POR_SEGURO.length === 1 ? (
            <Text style={styles.filaMeta}>
              Todos tienen {titulo(POR_SEGURO[0].clave)} ({num(POR_SEGURO[0].n)} de{" "}
              {num(PACIENTES.length)}).
            </Text>
          ) : POR_SEGURO.map(({ clave, n }) => (
            <Barra
              key={clave}
              etiqueta={titulo(clave)}
              valorTexto={num(n)}
              valorSecundario={pct(
                PACIENTES.length ? (n / PACIENTES.length) * 100 : 0
              )}
              proporcion={PACIENTES.length ? n / PACIENTES.length : 0}
              color={tonoColor.primary}
              accesible={`${titulo(clave)}: ${num(n)} pacientes`}
            />
          ))}
        </Seccion>

        <Seccion
          encabezado="Prioridad de visita"
          subtitulo="Zona dengue primero; luego, más controles pendientes"
        >
          {PRIORIDAD.length === 0 ? (
            <Text style={styles.vacio}>No hay pacientes con controles pendientes.</Text>
          ) : (
            PRIORIDAD.map((p, i) => {
              const sinControl = mesesSinControl(p);
              return (
                <View
                  key={p.id}
                  style={[styles.filaLista, i > 0 && styles.filaSeparada]}
                >
                  <View style={styles.posicion}>
                    <Text style={styles.posicionTexto}>{i + 1}</Text>
                  </View>
                  <View style={styles.filaInfo}>
                    <View style={styles.filaTitulo}>
                      <Text style={styles.filaNombre} numberOfLines={1}>
                        {p.alias}
                      </Text>
                      {p.zona_priorizada_dengue && (
                        <StatusBadge
                          label="Dengue"
                          variant="danger"
                          icon={<AlertTriangle size={12} color={COLORS.danger} />}
                        />
                      )}
                    </View>
                    <Text style={styles.filaMeta} numberOfLines={1}>
                      {lugar(p.distrito, p.provincia)}
                    </Text>
                    <View style={styles.filaDatos}>
                      <Text style={styles.filaDatoAlerta}>
                        {num(p.controles_pendientes)} controles pendientes
                      </Text>
                      {sinControl > 0 && (
                        <View style={styles.filaDato}>
                          <Clock size={13} color={COLORS.textMuted} />
                          <Text style={styles.filaMeta}>
                            {num(sinControl)} {sinControl === 1 ? "mes" : "meses"} sin control
                          </Text>
                        </View>
                      )}
                    </View>
                  </View>
                  <TouchableOpacity
                    style={styles.verBtn}
                    onPress={() => onNavigateTab("pacientes")}
                    activeOpacity={0.85}
                    accessibilityRole="button"
                    accessibilityLabel={`Ver pacientes, ${p.alias}`}
                  >
                    <Text style={styles.verBtnTexto}>Ver</Text>
                    <ChevronRight size={18} color={COLORS.primary} />
                  </TouchableOpacity>
                </View>
              );
            })
          )}
        </Seccion>
      </Columnas>

      {/* Familias registradas en este dispositivo */}
      <Seccion
        encabezado="Familias registradas"
        subtitulo="Cuentas creadas en este dispositivo"
      >
        {familias === null ? (
          <Text style={styles.vacio}>Cargando…</Text>
        ) : familias.length === 0 ? (
          <View style={styles.vacioCaja}>
            <Users size={24} color={COLORS.textMuted} />
            <Text style={styles.vacio}>
              Aún no hay familias registradas en este dispositivo
            </Text>
            <Text style={styles.nota}>
              Cuando una familia cree su cuenta, aparecerá aquí.
            </Text>
          </View>
        ) : (
          <>
            <View style={styles.miniGrid}>
              <MiniDato
                valor={num(familias.length)}
                etiqueta="Familias registradas"
                color={COLORS.primary}
              />
              <MiniDato
                valor={num(familiasConPermiso)}
                etiqueta="Aceptan avisos"
                color={COLORS.emeraldDark}
              />
            </View>

            <View style={styles.chipsRow}>
              {familiasPorProvincia.map(({ clave, n }) => (
                <StatusBadge key={clave} label={`${clave}: ${num(n)}`} variant="info" />
              ))}
            </View>

            <View style={ancho && styles.listaAncha}>
              {familias.map((f, i) => {
                const registrada = fechaCorta(f.creado);
                const bebe = perfilDesdeUsuario(f);
                return (
                  <View
                    key={f.id || f.documento || i}
                    style={[
                      styles.familiaFila,
                      ancho && styles.familiaFilaAncha,
                    ]}
                  >
                    <View style={styles.filaInfo}>
                      <Text style={styles.filaNombre}>{f.nombre}</Text>
                      <Text style={styles.filaMeta}>
                        {lugar(f.distrito, f.provincia) || "Sin ubicación"}
                      </Text>
                      {bebe ? (
                        <Text style={styles.filaMeta}>
                          Bebé de {bebe.edad_meses}{" "}
                          {bebe.edad_meses === 1 ? "mes" : "meses"} · CRED{" "}
                          {bebe.controles_completados} de 11
                          {bebe.controles_pendientes > 0
                            ? ` · ${bebe.controles_pendientes} pendientes`
                            : " · completo"}
                        </Text>
                      ) : null}
                      <Text style={styles.filaMeta}>
                        Teléfono: {enmascararTelefono(f.telefono)}
                        {registrada ? ` · Registro: ${registrada}` : ""}
                      </Text>
                    </View>
                    {f.aceptaAvisos ? (
                      <TouchableOpacity
                        style={styles.whatsBtn}
                        onPress={() => avisar(f)}
                        activeOpacity={0.85}
                        accessibilityRole="button"
                        accessibilityLabel={`Avisar por WhatsApp a ${f.nombre}`}
                      >
                        <MessageCircle size={18} color={COLORS.onPrimary} />
                        <Text style={styles.whatsBtnTexto}>Avisar por WhatsApp</Text>
                      </TouchableOpacity>
                    ) : (
                      <View style={styles.sinPermiso}>
                        <BellOff size={16} color={COLORS.textMuted} />
                        <Text style={styles.sinPermisoTexto}>
                          Sin permiso para avisos
                        </Text>
                      </View>
                    )}
                  </View>
                );
              })}
            </View>
            {errorAviso && <Text style={styles.error}>{errorAviso}</Text>}
            <Text style={styles.nota}>
              El aviso se abre en WhatsApp para que tú lo revises y envíes.
            </Text>
          </>
        )}
      </Seccion>

      {/* Fuente */}
      <View style={styles.fuente}>
        <Database size={16} color={COLORS.textMuted} />
        <Text style={styles.fuenteTexto}>
          Fuente: {FUENTE.entidad || "DIRESA Junín - Datos Abiertos Perú"},{" "}
          {FUENTE.periodo || "2024-2025"}.{" "}
          {FUENTE.descripcion ? `${FUENTE.descripcion}. ` : ""}
          Los pacientes de seguimiento son de demostración.
        </Text>
      </View>
    </ScrollView>
  );
}

// ---------------------------------------------------------------------------
// Piezas de la pantalla
// ---------------------------------------------------------------------------
function Columnas({ ancho, children }) {
  const { styles } = useThemeTokens(makeStyles);
  if (!ancho) return children;
  return (
    <View style={styles.columnas}>
      {React.Children.map(children, (hijo) => (
        <View style={styles.columna}>{hijo}</View>
      ))}
    </View>
  );
}

function Seccion({ encabezado, subtitulo, children }) {
  const { SHADOW, styles } = useThemeTokens(makeStyles);
  return (
    <View style={[styles.sectionCard, SHADOW.card]}>
      <View>
        <Text style={styles.sectionTitle} accessibilityRole="header">
          {encabezado}
        </Text>
        {subtitulo ? <Text style={styles.sectionSubtitle}>{subtitulo}</Text> : null}
      </View>
      {children}
    </View>
  );
}

function Barra({
  etiqueta,
  detalle,
  valorTexto,
  valorSecundario,
  proporcion,
  color,
  insignia,
  accesible,
}) {
  const { styles } = useThemeTokens(makeStyles);
  const ancho = `${Math.max(0, Math.min(1, proporcion || 0)) * 100}%`;
  return (
    <View style={styles.barItem} accessible accessibilityLabel={accesible}>
      <View style={styles.barHeader}>
        <View style={styles.barLabelRow}>
          <Text style={styles.barName}>{etiqueta}</Text>
          {insignia}
        </View>
        <Text style={[styles.barValue, { color: color.text }]}>
          {valorTexto}
          {valorSecundario ? (
            <Text style={styles.barValueSec}>{`  ${valorSecundario}`}</Text>
          ) : null}
        </Text>
      </View>
      <View style={styles.barTrack}>
        <View style={[styles.barFill, { width: ancho, backgroundColor: color.fill }]} />
      </View>
      {detalle ? <Text style={styles.barDetail}>{detalle}</Text> : null}
    </View>
  );
}

function MiniDato({ valor, etiqueta, color }) {
  const { styles } = useThemeTokens(makeStyles);
  return (
    <View style={styles.miniDato} accessible accessibilityLabel={`${etiqueta}: ${valor}`}>
      <Text style={[styles.miniValor, { color }]}>{valor}</Text>
      <Text style={styles.miniEtiqueta}>{etiqueta}</Text>
    </View>
  );
}

function BotonTexto({ etiqueta, onPress }) {
  const { COLORS, styles } = useThemeTokens(makeStyles);
  return (
    <TouchableOpacity
      style={styles.botonTexto}
      onPress={onPress}
      activeOpacity={0.85}
      accessibilityRole="button"
    >
      <Text style={styles.botonTextoLabel}>{etiqueta}</Text>
      <ChevronRight size={18} color={COLORS.primary} />
    </TouchableOpacity>
  );
}

// ---------------------------------------------------------------------------
// Estilos
// ---------------------------------------------------------------------------
const makeStyles = ({ theme, COLORS, RADIUS, TYPE }) => {
  const toqueSecundario = theme.touch.min >= 56 ? 44 : 36;
  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: COLORS.background,
    },
    content: {
      padding: 16,
      paddingBottom: 28,
      gap: 16,
    },

    // Acciones rápidas
    accionesRow: {
      flexDirection: "row",
      gap: 12,
    },
    accionBtn: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      gap: 6,
      minHeight: theme.touch.min + 28,
      paddingHorizontal: 8,
      paddingVertical: 12,
      borderRadius: RADIUS.md,
      borderWidth: 1,
    },
    accionBtnAncho: {
      flexDirection: "row",
      gap: 10,
      minHeight: theme.touch.min,
      paddingHorizontal: 16,
    },
    accionPrincipal: {
      backgroundColor: COLORS.primary,
      borderColor: COLORS.primary,
    },
    accionSecundaria: {
      backgroundColor: COLORS.surface,
      borderColor: COLORS.border,
    },
    accionTexto: {
      ...TYPE.label,
      fontWeight: "700",
      textAlign: "center",
    },

    // Titular
    heroCard: {
      backgroundColor: COLORS.surface,
      borderRadius: RADIUS.lg,
      padding: 16,
      borderWidth: 1,
      borderColor: COLORS.border,
      gap: 8,
    },
    heroTitle: {
      ...TYPE.title,
      color: COLORS.textPrimary,
      marginTop: 4,
    },
    heroDesc: {
      ...TYPE.body,
      color: COLORS.textSecondary,
    },

    // Indicadores
    kpiGrid: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 12,
    },
    kpiGridAncho: {
      flexWrap: "nowrap",
    },
    kpiCard: {
      flexGrow: 1,
      flexBasis: "40%",
      backgroundColor: COLORS.surface,
      borderRadius: RADIUS.md,
      padding: 12,
      borderWidth: 1,
      borderColor: COLORS.border,
      gap: 4,
    },
    kpiCardAncho: {
      flexBasis: 0,
    },
    kpiNumber: {
      ...TYPE.title,
      fontWeight: "800",
      marginTop: 4,
    },
    kpiLabel: {
      ...TYPE.caption,
      color: COLORS.textSecondary,
    },

    // Columnas (pantallas anchas)
    columnas: {
      flexDirection: "row",
      gap: 16,
      alignItems: "stretch",
    },
    columna: {
      flex: 1,
      minWidth: 0,
    },

    // Secciones
    sectionCard: {
      flexGrow: 1,
      backgroundColor: COLORS.surface,
      borderRadius: RADIUS.lg,
      padding: 16,
      borderWidth: 1,
      borderColor: COLORS.border,
      gap: 14,
    },
    sectionTitle: {
      ...TYPE.subtitle,
      color: COLORS.textPrimary,
    },
    sectionSubtitle: {
      ...TYPE.caption,
      color: COLORS.textSecondary,
      marginTop: 2,
    },
    subgrupo: {
      ...TYPE.label,
      color: COLORS.textPrimary,
      marginTop: 4,
    },
    nota: {
      ...TYPE.caption,
      color: COLORS.textMuted,
    },

    // Barras
    barItem: {
      gap: 6,
    },
    barHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      gap: 8,
    },
    barLabelRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      flexShrink: 1,
      flexWrap: "wrap",
    },
    barName: {
      ...TYPE.bodyStrong,
      color: COLORS.textPrimary,
    },
    barValue: {
      ...TYPE.subtitle,
      fontWeight: "800",
    },
    barValueSec: {
      ...TYPE.caption,
      color: COLORS.textMuted,
    },
    barTrack: {
      height: 10,
      backgroundColor: COLORS.surfaceMuted,
      borderRadius: RADIUS.full,
      overflow: "hidden",
    },
    barFill: {
      height: "100%",
      borderRadius: RADIUS.full,
    },
    barDetail: {
      ...TYPE.caption,
      color: COLORS.textMuted,
    },

    // Datos chicos
    miniGrid: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 8,
    },
    miniDato: {
      flexGrow: 1,
      flexBasis: "28%",
      backgroundColor: COLORS.background,
      borderRadius: RADIUS.md,
      padding: 10,
      gap: 2,
    },
    miniValor: {
      ...TYPE.subtitle,
      fontWeight: "800",
    },
    miniEtiqueta: {
      ...TYPE.caption,
      color: COLORS.textSecondary,
    },

    // Listas (prioridad y familias)
    filaLista: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
    },
    filaSeparada: {
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: COLORS.border,
      paddingTop: 12,
    },
    posicion: {
      width: 32,
      height: 32,
      borderRadius: RADIUS.full,
      backgroundColor: COLORS.primarySoft,
      alignItems: "center",
      justifyContent: "center",
    },
    posicionTexto: {
      ...TYPE.label,
      fontWeight: "700",
      color: COLORS.primary,
    },
    filaInfo: {
      flex: 1,
      gap: 2,
      minWidth: 0,
    },
    filaNombre: {
      ...TYPE.bodyStrong,
      color: COLORS.textPrimary,
    },
    filaMeta: {
      ...TYPE.caption,
      color: COLORS.textSecondary,
    },
    filaTitulo: {
      flexDirection: "row",
      alignItems: "center",
      flexWrap: "wrap",
      gap: 8,
    },
    filaDatos: {
      flexDirection: "row",
      flexWrap: "wrap",
      alignItems: "center",
      columnGap: 12,
      rowGap: 2,
      marginTop: 2,
    },
    filaDato: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
    },
    filaDatoAlerta: {
      ...TYPE.label,
      fontWeight: "700",
      color: COLORS.warning,
    },
    filaChips: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 6,
      marginTop: 4,
    },
    verBtn: {
      flexDirection: "row",
      alignItems: "center",
      gap: 2,
      minHeight: toqueSecundario,
      paddingHorizontal: 12,
      borderRadius: RADIUS.md,
      backgroundColor: COLORS.primarySoft,
    },
    verBtnTexto: {
      ...TYPE.label,
      fontWeight: "700",
      color: COLORS.primary,
    },
    botonTexto: {
      flexDirection: "row",
      alignItems: "center",
      alignSelf: "flex-start",
      gap: 4,
      minHeight: toqueSecundario,
      paddingHorizontal: 12,
      borderRadius: RADIUS.md,
      backgroundColor: COLORS.primarySoft,
    },
    botonTextoLabel: {
      ...TYPE.label,
      fontWeight: "700",
      color: COLORS.primary,
    },

    // Familias
    chipsRow: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 6,
    },
    listaAncha: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 12,
    },
    familiaFila: {
      flexDirection: "row",
      flexWrap: "wrap",
      alignItems: "center",
      gap: 12,
      padding: 12,
      borderRadius: RADIUS.md,
      borderWidth: 1,
      borderColor: COLORS.border,
      marginBottom: 8,
    },
    familiaFilaAncha: {
      flexBasis: "45%",
      flexGrow: 1,
      marginBottom: 0,
    },
    whatsBtn: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      minHeight: toqueSecundario,
      paddingHorizontal: 12,
      borderRadius: RADIUS.md,
      backgroundColor: COLORS.emeraldDark,
    },
    whatsBtnTexto: {
      ...TYPE.label,
      fontWeight: "700",
      color: COLORS.onPrimary,
    },
    sinPermiso: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
    },
    sinPermisoTexto: {
      ...TYPE.caption,
      color: COLORS.textMuted,
    },
    vacioCaja: {
      alignItems: "center",
      gap: 6,
      paddingVertical: 12,
    },
    vacio: {
      ...TYPE.body,
      color: COLORS.textSecondary,
      textAlign: "center",
    },
    error: {
      ...TYPE.caption,
      color: COLORS.danger,
    },

    // Fuente
    fuente: {
      flexDirection: "row",
      alignItems: "flex-start",
      gap: 8,
      paddingHorizontal: 4,
    },
    fuenteTexto: {
      ...TYPE.caption,
      color: COLORS.textMuted,
      flex: 1,
    },
  });
};
