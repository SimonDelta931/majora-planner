# Modelli 3D fotorealistici: metodo di lavoro

Stato: **prova** nel ramo `prova-modelli`. `hero.js` non è collegato all'app: prima va approvato.

## Regole (dal titolare)
- Il modello deve corrispondere a quello che si vede nella foto del prodotto. Non si cambia nulla.
- Obiettivo: deve sembrare una foto.
- Le parti nascoste si ricostruiscono per logica: stesso rivestimento, stessa forma.
- Le stoffe hanno trame e sfumature irregolari, così sembrano fatte a mano.
- Prima si mostra il confronto foto / modello, poi si pubblica solo con l'ok.
- Si lavora sui modelli quando lo chiede lui.
- Prima i tre pezzi pilota (divano Malika, letto e armadio Jupiter), poi tutto il catalogo, a gruppi.

## Il divano è la base
Non si modella ogni mobile da zero: il divano è costruito a pezzi (`basamento`, `sedute`, `schienali`, `bracciolo`, `piedi`) e ogni modello scrive solo la **scheda** di ciò che cambia rispetto a `DIVANO`. Il Malika è la scheda di partenza.

```js
MODELS['id-catalogo'] = divano({ posti: 3, rivestimento: 'velluto', colore: '#8a9a8e',
  bracciolo: { largo: 22, cuscino: null }, schienale: { piega: null, punte: 0 } });
```

| Voce | Cosa cambia |
|---|---|
| `rivestimento`, `colore` | trama (`TRAME`: nabuk, velluto, tela, cotone, lana) e tinta; cuciture e ombre si ricavano dal colore |
| `posti` | 1 poltrona, 2, 3: sedute e schienali si ridividono sulla larghezza di catalogo |
| `bracciolo` | larghezza, altezza, curva, svasatura; cuscino (o `null`), lingua davanti |
| `seduta` | quota, spessore, bombatura |
| `schienale` | altezza, inclinazione, piega (o `null`), punte, allargamento, grinze |
| `piedi`, `etichetta` | misure dei piedi, targhetta sì/no |

Regole per la base:
- Ogni miglioria di forma o di trama si fa **nel pezzo della base**, così la ereditano tutti i modelli.
- Se a un modello serve una forma che la base non ha (penisola, letto estraibile, braccioli tondi), si aggiunge un pezzo o una voce di scheda, non si copia il divano.
- Dopo una modifica alla struttura, controllare che il Malika esca identico (`foto.py divano-fronte divano-lato` prima e dopo).
- Prova di adattamento: `python3 modelli-lavoro/foto.py prova-3posti prova-poltrona`.
- Le quote verticali (zoccolo, retro, lingua, targhetta) seguono `piedi.alto`, `seduta.da`, `bracciolo.alto` e `schienale.centro`.
- Ancora da aggiungere alla base: penisola, braccioli tondi o a blocco, piedi tondi o metallici.
- Letto e armadio non sono ancora schede di una base: usano già gli stessi attrezzi e le stesse trame.

## Procedura per un mobile nuovo
1. Guardare **tutta** la foto a piena risoluzione: spesso lo stesso mobile compare da più angoli (il Malika si vede di fronte e di tre quarti).
2. Ingrandire i particolari: cuciture, pieghe, fessure, piedi, etichette.
3. Convertire i pixel in centimetri usando la larghezza di catalogo (Malika: 774 px = 210 cm). Controllare anche l'altezza di catalogo (Malika 90 cm).
4. Scomporre in volumi veri (fianco, cuscinetto, seduta, schienale...), non in scatole arrotondate generiche.
5. Se è un divano o una poltrona, scrivere la scheda: `MODELS['id-catalogo'] = divano({...})` in `src/main/resources/desktop/hero.js`.
6. Aggiungere le viste in `modelli-lavoro/foto.py` e confrontare: `python3 modelli-lavoro/foto.py divano-fronte divano-lato`.
7. Correggere una differenza alla volta e rifare il confronto.

## Attrezzi in hero.js
| Funzione | A che serve |
|---|---|
| `soft` / `shaper` | volume morbido: raggio `r`, bombatura `puff`, increspature `wr`, deformazione libera `shape(v, n)`, ombra `ao` |
| `creases` | grinze lungo un tratto `[x1,y1,x2,y2,larghezza,profondità]` |
| `tube`, `line`, `ring` | cuciture e cordoncini che seguono la superficie |
| `mottled` | nabuk, velluto, stoffa con sfumature irregolari |
| `mat` | pelle, tessuto, legno, laccato |
| `contactShadow` | ombra di appoggio a terra |
| `mjPhoto(campioni)` | "scatto" con tante luci sommate: ombre morbide |

## Cose imparate (errori da non ripetere)
- I colori passano da `finColor`. Per avvicinarli, confrontare la mediana dei pixel di foto e render e correggere l'esadecimale.
- `canvasToNormalMap` restituisce già una texture: non avvolgerla di nuovo.
- Una deformazione applicata a metà pannello deve sfumare (peso continuo), altrimenti lascia uno scalino con segni scuri.
- Con `tube` usare `line()` per i tratti dritti sulle superfici deformate, altrimenti la cucitura non segue la forma.
- Le grinze sottili chiedono una maglia fitta (`res: .75`, `max: 140`) e devono sfumare prima degli spigoli.
- Pieghe troppo profonde sembrano disegnate: partire leggeri.
- Per confrontare: teleobiettivo (`fov` 20-24) e camera bassa, come il fotografo.
- Se un'anteprima immagine sembra non cambiare, salvarla con un nome nuovo o ritagliare il punto.

## Divano Malika (rel-malika, 210 x 95 x 90 cm)
- Fianco: 28 cm, piatto, angolo verso la seduta molto arrotondato, si stringe di 4-5 cm verso il basso; dietro sale a reggere lo schienale.
- Cuscinetto del bracciolo: 38 cm, lungo, davanti scende con una lingua tra fianco e seduta.
- Schienali: 92,5 cm l'uno, piega a metà (circa 63 cm da terra), parte alta più larga sopra i braccioli con le punte agli angoli, parte bassa più stretta.
- Sedute: da 22 a 46 cm da terra. Zoccolo da 5 a 22 cm. Piedi scuri 16 x 5,6 x 9 cm.
- Etichetta grigia sul fianco, in alto dietro.

## Ancora da fare
- Divano: braccioli ancora più morbidi, raccordo continuo tra cuscinetto e lingua, fessura centrale più profonda, luce più contrastata.
- Letto: piumone e plaid con caduta più morbida, bottoni più bassi e discreti.
- Armadio: resa di luce e ambiente.
- Dopo l'ok: collegare `hero.js` all'app (AppServer e build_www), tasto "Foto", provare la velocità sui telefoni, estendere al catalogo.
