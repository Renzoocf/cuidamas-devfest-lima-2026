const fs = require("fs");
const path = require("path");

const CSV_PATH = path.join(__dirname, "..", "src", "data", "data.csv");
const OUT_PATH = path.join(__dirname, "..", "src", "data", "cuidamas_datos_abiertos.json");

const ZONAS_DENGUE = new Set(["SATIPO", "CHANCHAMAYO"]);

const ALIAS_MASCULINOS = [
  "Mateo C.",
  "Liam V.",
  "Santiago R.",
  "Thiago M.",
  "Gael P.",
  "Lucas H.",
  "Dylan Q.",
  "Sebastián T.",
  "Bruno A.",
  "Nicolás G.",
];

const ALIAS_FEMENINOS = [
  "Valentina R.",
  "Camila S.",
  "Sofía M.",
  "Luciana P.",
  "Isabella T.",
  "Mía C.",
  "Antonella V.",
  "Valeria Q.",
  "Ximena L.",
  "Briana H.",
];

function limpiarTexto(valor) {
  if (!valor || valor === "NULL") return "";
  return String(valor).trim();
}

function redondear1(num) {
  return Math.round(num * 10) / 10;
}

function main() {
  const contenido = fs.readFileSync(CSV_PATH, "utf8");
  const lineas = contenido.split(/\r?\n/).filter((l) => l.trim().length > 0);

  if (lineas.length < 2) {
    throw new Error("El archivo CSV no contiene registros válidos.");
  }

  let totalRegistros = 0;
  let totalCompletos = 0;
  let totalIncompletos = 0;

  const statsProvincia = new Map();
  const estMap = new Map();
  const candidatos2025Incompletos = [];
  const candidatos2025Completos = [];

  for (let i = 1; i < lineas.length; i++) {
    const c = lineas[i].split(";");
    if (c.length < 52) continue;

    totalRegistros++;

    const anio = limpiarTexto(c[0]);
    const fechaNac = limpiarTexto(c[4]);
    const sexo = limpiarTexto(c[5]) || "M";
    const seguro = limpiarTexto(c[7]) || "SIS";
    const edadMeses = Number(c[10]) || 0;
    const pesoCnv = Number(c[12]) || null;

    const historialCred = [];
    let controlesCompletados = 0;

    for (let m = 1; m <= 11; m++) {
      const idxFecha = 13 + (m - 1) * 2;
      const idxVal = idxFecha + 1;
      const fechaRaw = limpiarTexto(c[idxFecha]);
      const completado = Number(c[idxVal]) === 1;
      if (completado) controlesCompletados++;

      historialCred.push({
        mes: m,
        completado,
        fecha: fechaRaw || null,
      });
    }

    const completo = controlesCompletados === 11;
    if (completo) {
      totalCompletos++;
    } else {
      totalIncompletos++;
    }

    const provincia = limpiarTexto(c[49]).toUpperCase();
    const distrito = limpiarTexto(c[50]).toUpperCase();
    const categoria = limpiarTexto(c[51]).toUpperCase();
    const renipress = limpiarTexto(c[35]) || limpiarTexto(c[45]);
    const nombreEst = limpiarTexto(c[37]);
    const microred = limpiarTexto(c[44]);
    const esZonaDengue = ZONAS_DENGUE.has(provincia);

    if (provincia) {
      if (!statsProvincia.has(provincia)) {
        statsProvincia.set(provincia, {
          provincia,
          total: 0,
          completos: 0,
          incompletos: 0,
          zona_priorizada_dengue: esZonaDengue,
        });
      }
      const sp = statsProvincia.get(provincia);
      sp.total++;
      if (completo) sp.completos++;
      else sp.incompletos++;
    }

    if (renipress && nombreEst) {
      if (!estMap.has(renipress)) {
        estMap.set(renipress, {
          renipress,
          nombre: nombreEst,
          provincia,
          distrito,
          categoria,
          microred,
          zona_priorizada_dengue: esZonaDengue,
          _atenciones: 0,
        });
      }
      estMap.get(renipress)._atenciones++;
    }

    if (anio === "2025" && nombreEst && provincia) {
      const registroBase = {
        sexo,
        fecha_nac: fechaNac,
        edad_meses: edadMeses,
        peso_nacimiento_g: pesoCnv,
        seguro,
        provincia,
        distrito,
        establecimiento_origen: nombreEst,
        categoria_establecimiento: categoria,
        zona_priorizada_dengue: esZonaDengue,
        controles_completados: controlesCompletados,
        controles_pendientes: 11 - controlesCompletados,
        estado_cred: completo ? "COMPLETO" : "INCOMPLETO",
        historial_cred: historialCred,
      };

      if (!completo && controlesCompletados >= 2 && controlesCompletados <= 9) {
        candidatos2025Incompletos.push(registroBase);
      } else if (completo) {
        candidatos2025Completos.push(registroBase);
      }
    }
  }

  const porProvincia = Array.from(statsProvincia.values())
    .map((p) => ({
      provincia: p.provincia,
      total: p.total,
      completos: p.completos,
      incompletos: p.incompletos,
      porcentaje_brecha: redondear1((p.incompletos / p.total) * 100),
      zona_priorizada_dengue: p.zona_priorizada_dengue,
    }))
    .sort((a, b) => b.total - a.total);

  // Seleccionar exactamente 60 establecimientos: al menos 3 por provincia, luego los de mayor volumen
  const todosEst = Array.from(estMap.values()).sort((a, b) => b._atenciones - a._atenciones);
  const seleccionadosEst = [];
  const usadosRen = new Set();

  for (const provObj of porProvincia) {
    const deProv = todosEst.filter((e) => e.provincia === provObj.provincia);
    for (const est of deProv.slice(0, 3)) {
      if (seleccionadosEst.length < 60 && !usadosRen.has(est.renipress)) {
        seleccionadosEst.push(est);
        usadosRen.add(est.renipress);
      }
    }
  }

  for (const est of todosEst) {
    if (seleccionadosEst.length >= 60) break;
    if (!usadosRen.has(est.renipress)) {
      seleccionadosEst.push(est);
      usadosRen.add(est.renipress);
    }
  }

  const establecimientosSalud = seleccionadosEst.map(({ _atenciones, ...rest }) => rest);

  // Seleccionar exactamente 20 pacientes demo de 2025: 12 incompletos + 8 completos
  const pacientesElegidos = [];
  const usadosKey = new Set();

  function tomarDe(lista, provinciaObjetivo, cantidad, spread = 1) {
    const filtrados = lista.filter((p) => p.provincia === provinciaObjetivo);
    let tomados = 0;
    for (let idx = 0; idx < filtrados.length && tomados < cantidad; idx += spread) {
      const p = filtrados[idx];
      const key = `${p.provincia}|${p.distrito}|${p.fecha_nac}|${p.controles_completados}|${p.establecimiento_origen}`;
      if (!usadosKey.has(key)) {
        usadosKey.add(key);
        pacientesElegidos.push(p);
        tomados++;
      }
    }
    if (tomados < cantidad) {
      for (const p of filtrados) {
        if (tomados >= cantidad) break;
        const key = `${p.provincia}|${p.distrito}|${p.fecha_nac}|${p.controles_completados}|${p.establecimiento_origen}`;
        if (!usadosKey.has(key)) {
          usadosKey.add(key);
          pacientesElegidos.push(p);
          tomados++;
        }
      }
    }
  }

  // 12 incompletos variados: 3 SATIPO, 3 CHANCHAMAYO, 2 HUANCAYO, 1 TARMA, 1 JAUJA, 1 CHUPACA, 1 CONCEPCION
  tomarDe(candidatos2025Incompletos, "SATIPO", 3, 25);
  tomarDe(candidatos2025Incompletos, "CHANCHAMAYO", 3, 25);
  tomarDe(candidatos2025Incompletos, "HUANCAYO", 2, 40);
  tomarDe(candidatos2025Incompletos, "TARMA", 1, 15);
  tomarDe(candidatos2025Incompletos, "JAUJA", 1, 15);
  tomarDe(candidatos2025Incompletos, "CHUPACA", 1, 15);
  tomarDe(candidatos2025Incompletos, "CONCEPCION", 1, 15);

  for (const p of candidatos2025Incompletos) {
    if (pacientesElegidos.length >= 12) break;
    const key = `${p.provincia}|${p.distrito}|${p.fecha_nac}|${p.controles_completados}|${p.establecimiento_origen}`;
    if (!usadosKey.has(key)) {
      usadosKey.add(key);
      pacientesElegidos.push(p);
    }
  }

  // 8 completos variados
  tomarDe(candidatos2025Completos, "HUANCAYO", 2, 40);
  tomarDe(candidatos2025Completos, "SATIPO", 2, 25);
  tomarDe(candidatos2025Completos, "CHANCHAMAYO", 1, 25);
  tomarDe(candidatos2025Completos, "TARMA", 1, 15);
  tomarDe(candidatos2025Completos, "JAUJA", 1, 15);
  tomarDe(candidatos2025Completos, "JUNIN", 1, 10);

  for (const p of candidatos2025Completos) {
    if (pacientesElegidos.length >= 20) break;
    const key = `${p.provincia}|${p.distrito}|${p.fecha_nac}|${p.controles_completados}|${p.establecimiento_origen}`;
    if (!usadosKey.has(key)) {
      usadosKey.add(key);
      pacientesElegidos.push(p);
    }
  }

  let idxM = 0;
  let idxF = 0;
  const pacientesDemo = pacientesElegidos.map((p, index) => {
    const id = `PAC-${String(index + 1).padStart(3, "0")}`;
    const esF = p.sexo === "F";
    const alias = esF
      ? ALIAS_FEMENINOS[idxF++ % ALIAS_FEMENINOS.length]
      : ALIAS_MASCULINOS[idxM++ % ALIAS_MASCULINOS.length];
    return {
      id,
      alias,
      ...p,
    };
  });

  const salida = {
    fuente: {
      entidad: "DIRESA Junín - Datos Abiertos Perú (datosabiertos.gob.pe)",
      periodo: "2024-2025",
      descripcion: "Controles de Crecimiento y Desarrollo (CRED) en menores de 1 año",
    },
    resumen_estadistico: {
      total_registros: totalRegistros,
      total_completos: totalCompletos,
      total_incompletos: totalIncompletos,
      porcentaje_brecha: redondear1((totalIncompletos / totalRegistros) * 100),
      zonas_priorizadas_dengue: ["SATIPO", "CHANCHAMAYO"],
      por_provincia: porProvincia,
    },
    establecimientos_salud: establecimientosSalud,
    pacientes_demo: pacientesDemo,
  };

  fs.writeFileSync(OUT_PATH, JSON.stringify(salida, null, 2), "utf8");

  const demoInc = pacientesDemo.filter((p) => p.estado_cred === "INCOMPLETO").length;
  const demoComp = pacientesDemo.filter((p) => p.estado_cred === "COMPLETO").length;
  console.log("JSON generado en:", OUT_PATH);
  console.log("total_registros:", salida.resumen_estadistico.total_registros);
  console.log("total_completos:", salida.resumen_estadistico.total_completos);
  console.log("total_incompletos:", salida.resumen_estadistico.total_incompletos);
  console.log("porcentaje_brecha:", salida.resumen_estadistico.porcentaje_brecha);
  console.log("establecimientos_salud:", salida.establecimientos_salud.length);
  console.log("pacientes_demo:", salida.pacientes_demo.length, `(incompletos: ${demoInc}, completos: ${demoComp})`);
}

main();
