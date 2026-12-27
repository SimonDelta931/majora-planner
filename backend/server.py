#!/usr/bin/env python3
"""Backend di riferimento per provare gli agganci dell'app. Per metterlo online serve https davanti."""
import hmac
import json
import os
import sqlite3
import sys
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

TOKEN = os.environ.get("MAJORA_TOKEN", "")
DB = os.environ.get("MAJORA_DB", "majora.db")
ORIGINS = {"http://127.0.0.1:47615", "https://app.majora.invalid"}
ORIGINS |= set(filter(None, os.environ.get("MAJORA_ORIGINS", "").split(",")))
COLLECTIONS = {"progetti", "preventivi", "catalogo"}


def db():
    c = sqlite3.connect(DB)
    c.executescript(Path(__file__).with_name("schema.sql").read_text(encoding="utf-8"))
    return c


class Handler(BaseHTTPRequestHandler):
    def reply(self, code, body=None):
        data = json.dumps(body).encode()
        self.send_response(code)
        origin = self.headers.get("Origin")
        if origin in ORIGINS:
            self.send_header("Access-Control-Allow-Origin", origin)
            self.send_header("Access-Control-Allow-Headers", "Authorization, Content-Type")
            self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def shop(self):
        return hmac.compare_digest(self.headers.get("Authorization", "").encode(), f"Bearer {TOKEN}".encode())

    def body(self, limit):
        n = int(self.headers.get("Content-Length") or 0)
        if not 0 < n <= limit:
            raise ValueError("dimensione non valida")
        return json.loads(self.rfile.read(n))

    def do_OPTIONS(self):
        self.reply(200, {})

    def do_GET(self):
        if self.path == "/v1/stato":
            return self.reply(200, {"ok": True})
        c = db()
        try:
            if self.path == "/v1/catalogo":  # pubblico: serve anche all'app dei clienti e al sito
                row = c.execute("SELECT data FROM records WHERE collection='catalogo' AND deleted=0").fetchone()
                return self.reply(200, json.loads(row[0]) if row else None)
            if self.path == "/v1/richieste":
                if not self.shop():
                    return self.reply(401, {"errore": "chiave"})
                rows = c.execute("SELECT data FROM richieste ORDER BY created DESC").fetchall()
                return self.reply(200, [json.loads(r[0]) for r in rows])
            self.reply(404, {})
        finally:
            c.close()

    def do_POST(self):
        c = db()
        try:
            if self.path == "/v1/richieste":  # aperta ai clienti: online va aggiunto un limite anti-spam
                r = self.body(100_000)
                with c:
                    c.execute("INSERT OR IGNORE INTO richieste VALUES (?,?,?)",
                              (str(r["id"]), str(r["created"]), json.dumps(r)))
                return self.reply(200, {"ok": True})
            if self.path == "/v1/sync":
                if not self.shop():
                    return self.reply(401, {"errore": "chiave"})
                req = self.body(20_000_000)
                with c:
                    for x in req["changes"]:
                        if x["collection"] not in COLLECTIONS:
                            raise ValueError("raccolta sconosciuta")
                        c.execute(
                            "INSERT INTO records VALUES (?,?,?,?,?,?) ON CONFLICT(collection,id) DO UPDATE SET "
                            "updated=excluded.updated, deleted=excluded.deleted, device=excluded.device, data=excluded.data "
                            "WHERE excluded.updated >= records.updated",
                            (x["collection"], str(x["id"]), x["updated"], int(x["deleted"]), req.get("device"),
                             json.dumps(x["data"])))
                return self.reply(200, {"ricevuti": len(req["changes"])})
            self.reply(404, {})
        except (ValueError, KeyError, TypeError):
            self.reply(400, {"errore": "richiesta non valida"})
        finally:
            c.close()


if __name__ == "__main__":
    if len(TOKEN) < 16:
        sys.exit("Imposta MAJORA_TOKEN con una chiave di almeno 16 caratteri.")
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8765
    ThreadingHTTPServer(("127.0.0.1", port), Handler).serve_forever()
