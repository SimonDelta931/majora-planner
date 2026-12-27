# Collegamento app ↔ sito (base)

L'app salva tutto sul dispositivo. Questi agganci sono spenti finché non si indica un indirizzo
(Impostazioni nella versione avanzata, oppure `src/main/resources/desktop/config.js` per le richieste dei clienti).

Provare in locale: `MAJORA_TOKEN=una-chiave-lunga-di-prova python3 backend/server.py`, poi in app indirizzo `http://127.0.0.1:8765`.

| Chiamata | Chi | Cosa fa |
|---|---|---|
| `GET /v1/stato` | tutti | prova il collegamento |
| `GET /v1/catalogo` | tutti | catalogo `{edits, added, walls}` |
| `POST /v1/richieste` | clienti | richiesta di preventivo `{id, created, name, note, rooms}` |
| `GET /v1/richieste` | negozio (chiave) | elenco richieste |
| `POST /v1/sync` | negozio (chiave) | `{device, changes:[{collection, id, updated, deleted, data}]}` |

La chiave va in `Authorization: Bearer …`. Database: `schema.sql`.

## Cosa manca prima di metterlo online
- un server con https e copie di sicurezza del database
- limite anti-spam sulle richieste dei clienti
- informativa sulla privacy e consenso: passano nomi, telefoni e note dei clienti
- la direzione inversa (dal sito all'app) esiste solo per il catalogo
