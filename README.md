# Forge Rally

Gioco di rally arcade per browser, da computer e da telefono: 9 circuiti, 5 auto, 3 giri contro 5 avversari, derapate che caricano il turbo, 6 potenziamenti e replay con riprese da TV.

![Gara a Mesa Rossa, nel canyon al tramonto](docs/img/mesa-rossa.jpg)

![Gara al Passo dell'Orso, sulla neve di notte](docs/img/passo-dell-orso.jpg)

- **Circuiti**: Quattro Stagioni, Capo Faro (scogliera e galleria), Bosco Tuono (temporale), Passo dell'Orso (neve, di notte), Mesa Rossa (canyon al tramonto), Borgo Sasso (campagna, muri a secco e aria di temporale), Valle Giada (risaie, lanterne e picchi nella nebbia), Bocca Nera (vulcano e fiume di lava), Porto Ferro (container e gru, di notte sul bagnato), Gola del Condor (canyon a strapiombo sul fiume, curvoni e salti). Gli ultimi cinque per ora sono solo in singolo.
- **Gara, campionato, a tempo**: il campionato è di cinque gare a punti e si può riprendere più tardi. A tempo si corre contro il fantasma del proprio giro record, con medaglie d'oro, d'argento e di bronzo.
- **Note delle curve** in alto sullo schermo: il numero va da 1 (stretta) a 6 (in pieno).
- **Tre guide** (si scelgono nel menu, o con T in gara): *Arcade*, si tiene premuta la derapata e il turbo si carica in tre livelli; *Sala '97*, gas a fondo e lunghi traversi come nei rally da sala del 1997, quattro marce anche manuali ([come è stata ricavata](docs/guida-classica.md)); *Realistica*, più attaccata alla strada, con freno a mano e boost che si carica derapando.
- **Guida pulita**: curve pulite, derapate, sorpassi e sfiorate alzano il ritmo e moltiplicano i punti stile; muri, contatti e uscite di strada lo abbassano. A ritmo d'oro le casse danno potenziamenti migliorati. All'arrivo un voto da D a S, che vale punti in più nel campionato.
- **Potenziamenti**: turbina, guscio, onda, segugio, chiazza, ariete.
- **Gamepad**: menu, gara e replay senza toccare la tastiera, vibrazione su motori e grilletti (dove il browser la offre). Forza della vibrazione e sensibilità della leva in Pausa, Regolazioni.
- **Trucchi**: chi dà gas appena prima del via parte a razzo; in coda a un'altra auto si prende la scia.
- **Con gli amici**: fino a 6, uno crea la stanza, sceglie il circuito e manda il link agli altri.

Si gioca su https://forge-rally.netlify.app

## Provarlo sul proprio computer

Serve un piccolo server locale, perché aprire `index.html` con un doppio clic non basta:

```
python3 -m http.server 8080
```

Poi apri http://localhost:8080 nel browser. Non c'è niente da installare o compilare.

Per provare le gare con gli amici serve anche il loro server (Node 22 o più recente):

```
cd server
npm install
npm start
```

Il sito usa invece il server in `js/net.js`. Dopo una modifica a fisica, pista o regole va aggiornato anche quello.

## Lavorarci in due

1. Ognuno parte dall'ultima versione di `main` e lavora su un proprio branch.
2. Quando la modifica funziona, si apre una pull request e l'altro la prova.
3. Dopo l'unione in `main`, i siti vanno aggiornati a parte: non cambiano da soli. Quello su aessedigitalstudio.it, insieme al server delle gare, si aggiorna con `tools/deploy.sh` (`-n` per provare senza caricare).

Le istruzioni per Claude sono in `CLAUDE.md`.

## Crediti

Foglie e rami in `img/` sono ricavati da foto di [Poly Haven](https://polyhaven.com) (licenza CC0). Piste, auto, texture, suoni e musica sono generati dal codice del gioco.
