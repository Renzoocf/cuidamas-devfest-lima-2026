import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Linking,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { WebView } from "react-native-webview";
import { Eye, EyeOff, MapPin, Navigation } from "lucide-react-native";
import StatusBadge from "./StatusBadge";
import { COLORS, RADIUS, SHADOW } from "../constants/theme";

// Coordenadas reales (lat, lng) de distritos y capitales de provincia en Junín, Perú
const COORD_DISTRITOS = {
  HUANCAYO: { lat: -12.0651, lng: -75.2049 },
  "EL TAMBO": { lat: -12.0439, lng: -75.2175 },
  CHILCA: { lat: -12.0836, lng: -75.2067 },
  HUANCAN: { lat: -12.1092, lng: -75.2058 },
  PILCOMAYO: { lat: -12.0489, lng: -75.2478 },
  SAPALLANGA: { lat: -12.1389, lng: -75.1589 },
  SATIPO: { lat: -11.2528, lng: -74.6386 },
  MAZAMARI: { lat: -11.3264, lng: -74.5311 },
  PANGOA: { lat: -11.4283, lng: -74.4878 },
  "RIO NEGRO": { lat: -11.2089, lng: -74.6561 },
  "RIO TAMBO": { lat: -11.1636, lng: -74.2414 },
  COVIRIALI: { lat: -11.2817, lng: -74.6189 },
  CHANCHAMAYO: { lat: -11.0558, lng: -75.3289 },
  "LA MERCED": { lat: -11.0558, lng: -75.3289 },
  "SAN RAMON": { lat: -11.1244, lng: -75.3578 },
  PICHANAQUI: { lat: -10.9258, lng: -74.8722 },
  PERENE: { lat: -10.9469, lng: -75.2267 },
  "SAN LUIS DE SHUARO": { lat: -10.8922, lng: -75.2869 },
  TARMA: { lat: -11.4189, lng: -75.6897 },
  ACOBAMBA: { lat: -11.3514, lng: -75.6572 },
  PALCA: { lat: -11.3489, lng: -75.5578 },
  JAUJA: { lat: -11.7758, lng: -75.4966 },
  YAUYOS: { lat: -11.7867, lng: -75.5056 },
  CONCEPCION: { lat: -11.9186, lng: -75.3128 },
  CHUPACA: { lat: -12.0606, lng: -75.2886 },
  JUNIN: { lat: -11.1589, lng: -75.9931 },
  CARHUAMAYO: { lat: -10.9167, lng: -76.0467 },
  YAULI: { lat: -11.5194, lng: -75.8994 },
  "LA OROYA": { lat: -11.5194, lng: -75.8994 },
  "SANTA ROSA DE SACCO": { lat: -11.5297, lng: -75.9156 },
};

// HTML cargado UNA sola vez: actualiza pines sin recargar el WebView ni volver a bajar tiles
const HTML_MAPA_BASE = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <style>
    html, body, #map { margin: 0; padding: 0; width: 100%; height: 100%; font-family: system-ui, -apple-system, sans-serif; }
    .leaflet-popup-content { font-size: 12px; line-height: 1.35; margin: 8px 10px; }
    .popup-title { font-weight: 800; color: #0B3D91; margin-bottom: 2px; }
    .popup-meta { color: #475569; font-size: 11px; }
  </style>
</head>
<body>
  <div id="map"></div>
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <script>
    var map = L.map("map", { zoomControl: true, attributionControl: false, preferCanvas: true });
    map.setView([-11.55, -75.2], 8);

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 18,
      keepBuffer: 1
    }).addTo(map);

    var capaPines = L.layerGroup().addTo(map);
    var ultimoHashLista = "";

    window.actualizarMapa = function(marcadores, activoId) {
      capaPines.clearLayers();
      var bounds = [];
      var marcadorActivo = null;
      var hashLista = marcadores.map(function(m) { return m.renipress; }).join(",");

      marcadores.forEach(function(m) {
        var esActivo = m.renipress === activoId;
        var color = esActivo ? "#10B981" : (m.dengue ? "#DC2626" : "#0B3D91");

        var marker = L.circleMarker([m.lat, m.lng], {
          radius: esActivo ? 10 : 7,
          fillColor: color,
          color: "#FFFFFF",
          weight: esActivo ? 3 : 2,
          opacity: 1,
          fillOpacity: 0.92
        }).addTo(capaPines);

        marker.bindPopup(
          '<div class="popup-title">' + m.nombre + '</div>' +
          '<div class="popup-meta">' + m.categoria + ' · ' + m.distrito + ' (' + m.provincia + ')</div>'
        );

        marker.on("click", function() {
          var payload = JSON.stringify({ type: "SELECT_IPRESS", renipress: m.renipress });
          if (window.ReactNativeWebView && window.ReactNativeWebView.postMessage) {
            window.ReactNativeWebView.postMessage(payload);
          } else if (window.parent) {
            window.parent.postMessage(payload, "*");
          }
        });

        if (esActivo) marcadorActivo = marker;
        bounds.push([m.lat, m.lng]);
      });

      if (marcadorActivo && activoId) {
        map.panTo(marcadorActivo.getLatLng(), { animate: true, duration: 0.35 });
        if (map.getZoom() < 12) map.setZoom(12);
        marcadorActivo.openPopup();
      } else if (hashLista !== ultimoHashLista) {
        if (bounds.length > 1) {
          map.fitBounds(bounds, { padding: [22, 22], maxZoom: 12 });
        } else if (bounds.length === 1) {
          map.setView(bounds[0], 13);
        }
      }
      ultimoHashLista = hashLista;
    };

    window.addEventListener("message", function(event) {
      try {
        var data = typeof event.data === "string" ? JSON.parse(event.data) : event.data;
        if (data && data.type === "UPDATE_MAP") {
          window.actualizarMapa(data.marcadores || [], data.activoId || "");
        }
      } catch (e) {}
    });
  </script>
</body>
</html>`;

function obtenerCoordenadasCentro(centro, index) {
  const base =
    COORD_DISTRITOS[centro.distrito] ||
    COORD_DISTRITOS[centro.provincia] || { lat: -11.55, lng: -75.2 };

  const hash = String(centro.renipress || index)
    .split("")
    .reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  const angulo = ((hash + index * 53) % 360) * (Math.PI / 180);
  const radio = 0.004 + (index % 4) * 0.0025;

  return {
    lat: Number((base.lat + Math.cos(angulo) * radio).toFixed(5)),
    lng: Number((base.lng + Math.sin(angulo) * radio).toFixed(5)),
  };
}

export function abrirGoogleMaps(centro) {
  const query = encodeURIComponent(
    `${centro.nombre} ${centro.distrito} ${centro.provincia} Junin Peru`
  );
  Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${query}`);
}

function MapaCentrosJunin({
  centros,
  centroSeleccionado,
  onSeleccionarCentro,
}) {
  const [mostrarMapa, setMostrarMapa] = useState(true);
  const webViewRef = useRef(null);
  const iframeRef = useRef(null);

  const activo = centroSeleccionado || centros[0] || null;

  const marcadores = useMemo(
    () =>
      centros.slice(0, 20).map((c, idx) => {
        const coords = obtenerCoordenadasCentro(c, idx);
        return {
          renipress: c.renipress,
          nombre: c.nombre,
          categoria: c.categoria || "IPRESS",
          provincia: c.provincia,
          distrito: c.distrito,
          dengue: Boolean(c.zona_priorizada_dengue),
          lat: coords.lat,
          lng: coords.lng,
        };
      }),
    [centros]
  );

  const sincronizarMapa = useCallback(() => {
    if (!mostrarMapa) return;
    const activoId = centroSeleccionado?.renipress || "";

    if (Platform.OS === "web") {
      const win = iframeRef.current?.contentWindow;
      if (win) {
        win.postMessage(
          JSON.stringify({
            type: "UPDATE_MAP",
            marcadores,
            activoId,
          }),
          "*"
        );
      }
    } else if (webViewRef.current) {
      const js = `window.actualizarMapa && window.actualizarMapa(${JSON.stringify(
        marcadores
      )}, ${JSON.stringify(activoId)}); true;`;
      webViewRef.current.injectJavaScript(js);
    }
  }, [mostrarMapa, marcadores, centroSeleccionado?.renipress]);

  useEffect(() => {
    sincronizarMapa();
  }, [sincronizarMapa]);

  const procesarMensaje = useCallback(
    (rawData) => {
      try {
        const msg =
          typeof rawData === "string" ? JSON.parse(rawData) : rawData;
        if (msg?.type === "SELECT_IPRESS" && msg.renipress) {
          const encontrado = centros.find((c) => c.renipress === msg.renipress);
          if (encontrado) onSeleccionarCentro(encontrado);
        }
      } catch {
        // Ignora mensajes ajenos al mapa
      }
    },
    [centros, onSeleccionarCentro]
  );

  useEffect(() => {
    if (Platform.OS !== "web" || typeof window === "undefined") return;
    const listener = (event) => procesarMensaje(event.data);
    window.addEventListener("message", listener);
    return () => window.removeEventListener("message", listener);
  }, [procesarMensaje]);

  return (
    <View style={[styles.container, SHADOW.card]}>
      {/* Cabecera compacta con toggle de ahorro de RAM/datos */}
      <View style={styles.topBar}>
        <Text style={styles.topBarTitle}>
          Mapa interactivo ({marcadores.length} IPRESS visibles)
        </Text>
        <TouchableOpacity
          style={styles.toggleBtn}
          onPress={() => setMostrarMapa((prev) => !prev)}
          activeOpacity={0.8}
        >
          {mostrarMapa ? (
            <EyeOff size={13} color={COLORS.primary} />
          ) : (
            <Eye size={13} color={COLORS.primary} />
          )}
          <Text style={styles.toggleBtnText}>
            {mostrarMapa ? "Ocultar mapa" : "Mostrar mapa"}
          </Text>
        </TouchableOpacity>
      </View>

      {mostrarMapa && (
        <View style={styles.mapWrapper}>
          {Platform.OS === "web" ? (
            <iframe
              ref={iframeRef}
              title="Mapa IPRESS Junín"
              srcDoc={HTML_MAPA_BASE}
              onLoad={sincronizarMapa}
              style={{
                width: "100%",
                height: 215,
                border: "none",
                display: "block",
              }}
            />
          ) : (
            <WebView
              ref={webViewRef}
              originWhitelist={["*"]}
              source={{ html: HTML_MAPA_BASE }}
              style={styles.webview}
              javaScriptEnabled
              domStorageEnabled
              nestedScrollEnabled
              onLoadEnd={sincronizarMapa}
              onMessage={(e) => procesarMensaje(e.nativeEvent.data)}
            />
          )}

          <View style={styles.legendPill}>
            <View style={[styles.dot, { backgroundColor: COLORS.primary }]} />
            <Text style={styles.legendText}>IPRESS</Text>
            <View style={[styles.dot, { backgroundColor: COLORS.danger }]} />
            <Text style={styles.legendText}>Dengue</Text>
            <View style={[styles.dot, { backgroundColor: COLORS.emerald }]} />
            <Text style={styles.legendText}>Activo</Text>
          </View>
        </View>
      )}

      {activo && (
        <View style={styles.selectedBar}>
          <View style={styles.selectedInfo}>
            <View style={styles.selectedTitleRow}>
              <MapPin size={14} color={COLORS.emeraldDark} />
              <Text style={styles.selectedName} numberOfLines={1}>
                {activo.nombre}
              </Text>
              <StatusBadge label={activo.categoria || "IPRESS"} variant="info" />
            </View>
            <Text style={styles.selectedSub} numberOfLines={1}>
              {activo.provincia} · {activo.distrito} · RENIPRESS {activo.renipress}
            </Text>
          </View>

          <TouchableOpacity
            style={styles.routeBtn}
            onPress={() => abrirGoogleMaps(activo)}
            activeOpacity={0.85}
          >
            <Navigation size={14} color="#FFFFFF" />
            <Text style={styles.routeBtnText}>Cómo llegar</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}

export default React.memo(MapaCentrosJunin);

const styles = StyleSheet.create({
  container: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: "hidden",
    marginBottom: 12,
  },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: "#F8FAFC",
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  topBarTitle: {
    fontSize: 11,
    fontWeight: "700",
    color: COLORS.textSecondary,
  },
  toggleBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.primarySoft,
  },
  toggleBtnText: {
    fontSize: 11,
    fontWeight: "700",
    color: COLORS.primary,
  },
  mapWrapper: {
    position: "relative",
    height: 215,
    backgroundColor: "#EAF2F8",
  },
  webview: {
    flex: 1,
    backgroundColor: "#EAF2F8",
  },
  legendPill: {
    position: "absolute",
    top: 8,
    right: 8,
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "rgba(255,255,255,0.94)",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: RADIUS.full,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  dot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  legendText: {
    fontSize: 10,
    fontWeight: "700",
    color: COLORS.textSecondary,
    marginRight: 3,
  },
  selectedBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: COLORS.surface,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  selectedInfo: {
    flex: 1,
    gap: 2,
  },
  selectedTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  selectedName: {
    fontSize: 13,
    fontWeight: "800",
    color: COLORS.textPrimary,
    flexShrink: 1,
  },
  selectedSub: {
    fontSize: 11,
    color: COLORS.textMuted,
  },
  routeBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 11,
    paddingVertical: 8,
    borderRadius: RADIUS.md,
  },
  routeBtnText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "700",
  },
});
