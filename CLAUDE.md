# Forge Rally: istruzioni per Claude

Gioco di rally arcade in italiano, nello spirito dei rally da sala di fine anni '90. Testi, nomi, livree, piste e musica devono essere originali: niente materiale preso da altri giochi o marchi.

## Com'è fatto

JavaScript a moduli ES, senza compilazione. Three.js 0.187.0 è in `lib/`. Tutto funziona con i soli file di questa cartella: niente CDN né richieste esterne. Unica eccezione: le gare con gli amici, che si collegano al server solo quando si apre una stanza.

- `js/data.js`: regolazioni di auto, fondi, difficoltà, avversari e punti. Per il bilanciamento si parte da qui.
- `js/stages.js`: i circuiti (tracciato, oggetti, gallerie, tempi delle medaglie) e la loro luce (`look`). Per aggiungerne uno basta una voce qui (`leaps` sono i salti a tutta larghezza, con o senza fosso: la risalita del fosso deve restare dolce, perché una parete ripida spara l'auto in aria; `solo: true` lo toglie dalle gare con gli amici finché il server non è aggiornato): poi `node tools/piste.mjs` controlla che sia percorribile.
- `js/physics.js`: fisica a due assi, passo fisso di 1/60 s, con tre guide scelte da `tune.model`. Nel gioco si chiamano "Arcade" (`arcade`), "Sala '97" (`classica`) e "Realistica" (`moderna`): i nomi interni restano quelli, perché i record li usano. "Arcade" (costanti `ARCADE` in `data.js`) è quella proposta e quella delle gare in rete: derapata tenuta col tasto, turbo a tre livelli al rilascio. "Classica" (`classic`, costanti `CLASSIC`) imita un rally da sala del 1997, i numeri sono spiegati in `docs/guida-classica.md`. "Moderna" ha freno a mano e boost. `js/track.js`: circuito.
- `js/flow.js`: ritmo, punti stile, pulizia della guida e voto (numeri in `FLOW`, `data.js`).
- `js/race.js`: regole di gara, potenziamenti, massi. `js/bot.js`: guida degli avversari.
- `js/notes.js`: note delle curve sullo schermo, ricavate dal tracciato (solo scritte: niente voce, stonerebbe in un arcade). `js/ghost.js`: giro record, auto fantasma e distacco.
- `js/main.js`: avvio, cambio circuito (`setStage`), ciclo di gioco, telecamere, menu, campionato. `js/hud.js`, `js/input.js` (tastiera, gamepad, vibrazione), `js/touch.js`: schermo e comandi. `js/nav.js`: menu col gamepad; una schermata nuova va aggiunta a `ROOTS`.
- `js/scene.js`, `props.js`, `plants.js`, `textures.js`, `car-model.js`, `car-view.js`, `gfx.js`: grafica, generata dal codice. Fanno eccezione le foglie in `img/` (foto CC0 lavorate con `tools/rami.py`): se mancano, si dipingono.
- `js/borgo.js`: edifici a bordo strada. Che cosa sta ai lati della strada in ogni ambiente (sponde, muri, steccati, alberi vicini, edifici) si sceglie in `ZONES`, `scene.js`.
- `js/luoghi.js`: scenografie dei luoghi speciali (risaie, lanterne e picchi; lava e vulcano; container, gru e navi; strapiombo col fiume, archi di roccia e mongolfiere). Lavora solo negli ambienti `risaia`, `vulcano`, `porto`, `molo` e `gola`: gli altri circuiti non la pagano.
- `js/synth.js` (suoni), `js/music.js` (musica), `js/audio.js` (mix): audio, generato dal codice.
- `js/replay.js`, `tv.js`, `tv-ui.js`: replay.
- `js/lobby.js` (stanza), `js/net.js` (collegamento e orologio comune), `js/sync.js` (stato delle auto in rete), `server/` (server Node): gare con gli amici.

## Gare con gli amici

- Ogni giocatore calcola solo la propria auto e ne manda stato e comandi 20 volte al secondo. Gli altri la fanno proseguire con la stessa fisica fino al presente e correggono lo scarto (`unpack` in `js/sync.js`).
- Il server decide avversari CPU, casse, potenziamenti e orologio, e usa gli stessi `race.js`, `physics.js`, `bot.js`, `flow.js`, `track.js`, `stages.js`, `sync.js` e `data.js` del gioco: questi file non devono toccare il DOM. Se cambiano, va aggiornato anche il server, altrimenti le auto si vedono fuori posto. Se cambia la guida o lo stato inviato, alza `VERSION` in `js/sync.js`: il server rifiuta le copie vecchie del gioco. Un file nuovo usato dal server va aggiunto anche a `tools/deploy.sh`.
- In rete la guida è sempre quella di `ONLINE` in `js/data.js`, uguale per tutti, e la gara non va in pausa. Chi esce lascia l'auto alla CPU. Il circuito lo sceglie chi ha aperto la stanza.
- Indirizzo del server: `HOME` in `js/net.js`. In locale si usa quello avviato sullo stesso computer.

## Regole

- Non cambiare la chiave `gran-traverso-1` in localStorage: i giocatori perderebbero i record. I record e le medaglie sono separati per guida (`arcade`, `times` per la classica e `moderna` in `stages.js`): la chiave è `circuito:guida-auto`; quelli di Quattro Stagioni restano senza prefisso. Se cambi il tracciato, cambia `TRACK_ID`.
- Tutto ciò che un circuito crea (mondo, oggetti, riflessi, texture) va liberato in `setStage`, altrimenti il telefono finisce la memoria.
- `race.events` va svuotato a ogni passo di simulazione: altrimenti suoni ed effetti si ripetono senza fine.
- Prova ogni novità anche da telefono, in verticale e in orizzontale. Tieni il gioco fluido: la qualità "Leggera" deve restare leggera.
- Su iPhone l'audio parte solo dopo un tocco. Non togliere lo sblocco in `js/audio.js`.

## Provare

- Gioco: `python3 -m http.server 8080`, poi http://localhost:8080
- Guida arcade: `node tools/arcade.mjs` misura risposta, derapata e turbo di tutte le auto. Deve restare tutto "ok".
- Guida classica: `node tools/guida.mjs` la confronta con le misure dell'originale. Se la cambi, deve restare tutto "ok".
- Fisica e bilanciamento: `node simulazione.mjs 5 x costa` simula gare intere su un circuito (in fondo si può aggiungere `classica` o `moderna`). `node tools/piste.mjs` controlla tutti i circuiti.
- Gare con gli amici: `cd server && npm install && npm start`, poi due finestre su http://localhost:8080. `npm run prova` corre da solo una gara in rete con ritardi simulati e controlla che i due schermi coincidano (`node prova.mjs orso` per un altro circuito).
- Sintassi: `node --check js/<file>.js`

Lavora su un branch e proponi le modifiche con una pull request. Unire in `main` non aggiorna i siti: https://forge-rally.netlify.app si carica a parte, https://www.aessedigitalstudio.it/servizi/giochi/forge-rally/ e il server delle gare con `tools/deploy.sh`. Se il gioco va su un altro indirizzo, aggiungilo a `SITES` in `server/server.mjs`.
