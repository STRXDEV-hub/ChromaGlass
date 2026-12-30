import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");

const FORBIDDEN_ALWAYS = new RegExp(
    [
        "Spicy" + "Theme",
        "Default" + " Dynamic",
        "Julien" + "Maille",
        "Spiker" + "ko",
        "Ultra" + " Eco",
        "eco" + "Mode",
        "Zen" + " Mode",
        "7" + " presets"
    ].join("|"),
    "i"
);

const FORBIDDEN_DATASET_TOKENS = new RegExp(["sd" + "Zen", "sd" + "Eco"].join("|"));

function readUtf8(relPath) {
    return readFileSync(resolve(root, relPath), "utf8");
}

test("manifest.json is valid JSON with existing repo files and accurate v2.3.x metadata", () => {
    const manifestPath = resolve(root, "manifest.json");
    assert.ok(existsSync(manifestPath), "manifest.json must exist");
    const raw = readFileSync(manifestPath, "utf8");
    const manifest = JSON.parse(raw);

    assert.equal(manifest.name, "ChromaGlass");
    assert.equal(manifest.branch, "main");
    assert.ok(Array.isArray(manifest.include) && manifest.include.length >= 1);
    assert.equal(
        manifest.include[0],
        "https://raw.githubusercontent.com/STRXDEV-hub/ChromaGlass/main/chroma-glass.js"
    );
    assert.ok(Array.isArray(manifest.authors) && manifest.authors.length >= 1);
    assert.ok(Array.isArray(manifest.tags) && manifest.tags.length >= 3);

    for (const key of ["preview", "readme", "usercss", "schemes"]) {
        assert.equal(typeof manifest[key], "string", `manifest.${key} must be a string`);
        assert.ok(
            existsSync(resolve(root, manifest[key])),
            `manifest.${key} target does not exist: ${manifest[key]}`
        );
    }

    assert.match(manifest.description, /5 card & surface styles/i);
    assert.match(manifest.description, /9 presets/i);
    assert.match(manifest.description, /Artwork Color Sync/i);
    assert.match(manifest.description, /Overdrive Mode/i);
    assert.doesNotMatch(raw, FORBIDDEN_ALWAYS);
    assert.doesNotMatch(raw, FORBIDDEN_DATASET_TOKENS);
});

test("package.json version matches README badge and built chroma-glass.js banner", () => {
    const pkg = JSON.parse(readUtf8("package.json"));
    const readme = readUtf8("README.md");
    const bundle = readUtf8("chroma-glass.js");

    assert.match(pkg.version, /^\d+\.\d+\.\d+$/);
    assert.match(pkg.description, /5 surface styles/i);
    assert.match(pkg.description, /9 presets/i);
    assert.match(pkg.description, /Artwork Color Sync/i);
    assert.match(pkg.description, /Overdrive Mode/i);
    assert.doesNotMatch(pkg.description, FORBIDDEN_ALWAYS);

    assert.ok(
        readme.includes(`release-v${pkg.version}-`),
        `README.md release badge must match package.json version v${pkg.version}`
    );
    assert.ok(
        bundle.includes(`ChromaGlass v${pkg.version}`),
        `chroma-glass.js banner must match package.json version v${pkg.version}`
    );
});

test("README.md, src/, and chroma-glass.js contain zero forbidden legacy or Eco strings", () => {
    const readme = readUtf8("README.md");
    assert.doesNotMatch(readme, FORBIDDEN_ALWAYS);
    assert.doesNotMatch(readme, FORBIDDEN_DATASET_TOKENS);

    const srcDir = resolve(root, "src");
    const srcFiles = readdirSync(srcDir).filter((f) => f.endsWith(".js"));
    assert.ok(srcFiles.length >= 8);

    for (const file of srcFiles) {
        const content = readFileSync(resolve(srcDir, file), "utf8");
        assert.doesNotMatch(content, FORBIDDEN_ALWAYS, `forbidden legacy string in src/${file}`);
        // Only allow the explicit dataset cleanup guards inside src/settings.js
        const scrubbed =
            file === "settings.js"
                ? content
                      .replace(/if\s*\("sdEco"\s*in\s*dataset\)\s*delete\s*dataset\.sdEco;/g, "")
                      .replace(/if\s*\("sdZen"\s*in\s*dataset\)\s*delete\s*dataset\.sdZen;/g, "")
                : content;
        assert.doesNotMatch(scrubbed, FORBIDDEN_DATASET_TOKENS, `forbidden dataset token in src/${file}`);
    }

    const bundle = readUtf8("chroma-glass.js");
    assert.doesNotMatch(bundle, FORBIDDEN_ALWAYS, "forbidden legacy string in chroma-glass.js");
    const scrubbedBundle = bundle
        .replace(/"sdEco"\s*in\s*\w+\s*&&\s*delete\s*\w+\.sdEco/g, "")
        .replace(/"sdZen"\s*in\s*\w+\s*&&\s*delete\s*\w+\.sdZen/g, "");
    assert.doesNotMatch(scrubbedBundle, FORBIDDEN_DATASET_TOKENS, "forbidden dataset token in chroma-glass.js");
    assert.doesNotMatch(bundle, /cdn\.jsdelivr\.net|unpkg\.com|fonts\.googleapis\.com/i);
    assert.doesNotThrow(() => new Function(bundle));
});
