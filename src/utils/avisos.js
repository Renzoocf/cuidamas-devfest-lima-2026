import { Linking } from "react-native";
import { limpiarTelefono } from "../services/usuarios";

// Avisos a familias: el promotor abre WhatsApp con el mensaje ya escrito y lo
// envía él mismo. La app no envía mensajes automáticos ni usa servicios externos.

export function urlWhatsApp(telefono, mensaje) {
  const texto = encodeURIComponent(mensaje || "");
  const numero = limpiarTelefono(telefono);
  return numero
    ? `https://wa.me/51${numero}?text=${texto}`
    : `https://wa.me/?text=${texto}`;
}

export function abrirWhatsApp(telefono, mensaje) {
  return Linking.openURL(urlWhatsApp(telefono, mensaje));
}

export function mensajeRecordatorio({ nombre, provincia, establecimiento }) {
  const saludo = nombre ? `Hola, ${nombre.split(" ")[0]}.` : "Hola.";
  const lugar = establecimiento
    ? ` en ${establecimiento}`
    : provincia
      ? ` en tu establecimiento de ${provincia}`
      : "";
  return `${saludo} Te escribimos de CuidaMás (DIRESA Junín). Tu bebé tiene controles CRED o vacunas pendientes. Acércate${lugar} con su carné y tu DNI; la atención es gratuita con SIS.`;
}
