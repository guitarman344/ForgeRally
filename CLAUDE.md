# Forge Rally: istruzioni per Claude

Gioco di rally arcade in italiano, nello spirito dei rally da sala di fine anni '90. Testi, nomi, livree, piste e musica devono essere originali: niente materiale preso da altri giochi o marchi.

## Com'è fatto

JavaScript a moduli ES, senza compilazione. Three.js 0.187.0 è in `lib/`. Tutto funziona con i soli file di questa cartella: niente CDN né richieste esterne.

- `js/data.js`: regolazioni di auto, fondi, difficoltà, avversari e circuito. Per il bilanciamento si parte da qui.
- `js/physics.js`: fisica a due assi, passo fisso di 1/60 s. `js/track.js`: circuito.
- `js/race.js`: regole di gara, potenziamenti, massi. `js/bot.js`: guida degli avversari.
- `js/main.js`: avvio, ciclo di gioco, telecamera, menu. `js/hud.js`, `js/input.js`, `js/touch.js`: schermo e comandi.
- `js/scene.js`, `props.js`, `plants.js`, `textures.js`, `car-model.js`, `car-view.js`, `gfx.js`: grafica, tutta generata dal codice.
- `js/synth.js` (suoni), `js/music.js` (musica), `js/audio.js` (mix): audio, tutto generato dal codice.
- `js/replay.js`, `tv.js`, `tv-ui.js`: replay.

## Regole

- Non cambiare la chiave `gran-traverso-1` in localStorage: i giocatori perderebbero i record. Se cambi il tracciato, cambia `TRACK_ID`.
- `race.events` va svuotato a ogni passo di simulazione: altrimenti suoni ed effetti si ripetono senza fine.
- Prova ogni novità anche da telefono, in verticale e in orizzontale. Tieni il gioco fluido: la qualità "Leggera" deve restare leggera.
- Su iPhone l'audio parte solo dopo un tocco. Non togliere lo sblocco in `js/audio.js`.

## Provare

- Gioco: `python3 -m http.server 8080`, poi http://localhost:8080
- Fisica e bilanciamento: `node simulazione.mjs 5 x` simula gare intere.
- Sintassi: `node --check js/<file>.js`

Lavora su un branch e proponi le modifiche con una pull request. Unire in `main` non aggiorna https://forge-rally.netlify.app: il sito si carica a parte.
