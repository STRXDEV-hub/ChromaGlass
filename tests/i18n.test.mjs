import test from "node:test";
import assert from "node:assert/strict";
import {
    DEFAULT_LANGUAGE,
    LANGUAGE_LABELS,
    SUPPORTED_LANGUAGES,
    getDictionaryKeys,
    resolveLanguage,
    t
} from "../src/i18n.js";

test("i18n defaults to English and supports en/uk/de/es/pl", () => {
    assert.equal(DEFAULT_LANGUAGE, "en");
    assert.deepEqual(SUPPORTED_LANGUAGES, ["en", "uk", "de", "es", "pl"]);
    assert.equal(resolveLanguage("ua"), "uk");
    assert.equal(resolveLanguage("DE-de"), "de");
    assert.equal(resolveLanguage("xx"), "en");
    assert.equal(resolveLanguage(null), "en");
    for (const code of SUPPORTED_LANGUAGES) {
        assert.ok(LANGUAGE_LABELS[code], `missing label for ${code}`);
    }
});

test("all 5 dictionaries have identical key parity with English", () => {
    const enKeys = new Set(getDictionaryKeys("en"));
    assert.ok(enKeys.size >= 60);
    for (const code of SUPPORTED_LANGUAGES) {
        const keys = new Set(getDictionaryKeys(code));
        for (const k of enKeys) {
            assert.ok(keys.has(k), `missing key "${k}" in language "${code}"`);
        }
        for (const k of keys) {
            assert.ok(enKeys.has(k), `extra key "${k}" in language "${code}"`);
        }
    }
});

test("t interpolates placeholders and falls back cleanly", () => {
    assert.equal(t("en", "status.webgl", { fps: 60, motion: "Smooth Warp" }), "WebGL • 60 FPS • Smooth Warp");
    assert.equal(t("uk", "field.blurPasses.val", { v: 8 }), "8 прох.");
    assert.equal(t("xx", "tabs.presets"), "Presets");
    assert.equal(t("en", "nonexistent.key"), "nonexistent.key");
});
