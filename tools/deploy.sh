#!/bin/sh
# Pubblica il gioco su Aruba (host SSH "aessestudio") e aggiorna il server delle gare con gli amici (host SSH "nipogi").
# Carica solo i file cambiati, l'index per ultimo, poi confronta online e locale. Non cancella nulla sui server.
# Se l'SSH di Aruba non risponde, carica gli stessi file via FTPS con lo script degli altri giochi (FTP_SYNC=percorso per cambiarlo).
# Uso: tools/deploy.sh        pubblica
#      tools/deploy.sh -n     prova: elenca senza caricare
set -eu
cd "$(dirname "$0")/.."
N=${1:-}
case "$N" in ''|-n) ;; *) echo "uso: tools/deploy.sh [-n]"; exit 2;; esac
DIR=servizi/giochi/forge-rally
URL=https://www.aessedigitalstudio.it/$DIR/
SSH="ssh -o BatchMode=yes -o ConnectTimeout=12"
FTP_SYNC=${FTP_SYNC:-../strato_lancer/tools/ftp_sync.py}

for f in js/*.js server/server.mjs; do node --check "$f"; done

echo "== gioco -> $URL"
if $SSH aessestudio true 2>/dev/null; then
  [ -n "$N" ] || $SSH aessestudio "mkdir -p $DIR/js $DIR/lib $DIR/fonts $DIR/img $DIR/voce"   # su Aruba rsync non crea le cartelle nuove
  if [ -n "$N" ] && ! $SSH aessestudio "test -d $DIR"; then echo "prima pubblicazione: carica tutto"
  else
    for d in lib fonts img voce js; do rsync -rci $N --exclude .DS_Store "$d/" "aessestudio:$DIR/$d/"; done
    rsync -ci $N style.css web/.htaccess "aessestudio:$DIR/"
    rsync -ci $N index.html "aessestudio:$DIR/"
  fi
else
  echo "SSH non disponibile: carico via FTPS"
  for d in lib fonts img voce js; do python3 -I "$FTP_SYNC" "$d" "$DIR/$d" $N; done
  for f in style.css web/.htaccess index.html; do python3 -I "$FTP_SYNC" "$f" "$DIR" $N; done
fi

echo "== server delle gare -> nipogi"
# fisica, pista e regole devono essere le stesse del gioco pubblicato
if CHANGED=$(rsync -ciR $N -e "$SSH" package.json js/bot.js js/data.js js/net.js js/physics.js js/race.js js/stages.js js/sync.js js/track.js \
  server/package.json server/package-lock.json server/prova.mjs server/server.mjs nipogi:forge-rally/); then
  if [ -n "$CHANGED" ]; then echo "$CHANGED"; echo "file cambiati: per attivarli  ssh -t nipogi 'sudo systemctl restart forge-rally'"; else echo "già aggiornato"; fi
else echo "nipogi non raggiungibile: server delle gare NON aggiornato"; fi

[ -z "$N" ] || { echo "prova: niente caricato"; exit 0; }

echo "== verifica online"
T=$(mktemp); trap 'rm -f "$T"' EXIT; BAD=0
for f in index.html style.css js/*.js lib/*.js fonts/*.woff2 img/*.webp voce/*; do
  U=$URL$f; [ "$f" != index.html ] || U=$URL   # /index.html viene rimandato alla cartella
  curl -fsS -m 60 -o "$T" "$U" && cmp -s "$f" "$T" || { echo "diverso online: $f"; BAD=1; }
done
[ $BAD = 0 ] || exit 1
echo "deploy fatto: $URL"
