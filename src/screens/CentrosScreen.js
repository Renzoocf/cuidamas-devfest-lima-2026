import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  FlatList,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import {
  AlertTriangle,
  Building2,
  MapPin,
  Navigation,
  Search,
} from "lucide-react-native";
import datosAbiertos from "../data/cuidamas_datos_abiertos.json";
import StatusBadge from "../components/StatusBadge";
import MapaCentrosJunin, {
  abrirGoogleMaps,
} from "../components/MapaCentrosJunin";
import { COLORS, RADIUS, SHADOW } from "../constants/theme";

const PROVINCIAS = [
  "TODAS",
  ...datosAbiertos.resumen_estadistico.por_provincia.map((p) => p.provincia),
];

const CentroCard = React.memo(function CentroCard({
  item,
  esActivo,
  onSeleccionar,
}) {
  return (
    <TouchableOpacity
      style={[styles.card, esActivo && styles.cardActive, SHADOW.card]}
      onPress={() => onSeleccionar(item)}
      activeOpacity={0.85}
    >
      <View style={styles.cardHeader}>
        <View style={styles.iconBox}>
          <Building2 size={18} color={COLORS.primary} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.name}>{item.nombre}</Text>
          <View style={styles.locationRow}>
            <MapPin size={12} color={COLORS.textMuted} />
            <Text style={styles.locationText}>
              {item.provincia} · {item.distrito}
            </Text>
          </View>
        </View>
        <StatusBadge label={item.categoria || "IPRESS"} variant="info" />
      </View>

      <View style={styles.footerRow}>
        <View style={styles.metaLeft}>
          <Text style={styles.renipressText}>RENIPRESS: {item.renipress}</Text>
          {item.zona_priorizada_dengue && (
            <StatusBadge
              label="Zona Dengue"
              variant="danger"
              icon={<AlertTriangle size={11} color={COLORS.danger} />}
            />
          )}
        </View>

        <TouchableOpacity
          style={styles.dirBtn}
          onPress={() => abrirGoogleMaps(item)}
          activeOpacity={0.8}
        >
          <Navigation size={12} color={COLORS.primary} />
          <Text style={styles.dirBtnText}>Ver dirección</Text>
        </TouchableOpacity>
      </View>
    </TouchableOpacity>
  );
});

export default function CentrosScreen() {
  const [busqueda, setBusqueda] = useState("");
  const [busquedaDebounced, setBusquedaDebounced] = useState("");
  const [provinciaSel, setProvinciaSel] = useState("TODAS");
  const [soloDengue, setSoloDengue] = useState(false);
  const [centroSeleccionado, setCentroSeleccionado] = useState(null);

  useEffect(() => {
    const timer = setTimeout(() => setBusquedaDebounced(busqueda), 220);
    return () => clearTimeout(timer);
  }, [busqueda]);

  const centrosFiltrados = useMemo(() => {
    const query = busquedaDebounced.trim().toUpperCase();
    return datosAbiertos.establecimientos_salud.filter((est) => {
      if (provinciaSel !== "TODAS" && est.provincia !== provinciaSel) {
        return false;
      }
      if (soloDengue && !est.zona_priorizada_dengue) {
        return false;
      }
      if (query) {
        const matchNombre = est.nombre.toUpperCase().includes(query);
        const matchDistrito = est.distrito.toUpperCase().includes(query);
        const matchRen = est.renipress.toUpperCase().includes(query);
        return matchNombre || matchDistrito || matchRen;
      }
      return true;
    });
  }, [busquedaDebounced, provinciaSel, soloDengue]);

  const renderCentro = useCallback(
    ({ item }) => (
      <CentroCard
        item={item}
        esActivo={centroSeleccionado?.renipress === item.renipress}
        onSeleccionar={setCentroSeleccionado}
      />
    ),
    [centroSeleccionado?.renipress]
  );

  return (
    <View style={styles.container}>
      <View style={styles.controlsBox}>
        <View style={styles.searchBox}>
          <Search size={16} color={COLORS.textMuted} />
          <TextInput
            style={styles.searchInput}
            placeholder="Buscar establecimiento, distrito o RENIPRESS..."
            placeholderTextColor={COLORS.textMuted}
            value={busqueda}
            onChangeText={setBusqueda}
          />
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipsScroll}
        >
          <TouchableOpacity
            style={[styles.dengueToggle, soloDengue && styles.dengueToggleOn]}
            onPress={() => setSoloDengue(!soloDengue)}
            activeOpacity={0.8}
          >
            <AlertTriangle
              size={13}
              color={soloDengue ? "#FFFFFF" : COLORS.danger}
            />
            <Text
              style={[
                styles.dengueToggleText,
                soloDengue && styles.dengueToggleTextOn,
              ]}
            >
              Solo zona Dengue
            </Text>
          </TouchableOpacity>

          {PROVINCIAS.map((prov) => {
            const activo = provinciaSel === prov;
            return (
              <TouchableOpacity
                key={prov}
                style={[styles.chip, activo && styles.chipActive]}
                onPress={() => {
                  setProvinciaSel(prov);
                  setCentroSeleccionado(null);
                }}
                activeOpacity={0.8}
              >
                <Text
                  style={[styles.chipText, activo && styles.chipTextActive]}
                >
                  {prov}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        <Text style={styles.countText}>
          Mostrando {centrosFiltrados.length} de{" "}
          {datosAbiertos.establecimientos_salud.length} establecimientos IPRESS
        </Text>
      </View>

      <FlatList
        data={centrosFiltrados}
        keyExtractor={(item) => item.renipress}
        renderItem={renderCentro}
        contentContainerStyle={styles.listContent}
        showsVerticalScrollIndicator={false}
        initialNumToRender={6}
        maxToRenderPerBatch={6}
        windowSize={5}
        removeClippedSubviews={Platform.OS === "android"}
        ListHeaderComponent={
          centrosFiltrados.length > 0 ? (
            <MapaCentrosJunin
              centros={centrosFiltrados}
              centroSeleccionado={centroSeleccionado}
              onSeleccionarCentro={setCentroSeleccionado}
            />
          ) : null
        }
        ListEmptyComponent={
          <View style={styles.emptyBox}>
            <Text style={styles.emptyText}>
              No se encontraron establecimientos con esos filtros.
            </Text>
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  controlsBox: {
    backgroundColor: COLORS.surface,
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    gap: 10,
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
    height: 42,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    color: COLORS.textPrimary,
  },
  chipsScroll: {
    gap: 8,
  },
  dengueToggle: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.dangerSoft,
    borderWidth: 1,
    borderColor: "#FECACA",
  },
  dengueToggleOn: {
    backgroundColor: COLORS.danger,
    borderColor: COLORS.danger,
  },
  dengueToggleText: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.danger,
  },
  dengueToggleTextOn: {
    color: "#FFFFFF",
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: RADIUS.full,
    backgroundColor: "#F1F5F9",
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  chipActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  chipText: {
    fontSize: 12,
    fontWeight: "700",
    color: COLORS.textSecondary,
  },
  chipTextActive: {
    color: "#FFFFFF",
  },
  countText: {
    fontSize: 11,
    fontWeight: "600",
    color: COLORS.textMuted,
  },
  listContent: {
    padding: 16,
    paddingBottom: 28,
    gap: 10,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 10,
  },
  cardActive: {
    borderColor: COLORS.emerald,
    borderWidth: 1.5,
  },
  cardHeader: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
  },
  iconBox: {
    width: 36,
    height: 36,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.primarySoft,
    alignItems: "center",
    justifyContent: "center",
  },
  name: {
    fontSize: 14,
    fontWeight: "800",
    color: COLORS.textPrimary,
  },
  locationRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 2,
  },
  locationText: {
    fontSize: 12,
    color: COLORS.textSecondary,
  },
  footerRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  metaLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flexWrap: "wrap",
    flex: 1,
  },
  renipressText: {
    fontSize: 11,
    fontWeight: "700",
    color: COLORS.textMuted,
  },
  dirBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: COLORS.primarySoft,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADIUS.md,
  },
  dirBtnText: {
    fontSize: 11,
    fontWeight: "700",
    color: COLORS.primary,
  },
  emptyBox: {
    padding: 28,
    alignItems: "center",
  },
  emptyText: {
    fontSize: 13,
    color: COLORS.textMuted,
  },
});
