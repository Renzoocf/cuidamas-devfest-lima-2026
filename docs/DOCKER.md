# Dockerización de CuidaMás

**TL;DR:** la app se empaqueta como web estática (`expo export`) y se sirve con nginx sin privilegios en el puerto **8080** (imagen de **85 MB**). Para desarrollo hay un perfil aparte con Metro/Expo en el **8081**. Se probó en local el 12/12/2026: contenedor `healthy`, la UI carga y funciona, y no hay errores en consola.

- Rama: `jcenturion` (a partir de `main`)
- Requisitos: Docker Desktop con BuildKit (Docker 29.1.2 en la prueba)

---

## 1. Archivos creados

| Archivo | Propósito |
|---|---|
| [`Dockerfile`](../Dockerfile) | Build multi-stage: `deps` → `dev` / `build` → `runtime` |
| [`compose.yaml`](../compose.yaml) | Servicio `web` (producción) y `dev` (perfil opcional) |
| [`.dockerignore`](../.dockerignore) | Deja fuera del contexto `.env`, credenciales, `node_modules`, `.git`, el CSV crudo y la documentación |
| [`docker/nginx.conf`](../docker/nginx.conf) | Servidor web: SPA fallback, gzip, caché y `/healthz` |
| [`docker/security-headers.conf`](../docker/security-headers.conf) | Headers de seguridad compartidos (`nosniff`, `Referrer-Policy`) |
| [`README.md`](../README.md) | Sección «Ejecución con Docker» |

## 2. Arquitectura de la imagen

```text
node:24.11-slim  ── deps     npm ci (lockfile, con cache mount de npm)
                    ├─ dev      expo start --lan            → puerto 8081
                    └─ build    expo export --platform web  → /app/dist
nginx-unprivileged:1.29-alpine ── runtime   sirve /dist     → puerto 8080
```

| Stage | Base | Para qué sirve |
|---|---|---|
| `deps` | `node:24.11-slim` | Instala dependencias una sola vez; `package.json` y el lock se montan con bind y no se copian |
| `dev` | `node:24.11-slim` | Metro bundler para Expo Go o web con hot reload; usuario `node` |
| `build` | `node:24.11-slim` | Genera el bundle web estático |
| `runtime` | `nginxinc/nginx-unprivileged:1.29-alpine` | Imagen final de 85 MB, usuario `101`, con `HEALTHCHECK` |

## 3. Decisiones tomadas

- **Node 24:** el lockfile exige `node ^22.13 || ^24.3` (Metro/React Native 0.88). Se usa `slim` (glibc) en lugar de `alpine` para evitar problemas con binarios nativos del toolchain.
- **Web estática + nginx** en vez de correr Metro en producción: la imagen es más liviana, no lleva Node en runtime y sirve un build reproducible.
- **API key de Gemini como BuildKit secret** (`gemini_api_key`): no queda en capas ni en `docker history`. Compose la lee de `EXPO_PUBLIC_GEMINI_API_KEY` (shell o `.env`).
- **Hardening en compose:** `read_only: true`, `tmpfs: /tmp`, `no-new-privileges`, usuario no root y `server_tokens off`.
- **Headers de seguridad en un snippet:** en nginx, un `add_header` dentro de un `location` anula los del bloque `server`. En la primera prueba los headers no llegaban; se movieron a `security-headers.conf` y se incluyen en cada `location`.
- **Caché HTTP:** los bundles con hash (`/_expo/`) se sirven con `immutable` por 1 año y `index.html` con `no-cache`, para que cada despliegue se vea al instante.
- **Perfil `dev`:** usa un bind mount del código, un volumen aparte para `node_modules` y polling (necesario en Windows/macOS). `REACT_NATIVE_PACKAGER_HOSTNAME` se toma de `HOST_LAN_IP` para que Expo Go encuentre Metro desde el celular.

## 4. Cómo usarlo

```powershell
# Producción (web) → http://localhost:8080
docker compose up -d --build web

# Ver estado / logs
docker compose ps
docker compose logs -f web

# Detener
docker compose down
```

```powershell
# Desarrollo con Expo Go (misma Wi-Fi; IP de la PC según ipconfig)
$env:HOST_LAN_IP = "192.168.1.20"; docker compose --profile dev up --build dev
```

## 5. Verificación realizada (12/12/2026)

| Prueba | Resultado |
|---|---|
| `docker compose config` | ✅ válido |
| Build de la imagen `runtime` | ✅ exit 0, 85.2 MB |
| Estado del contenedor | ✅ `healthy`, usuario `uid=101(nginx)` |
| `GET /`, una ruta SPA cualquiera y `/healthz` | ✅ 200 |
| Headers `X-Content-Type-Options` y `Referrer-Policy` | ✅ presentes en `/`, en rutas SPA, en `/healthz` y en `/_expo/` |
| Bundle JS `/_expo/static/js/web/*.js` | ✅ 200 con `Cache-Control: public, immutable` |
| UI: login → Promotor (login demo) | ✅ dashboard con brecha del 39.6% y desglose por provincia |
| UI: pestaña Centros | ✅ mapa Leaflet/OSM con 60 IPRESS y filtros |
| UI: pestaña IA | ✅ la pantalla carga (no se llamó al modelo; ver limitaciones) |
| Consola del navegador | ✅ sin errores |

**No se probó:** el perfil `dev` con Expo Go en un celular, ni las respuestas reales del modelo de IA.

## 6. Limitaciones y pendientes

1. **API key en el bundle:** toda variable `EXPO_PUBLIC_*` queda incrustada en el JS que descarga el navegador. Antes de publicar la imagen hay que usar una key restringida por dominio o mover la llamada a Gemini a un backend o proxy.
2. **Sin `.env`:** la imagen probada se construyó sin key, así que el asistente IA mostrará «Falta configurar EXPO_PUBLIC_GEMINI_API_KEY» hasta que se defina.
3. **Saltos de línea:** Git avisa la conversión LF→CRLF en Windows. Se recomienda agregar un `.gitattributes` con `* text=auto eol=lf` para el `Dockerfile` y los `.conf`.
4. **Datos:** la imagen solo incluye `cuidamas_datos_abiertos.json` (datos abiertos agregados y perfiles demo anonimizados); el CSV crudo queda fuera por `.dockerignore`. No se desplegó en ningún hosting externo.
