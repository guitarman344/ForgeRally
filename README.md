# Forge Rally

Gioco di rally arcade per browser, da computer e da telefono: 3 giri contro 5 avversari, 3 auto, potenziamenti e replay con riprese da TV. Si corre anche con gli amici, fino a 6: uno crea la stanza e manda il link agli altri.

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
