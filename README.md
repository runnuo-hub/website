# Nuo Hub website

[Browse Nuo Hub](https://runnuo-hub.github.io/registry/) to find plugins for Nuo Desktop on Linux x86_64. Search by name, Desktop ID, distribution ID or publisher, then open a plugin to inspect its permissions, dependencies and package digest.

The directory uses [distributions.json](distributions.json) to link Desktop IDs to public package recipes. For example, `commandcode-goat` in Desktop corresponds to [io.github.runnuo.CommandCodeGoat](https://github.com/runnuo-hub/io.github.runnuo.CommandCodeGoat). The **Copy ID** button copies the short ID used by Desktop.

The site reads `./stable/linux-x86_64/catalog.json` relative to the page. A compatible Desktop build verifies the signed catalog and packages during installation. In Desktop, open **Plugins → Discover → Refresh**, find the plugin and review it before approving.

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

The preview listens on IPv4 loopback. It serves only the six site assets, the catalog, and the optional `catalog.sig` and `stable.pub` files. The public key is read from the staged site root when the catalog is under `stable/linux-x86_64/`. Missing signature and key links return 404 for unsigned previews. Package objects, source files outside the asset list and directory listings are unavailable.

## Check distribution IDs

Keep `distributions.json` in sync with the package IDs in the [registry manifest](https://github.com/runnuo-hub/registry/blob/main/distributions.toml). With Python 3.11 or newer and the registry checked out at `../registry`, run the following check before publishing.

```sh
python3 -B -m unittest test_distributions
```

## Publication

The [registry](https://github.com/runnuo-hub/registry) publishes `index.html`, `hub.js`, `distributions.json`, `style.css`, `mark.svg` and `observatory.svg` alongside the signed channel. There is no frontend build step. See [hub](https://github.com/runnuo-hub/hub) for plugin submissions and [builder](https://github.com/runnuo-hub/builder) for package builds.
