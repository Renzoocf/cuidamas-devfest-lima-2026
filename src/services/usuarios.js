import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Crypto from "expo-crypto";

// Cuentas registradas en ESTE dispositivo (demo del hackatón: no hay servidor).
// Nunca se envían a la IA ni a servicios externos. La contraseña se guarda
// como hash SHA-256 con sal, no en texto plano.
const CLAVE = "cuidamas.usuarios.v1";

export const TIPOS_DOCUMENTO = ["DNI", "CE", "Pasaporte"];

export function limpiarDocumento(doc) {
  return String(doc || "").replace(/\s+/g, "").toUpperCase();
}

/** Teléfono celular peruano: 9 dígitos que empiezan en 9. Devuelve solo dígitos. */
export function limpiarTelefono(tel) {
  const d = String(tel || "").replace(/\D/g, "");
  return d.startsWith("51") && d.length === 11 ? d.slice(2) : d;
}

export function telefonoValido(tel) {
  return /^9\d{8}$/.test(limpiarTelefono(tel));
}

export function documentoValido(tipo, doc) {
  const d = limpiarDocumento(doc);
  if (tipo === "DNI") return /^\d{8}$/.test(d);
  return /^[A-Z0-9]{6,12}$/.test(d);
}

/** Para mostrar sin exponer el número completo: 987 *** 321. */
export function enmascararTelefono(tel) {
  const d = limpiarTelefono(tel);
  return d.length === 9 ? `${d.slice(0, 3)} *** ${d.slice(6)}` : "—";
}

export function enmascararDocumento(doc) {
  const d = limpiarDocumento(doc);
  return d.length > 4 ? `${"•".repeat(d.length - 3)}${d.slice(-3)}` : d;
}

async function hashContrasena(contrasena, sal) {
  return Crypto.digestStringAsync(
    Crypto.CryptoDigestAlgorithm.SHA256,
    `${sal}:${contrasena}`
  );
}

export async function listarUsuarios() {
  try {
    const raw = await AsyncStorage.getItem(CLAVE);
    const lista = raw ? JSON.parse(raw) : [];
    return Array.isArray(lista) ? lista : [];
  } catch {
    return [];
  }
}

async function guardar(lista) {
  await AsyncStorage.setItem(CLAVE, JSON.stringify(lista));
}

/**
 * Registra una cuenta de familia. Devuelve el usuario sin datos sensibles
 * (sin hash ni sal). Lanza Error con un mensaje para mostrar si algo falla.
 */
export async function registrarUsuario({
  nombre,
  tipoDocumento = "DNI",
  documento,
  telefono,
  provincia,
  distrito,
  ubicacionAproximada = null, // { lat, lng } redondeados, opcional
  contrasena,
  aceptaAvisos = false,
  bebe = null, // { nombre, sexo, fechaNacimiento, controles, seguro }
}) {
  const doc = limpiarDocumento(documento);
  const lista = await listarUsuarios();
  if (lista.some((u) => u.documento === doc)) {
    throw new Error("Ya existe una cuenta con ese documento. Inicia sesión.");
  }
  const sal = Crypto.randomUUID();
  const usuario = {
    id: Crypto.randomUUID(),
    nombre: String(nombre).trim(),
    tipoDocumento,
    documento: doc,
    telefono: limpiarTelefono(telefono),
    provincia,
    distrito: distrito || null,
    ubicacionAproximada,
    aceptaAvisos: Boolean(aceptaAvisos),
    bebe: bebe
      ? {
          nombre: String(bebe.nombre || "").trim(),
          sexo: bebe.sexo || null,
          fechaNacimiento: bebe.fechaNacimiento || null,
          controles: Number(bebe.controles) || 0,
          seguro: bebe.seguro || null,
        }
      : null,
    rol: "paciente",
    creado: Date.now(),
    sal,
    hash: await hashContrasena(contrasena, sal),
  };
  await guardar([...lista, usuario]);
  return publico(usuario);
}

/** Verifica documento + contraseña. Devuelve el usuario público o null si no coincide. */
export async function iniciarSesion(documento, contrasena) {
  const doc = limpiarDocumento(documento);
  const usuario = (await listarUsuarios()).find((u) => u.documento === doc);
  if (!usuario) return null;
  const hash = await hashContrasena(contrasena, usuario.sal);
  return hash === usuario.hash ? publico(usuario) : false;
}

/** Datos sin secretos, para la sesión y el panel administrativo. */
export function publico({ sal, hash, ...resto }) {
  return { ...resto, identificador: resto.documento };
}

export async function listarUsuariosPublicos() {
  return (await listarUsuarios()).map(publico);
}
