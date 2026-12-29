# Guida classica: da dove vengono i numeri

La guida "classica" (`tune.model === 'classica'`, funzione `classic` in `js/physics.js`, costanti `CLASSIC` in `js/data.js`) riproduce il comportamento di Screamer Rally (Milestone, 1997). Il codice è scritto da zero: del gioco originale non c'è niente, né programma né dati. Sono state usate due fonti pubbliche, solo in lettura.

1. **Note tecniche** di [ScreamerRally-Recomp](https://github.com/Rick-Barber/ScreamerRally-Recomp) (`docs/re/rumble.md`, `strt3fx.md`, `native/camera.md`). Quel progetto fa girare il programma originale e non ne riscrive la fisica, ma documenta diverse grandezze che legge in memoria.
2. **Otto giri ripresi dal gioco originale** (canale YouTube "Berthier"): velocità e marcia lette dal contachilometri digitale, rotazione ricavata dallo scorrimento dello sfondo.

## Documentato

| Cosa | Valore originale | Qui |
|---|---|---|
| Lunghezza dell'auto | 1506 unità (circa 375 per metro) | scala di lavoro |
| Gravità | 6427 unità/s², cioè 17,1 m/s² | `G = 22`: le lunghezze sono circa 1,25 volte quelle dell'originale |
| Marce | 4, salita e discesa sono due dei sei comandi | 4, cambio automatico o manuale |
| Comandi | gas, freno, sterzo, marcia su, marcia giù: niente freno a mano, niente boost | uguale |
| Gomme | ogni ruota scivola quando la spinta supera la tenuta del fondo | per asse, con la quota di ruote fuori strada |
| Tenuta dei fondi | ghiaia 0,9-1,4, sterrato 1,2-1,6, lastricato 1,2-1,3 secondo la gomma | un valore per fondo, come con la gomma giusta |
| Leva analogica | metà corsa fino a 0,6, poi ripida | uguale, solo gamepad |
| Urto contro il muro | da 96 a 69, da 111 a 67 | rimbalzo 0,2 e attrito 0,5 |
| Telecamera | bassa, vicina, molto grandangolare | vista "vicina" |

## Misurato nei filmati

Velocità in centesimi della massima (146 mph).

| Cosa | Originale | Qui (Mulo) |
|---|---|---|
| Da fermo a 34% / a 68% | 2,7 s / 5,1 s | 2,8 s / 5,2 s |
| Accelerazione laterale massima | 45 m/s² su asfalto e sterrato, 36 su neve | stessa, per 1,25 |
| Rotazione tenuta di traverso | 1,4-1,6 rad/s | 1,57 |
| Traverso a sterzo pieno | 30-38°, raggiunto in 0,6-0,8 s, stabile a gas pieno | 31° |
| Velocità a cui si stabilizza | 52-65% | 55% |
| Perdita in una curva veloce | 5-8% | 4% in 2 s |
| Ritorno in linea | circa 0,5 s | 9° dopo 0,6 s |
| Frenata più forte | 28% al secondo | fino a 36%, con l'aria |
| Velocità mediana sul giro | 74-82% | 76-84% |

## Stimato

Non risultano da nessuna fonte, quindi sono scelte: curva delle gomme, spinta marcia per marcia, differenze tra le tre auto, effetto del freno sulla coda, aiuto contro il testacoda, tenuta di fango e bordo. Mancano rispetto all'originale la scelta di gomme e assetto, il passo di 33 calcoli al secondo (qui sono 60) e le quattro sospensioni indipendenti.

## Controllo

`node tools/guida.mjs` ripete queste manovre e segnala i valori fuori misura (`node tools/guida.mjs v` li mostra passo per passo).
