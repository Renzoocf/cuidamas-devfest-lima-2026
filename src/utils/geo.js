import datosAbiertos from "../data/cuidamas_datos_abiertos.json";

// Coordenadas reales (lat, lng) de distritos y capitales de provincia en Junín, Perú
export const COORD_DISTRITOS = {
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

const CENTRO_JUNIN = { lat: -11.55, lng: -75.2 };

/** Coordenadas aproximadas de un establecimiento: centro de su distrito o provincia. */
export function coordsDeCentro(centro) {
  return (
    COORD_DISTRITOS[centro?.distrito] ||
    COORD_DISTRITOS[centro?.provincia] ||
    CENTRO_JUNIN
  );
}

/** Distancia en km entre dos puntos (fórmula de Haversine). */
export function distanciaKm(a, b) {
  const rad = (g) => (g * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(h));
}

/** Establecimientos más cercanos a un punto, con su distancia aproximada. */
export function centrosCercanos(punto, cantidad = 5) {
  return datosAbiertos.establecimientos_salud
    .map((c) => ({ ...c, distanciaKm: distanciaKm(punto, coordsDeCentro(c)) }))
    .sort((a, b) => a.distanciaKm - b.distanciaKm)
    .slice(0, cantidad);
}

const norm = (t) =>
  String(t || "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toUpperCase()
    .replace(/\s+/g, " ")
    .trim();

// "II-1" > "I-4" > "I-3"…: mayor capacidad resolutiva primero.
function pesoCategoria(cat) {
  const m = /^(I{1,3})-(\d)/.exec(norm(cat));
  return m ? m[1].length * 10 + Number(m[2]) : 0;
}

/**
 * Establecimientos de un distrito (o, si no hay, de su provincia). Si se da un
 * origen se ordenan por distancia; si no, por categoría.
 */
export function centrosDeZona(zona, provincia, origen, cantidad = 3) {
  const z = norm(zona);
  const p = norm(provincia);
  const lista = datosAbiertos.establecimientos_salud;
  let candidatos = z ? lista.filter((c) => norm(c.distrito) === z) : [];
  if (!candidatos.length && z) candidatos = lista.filter((c) => norm(c.provincia) === z);
  if (!candidatos.length && p) candidatos = lista.filter((c) => norm(c.provincia) === p);
  return candidatos
    .map((c) => ({
      ...c,
      distanciaKm: origen
        ? Math.round(distanciaKm(origen, coordsDeCentro(c)) * 10) / 10
        : null,
    }))
    .sort((a, b) =>
      origen
        ? a.distanciaKm - b.distanciaKm
        : pesoCategoria(b.categoria) - pesoCategoria(a.categoria)
    )
    .slice(0, cantidad);
}

/**
 * Resume una ubicación sin exponer coordenadas: distrito y provincia del
 * establecimiento más cercano y los centros cercanos con distancia redondeada.
 */
export function resumirUbicacion(punto) {
  const cercanos = centrosCercanos(punto, 5);
  const primero = cercanos[0];
  return {
    lat: punto.lat,
    lng: punto.lng,
    precisionM: punto.precisionM ?? null,
    distrito: primero?.distrito || null,
    provincia: primero?.provincia || null,
    fueraDeJunin: !primero || primero.distanciaKm > 60,
    cercanos: cercanos.map((c) => ({
      renipress: c.renipress,
      nombre: c.nombre,
      categoria: c.categoria,
      distrito: c.distrito,
      provincia: c.provincia,
      zona_priorizada_dengue: c.zona_priorizada_dengue,
      distanciaKm: Math.round(c.distanciaKm * 10) / 10,
    })),
  };
}

/** Busca en el directorio un establecimiento por nombre (como lo escribe la IA). */
export function buscarCentroPorNombre(nombre, distrito) {
  const norm = (t) =>
    String(t || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toUpperCase()
      .replace(/\s+/g, " ")
      .trim();
  const n = norm(nombre);
  if (!n) return null;
  const lista = datosAbiertos.establecimientos_salud;
  const exactos = lista.filter((c) => norm(c.nombre) === n);
  if (exactos.length) {
    return exactos.find((c) => norm(c.distrito) === norm(distrito)) || exactos[0];
  }
  return lista.find((c) => n.includes(norm(c.nombre)) || norm(c.nombre).includes(n)) || null;
}

/** Enlace de Google Maps: ruta desde la ubicación (si la hay) hasta el establecimiento. */
export function urlComoLlegar(centro, origen) {
  const destino = encodeURIComponent(
    `${centro.nombre} ${centro.distrito || ""} ${centro.provincia || ""} Junin Peru`
  );
  if (origen?.lat != null && origen?.lng != null) {
    return `https://www.google.com/maps/dir/?api=1&origin=${origen.lat},${origen.lng}&destination=${destino}`;
  }
  return `https://www.google.com/maps/search/?api=1&query=${destino}`;
}
