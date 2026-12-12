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
import { useThemeTokens } from "../constants/theme";

import { COORD_DISTRITOS } from "../utils/geo";

// HTML cargado una vez por tema: actualiza pines sin recargar el WebView ni volver a bajar tiles
const construirHtmlMapa = (COLORS) => `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <style>
    html, body, #map { margin: 0; padding: 0; width: 100%; height: 100%; font-family: system-ui, -apple-system, sans-serif; }
    .leaflet-popup-content { font-size: 12px; line-height: 1.35; margin: 8px 10px; }
    .popup-title { font-weight: 800; color: ${COLORS.primary}; margin-bottom: 2px; }
    .popup-meta { color: ${COLORS.textSecondary}; font-size: 11px; }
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
        var color = esActivo ? "${COLORS.emerald}" : (m.dengue ? "${COLORS.danger}" : "${COLORS.primary}");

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
  const { COLORS, SHADOW, styles } = useThemeTokens(makeStyles);
  // El HTML del mapa depende del tema: se regenera solo si cambia la paleta.
  const htmlMapa = useMemo(() => construirHtmlMapa(COLORS), [COLORS]);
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
              srcDoc={htmlMapa}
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
              source={{ html: htmlMapa }}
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

const makeStyles = ({ COLORS, RADIUS, SHADOW }) =>
  StyleSheet.create({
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
    backgroundColor: COLORS.background,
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
    backgroundColor: COLORS.primarySoft,
  },
  webview: {
    flex: 1,
    backgroundColor: COLORS.primarySoft,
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
