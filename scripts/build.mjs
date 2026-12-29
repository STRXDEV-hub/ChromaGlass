import { build } from "esbuild";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const pkg = JSON.parse(readFileSync(resolve(root, "package.json"), "utf8"));

const banner = `/*!
 * ChromaGlass v${pkg.version}
 * Apple Spatial Liquid Glass & dynamic Kawarp WebGL blur theme & extension for Spicetify
 * Bundled offline with @kawarp/core — MIT License
 */`;

const result = await build({
    entryPoints: [resolve(root, "src/index.js")],
    outfile: resolve(root, "chroma-glass.js"),
    bundle: true,
    format: "iife",
    platform: "browser",
    target: ["chrome120"],
    minifySyntax: true,
    minifyWhitespace: true,
    minifyIdentifiers: false,
    legalComments: "inline",
    banner: { js: banner },
    define: {
        __SD_VERSION__: JSON.stringify(pkg.version)
    },
    logLevel: "info",
    metafile: true
});

const outBytes = Object.values(result.metafile.outputs)[0]?.bytes ?? 0;
console.log(`Built chroma-glass.js (${(outBytes / 1024).toFixed(1)} KB)`);
