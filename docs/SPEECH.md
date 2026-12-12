# Speech · CuidaMás (DevFest Lima 2026)

Track: IA para Impacto Social — ODS 3: Salud y Bienestar · Equipo Osos trabajadores

> Todas las cifras salen del dataset de Datos Abiertos de DIRESA Junín (2024–2025) que usa la app.
> Tiempos aproximados a ritmo de presentación (unas 130 palabras por minuto).

---

## Versión de 3 minutos

### 1. Gancho (≈20 s)

En Junín, de cada diez registros de bebés menores de un año, **cuatro** no completaron sus controles de crecimiento y desarrollo.

No es una estimación. Son **7,790** de **19,686** registros oficiales de DIRESA Junín: una brecha del **39.6%**.

### 2. El problema (≈35 s)

El control CRED es donde se detectan a tiempo la desnutrición, la anemia y los retrasos en el desarrollo. También es donde se ponen las vacunas.

Pero una mamá en Satipo o en Chanchamayo no tiene a quién preguntar qué vacuna le falta a su bebé ni a qué establecimiento ir. Y esas dos provincias son, además, zona priorizada de dengue y fiebre amarilla.

El carné está en papel, el esquema del MINSA cambia y el promotor de salud recorre comunidades sin señal y con una lista en un cuaderno.

### 3. La solución (≈45 s)

**CuidaMás** es una app para dos personas:

- **La familia** ve en su celular cuántos controles lleva su bebé, qué vacunas le faltan y cuál es el próximo paso. Recibe alertas si vive en una zona de riesgo.
- **El promotor de salud** ve la brecha por provincia, la lista de niños con controles pendientes y la ficha de cada uno.

El corazón es un **asistente con IA de Google** (Gemini 3.5 Flash-Lite, con Gemma 4 de respaldo). Con el historial del niño, o con una foto del carné, arma un **plan para ponerse al día** según el esquema del MINSA. Le dice a la familia qué hacer, en qué orden y a cuál de los **60 establecimientos** autorizados de Junín puede ir. Y es una conversación: recuerda lo que ya hablaron, así que la familia puede repreguntar sin empezar de cero.

### 4. Demo (≈50 s)

> Recorrido sugerido; ver el guion de demo abajo.

1. Entro como promotor: la brecha del 39.6% y las provincias ordenadas de mayor a menor.
2. Abro una paciente de Satipo: 2 de 11 controles, vive en zona de dengue.
3. Le pido a la IA un plan: me devuelve el riesgo, las vacunas pendientes, los pasos, dónde atenderse y a qué meta del ODS 3 aporta. Luego repregunto «¿cuál era el paso 3?» y lo recuerda.
4. En Centros filtro por lo que necesito, por ejemplo «Parto e internamiento», y por zona, y abro «Cómo llegar».

### 5. Por qué funciona (≈20 s)

- **Datos abiertos reales**, no datos inventados.
- **Una sola base de código** para Android, iOS y web, con Expo.
- **Pensada para el campo**: un modo para el promotor con letra más grande, botones grandes y alto contraste.
- **Lista para desplegar**: corre en un contenedor Docker de 85 MB.
- **Alineada al ODS 3**: apunta a las metas 3.2 (muertes evitables en menores de 5 años), 3.3 (dengue), 3.8 y 3.b (acceso a servicios y vacunas) y 3.d (alerta temprana).

### 6. Cierre (≈15 s)

Cada control que se completa es un bebé al que se le detecta un problema a tiempo.

CuidaMás no reemplaza al personal de salud: le da a la familia y al promotor la misma información, en el mismo lugar y en el momento en que la necesitan.

**Queremos cerrar ese 39.6%. Empezando por Junín.** Gracias.

---

## Versión de 1 minuto (elevator pitch)

En Junín, el 39.6% de los registros de bebés menores de un año no completó sus controles CRED: son 7,790 de 19,686 registros oficiales.

CuidaMás es una app web y móvil que le muestra a cada familia qué controles y vacunas le faltan a su bebé, a qué establecimiento ir y si vive en una zona de riesgo de dengue.

El promotor de salud ve la brecha por provincia y qué niños necesitan visita.

Con IA de Google, la app convierte el historial del niño, o una foto del carné, en un plan paso a paso para ponerse al día según el esquema del MINSA.

Todo con datos abiertos reales de DIRESA Junín y 60 establecimientos autorizados.

Queremos cerrar esa brecha, empezando por Junín.

---

## Guion de demo (paso a paso)

| Paso | Qué tocar | Qué decir |
|---|---|---|
| 1 | Login → «Promotor / Admin» → «Iniciar sesión con Google (Demo)» | «Así lo ve un promotor de DIRESA.» |
| 2 | Inicio | «39.6% de brecha. Huancayo, Chupaca y Satipo encabezan; Satipo además es zona de dengue.» |
| 3 | Pacientes → Valentina R. → «Ver ficha» | «2 de 11 controles. Vive en zona priorizada de dengue y fiebre amarilla.» |
| 4 | «Plan con IA» → sugerencia «Crear un plan…» → Enviar | «La IA evalúa el riesgo, arma el plan y cita sus fuentes: ONU, OMS, MINSA y los datos abiertos.» |
| 4b | Escribir «¿Y si me mudo a Huancayo, a dónde lo llevo?» | «Recuerda la conversación: solo enviamos la pregunta nueva, no todo el historial.» |
| 5 | Centros → «Parto e internamiento» → Satipo | «18 establecimientos ofrecen ese servicio; en Satipo filtro por distrito y abro "Cómo llegar".» |
| 6 | Cerrar sesión → entrar como paciente | «Y así lo ve la mamá: su avance, sus vacunas pendientes y la alerta de su provincia.» |

**Plan B si falla la IA:** si Gemini 3.5 Flash-Lite falla o está saturado, la app pasa sola a Gemma 4 y el pie de la respuesta indica qué modelo respondió; dilo como una ventaja: «el servicio no se cae». Si no hay internet, aparece un mensaje claro y sigues con Centros y la Ficha, que no dependen del modelo.

---

## Preguntas probables del jurado

- **¿Los datos son reales?** Sí: el dataset de controles CRED en menores de 1 año de DIRESA Junín (2024–2025), publicado en datosabiertos.gob.pe. Los 20 perfiles de la demo están anonimizados.
- **¿La IA puede equivocarse?** Sí. Por eso se presenta como orientación preventiva, deja el modelo indicado y recomienda confirmar en el establecimiento. No diagnostica.
- **¿Qué pasa con la privacidad?** La demo usa datos anonimizados. Una versión real tendría que cumplir la Ley 29733 de protección de datos personales y alojarse en infraestructura autorizada.
- **¿Funciona sin internet?** Los datos de fichas, brecha y directorio vienen incluidos en la app. El mapa y el asistente IA sí necesitan conexión. El modo sin conexión completo para el promotor es el siguiente paso.
- **¿Las especialidades de los centros son reales?** Son referenciales: se deducen de la categoría MINSA de cada establecimiento (I-1 a II-2), y la app lo indica.
- **¿Cómo escala?** Hoy cubre Junín. El mismo flujo sirve para cualquier región que publique sus datos CRED en datos abiertos.

---

## Cómo se alinea con el ODS 3 (Salud y bienestar)

Referencia: [Objetivo 3 de la ONU](https://www.un.org/sustainabledevelopment/es/health/). CuidaMás no cubre todo el ODS 3. Se enfoca en las metas donde el seguimiento CRED y las vacunas tienen efecto directo:

| Meta ODS 3 | Qué pide (resumen) | Qué hace CuidaMás |
|---|---|---|
| **3.2** | Acabar con las muertes evitables de recién nacidos y menores de 5 años | Detecta a los bebés con controles CRED incompletos (39.6% en Junín) y le da a cada familia un plan para ponerse al día |
| **3.3** | Acabar con las epidemias y combatir las enfermedades transmisibles, incluidas las tropicales desatendidas | Alerta de dengue y fiebre amarilla por provincia, con prevención concreta y el recordatorio de la vacuna antiamarílica |
| **3.8** | Cobertura sanitaria universal: acceso a servicios esenciales y a vacunas | Directorio de 60 establecimientos con filtros por servicio y zona, «Cómo llegar» y referencia al SIS |
| **3.b** | Acceso a vacunas y medicamentos esenciales | Lista de vacunas pendientes según el esquema MINSA y dónde aplicarlas |
| **3.d** | Alerta temprana y gestión de riesgos para la salud | Tablero para el promotor con la brecha por provincia, de mayor a menor, y las zonas priorizadas |

**Frase para el pitch:** «CuidaMás ataca la meta 3.2 del ODS 3: muertes evitables en menores de 5 años. Cada control CRED que se recupera es un problema detectado a tiempo.»

**Lo que no cubre (si preguntan):** mortalidad materna (3.1), enfermedades no transmisibles y salud mental (3.4), ni personal sanitario (3.c). Son extensiones posibles, no parte de esta versión.

---

## Cómo funciona el asistente (para preguntas técnicas)

- **Modelo:** Gemini 3.5 Flash-Lite como principal (responde en 2 a 8 s) y Gemma 4 (31B) como respaldo automático si el principal falla o está saturado.
- **Memoria:** usa la Interactions API de Google. El primer mensaje envía el contexto (esquema MINSA, datos de Junín, metas ODS 3, paciente y establecimientos). Desde el segundo, solo se envía la pregunta nueva y el id de la conversación, porque el historial queda guardado del lado de Google. Si el usuario menciona otra provincia, se agrega solo el contexto de esa provincia.
- **Respuestas que contestan lo que se pregunta:** si se pide un plan, devuelve el plan completo; si es otra pregunta, responde directo, sin repetir el plan.
- **Fuentes:** la IA solo puede citar fuentes de una lista cerrada (ONU ODS 3, Informe de los ODS 2023, OMS, MINSA y DIRESA Junín), así no inventa enlaces. Las metas ODS 3 que muestra vienen del texto oficial de la ONU.

---

## Novedades para mencionar en la demo

- **Conversaciones guardadas:** cada consulta queda en el historial del dispositivo (panel lateral en web). Se puede abrir una nueva sin perder las anteriores.
- **Ubicación y mapa:** con «Compartir mi ubicación», la app muestra en un mapa los establecimientos más cercanos y arma la ruta en Google Maps desde donde está la familia. Al asistente solo le llega el distrito aproximado, no la ubicación exacta.
- **Asistente para promotores:** en modo admin, el asistente prioriza provincias, arma rutas de visita, resume para el informe a DIRESA y redacta avisos para familias que el promotor envía por WhatsApp.
- **Registro de familias:** nombre, documento, teléfono, ubicación y contraseña. El teléfono sirve para que el promotor envíe avisos, solo si la familia lo aceptó. Los datos quedan en el dispositivo y la contraseña se guarda cifrada (hash).
- **Panel del promotor:** estadísticas de brecha, establecimientos por categoría, pacientes por avance de controles, prioridad de visita y familias registradas con aviso por WhatsApp.

**Frase para el jurado (privacidad):** «Los datos de las familias no salen del dispositivo y nunca se envían a la IA; los avisos los envía una persona, con el consentimiento de la familia.»
