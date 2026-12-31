# Majora Planner (programma installabile)

Il planner del sito in un programma Java con Chromium integrato (JCEF). Funziona senza internet.

## Cosa aggiunge al sito
- Archivio clienti e progetti
- Preventivi con sconto, IVA, numerazione, stampa / PDF
- Catalogo modificabile: prezzi, misure, nomi, nascondere pezzi, nuovi mobili (col disegno 3D di uno esistente), colori pareti
- Copia di sicurezza e ripristino in un file

## Studio (2D/3D a tutto schermo e strumenti CAD)
- Disegno: linea, polilinea, rettangolo, cerchio, arco, ellisse, poligono, testo
- Quote: lineare, raggio, angolo; area e perimetro
- Modifica: sposta, copia, ruota, scala, specchia, offset, taglia, estendi, raccordo, smusso, serie, unisci, esplodi
- Riga di comando con sigle tipo AutoCAD (L, REC, TR...), coordinate `x,y`, `@dx,dy`, `@lunghezza<angolo`
- Orto (F8), snap agli oggetti (F3), griglia (F7), livelli, DXF in/out, pianta in scala
- 3D: viste standard, ombreggiato / spigoli / filo, sezione
- F11 schermo intero

## Guida, impostazioni, salvataggio (1.2)
- Guida cercabile (F1), primo avvio guidato, suggerimenti sugli strumenti, "Come si usa" in ogni pannello e pagina, consigli per categoria di mobili
- Impostazioni: tema, grandezza menù, unità mm/cm/m, passo, spessore linee, tipi di snap, orto, scala di stampa
- Salvataggio automatico, ripresa dell'ultimo lavoro, Ctrl+S
- Finestra di selezione e riquadro proprietà

## Due app separate (2.0)
- **Majora Pro** (negozio e progettisti): il programma per Windows, Mac e Linux descritto sopra, con CAD, archivio, preventivi e catalogo. C'è anche l'APK per tablet e telefono.
- **Majora Casa** (clienti): app Android semplice, in `client/`. Stanza, Arredi, Colori, Preventivo su WhatsApp, PDF. Con "Invia a un progettista" crea un file `.majora`, che in Pro si apre da Clienti e progetti → "Apri progetto di un cliente".

## Aggiornamenti (dalla 2.2)
- Le app installate avvisano quando c'è una versione nuova, con il pulsante "Scarica"; la versione web si aggiorna da sola
- Gli APK hanno una firma fissa (secret `FIRMA_BASE64` e `FIRMA_PASSWORD`; la chiave non sta nel repo e va conservata). Chi ha una versione fino alla 2.1 deve salvare i progetti, disinstallare e reinstallare **una sola volta**
- Per pubblicare: alzare il numero di versione (`pom.xml`, `package.sh`, `android/app/build.gradle`, `update.js`, `guide.js`) e fare push

## Novità 2.1
- All'avvio si entra subito nel planner (schermata animata), senza mai vedere il sito
- Molti più pavimenti e pareti, divisi per materiale: parquet, marmo, gres e pietra, maioliche, resine; tinte, intonaci, carta da parati, legno, pietra e mattoni, piastrelle
- Stanze con angoli curvi, colonne tonde e quadrate, modalità notte
- Zoom e spostamento a due dita anche in 3D, anche partendo da un mobile

## Sicurezza
- Il server interno del programma risponde solo su questo computer, e i dati li legge e scrive solo la finestra del programma (chiave nuova a ogni avvio)
- Nelle pagine girano solo gli script dell'app (Content-Security-Policy)
- I testi di file `.majora`, copie di sicurezza e catalogo scaricato vengono ripuliti prima di usarli
- Gli APK non sono ispezionabili; sono firmati con la chiave di Majora

## iPhone
Non c'è ancora un'app iOS. La versione web di Majora Casa è pubblicata da GitHub Pages (workflow `web.yml`, ramo `gh-pages`): https://simondelta931.github.io/majora-planner/

Sull'iPhone: aprire l'indirizzo in Safari → Condividi → "Aggiungi a Home". Provata con il motore WebKit su computer, **non su un iPhone vero**. Per l'App Store servono un account Apple Developer (a pagamento, annuale) e un involucro nativo compilato su Mac.

## Telefono e tablet
- APK: `python3 mobile/build_www.py --casa && python3 mobile/build_www.py && gradle -p android assembleDebug`
- In automatico: Actions → "App Android Majora Planner" → `MajoraCasa-Android-clienti` e `MajoraPro-Android`. Sul telefono: apri l'APK e consenti l'installazione da origini sconosciute.
- Un dito sposta i mobili, due dita spostano e ingrandiscono la pianta. I file esportati finiscono in Download.

## Creare gli installer
- Su GitHub: scheda **Actions** → *Installer Majora Planner* → l'esecuzione → **Artifacts** (Windows, Mac, Linux).
- Sul proprio computer: `bash package.sh` (crea solo l'installer di quel sistema).

Gli installer non sono firmati: Windows e Mac avvisano alla prima apertura.

## Dove stanno i dati
Windows `%APPDATA%\MajoraPlanner` · Mac `~/Library/Application Support/MajoraPlanner` · Linux `~/.majora-planner`

I file del planner sono in `web/`, copiati dal sito (repo Majora): se il planner del sito cambia, vanno ricopiati qui.
