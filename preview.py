#!/usr/bin/env python3
"""Preview the static Nuo Hub portal against a local catalog."""

import argparse
import hashlib
import json
import os
import re
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent
PREFIX = "/registry/"
TARGET = "linux-x86_64"
CHANNEL = f"{PREFIX}stable/{TARGET}/"
ASSETS = {
    "index.html": "text/html; charset=utf-8",
    "style.css": "text/css; charset=utf-8",
    "hub.js": "text/javascript; charset=utf-8",
    "distributions.json": "application/json",
    "mark.svg": "image/svg+xml",
    "observatory.svg": "image/svg+xml",
}
ROUTES = {PREFIX + name: name for name in ASSETS}
ROUTES[PREFIX] = "index.html"


def read_file(path):
    if path.is_symlink() or not path.is_file():
        raise ValueError(f"Expected a regular file at {path}")
    with open(path, "rb", opener=no_follow) as source:
        return source.read()


def no_follow(name, flags):
    return os.open(name, flags | getattr(os, "O_NOFOLLOW", 0))


def catalog_files(source):
    # Recognize a staged site, a stable channel, or a build output directory.
    if (source / "stable").is_dir():
        source /= "stable"
    if (source / TARGET).is_dir():
        source /= TARGET
    if source.is_symlink() or source.parent.is_symlink():
        raise ValueError("Use the catalog directory directly, without symlinks.")
    data = read_file(source / "catalog.json")
    catalog = json.loads(data)
    if (not isinstance(catalog, dict) or catalog.get("target") != TARGET
            or not isinstance(catalog.get("entries"), list)):
        raise ValueError(f"Expected a Nuo catalog for {TARGET}.")
    files = {CHANNEL + "catalog.json": ("application/json", data)}
    # Only serve a listed, hash-matching instruction document. Never expose
    # local scripts, binaries, arbitrary objects or directory listings.
    if (source / "objects").is_dir() and not (source / "objects").is_symlink():
        for entry in catalog["entries"]:
            if entry.get("kind") != "skill":
                continue
            for obj in entry["files"]:
                if obj["path"] != "SKILL.md" or not re.fullmatch("[a-f0-9]{64}", obj["sha256"]):
                    continue
                key = "objects/" + obj["sha256"]
                path = source / key
                if (not 0 < obj["size"] <= 1024 * 1024 or path.is_symlink()
                        or not path.is_file() or path.stat().st_size != obj["size"]):
                    continue
                raw = read_file(path)
                if hashlib.sha256(raw).hexdigest() == obj["sha256"]:
                    files[CHANNEL + key] = ("text/plain; charset=utf-8", raw)
    for name in ("catalog.sig", "icons.pack"):
        path = source / name
        if path.exists():
            files[CHANNEL + name] = ("application/octet-stream", read_file(path))
    if source.name == TARGET and source.parent.name == "stable":
        key = source.parents[1] / "stable.pub"
        if key.exists():
            files[PREFIX + "stable.pub"] = ("application/octet-stream", read_file(key))
    return files


class Preview(BaseHTTPRequestHandler):
    def do_GET(self):
        if self.headers.get("Host") != f"127.0.0.1:{self.server.server_port}":
            self.send_error(403)
            return
        route = self.path.partition("?")[0]
        if route in ("/", PREFIX.rstrip("/")):
            self.send_response(302)
            self.send_header("Location", PREFIX)
            self.end_headers()
            return

        # Requests only select entries in these maps. Never serve a directory.
        if route in ROUTES:
            name = ROUTES[route]
            try:
                mime, data = ASSETS[name], read_file(ROOT / name)
            except (OSError, ValueError):
                self.send_error(404)
                return
        elif route in self.server.catalog:
            mime, data = self.server.catalog[route]
        else:
            self.send_error(404)
            return
        self.send_response(200)
        self.send_header("Content-Type", mime)
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(data)

    do_HEAD = do_GET


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", nargs="?", type=Path,
                        default=ROOT.parent / "registry/target/pages/stable",
                        help="site root, stable directory, or directory containing catalog.json")
    parser.add_argument("--port", type=int, default=8000, help="local port, or 0 for a free port")
    args = parser.parse_args()
    try:
        catalog = catalog_files(args.source)
        with ThreadingHTTPServer(("127.0.0.1", args.port), Preview) as server:
            server.catalog = catalog
            print(f"http://127.0.0.1:{server.server_port}{PREFIX}", flush=True)
            server.serve_forever()
    except KeyboardInterrupt:
        pass
    except (OSError, ValueError, OverflowError) as error:
        parser.error(str(error))


if __name__ == "__main__":
    main()
