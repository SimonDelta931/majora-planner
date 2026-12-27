#!/usr/bin/env bash
# Crea l'installer per il sistema su cui viene eseguito. Servono JDK 21 e Maven (su Windows anche WiX 3).
set -euo pipefail
cd "$(dirname "$0")"
mvn -B -q clean package
# Chromium dentro il pacchetto: il programma installato non scarica nulla
CP="target/app/*"
java -cp "$CP" it.majora.planner.Main --install-jcef target/app/jcef
OPTS=(--java-options '-Dmj.jcef=$APPDIR/jcef')
case "$(uname -s)" in
  Linux)  TYPE=deb; EXTRA=(--linux-shortcut --icon packaging/majora.png) ;;
  Darwin) TYPE=dmg; EXTRA=(--icon packaging/majora.icns)
          for p in sun.awt sun.lwawt sun.lwawt.macosx; do OPTS+=(--java-options "--add-opens=java.desktop/$p=ALL-UNNAMED"); done ;;
  *)      TYPE=exe; EXTRA=(--icon packaging/majora.ico --win-shortcut --win-menu --win-per-user-install --win-dir-chooser) ;;
esac
jpackage --type "$TYPE" --name "Majora Planner" --app-version 1.1.0 --vendor Majora \
  --input target/app --main-jar majora-planner-1.1.0.jar --main-class it.majora.planner.Main \
  --add-modules java.base,java.desktop,java.logging,jdk.httpserver,jdk.unsupported \
  "${OPTS[@]}" ${EXTRA[@]+"${EXTRA[@]}"} --dest target/installer
