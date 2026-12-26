# Majora Planner (programma installabile)

Il planner del sito in un programma Java con Chromium integrato (JCEF). Funziona senza internet.

## Cosa aggiunge al sito
- Archivio clienti e progetti
- Preventivi con sconto, IVA, numerazione, stampa / PDF
- Catalogo modificabile: prezzi, misure, nomi, nascondere pezzi, nuovi mobili (col disegno 3D di uno esistente), colori pareti
- Copia di sicurezza e ripristino in un file

## Creare gli installer
- Su GitHub: scheda **Actions** → *Installer Majora Planner* → l'esecuzione → **Artifacts** (Windows, Mac, Linux).
- Sul proprio computer: `bash package.sh` (crea solo l'installer di quel sistema).

Gli installer non sono firmati: Windows e Mac avvisano alla prima apertura.

## Dove stanno i dati
Windows `%APPDATA%\MajoraPlanner` · Mac `~/Library/Application Support/MajoraPlanner` · Linux `~/.majora-planner`

I file del planner sono in `web/`, copiati dal sito (repo Majora): se il planner del sito cambia, vanno ricopiati qui.
