#!/usr/bin/env bash
# Valida la sintaxis (Babel + preset Expo) de archivos JS sin compilar toda la app.
# Uso: bash scripts/check-syntax.sh src/screens/X.js [más archivos...]
# Requiere la imagen local "cuidamas-deps": docker build --target deps -t cuidamas-deps .
set -euo pipefail
cd "$(dirname "$0")/.."
MSYS_NO_PATHCONV=1 docker run --rm -v "$(pwd -W 2>/dev/null || pwd):/src:ro" -w /app cuidamas-deps node -e "
const b=require('@babel/core'); const preset=require.resolve('babel-preset-expo',{paths:['/app/node_modules/expo','/app']});
for (const f of process.argv.slice(1)) {
  try { b.transformFileSync('/src/'+f,{presets:[preset],cwd:'/app',babelrc:false,configFile:false}); console.log('OK  '+f); }
  catch(e){ console.log('ERR '+f+'\n'+e.message.split('\n').slice(0,8).join('\n')); process.exitCode=1; }
}" "$@"
