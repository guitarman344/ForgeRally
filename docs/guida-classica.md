# Guida classica: da dove vengono i numeri

Nel gioco si chiama **Sala '97**; `classica` resta il nome interno, usato anche dai record.

La guida "classica" (`tune.model === 'classica'`, funzione `classic` in `js/physics.js`, costanti `CLASSIC` in `js/data.js`) riproduce il comportamento di Screamer Rally (Milestone, 1997). Il codice è scritto da zero: del gioco originale non c'è niente, né programma né dati. Sono state usate due fonti pubbliche, solo in lettura, più il comportamento osservato nel programma del CD originale (vedi "Ritocchi").

1. **Note tecniche** di [ScreamerRally-Recomp](https://github.com/Rick-Barber/ScreamerRally-Recomp) (`docs/re/rumble.md`, `strt3fx.md`, `native/camera.md`). Quel progetto fa girare il programma originale e non ne riscrive la fisica, ma documenta diverse grandezze che legge in memoria.
2. **Otto giri ripresi dal gioco originale** (canale YouTube "Berthier"): velocità e marcia lette dal contachilometri digitale, rotazione ricavata dallo scorrimento dello sfondo.

## Documentato

| Cosa | Valore originale | Qui |
|---|---|---|
| Lunghezza dell'auto | 1506 unità (circa 375 per metro) | scala di lavoro |
| Gravità | 6427 unità/s², cioè 17,1 m/s² | `CLASSIC.gravity = 18.4`, vedi "Ritocchi" |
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
| Accelerazione laterale massima | 45 m/s² su asfalto e sterrato, 36 su neve | il 12% in meno dopo il "Quarto giro"; sulla neve il 58% |
| Rotazione tenuta di traverso | 1,4-1,6 rad/s | 1,08, scelta voluta: vedi "Quarto giro" |
| Traverso a sterzo pieno | 30-38°, raggiunto in 0,6-0,8 s, stabile a gas pieno | circa 40° |
| Velocità a cui si stabilizza | 52-65% | 60% |
| Perdita in una curva veloce | 5-8% | 11% in 2 s |
| Ritorno in linea | circa 0,5 s | 17° dopo 0,6 s, 7° dopo 1,2 s |
| Frenata più forte | 28% al secondo | fino a 36%, con l'aria |
| Velocità mediana sul giro | 74-82% | 76-84% |

## Ritocchi

Aggiunti dopo, guardando come si comporta il programma originale. Direzione e proporzioni vengono da lì, i valori sono adattati a questo gioco.

- `tuck`: togliendo gas le ruote sterzano fino a 1,4 volte (nell'originale 1,6). Più di così sul telefono, dove l'auto frena da sola, si esce di traverso.
- `counter`: controsterzando lo sterzo cresce fino a 2,5 volte, quanto più l'auto è di traverso; `most` limita l'angolo delle ruote.
- `gravity`: vale solo per questa guida e allunga i salti. La scala metrica dell'originale non è certa: con 375 unità per metro la gravità è 17,1 m/s², con la scala delle velocità circa 14,7. Qui 14,7 per 1,25.
- `surf.neve.grip`: 0,58. Nei dati la neve tiene circa il 70% dell'asfalto, nei filmati circa l'80%: qui di meno, per sentirla.
- `loose`, `calm`, `spin`, `lock`, `key`: con i valori ricavati dai filmati l'auto sembrava sui binari. Un colpo di freccia di 0,25 s a 100 km/h dava 6° di traverso e un attimo dopo era dritta. Ora la coda cede mentre si sterza nella curva e riprende presa quando si lascia, le ruote sterzano di più e i tasti rispondono prima: 11°, 26° tenendo la freccia 0,6 s, e il rientro dura circa il doppio. Il traverso è un po' oltre i filmati: è una scelta di guida, non una misura.

### Secondo giro (29/12/2026)

Confrontando la guida con una ricostruzione semplificata dell'originale (stesse manovre, non il gioco avviato), la differenza più grande era l'alta velocità: nell'originale lo sterzo delle ruote si divide per 2 da fermi e per 6 alla massima, quindi forte si scivola meno. Qui succedeva il contrario. Freccia tenuta 0,6 s su asfalto, gradi di traverso:

| Velocità | Originale (ricostruito) | Prima | Adesso |
|---|---|---|---|
| 60 km/h | 23 | 17 | 17 |
| 100 km/h | 18 | 26 | 24 |
| 150 km/h | 15 | 34 | 32 |

- `lock`: da 0,9 a 0,28 invece di 0,6-0,48. I valori ancora più vicini all'originale sono stati provati, ma con i tasti e sul telefono l'auto finiva spesso contro i muri.
- `free`: controsterzando la coda resta un po' scivolosa e la derapata si spegne in modo graduale, non di colpo.
- `slide`, `loose`, `press`, `calm`, `key`: ritoccati insieme, perché l'auto resti pronta e il traverso duri.

### Terzo giro (29/12/2026)

Alla prova di guida scivolava ancora un po' troppo poco. Più scivolata dove l'originale ne ha di più: a bassa e media velocità, sulla neve e dopo aver lasciato lo sterzo. Freccia tenuta 0,6 s su asfalto: 19°, 27° e 36° a 60, 100 e 150 km/h; a 100 km/h il rientro dura 1,5 s invece di 1. Cambiati `tail`, `lock` (da fermi 1,1), `loose`, `calm`, `key`, `most` e la neve.

### Quarto giro (1/1/2027)

Alla prova di guida la guida piace, ma tiene ancora troppo la strada. Qui si va apposta oltre la misura: tenuta (`grip`) da 34,7 a 30,5 e coda più scivolosa sotto sterzo (`loose`, `tail`, `calm`). Le ruote sterzano di più (`lock`), così l'auto entra in curva con la stessa prontezza. Di traverso a gas pieno il Mulo gira a 1,08 rad/s invece di 1,38 e la curva si allarga di circa il 40%: bisogna alzare il gas o frenare prima. Il rientro resta sotto i 2 s a 100 km/h. Tempi delle medaglie allungati da 0,3 a 2,5 s secondo la pista.

### Quinto giro (1/1/2027)

Alla prova di guida l'auto girava troppo e di scatto appena si sterzava. Ora entra in curva con più peso: `heft` aumenta l'inerzia di rotazione, `key` e `stick` rallentano lo sterzo (prima 9 e 14 corse al secondo), `back` lo lascia tornare in fretta, per poter correggere. A 100 km/h su sterrato, freccia premuta: dopo 0,3 s il muso ha girato di 8° invece di 16, dopo 0,5 s di 23° invece di 37; si sterza quindi in anticipo. Tenendo premuto, il traverso arriva quasi alla stessa ampiezza di prima.

### Sesto giro (1/1/2027)

Alla prova di guida girava ancora un po' troppo, quindi si è toccata anche la sterzata tenuta. Tenuta (`grip`) da 30,5 a 26, ruote che sterzano meno (`lock`), auto ancora più pesante da girare (`heft`), touch e leva più lenti (`stick`); la neve è alzata perché resti guidabile. A 100 km/h su sterrato, freccia premuta: dopo un secondo il muso ha girato di 57° invece di 69. Di traverso a gas pieno il Mulo gira a 0,87 rad/s invece di 1,03. Tempi delle medaglie allungati da 0,9 a 3,6 s secondo la pista.

### Settimo giro (1/1/2027)

Alla prova di guida il comportamento sulla neve è piaciuto molto: ora è il riferimento per tutti i fondi, e la neve, che non cambia, resta il più accentuato. La tenuta di asfalto, sterrato e fango si avvicina a quella della neve (0,64): 0,82, 0,80 e 0,74 invece di 1, 1,03 e 0,86; fuori pista 0,62. `rain` dimezza l'effetto della pioggia, che altrimenti renderebbe Bosco Tuono scivoloso come la neve. Le tenute dei fondi letti nell'originale non sono quindi più rispettate, per scelta. Medaglie allungate da 0,2 a 5,7 s secondo la pista.

## Stimato

Non risultano da nessuna fonte, quindi sono scelte: curva delle gomme, spinta marcia per marcia, differenze tra le tre auto, effetto del freno sulla coda, aiuto contro il testacoda, tenuta di fango e bordo. Mancano rispetto all'originale la scelta di gomme e assetto, il passo di 33 calcoli al secondo (qui sono 60) e le quattro sospensioni indipendenti.

## Controllo

`node tools/guida.mjs` ripete queste manovre e segnala i valori fuori misura (`node tools/guida.mjs v` li mostra passo per passo).
