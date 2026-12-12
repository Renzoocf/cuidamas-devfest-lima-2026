import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Platform,
  ScrollView,
  SectionList,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import {
  AlertTriangle,
  BedDouble,
  Building2,
  Check,
  FlaskConical,
  Hospital,
  HousePlus,
  MapPin,
  Navigation,
  Search,
  Stethoscope,
  Syringe,
  X,
} from "lucide-react-native";
import datosAbiertos from "../data/cuidamas_datos_abiertos.json";
import MapaCentrosJunin, {
  abrirGoogleMaps,
} from "../components/MapaCentrosJunin";
import { useThemeTokens } from "../constants/theme";
import {
  SERVICIOS,
  TIPOS,
  describirCategoria,
  ofreceServicio,
  rangoCategoria,
  serviciosDe,
  tipoDe,
  titulo,
} from "../constants/ipress";

const CENTROS = datosAbiertos.establecimientos_salud;

const ICONO_SERVICIO = {
  vacunas: Syringe,
  medico: Stethoscope,
  laboratorio: FlaskConical,
  parto: BedDouble,
  pediatria: Hospital,
};

const ICONO_TIPO = {
  hospital: Hospital,
  centro: Building2,
  puesto: HousePlus,
};

// Cuenta por clave, para mostrar cuántos resultados da cada chip antes de tocarlo.
function contarPor(lista, clave) {
  const m = new Map();
  lista.forEach((c) => m.set(clave(c), (m.get(clave(c)) || 0) + 1));
  return m;
}

// El dataset marca a algunos hospitales con "NO PERTENECE A NINGUNA MICRORED".
function tieneMicrored(est) {
  return Boolean(est.microred) && !/NO PERTENECE/i.test(est.microred);
}

function coincideBusqueda(est, query) {
  if (!query) return true;
  return [est.nombre, est.distrito, est.provincia, est.microred, est.renipress]
    .filter(Boolean)
    .some((v) => v.toUpperCase().includes(query));
}

// ---------------------------------------------------------------------------
// Chip reutilizable (filtros)
// ---------------------------------------------------------------------------
function Chip({ label, count, activo, onPress, Icon, tono = "primary" }) {
  const { COLORS, styles } = useThemeTokens(makeStyles);
  const colorActivo = tono === "danger" ? COLORS.danger : COLORS.primary;
  const deshabilitado = count === 0 && !activo;
  return (
    <TouchableOpacity
      style={[
        styles.chip,
        tono === "danger" && !activo && styles.chipDanger,
        activo && { backgroundColor: colorActivo, borderColor: colorActivo },
        deshabilitado && styles.chipVacio,
      ]}
      onPress={onPress}
      activeOpacity={0.8}
      accessibilityRole="button"
      accessibilityState={{ selected: activo }}
    >
      {Icon && (
        <Icon
          size={14}
          color={
            activo
              ? COLORS.onPrimary
              : tono === "danger"
              ? COLORS.danger
              : COLORS.textSecondary
          }
        />
      )}
      <Text
        style={[
          styles.chipText,
          tono === "danger" && !activo && { color: COLORS.danger },
          activo && styles.chipTextActive,
        ]}
      >
        {label}
      </Text>
      {count !== undefined && (
        <Text style={[styles.chipCount, activo && styles.chipCountActive]}>
          {count}
        </Text>
      )}
    </TouchableOpacity>
  );
}

// ---------------------------------------------------------------------------
// Tarjeta de establecimiento
// ---------------------------------------------------------------------------
const CentroCard = React.memo(function CentroCard({
  item,
  esActivo,
  servicioSel,
  onSeleccionar,
}) {
  const { COLORS, SHADOW, styles } = useThemeTokens(makeStyles);
  const tipo = tipoDe(item.categoria);
  const IconTipo = ICONO_TIPO[tipo.id];
  const servicios = serviciosDe(item.categoria);

  return (
    <TouchableOpacity
      style={[styles.card, esActivo && styles.cardActive, SHADOW.card]}
      onPress={() => onSeleccionar(item)}
      activeOpacity={0.85}
      accessibilityLabel={`${titulo(item.nombre)}, ${describirCategoria(
        item.categoria
      )}, ${titulo(item.distrito)}`}
    >
      <View style={styles.cardHeader}>
        <View style={styles.iconBox}>
          <IconTipo size={20} color={COLORS.primary} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.name}>{titulo(item.nombre)}</Text>
          <Text style={styles.tipoText}>
            {describirCategoria(item.categoria)} · {item.categoria}
          </Text>
        </View>
        {item.zona_priorizada_dengue && (
          <View style={styles.dengueTag}>
            <AlertTriangle size={11} color={COLORS.danger} />
            <Text style={styles.dengueTagText}>Dengue</Text>
          </View>
        )}
      </View>

      <View style={styles.locationRow}>
        <MapPin size={13} color={COLORS.textMuted} />
        <Text style={styles.locationText} numberOfLines={1}>
          {titulo(item.distrito)}, {titulo(item.provincia)}
          {tieneMicrored(item) ? ` · Microred ${titulo(item.microred)}` : ""}
        </Text>
      </View>

      <View style={styles.serviciosRow}>
        {servicios.map((s) => {
          const Icon = ICONO_SERVICIO[s.id];
          const resaltado = servicioSel === s.id;
          return (
            <View
              key={s.id}
              style={[styles.servicio, resaltado && styles.servicioOn]}
            >
              <Icon
                size={12}
                color={resaltado ? COLORS.emeraldDark : COLORS.textSecondary}
              />
              <Text
                style={[styles.servicioText, resaltado && styles.servicioTextOn]}
              >
                {s.corto}
              </Text>
            </View>
          );
        })}
      </View>

      <View style={styles.footerRow}>
        <Text style={styles.renipressText}>RENIPRESS {item.renipress}</Text>
        <TouchableOpacity
          style={styles.dirBtn}
          onPress={() => abrirGoogleMaps(item)}
          activeOpacity={0.8}
          accessibilityRole="link"
        >
          <Navigation size={13} color={COLORS.onPrimary} />
          <Text style={styles.dirBtnText}>Cómo llegar</Text>
        </TouchableOpacity>
      </View>
    </TouchableOpacity>
  );
});

// ---------------------------------------------------------------------------
// Pantalla
// ---------------------------------------------------------------------------
export default function CentrosScreen() {
  const { COLORS, styles } = useThemeTokens(makeStyles);
  const [busqueda, setBusqueda] = useState("");
  const [query, setQuery] = useState("");
  const [servicioSel, setServicioSel] = useState(null);
  const [provinciaSel, setProvinciaSel] = useState(null);
  const [distritoSel, setDistritoSel] = useState(null);
  const [soloDengue, setSoloDengue] = useState(false);
  const [centroSeleccionado, setCentroSeleccionado] = useState(null);

  useEffect(() => {
    const timer = setTimeout(() => setQuery(busqueda.trim().toUpperCase()), 220);
    return () => clearTimeout(timer);
  }, [busqueda]);

  // Cada grupo de chips cuenta con los DEMÁS filtros aplicados, así el número
  // del chip es exactamente lo que verás al tocarlo.
  const pasa = useCallback(
    (est, { ignorar } = {}) =>
      coincideBusqueda(est, query) &&
      (ignorar === "servicio" || !servicioSel || ofreceServicio(est.categoria, servicioSel)) &&
      (ignorar === "zona" || !provinciaSel || est.provincia === provinciaSel) &&
      (ignorar === "zona" || ignorar === "distrito" || !distritoSel || est.distrito === distritoSel) &&
      (ignorar === "dengue" || !soloDengue || est.zona_priorizada_dengue),
    [query, servicioSel, provinciaSel, distritoSel, soloDengue]
  );

  const filtrados = useMemo(() => CENTROS.filter((e) => pasa(e)), [pasa]);

  const conteoServicios = useMemo(() => {
    const base = CENTROS.filter((e) => pasa(e, { ignorar: "servicio" }));
    return Object.fromEntries(
      SERVICIOS.map((s) => [s.id, base.filter((e) => ofreceServicio(e.categoria, s.id)).length])
    );
  }, [pasa]);

  const provincias = useMemo(() => {
    const m = contarPor(CENTROS.filter((e) => pasa(e, { ignorar: "zona" })), (e) => e.provincia);
    const todas = contarPor(CENTROS, (e) => e.provincia);
    return [...todas.keys()]
      .map((p) => ({ id: p, count: m.get(p) || 0 }))
      .sort((a, b) => b.count - a.count || a.id.localeCompare(b.id));
  }, [pasa]);

  const distritos = useMemo(() => {
    if (!provinciaSel) return [];
    const m = contarPor(
      CENTROS.filter((e) => e.provincia === provinciaSel && pasa(e, { ignorar: "distrito" })),
      (e) => e.distrito
    );
    return [...m.entries()]
      .map(([id, count]) => ({ id, count }))
      .sort((a, b) => b.count - a.count || a.id.localeCompare(b.id));
  }, [pasa, provinciaSel]);

  const conteoDengue = useMemo(
    () => CENTROS.filter((e) => pasa(e, { ignorar: "dengue" }) && e.zona_priorizada_dengue).length,
    [pasa]
  );

  const secciones = useMemo(
    () =>
      TIPOS.map((t) => ({
        ...t,
        data: filtrados
          .filter((e) => t.categorias.includes(e.categoria))
          .sort(
            (a, b) =>
              rangoCategoria(b.categoria) - rangoCategoria(a.categoria) ||
              a.nombre.localeCompare(b.nombre)
          ),
      })).filter((s) => s.data.length > 0),
    [filtrados]
  );

  const hayFiltros = Boolean(busqueda || servicioSel || provinciaSel || soloDengue);

  function limpiarFiltros() {
    setBusqueda("");
    setServicioSel(null);
    setProvinciaSel(null);
    setDistritoSel(null);
    setSoloDengue(false);
    setCentroSeleccionado(null);
  }

  function elegirProvincia(p) {
    setProvinciaSel((actual) => (actual === p ? null : p));
    setDistritoSel(null);
    setCentroSeleccionado(null);
  }

  const resumen = [
    servicioSel && SERVICIOS.find((s) => s.id === servicioSel).label,
    distritoSel ? titulo(distritoSel) : provinciaSel && titulo(provinciaSel),
    soloDengue && "zona Dengue",
  ]
    .filter(Boolean)
    .join(" · ");

  const renderItem = useCallback(
    ({ item }) => (
      <CentroCard
        item={item}
        esActivo={centroSeleccionado?.renipress === item.renipress}
        servicioSel={servicioSel}
        onSeleccionar={setCentroSeleccionado}
      />
    ),
    [centroSeleccionado?.renipress, servicioSel]
  );

  const renderSectionHeader = useCallback(
    ({ section }) => {
      const Icon = ICONO_TIPO[section.id];
      return (
        <View style={styles.sectionHeader}>
          <Icon size={16} color={COLORS.textSecondary} />
          <View style={{ flex: 1 }}>
            <Text style={styles.sectionTitle}>
              {section.titulo} <Text style={styles.sectionCount}>{section.data.length}</Text>
            </Text>
            <Text style={styles.sectionDetail}>{section.detalle}</Text>
          </View>
        </View>
      );
    },
    [styles, COLORS]
  );

  const filtros = (
    <View style={styles.filtrosBox}>
      <Text style={styles.grupoLabel}>¿Qué necesitas?</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsRow}>
        {SERVICIOS.map((s) => (
          <Chip
            key={s.id}
            label={s.label}
            Icon={ICONO_SERVICIO[s.id]}
            count={conteoServicios[s.id]}
            activo={servicioSel === s.id}
            onPress={() => setServicioSel((a) => (a === s.id ? null : s.id))}
          />
        ))}
      </ScrollView>
      <Text style={styles.nota}>
        Servicios habituales según la categoría del establecimiento (norma MINSA).
        Confirma con el establecimiento antes de ir.
      </Text>

      <Text style={styles.grupoLabel}>Zona</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsRow}>
        <Chip
          label="Zona Dengue"
          Icon={AlertTriangle}
          tono="danger"
          count={conteoDengue}
          activo={soloDengue}
          onPress={() => setSoloDengue((v) => !v)}
        />
        {provincias.map((p) => (
          <Chip
            key={p.id}
            label={titulo(p.id)}
            count={p.count}
            activo={provinciaSel === p.id}
            onPress={() => elegirProvincia(p.id)}
          />
        ))}
      </ScrollView>

      {provinciaSel && distritos.length > 1 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipsRow}>
          <Chip
            label={`Todo ${titulo(provinciaSel)}`}
            activo={!distritoSel}
            onPress={() => setDistritoSel(null)}
          />
          {distritos.map((d) => (
            <Chip
              key={d.id}
              label={titulo(d.id)}
              count={d.count}
              activo={distritoSel === d.id}
              onPress={() => setDistritoSel((a) => (a === d.id ? null : d.id))}
            />
          ))}
        </ScrollView>
      )}
    </View>
  );

  return (
    <View style={styles.container}>
      <View style={styles.topBar}>
        <View style={styles.searchBox}>
          <Search size={16} color={COLORS.textMuted} />
          <TextInput
            style={styles.searchInput}
            placeholder="Nombre, distrito, microred o RENIPRESS"
            placeholderTextColor={COLORS.textMuted}
            value={busqueda}
            onChangeText={setBusqueda}
            accessibilityLabel="Buscar establecimiento"
          />
          {busqueda.length > 0 && (
            <TouchableOpacity onPress={() => setBusqueda("")} accessibilityLabel="Borrar búsqueda">
              <X size={16} color={COLORS.textMuted} />
            </TouchableOpacity>
          )}
        </View>
        <View style={styles.resumenRow}>
          <Text style={styles.resumenText} numberOfLines={1}>
            <Text style={styles.resumenNum}>{filtrados.length}</Text>
            {filtrados.length === 1 ? " establecimiento" : " establecimientos"}
            {resumen ? ` · ${resumen}` : ` de ${CENTROS.length}`}
          </Text>
          {hayFiltros && (
            <TouchableOpacity onPress={limpiarFiltros} style={styles.limpiarBtn}>
              <X size={13} color={COLORS.primary} />
              <Text style={styles.limpiarText}>Limpiar</Text>
            </TouchableOpacity>
          )}
        </View>
      </View>

      <SectionList
        sections={secciones}
        keyExtractor={(item) => item.renipress}
        renderItem={renderItem}
        renderSectionHeader={renderSectionHeader}
        stickySectionHeadersEnabled={false}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={Platform.OS === "web"}
        initialNumToRender={6}
        maxToRenderPerBatch={6}
        windowSize={5}
        removeClippedSubviews={Platform.OS === "android"}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={
          <View>
            {filtros}
            {filtrados.length > 0 && (
              <MapaCentrosJunin
                centros={filtrados}
                centroSeleccionado={centroSeleccionado}
                onSeleccionarCentro={setCentroSeleccionado}
              />
            )}
          </View>
        }
        ListEmptyComponent={
          <View style={styles.emptyBox}>
            <Text style={styles.emptyTitle}>Ningún establecimiento coincide</Text>
            <Text style={styles.emptyText}>
              Prueba otra zona o quita un filtro para ver más opciones.
            </Text>
            <TouchableOpacity style={styles.emptyBtn} onPress={limpiarFiltros}>
              <Check size={14} color={COLORS.onPrimary} />
              <Text style={styles.emptyBtnText}>Ver todos los establecimientos</Text>
            </TouchableOpacity>
          </View>
        }
      />
    </View>
  );
}

const makeStyles = ({ theme, COLORS, RADIUS, TYPE }) => {
  const chipAlto = theme.touch.min >= 56 ? 44 : 36;
  return StyleSheet.create({
    container: { flex: 1, backgroundColor: COLORS.background },
    topBar: {
      backgroundColor: COLORS.surface,
      paddingHorizontal: 16,
      paddingTop: 12,
      paddingBottom: 10,
      borderBottomWidth: 1,
      borderBottomColor: COLORS.border,
      gap: 8,
    },
    searchBox: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      backgroundColor: COLORS.background,
      borderWidth: 1,
      borderColor: COLORS.border,
      borderRadius: RADIUS.md,
      paddingHorizontal: 12,
      height: theme.touch.min,
    },
    searchInput: { flex: 1, fontSize: 14, color: COLORS.textPrimary },
    resumenRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 8,
    },
    resumenText: { flex: 1, fontSize: 12, color: COLORS.textSecondary },
    resumenNum: { fontWeight: "800", color: COLORS.textPrimary },
    limpiarBtn: { flexDirection: "row", alignItems: "center", gap: 3, paddingVertical: 4 },
    limpiarText: { fontSize: 12, fontWeight: "700", color: COLORS.primary },

    filtrosBox: { gap: 8, marginBottom: 14 },
    grupoLabel: { fontSize: 13, fontWeight: "800", color: COLORS.textPrimary, marginTop: 2 },
    chipsRow: { gap: 8, paddingRight: 8 },
    chip: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      minHeight: chipAlto,
      paddingHorizontal: 12,
      borderRadius: RADIUS.full,
      backgroundColor: COLORS.surface,
      borderWidth: 1,
      borderColor: COLORS.border,
    },
    chipDanger: { backgroundColor: COLORS.dangerSoft, borderColor: `${COLORS.danger}40` },
    chipVacio: { opacity: 0.55 },
    chipText: { fontSize: 13, fontWeight: "700", color: COLORS.textSecondary },
    chipTextActive: { color: COLORS.onPrimary },
    chipCount: {
      fontSize: TYPE.caption.fontSize,
      fontWeight: "800",
      color: COLORS.textMuted,
      minWidth: 14,
      textAlign: "center",
    },
    chipCountActive: { color: COLORS.onPrimary },
    nota: { ...TYPE.caption, color: COLORS.textMuted },

    listContent: { padding: 16, paddingBottom: 28 },
    sectionHeader: {
      flexDirection: "row",
      alignItems: "flex-start",
      gap: 8,
      marginTop: 14,
      marginBottom: 8,
    },
    sectionTitle: { fontSize: 15, fontWeight: "800", color: COLORS.textPrimary },
    sectionCount: { fontSize: 13, fontWeight: "700", color: COLORS.textMuted },
    sectionDetail: { fontSize: 12, color: COLORS.textSecondary, marginTop: 1 },

    card: {
      backgroundColor: COLORS.surface,
      borderRadius: RADIUS.lg,
      padding: 14,
      borderWidth: 1,
      borderColor: COLORS.border,
      gap: 10,
      marginBottom: 10,
    },
    cardActive: { borderColor: COLORS.emerald, borderWidth: 2 },
    cardHeader: { flexDirection: "row", alignItems: "flex-start", gap: 10 },
    iconBox: {
      width: 40,
      height: 40,
      borderRadius: RADIUS.md,
      backgroundColor: COLORS.primarySoft,
      alignItems: "center",
      justifyContent: "center",
    },
    name: { fontSize: 15, fontWeight: "800", color: COLORS.textPrimary },
    tipoText: { fontSize: 12, color: COLORS.textSecondary, marginTop: 2 },
    dengueTag: {
      flexDirection: "row",
      alignItems: "center",
      gap: 3,
      paddingHorizontal: 7,
      paddingVertical: 3,
      borderRadius: RADIUS.full,
      backgroundColor: COLORS.dangerSoft,
    },
    dengueTagText: { ...TYPE.caption, fontWeight: "700", color: COLORS.danger },
    locationRow: { flexDirection: "row", alignItems: "center", gap: 5 },
    locationText: { flex: 1, fontSize: 12, color: COLORS.textSecondary },
    serviciosRow: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
    servicio: {
      flexDirection: "row",
      alignItems: "center",
      gap: 4,
      paddingHorizontal: 8,
      paddingVertical: 4,
      borderRadius: RADIUS.sm,
      backgroundColor: COLORS.surfaceMuted,
    },
    servicioOn: { backgroundColor: COLORS.emeraldSoft },
    servicioText: { ...TYPE.caption, fontWeight: "600", color: COLORS.textSecondary },
    servicioTextOn: { color: COLORS.emeraldDark, fontWeight: "800" },
    footerRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      gap: 8,
      borderTopWidth: 1,
      borderTopColor: COLORS.surfaceMuted,
      paddingTop: 10,
    },
    renipressText: { ...TYPE.caption, color: COLORS.textMuted },
    dirBtn: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      backgroundColor: COLORS.primary,
      paddingHorizontal: 14,
      minHeight: chipAlto,
      borderRadius: RADIUS.md,
    },
    dirBtnText: { fontSize: 13, fontWeight: "700", color: COLORS.onPrimary },

    emptyBox: { padding: 28, alignItems: "center", gap: 8 },
    emptyTitle: { fontSize: 15, fontWeight: "800", color: COLORS.textPrimary },
    emptyText: { fontSize: 13, color: COLORS.textSecondary, textAlign: "center" },
    emptyBtn: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      marginTop: 6,
      backgroundColor: COLORS.primary,
      paddingHorizontal: 16,
      minHeight: chipAlto,
      borderRadius: RADIUS.md,
    },
    emptyBtnText: { fontSize: 13, fontWeight: "700", color: COLORS.onPrimary },
  });
};
