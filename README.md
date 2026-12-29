# Nuo Hub website

[Browse Nuo Hub](https://runnuo-hub.github.io/registry/) to find plugins for Nuo Desktop on Linux x86_64. Search by name, Desktop ID, distribution ID or publisher, then open a plugin to inspect its permissions, dependencies and package digest.

The directory uses [distributions.json](distributions.json) to link Desktop IDs to public package recipes. For example, `commandcode-goat` in Desktop corresponds to [io.github.runnuo.CommandCodeGoat](https://github.com/runnuo-hub/io.github.runnuo.CommandCodeGoat). The **Copy ID** button copies the short ID used by Desktop.

The schema 3 directory filters by package kind and explicit bundle members. A tool's exported operations are searchable. Dependencies remain separate from membership. Opening a Skill fetches only its bounded SKILL.md object, checks its length and SHA-256 against the directory and displays plain text. A website preview does not authorize installation. Native icon artwork takes priority over a distribution's listing icon in the signed icon pack.

The site reads `./stable/linux-x86_64/catalog.json` relative to the page. A compatible Desktop build verifies the signed catalog and packages during installation. In Desktop, open **Extensions → Refresh catalog**, find the plugin and review it before approving.

The site shows category icons immediately, then requests the optional `./stable/linux-x86_64/icons.pack` from the same origin. It verifies the Ed25519 signature with `./stable.pub` and checks the SHA-256 digest of the exact catalog bytes before displaying any PNGs. Missing or invalid icons keep their category symbols. Browsing never fetches artwork from providers.

## Preview locally

Run the preview from this checkout with Python 3.10 or newer. It uses only the standard library. The default catalog comes from `../registry/target/pages/stable`.

```sh
python3 preview.py
```

Open [the local preview](http://127.0.0.1:8000/registry/). Press `/` to search. Try a plugin ID, open its details and check **How to install**. Refresh the page after editing site assets. Restart the preview after replacing the catalog.

You can also pass a staged site root, a `stable` directory, or a build directory containing `catalog.json`. Use `--port 0` to pick a free port and open the URL printed by the script.

```sh
python3 preview.py /path/to/stable --port 0
python3 preview.py /path/to/build/linux-x86_64
```

The preview listens on IPv4 loopback. It serves only the six site assets, the catalog, and the optional `catalog.sig`, `icons.pack` and `stable.pub` files. The public key is read from the staged site root when the catalog is under `stable/linux-x86_64/`. Missing signature and key links return 404 for unsigned previews. Package objects, source files outside the asset list and directory listings are unavailable.

## Check distribution IDs

Keep `distributions.json` in sync with the package IDs in the [registry manifest](https://github.com/runnuo-hub/registry/blob/main/distributions.toml). With Python 3.11 or newer and the registry checked out at `../registry`, run the following check before publishing.

```sh
python3 -B -m unittest test_distributions
```

## Test icon loading

With Node.js 22 or newer, the Playwright package and its Chromium browser available, run the optional browser check. It starts a loopback preview with a temporary signing key and tests delayed, invalid, oversized and missing icons.

```sh
node --test test_icons.js
```

## Publication

The [registry](https://github.com/runnuo-hub/registry) publishes `index.html`, `hub.js`, `distributions.json`, `style.css`, `mark.svg` and `observatory.svg` alongside the signed channel. There is no frontend build step. See [hub](https://github.com/runnuo-hub/hub) for plugin submissions and [builder](https://github.com/runnuo-hub/builder) for package builds.
