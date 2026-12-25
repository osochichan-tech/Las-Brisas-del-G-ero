#!/bin/bash
# Las pruebas largas, en cuatro laboratorios a la vez, cada uno con su puerto y su base:
#   ./larga.sh          que todo funcione
#   ./larga.sh vistas   que todo se vea bien: accesibilidad, tamaños, señales de IA y la insignia de Floot
#   ./larga.sh solo recorrido.mjs vincular.mjs   nada más esas (hasta cuatro), cada una en el suyo
# Usa la app como la dejó ./prender.sh. Cada grupo escribe en /tmp/larga-<n>.txt; al final sale el resumen.
cd "$(dirname "$0")"
export NODE_PATH=$(npm root -g) NO_PROXY=127.0.0.1,localhost no_proxy=127.0.0.1,localhost JWT_SECRET=laboratorio-local-sin-secretos
P="psql -h 127.0.0.1 -p 5544 -U postgres -q"

grupo() {
  local n=$1; shift
  export PUERTO=$((8820 + n)) LAB_BASE=postgres://postgres@127.0.0.1:5544/larga_$n
  export LAB=http://localhost:$PUERTO FLOOT_DATABASE_URL=$LAB_BASE
  $P -d postgres -c "drop database if exists larga_$n with (force)" -c "create database larga_$n" 2>&1 | grep -v NOTICE
  $P -d larga_$n -f esquema.sql; node migrar.mjs
  node --use-env-proxy --no-warnings servidor.mjs > larga-$n.log 2>&1 & local servidor=$!
  for i in $(seq 50); do curl -s -o /dev/null $LAB/mesas && break; sleep .1; done
  for paso in "$@"; do echo "=== $paso"; timeout 160 node $paso; echo "salida $? $paso"; done
  kill $servidor
  $P -d postgres -c "drop database if exists larga_$n with (force)"
}

# La página se sirve aparte: la de hoy en 8765 y, para cobro.mjs, la de antes del cobro en 8766 (git archive a0adbcf)
for puerto in 8765 8766; do curl -s -o /dev/null localhost:$puerto/carta.html || echo "falta servir la carta en $puerto"; done
rm -f /tmp/larga-?.txt
if [ "$1" = "solo" ]; then
  shift; n=0; for prueba in "$@"; do n=$((n + 1)); grupo $n sembrar.mjs "$prueba" > /tmp/larga-$n.txt 2>&1 & done
elif [ "$1" = "vistas" ]; then
  mkdir -p ../vistas/tamanos
  grupo 1 sembrar.mjs sembrar-panel.mjs insignia.mjs foco.mjs cargando.mjs > /tmp/larga-1.txt 2>&1 &
  grupo 2 sembrar.mjs sembrar-panel.mjs senales.mjs "tamanos.mjs ../vistas/tamanos" > /tmp/larga-2.txt 2>&1 &
  grupo 3 sembrar.mjs sembrar-panel.mjs "axe-lab.mjs ../axe/node_modules/axe-core/axe.min.js" > /tmp/larga-3.txt 2>&1 &
  : > /tmp/larga-4.txt # tres a la vez y no cuatro: con tantos navegadores, los toques tardaban demasiado
else
  grupo 1 sembrar.mjs vincular.mjs sembrar.mjs choque.mjs > /tmp/larga-1.txt 2>&1 &
  grupo 2 sembrar.mjs recorrido.mjs "azar.mjs 900" > /tmp/larga-2.txt 2>&1 &
  grupo 3 pagos.mjs cobro.mjs cuenta-y-aparato.mjs > /tmp/larga-3.txt 2>&1 &
  grupo 4 una-persona.mjs sembrar.mjs sembrar-panel.mjs panel.mjs > /tmp/larga-4.txt 2>&1 &
fi
wait
grep -h "^salida" /tmp/larga-?.txt; grep -hE "^[0-9]+ por corregir|Todo bien" /tmp/larga-?.txt | sort | uniq -c; grep -H "^✗" /tmp/larga-?.txt; true
