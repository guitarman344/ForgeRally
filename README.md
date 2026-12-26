# Forge Rally

Gioco di rally arcade per browser, da computer e da telefono: 5 circuiti, 3 auto, 3 giri contro 5 avversari, potenziamenti e replay con riprese da TV.

- **Circuiti**: Quattro Stagioni, Capo Faro (scogliera e galleria), Bosco Tuono (temporale), Passo dell'Orso (neve, di notte), Mesa Rossa (canyon al tramonto).
- **Gara, campionato, a tempo**: il campionato è di cinque gare a punti e si può riprendere più tardi. A tempo si corre contro il fantasma del proprio giro record, con medaglie d'oro, d'argento e di bronzo.
- **Note delle curve** in alto sullo schermo: il numero va da 1 (stretta) a 6 (in pieno).
- **Due guide** (si scelgono nel menu, o con T in gara): *arcade*, gas a fondo e lunghi traversi come nei rally da sala del 1997, quattro marce anche manuali ([come è stata ricavata](docs/guida-classica.md)); *realistica*, più attaccata alla strada, con freno a mano e boost che si carica derapando.
- **Trucchi**: chi dà gas appena prima del via parte a razzo; in coda a un'altra auto si prende la scia.
- **Con gli amici**: fino a 6, uno crea la stanza, sceglie il circuito e manda il link agli altri.

Si gioca su https://www.aessedigitalstudio.it/servizi/giochi/forge-rally/ (e su https://forge-rally.netlify.app)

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
