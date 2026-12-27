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

## Due versioni nella stessa app
- **Semplice** (clienti): Stanza, Mobili, Colori, 3D, PDF e richiesta di preventivo su WhatsApp.
- **Avanzata** (negozio): tutti gli strumenti, archivio, preventivi, catalogo. Si può proteggere con un PIN (Impostazioni).

Al primo avvio si sceglie la versione; si cambia dal pulsante nella barra in alto.

## Telefono e tablet
- App Android: `python3 mobile/build_www.py && gradle -p android assembleDebug` (in automatico: Actions → "App Android Majora Planner" → `MajoraPlanner-Android`). Sul telefono: apri l'APK e consenti l'installazione da origini sconosciute.
- Un dito disegna, due dita spostano e ingrandiscono. I file esportati finiscono in Download.
- iPhone: la cartella prodotta dallo script è anche una web app; va pubblicata su un indirizzo https per poterla "Aggiungere alla schermata Home".

## Creare gli installer
- Su GitHub: scheda **Actions** → *Installer Majora Planner* → l'esecuzione → **Artifacts** (Windows, Mac, Linux).
- Sul proprio computer: `bash package.sh` (crea solo l'installer di quel sistema).

Gli installer non sono firmati: Windows e Mac avvisano alla prima apertura.

## Dove stanno i dati
Windows `%APPDATA%\MajoraPlanner` · Mac `~/Library/Application Support/MajoraPlanner` · Linux `~/.majora-planner`

I file del planner sono in `web/`, copiati dal sito (repo Majora): se il planner del sito cambia, vanno ricopiati qui.
