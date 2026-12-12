# CuidaMás · Seguimiento CRED y Vacunación con IA (ODS 3)

Aplicación móvil desarrollada en **React Native (Expo)** para el **Hackathon DevFest Lima 2026** (Track: *IA para Impacto Social — ODS 3: Salud y Bienestar*) por el equipo **Osos trabajadores**.

CuidaMás centraliza el seguimiento de Controles de Crecimiento y Desarrollo (**CRED**) y el esquema de vacunación del **MINSA** en Perú, utiliza **Gemma 4** como motor central de razonamiento clínico-preventivo y cruza Datos Abiertos oficiales de **DIRESA Junín** para emitir alertas epidemiológicas (Dengue y Fiebre Amarilla) y recomendar establecimientos de salud autorizados (**IPRESS**).

---

## Datos Abiertos e Impacto

A partir del dataset oficial de `datosabiertos.gob.pe` (DIRESA Junín, 2024–2025) procesado en `src/data/cuidamas_datos_abiertos.json`:

- **19,686** registros de menores de 1 año analizados.
- **7,790** controles CRED incompletos (**39.6%** de brecha regional).
- **60** establecimientos **IPRESS** reales con código `RENIPRESS`, categoría (`I-1` a `II-2`), distrito, provincia y marca de zona priorizada de Dengue.
- **20** perfiles demo anonimizados de 2025 (**12 incompletos** y **8 completos**) con su historial CRED mes a mes.
- Zonas priorizadas de Dengue y Fiebre Amarilla: **Satipo** y **Chanchamayo**.

---

## Motor de IA (`src/services/cuidamasAI.js`)

Integración directa con la **API REST de Google AI Studio** mediante `fetch` nativo (sin SDKs pesados para máxima compatibilidad con Expo Go):

- **Modelo por defecto:** `gemma-4-31b-it` (soporta texto, análisis multimodal de fotos de carné de vacunación y salida JSON estructurada; configurable también a `gemma-4-26b-a4b-it` o `gemini-2.5-flash`).
- **Razonamiento preventivo:** interpreta historiales incompletos o consultas ciudadanas libres, detecta la provincia/distrito, evalúa dosis faltantes según el esquema MINSA (0–15 meses) y genera un **plan de puesta al día (*catch-up*)**.
- **Resiliencia:** validación de API Key, timeout controlado (`25s` con `AbortController`) y *fallback* automático a texto plano si el modelo no responde en JSON.

---

## Funcionalidades del MVP

### 1. Dos modos de uso desde el login
- **Modo Paciente (Ciudadano):**
  - **Mi Salud:** progreso CRED, próximo control pendiente, próximas vacunas por verificar y alerta epidemiológica de su provincia.
  - **Mi Carné:** foto editable del niño, curva de seguimiento CRED (`react-native-svg`) y esquema completo de vacunación MINSA.
- **Modo Promotor / Admin:**
  - **Inicio:** panel de impacto con la brecha del **39.6%** y desglose por provincia en Junín.
  - **Pacientes:** lista filtrable (*Todos*, *Incompletos*, *Completos*, *Zona Dengue*) con tira de 11 meses CRED, acceso a **Ficha CRED** y análisis directo con IA.

### 2. Asistente CuidaMás IA
- Análisis sobre paciente seleccionado o consulta libre.
- Prompts rápidos y adjunto de foto del carné (`expo-image-picker` con compresión ligera para gama baja).
- Tarjetas visuales de nivel de riesgo, alerta epidemiológica, pendientes, plan *catch-up* paso a paso e IPRESS recomendados.

### 3. Mapa y Directorio IPRESS (`Centros`)
- Mapa real interactivo con **OpenStreetMap + Leaflet** (vía `react-native-webview` en móvil y `iframe` en Web, sin API Key).
- Actualización de pines sin recargar el mapa y botón **Ocultar/Mostrar mapa** para ahorro de RAM y datos en teléfonos de gama baja.
- Buscador con *debounce*, filtro por provincia, filtro *Solo zona Dengue* y botón **Cómo llegar** a Google Maps.

---

## Arquitectura del Proyecto

```text
cuidamas-app/
├── App.js                              # Navegación por rol (Paciente / Promotor) y tabs
├── app.json                            # Configuración de Expo
├── .env.example                        # Plantilla de variables de entorno
├── scripts/
│   └── procesar_datos_abiertos.js      # Procesamiento del CSV oficial a JSON liviano
└── src/
    ├── components/
    │   ├── HeaderBar.js                # Encabezado institucional CM + cierre de sesión
    │   ├── MapaCentrosJunin.js         # Mapa interactivo OpenStreetMap + Leaflet
    │   └── StatusBadge.js              # Insignias de estado reutilizables
    ├── constants/
    │   └── theme.js                    # Paleta institucional (azul profundo y esmeralda)
    ├── data/
    │   └── cuidamas_datos_abiertos.json
    ├── screens/
    │   ├── LoginScreen.js              # Inicio de sesión con selector de rol
    │   ├── RegisterScreen.js           # Registro rápido por provincia
    │   ├── DashboardScreen.js          # Estadísticas DIRESA Junín (Admin)
    │   ├── MiSaludScreen.js            # Inicio personal (Paciente)
    │   ├── PacientesScreen.js          # Lista y filtros de pacientes demo
    │   ├── PerfilPacienteScreen.js     # Ficha CRED, foto, diagrama SVG y vacunas
    │   ├── AsistenteIAScreen.js        # Motor IA multimodal y plan catch-up
    │   └── CentrosScreen.js            # Buscador, mapa y directorio de 60 IPRESS
    └── services/
        └── cuidamasAI.js               # Cliente REST Google AI Studio (Gemma 4 / Gemini)
```

---

## Instalación y Ejecución Local

1. **Instalar dependencias:**
   ```bash
   npm install
   ```

2. **Configurar la API Key de Google AI Studio:**
   Copia `.env.example` a `.env` y coloca tu clave:
   ```env
   EXPO_PUBLIC_GEMINI_API_KEY=tu_api_key_de_google_ai_studio_aqui
   ```

3. **Iniciar el proyecto:**
   - Para abrir en **Expo Go** (Android / iOS):
     ```bash
     npx expo start
     ```
   - Para abrir en **navegador Web**:
     ```bash
     npx expo start --web
     ```

---

## Ejecución con Docker

Requiere Docker Desktop (BuildKit habilitado por defecto). Detalle de la arquitectura, las decisiones y las pruebas en [`docs/DOCKER.md`](docs/DOCKER.md). El `Dockerfile` es multi-stage:

| Target    | Qué hace                                                     | Puerto |
|-----------|--------------------------------------------------------------|--------|
| `runtime` | `expo export --platform web` servido por nginx sin privilegios | 8080   |
| `dev`     | Servidor Metro/Expo con hot reload (Expo Go + web)           | 8081   |

### Web de producción

```bash
docker compose up --build web
```

Abre <http://localhost:8080>. La API key se toma de `EXPO_PUBLIC_GEMINI_API_KEY` (del `.env` o del entorno) y se pasa como **BuildKit secret**, así no queda en las capas ni en `docker history`.

> ⚠️ Toda variable `EXPO_PUBLIC_*` queda **incrustada en el bundle JS** que descarga el navegador. No publiques esta imagen con una key real: usa una key restringida o mueve la llamada a un backend/proxy.

### Desarrollo (Expo Go en el celular)

```powershell
# PowerShell (Windows)
$env:HOST_LAN_IP = "192.168.1.20"; docker compose --profile dev up --build dev
```

```bash
# bash (macOS / Linux)
HOST_LAN_IP=192.168.1.20 docker compose --profile dev up --build dev
```

`HOST_LAN_IP` es la IP de tu PC en la red Wi‑Fi (en Windows: `ipconfig`). Escanea el QR con Expo Go; el celular y la PC deben estar en la misma red. Los cambios en el código se recargan en caliente (bind mount con polling).
