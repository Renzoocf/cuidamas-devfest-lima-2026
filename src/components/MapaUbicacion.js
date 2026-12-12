import React, { useMemo } from "react";
import { Linking, Platform, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { WebView } from "react-native-webview";
import { LocateFixed, MapPin, Navigation } from "lucide-react-native";
import StatusBadge from "./StatusBadge";
import { useThemeTokens } from "../constants/theme";
import { coordsDeCentro, urlComoLlegar } from "../utils/geo";
import { titulo } from "../utils/formato";

const ALTO_MAPA = 220;

function escaparHtml(texto) {
  return String(texto || "").replace(/[&<>"']/g, (c) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[c]);
}

/** HTML estático del mapa: los datos van incluidos, no hace falta sincronizar. */
function construirHtml({ COLORS, ubicacion, puntos }) {
  const datos = JSON.stringify({
    yo: ubicacion
      ? { lat: ubicacion.lat, lng: ubicacion.lng, precision: ubicacion.precisionM || 0 }
      : null,
    puntos: puntos.map((p, i) => ({
      lat: p.lat,
      lng: p.lng,
      n: i + 1,
      html:
        `<b>${escaparHtml(titulo(p.nombre))}</b><br/>` +
        `${escaparHtml(p.categoria || "IPRESS")} · ${escaparHtml(titulo(p.distrito))}` +
        (p.distanciaKm != null ? `<br/>a ~${p.distanciaKm} km` : ""),
    })),
  });
  return `<!DOCTYPE html>
<html><head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
<style>
  html, body, #map { margin: 0; height: 100%; font-family: system-ui, sans-serif; }
  .leaflet-popup-content { font-size: 12px; line-height: 1.4; margin: 8px 10px; }
  .num { background: ${COLORS.primary}; color: #fff; border: 2px solid #fff; border-radius: 50%;
         width: 22px; height: 22px; line-height: 20px; text-align: center; font-weight: 700; font-size: 12px;
         box-shadow: 0 1px 3px rgba(0,0,0,.35); }
</style>
</head><body><div id="map"></div>
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<script>
  var d = ${datos};
  var map = L.map("map", { zoomControl: true, attributionControl: false, zoomAnimation: false, fadeAnimation: false, markerZoomAnimation: false });
  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 18 }).addTo(map);
  var bounds = [];
  d.puntos.forEach(function (p) {
    var icono = L.divIcon({ className: "", html: '<div class="num">' + p.n + '</div>', iconSize: [22, 22], iconAnchor: [11, 11] });
    L.marker([p.lat, p.lng], { icon: icono }).addTo(map).bindPopup(p.html);
    bounds.push([p.lat, p.lng]);
  });
  if (d.yo) {
    if (d.yo.precision > 0) {
      L.circle([d.yo.lat, d.yo.lng], { radius: Math.min(d.yo.precision, 3000), color: "${COLORS.info}", weight: 1, fillOpacity: 0.12 }).addTo(map);
    }
    L.circleMarker([d.yo.lat, d.yo.lng], { radius: 8, color: "#fff", weight: 3, fillColor: "${COLORS.info}", fillOpacity: 1 })
      .addTo(map).bindPopup("<b>Tu ubicación</b>");
    bounds.push([d.yo.lat, d.yo.lng]);
  }
  // El iframe/WebView puede medir 0 px al inicio: se encuadra al cargar y al
  // cambiar de tamaño, sin animación, para que todos los puntos queden a la vista.
  function encuadrar() {
    map.invalidateSize(false);
    if (bounds.length > 1) map.fitBounds(bounds, { padding: [32, 32], maxZoom: 13, animate: false });
    else if (bounds.length === 1) map.setView(bounds[0], 13, { animate: false });
    else map.setView([-11.55, -75.2], 8, { animate: false });
  }
  encuadrar();
  window.addEventListener("load", encuadrar);
  window.addEventListener("resize", encuadrar);
  setTimeout(encuadrar, 250);
</script></body></html>`;
}

/**
 * Mapa embebido en el chat: tu ubicación (si la compartiste) y los establecimientos
 * numerados, con distancia y ruta en Google Maps desde donde estás.
 */
export default function MapaUbicacion({ ubicacion, centros, titulo: tituloMapa }) {
  const { COLORS, SHADOW, styles } = useThemeTokens(makeStyles);

  const puntos = useMemo(
    () =>
      (centros || []).slice(0, 5).map((c) => ({ ...c, ...coordsDeCentro(c) })),
    [centros]
  );
  const html = useMemo(
    () => construirHtml({ COLORS, ubicacion, puntos }),
    [COLORS, ubicacion, puntos]
  );

  if (!ubicacion && puntos.length === 0) return null;

  return (
    <View style={[styles.card, SHADOW.card]}>
      <View style={styles.header}>
        {ubicacion ? (
          <LocateFixed size={18} color={COLORS.info} />
        ) : (
          <MapPin size={18} color={COLORS.primary} />
        )}
        <Text style={styles.title} accessibilityRole="header">
          {tituloMapa || (ubicacion ? "Cerca de ti" : "En el mapa")}
        </Text>
      </View>

      <View style={styles.mapWrap}>
        {Platform.OS === "web" ? (
          <iframe
            title={tituloMapa || "Mapa de establecimientos"}
            srcDoc={html}
            style={{ width: "100%", height: ALTO_MAPA, border: "none", display: "block" }}
          />
        ) : (
          <WebView
            originWhitelist={["*"]}
            source={{ html }}
            style={styles.webview}
            javaScriptEnabled
            nestedScrollEnabled
          />
        )}
      </View>

      <View style={styles.list}>
        {puntos.map((c, i) => (
          <View key={`${c.renipress || c.nombre}-${i}`} style={styles.row}>
            <View style={styles.num}>
              <Text style={styles.numText}>{i + 1}</Text>
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <View style={styles.nameRow}>
                <Text style={styles.name} numberOfLines={2}>
                  {titulo(c.nombre)}
                </Text>
                {c.categoria ? <StatusBadge label={c.categoria} variant="info" /> : null}
              </View>
              <Text style={styles.meta}>
                {[
                  titulo(c.distrito),
                  c.distanciaKm != null ? `a ~${c.distanciaKm} km` : null,
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </Text>
            </View>
            <TouchableOpacity
              style={styles.routeBtn}
              onPress={() => Linking.openURL(urlComoLlegar(c, ubicacion))}
              activeOpacity={0.85}
              accessibilityRole="link"
              accessibilityLabel={`Cómo llegar a ${titulo(c.nombre)}`}
            >
              <Navigation size={14} color={COLORS.onPrimary} />
              <Text style={styles.routeText}>Cómo llegar</Text>
            </TouchableOpacity>
          </View>
        ))}
      </View>

      <Text style={styles.nota}>
        {ubicacion
          ? "La ruta sale desde tu ubicación. "
          : "Comparte tu ubicación para ver la ruta desde donde estás. "}
        En el mapa, cada establecimiento aparece en el centro de su distrito.
      </Text>
    </View>
  );
}

const makeStyles = ({ theme, COLORS, RADIUS, TYPE }) =>
  StyleSheet.create({
    card: {
      backgroundColor: COLORS.surface,
      borderRadius: RADIUS.lg,
      borderWidth: 1,
      borderColor: COLORS.border,
      overflow: "hidden",
    },
    header: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      paddingHorizontal: 14,
      paddingVertical: 10,
    },
    title: {
      ...TYPE.subtitle,
      flexShrink: 1,
      color: COLORS.textPrimary,
    },
    mapWrap: {
      height: ALTO_MAPA,
      backgroundColor: COLORS.primarySoft,
    },
    webview: {
      flex: 1,
      backgroundColor: COLORS.primarySoft,
    },
    list: {
      padding: 12,
      gap: 10,
    },
    row: {
      flexDirection: "row",
      alignItems: "center",
      gap: 10,
    },
    num: {
      width: 24,
      height: 24,
      borderRadius: 12,
      backgroundColor: COLORS.primary,
      alignItems: "center",
      justifyContent: "center",
    },
    numText: {
      ...TYPE.caption,
      fontWeight: "700",
      color: COLORS.onPrimary,
    },
    nameRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      flexWrap: "wrap",
    },
    name: {
      ...TYPE.bodyStrong,
      flexShrink: 1,
      color: COLORS.textPrimary,
    },
    meta: {
      ...TYPE.caption,
      color: COLORS.textSecondary,
    },
    routeBtn: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      backgroundColor: COLORS.primary,
      paddingHorizontal: 10,
      minHeight: Math.max(36, theme.touch.min - 8),
      borderRadius: RADIUS.md,
    },
    routeText: {
      ...TYPE.label,
      fontWeight: "700",
      color: COLORS.onPrimary,
    },
    nota: {
      ...TYPE.caption,
      color: COLORS.textMuted,
      paddingHorizontal: 14,
      paddingBottom: 12,
    },
  });
