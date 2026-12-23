#!/bin/bash
# Prende la base de datos y el servidor del laboratorio si están apagados
S=/tmp/claude-0/s/326391597421/scratchpad/local; cd $S
export FLOOT_DATABASE_URL=postgres://postgres@127.0.0.1:5544/floot JWT_SECRET=laboratorio-local-sin-secretos NO_PROXY=127.0.0.1,localhost no_proxy=127.0.0.1,localhost
pg_isready -q -h 127.0.0.1 -p 5544 || { setsid runuser -u postgres -- /usr/lib/postgresql/16/bin/postgres -D /var/lib/postgresql/laboratorio -p 5544 -k /tmp -c listen_addresses=127.0.0.1 -c fsync=off > pg.log 2>&1 < /dev/null & for i in $(seq 30); do pg_isready -q -h 127.0.0.1 -p 5544 && break; sleep .2; done; }
if [ "$1" = "nuevo" ]; then psql -h 127.0.0.1 -p 5544 -U postgres -qc "drop database if exists floot with (force)" -c "create database floot"; psql -h 127.0.0.1 -p 5544 -U postgres -d floot -qf esquema.sql; node migrar.mjs; fi
[ "$1" = "nada" ] || node armar.mjs || exit 1
pkill -f "[s]ervidor.mjs"; sleep .3
setsid node --use-env-proxy --no-warnings servidor.mjs > servidor.log 2>&1 < /dev/null &
for i in $(seq 30); do curl -s -o /dev/null localhost:8790/mesas && break; sleep .2; done; cat servidor.log
