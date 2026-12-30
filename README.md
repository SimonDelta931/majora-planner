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
