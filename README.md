# Forge Rally

Gioco di rally arcade per browser, da computer e da telefono: 3 giri contro 5 avversari, 3 auto, potenziamenti e replay con riprese da TV.

Si gioca su https://forge-rally.netlify.app

## Provarlo sul proprio computer

Serve un piccolo server locale, perché aprire `index.html` con un doppio clic non basta:

```
python3 -m http.server 8080
```

Poi apri http://localhost:8080 nel browser. Non c'è niente da installare o compilare.

## Lavorarci in due

1. Ognuno parte dall'ultima versione di `main` e lavora su un proprio branch.
2. Quando la modifica funziona, si apre una pull request e l'altro la prova.
3. Dopo l'unione in `main`, il sito va aggiornato a parte: non cambia da solo.

Le istruzioni per Claude sono in `CLAUDE.md`.
