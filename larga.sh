#!/bin/bash
# Las pruebas que usan la misma base, una tras otra: ./larga.sh  (salida en /tmp/larga.txt)
export NODE_PATH=$(npm root -g) NO_PROXY=127.0.0.1,localhost
A="$(cd "$(dirname "$0")" && pwd)"; cd "$A"
{ for paso in "vincular.mjs" "sembrar.mjs" "recorrido.mjs" "sembrar.mjs" "choque.mjs" "sembrar.mjs" "sembrar-panel.mjs" "panel.mjs"; do echo "=== $paso $(date +%T)"; timeout 150 node $paso; echo "salida $?"; done; echo "=== FIN $(date +%T)"; } > /tmp/larga.txt 2>&1
