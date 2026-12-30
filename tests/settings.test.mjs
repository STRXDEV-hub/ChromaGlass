import test from "node:test";
import assert from "node:assert/strict";
import {
    DEFAULT_SETTINGS,
    PRESETS,
    SETTINGS_STORAGE_KEY,
    SURFACE_STYLES,
    applySettingsToDom,
    createSettingsStore,
    detectActivePreset,
    exportSettingsJson,
    loadSettings,
    parseSettingsImport,
    sanitizeSettings
} from "../src/settings.js";

function createMemoryStorage() {
    const map = new Map();
    return {
        getItem: (k) => (map.has(k) ? map.get(k) : null),
        setItem: (k, v) => map.set(k, String(v))
    };
}

test("sanitizeSettings clamps out-of-range and invalid fields", () => {
    const clean = sanitizeSettings({
        bgMode: "invalid",
        fpsCap: 999,
        blurPasses: 99,
        saturation: -2,
        brightness: 5,
        vignette: "NaN",
        motionIntensity: 0.1
    });
    assert.equal(SETTINGS_STORAGE_KEY, "chroma-glass:settings:v2");
    assert.equal(DEFAULT_SETTINGS.blurPasses, 4);
    assert.equal(DEFAULT_SETTINGS.saturation, 1.65);
    assert.equal(DEFAULT_SETTINGS.brightness, 0.31);
    assert.equal(DEFAULT_SETTINGS.vignette, 0.4);
    assert.equal(clean.bgMode, DEFAULT_SETTINGS.bgMode);
    assert.equal(clean.fpsCap, DEFAULT_SETTINGS.fpsCap);
    assert.equal(clean.blurPasses, 12);
    assert.equal(clean.saturation, 0.8);
    assert.equal(clean.brightness, 1);
    assert.equal(clean.vignette, DEFAULT_SETTINGS.vignette);
    assert.equal(clean.motionIntensity, 0.5);
    assert.equal("zenMode" in clean, false);
});

test("settings store persists to storage and notifies subscribers", () => {
    const storage = createMemoryStorage();
    const store = createSettingsStore(storage);
    const seen = [];
    const unsub = store.subscribe((s) => seen.push(s));

    store.update({ bgMode: "static", fpsCap: 60, filmGrain: false });
    assert.equal(seen.length, 1);
    assert.equal(seen[0].bgMode, "static");
    assert.equal(seen[0].fpsCap, 60);

    // No-op update must not notify
    store.update({ bgMode: "static" });
    assert.equal(seen.length, 1);

    const reloaded = loadSettings(storage);
    assert.equal(reloaded.bgMode, "static");
    assert.equal(reloaded.filmGrain, false);
    assert.equal(storage.getItem(SETTINGS_STORAGE_KEY) !== null, true);

    unsub();
    store.reset();
    assert.equal(seen.length, 1);
    assert.equal(store.get().bgMode, DEFAULT_SETTINGS.bgMode);
});

test("loadSettings reads chroma-glass storage key and strips removed keys like zenMode", () => {
    const storage = createMemoryStorage();
    storage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify({ bgMode: "static", zenMode: true }));
    const loaded = loadSettings(storage);
    assert.equal(loaded.bgMode, "static");
    assert.equal("zenMode" in loaded, false);
});

test("applySettingsToDom sets data attributes, clears legacy sdZen, and sets CSS vars", () => {
    const vars = new Map();
    const fakeRoot = {
        dataset: { sdZen: "1" },
        style: {
            getPropertyValue: (k) => vars.get(k) ?? "",
            setProperty: (k, v) => vars.set(k, v)
        }
    };
    applySettingsToDom(
        {
            ...DEFAULT_SETTINGS,
            bgMode: "color",
            blurPasses: 10,
            saturation: 1.75,
            brightness: 0.55,
            vignette: 0.3
        },
        fakeRoot
    );
    assert.equal(fakeRoot.dataset.sdBgMode, "color");
    assert.equal("sdZen" in fakeRoot.dataset, false);
    assert.equal(fakeRoot.dataset.sdNpvCanvas, "1");
    assert.equal(vars.get("--sd-blur-px"), "70px");
    assert.equal(vars.get("--sd-bg-saturation"), "1.75");
    assert.equal(vars.get("--sd-bg-brightness"), "0.55");
    assert.equal(vars.get("--sd-vignette-opacity"), "0.3");
});

test("sanitizeSettings treats null and empty numeric values as missing, not zero", () => {
    const clean = sanitizeSettings({
        blurPasses: null,
        saturation: "",
        brightness: null,
        vignette: "",
        motionIntensity: null,
        fpsCap: null
    });
    assert.equal(clean.blurPasses, DEFAULT_SETTINGS.blurPasses);
    assert.equal(clean.saturation, DEFAULT_SETTINGS.saturation);
    assert.equal(clean.brightness, DEFAULT_SETTINGS.brightness);
    assert.equal(clean.vignette, DEFAULT_SETTINGS.vignette);
    assert.equal(clean.motionIntensity, DEFAULT_SETTINGS.motionIntensity);
    assert.equal(clean.fpsCap, DEFAULT_SETTINGS.fpsCap);
});

test("v2.0 settings fields clamp and project to DOM correctly", () => {
    const clean = sanitizeSettings({
        language: "UA",
        filmGrain: "nope",
        reactiveUiGlow: false,
        progressBarStyle: "rainbow",
        glassOpacity: 0.99
    });
    assert.equal(clean.language, "uk");
    assert.equal(clean.filmGrain, true);
    assert.equal(clean.reactiveUiGlow, false);
    assert.equal(clean.progressBarStyle, "accent");
    assert.equal(clean.glassOpacity, 0.42);

    const vars = new Map();
    const fakeRoot = {
        dataset: {},
        style: {
            getPropertyValue: (k) => vars.get(k) ?? "",
            setProperty: (k, v) => vars.set(k, v)
        }
    };
    applySettingsToDom(
        { ...DEFAULT_SETTINGS, filmGrain: false, reactiveUiGlow: true, progressBarStyle: "white", glassOpacity: 0.28 },
        fakeRoot
    );
    assert.equal(fakeRoot.dataset.sdGrain, "0");
    assert.equal(fakeRoot.dataset.sdReactiveGlow, "1");
    assert.equal(fakeRoot.dataset.sdProgressStyle, "white");
    assert.equal(vars.get("--sd-glass-opacity"), "0.28");
    assert.equal(vars.get("--sd-panel-bg"), "rgba(10, 10, 16, 0.28)");
});

test("presets match cleanly and export/import round-trips safely", () => {
    assert.equal(PRESETS.length, 9);
    assert.equal(detectActivePreset(DEFAULT_SETTINGS), "spatial");
    const cinema = PRESETS.find((p) => p.id === "cinema");
    assert.equal(detectActivePreset({ ...DEFAULT_SETTINGS, ...cinema.settings }), "cinema");
    for (const id of ["noir", "air", "obsidian", "overdrive"]) {
        const preset = PRESETS.find((p) => p.id === id);
        assert.ok(preset, `missing preset ${id}`);
        assert.equal(detectActivePreset({ ...DEFAULT_SETTINGS, ...preset.settings }), id);
    }
    assert.equal(detectActivePreset({ ...DEFAULT_SETTINGS, brightness: 0.77 }), null);

    const exported = exportSettingsJson({ ...DEFAULT_SETTINGS, ...cinema.settings, language: "pl" });
    const parsed = parseSettingsImport(exported);
    assert.equal(parsed.ok, true);
    assert.equal(parsed.settings.brightness, cinema.settings.brightness);
    assert.equal(parsed.settings.language, "pl");

    // Flat object import
    const flat = parseSettingsImport('{"bgMode":"color","fpsCap":60}');
    assert.equal(flat.ok, true);
    assert.equal(flat.settings.bgMode, "color");
    assert.equal(flat.settings.fpsCap, 60);

    // Invalid inputs
    assert.equal(parseSettingsImport("").ok, false);
    assert.equal(parseSettingsImport("{bad json").ok, false);
    assert.equal(parseSettingsImport("[]").ok, false);
    assert.equal(parseSettingsImport('{"foo":"bar"}').ok, false);
});

test("v2.1 GPU preference sanitizes cleanly and strips removed ecoMode/sdEco flags", () => {
    assert.equal("ecoMode" in DEFAULT_SETTINGS, false);
    assert.equal(DEFAULT_SETTINGS.gpuPreference, "default");

    const clean = sanitizeSettings({ ecoMode: true, gpuPreference: "low-power" });
    assert.equal("ecoMode" in clean, false);
    assert.equal(clean.gpuPreference, "low-power");

    const invalid = sanitizeSettings({ gpuPreference: "potato" });
    assert.equal(invalid.gpuPreference, "default");

    const vars = new Map();
    const fakeRoot = {
        dataset: { sdEco: "1" },
        style: {
            getPropertyValue: (k) => vars.get(k) ?? "",
            setProperty: (k, v) => vars.set(k, v)
        }
    };
    applySettingsToDom({ ...DEFAULT_SETTINGS, bgMode: "dynamic", filmGrain: true, reactiveUiGlow: true, npvCanvasStyle: true, enhancedPlayerBar: true }, fakeRoot);
    assert.equal("sdEco" in fakeRoot.dataset, false);
    assert.equal(fakeRoot.dataset.sdBgMode, "dynamic");
    assert.equal(fakeRoot.dataset.sdGrain, "1");
    assert.equal(fakeRoot.dataset.sdReactiveGlow, "1");
    assert.equal(fakeRoot.dataset.sdNpvCanvas, "1");
    assert.equal(fakeRoot.dataset.sdPlayerEnhanced, "1");
});

test("v2.2 Overdrive Mode and High-FPS caps sanitize and project to DOM", () => {
    assert.equal(DEFAULT_SETTINGS.overdriveMode, false);
    assert.equal(sanitizeSettings({ fpsCap: 120 }).fpsCap, 120);
    assert.equal(sanitizeSettings({ fpsCap: 144 }).fpsCap, 144);
    assert.equal(sanitizeSettings({ fpsCap: 0 }).fpsCap, 0);
    assert.equal(sanitizeSettings({ fpsCap: 999 }).fpsCap, DEFAULT_SETTINGS.fpsCap);
    assert.equal(sanitizeSettings({ fpsCap: null }).fpsCap, DEFAULT_SETTINGS.fpsCap);

    const storage = createMemoryStorage();
    const store = createSettingsStore(storage);
    store.update({ overdriveMode: true });
    assert.equal(store.get().overdriveMode, true);
    store.update({ overdriveMode: false });
    assert.equal(store.get().overdriveMode, false);

    const vars = new Map();
    const fakeRoot = {
        dataset: {},
        style: {
            getPropertyValue: (k) => vars.get(k) ?? "",
            setProperty: (k, v) => vars.set(k, v)
        }
    };
    applySettingsToDom({ ...DEFAULT_SETTINGS, overdriveMode: true }, fakeRoot);
    assert.equal(fakeRoot.dataset.sdOverdrive, "1");
    applySettingsToDom({ ...DEFAULT_SETTINGS, overdriveMode: false }, fakeRoot);
    assert.equal(fakeRoot.dataset.sdOverdrive, "0");
});

test("surfaceStyle validates all 5 styles, projects to dataset.sdSurface, and round-trips in JSON", () => {
    assert.deepEqual(SURFACE_STYLES, ["glass", "dimmed", "matte", "borderless", "amoled"]);
    assert.equal(DEFAULT_SETTINGS.surfaceStyle, "glass");

    for (const style of SURFACE_STYLES) {
        assert.equal(sanitizeSettings({ surfaceStyle: style }).surfaceStyle, style);
    }
    assert.equal(sanitizeSettings({ surfaceStyle: "neon-slop" }).surfaceStyle, "glass");

    const vars = new Map();
    const fakeRoot = {
        dataset: {},
        style: {
            getPropertyValue: (k) => vars.get(k) ?? "",
            setProperty: (k, v) => vars.set(k, v)
        }
    };
    applySettingsToDom({ ...DEFAULT_SETTINGS, surfaceStyle: "dimmed" }, fakeRoot);
    assert.equal(fakeRoot.dataset.sdSurface, "dimmed");
    applySettingsToDom({ ...DEFAULT_SETTINGS, surfaceStyle: "amoled" }, fakeRoot);
    assert.equal(fakeRoot.dataset.sdSurface, "amoled");

    const exported = exportSettingsJson({ ...DEFAULT_SETTINGS, surfaceStyle: "borderless" });
    const parsed = parseSettingsImport(exported);
    assert.equal(parsed.ok, true);
    assert.equal(parsed.settings.surfaceStyle, "borderless");
});

test("artworkTint defaults false, sanitizes booleans, projects sdArtworkTint, and round-trips in JSON", () => {
    assert.equal(DEFAULT_SETTINGS.artworkTint, false);
    assert.equal(sanitizeSettings({ artworkTint: true }).artworkTint, true);
    assert.equal(sanitizeSettings({ artworkTint: "yes" }).artworkTint, false);

    const vars = new Map();
    const fakeRoot = {
        dataset: {},
        style: {
            getPropertyValue: (k) => vars.get(k) ?? "",
            setProperty: (k, v) => vars.set(k, v)
        }
    };
    applySettingsToDom({ ...DEFAULT_SETTINGS, artworkTint: true }, fakeRoot);
    assert.equal(fakeRoot.dataset.sdArtworkTint, "1");
    applySettingsToDom({ ...DEFAULT_SETTINGS, artworkTint: false }, fakeRoot);
    assert.equal(fakeRoot.dataset.sdArtworkTint, "0");

    const exported = exportSettingsJson({ ...DEFAULT_SETTINGS, artworkTint: true });
    const parsed = parseSettingsImport(exported);
    assert.equal(parsed.ok, true);
    assert.equal(parsed.settings.artworkTint, true);

    const storage = createMemoryStorage();
    const store = createSettingsStore(storage);
    store.update({
        bgMode: "color",
        surfaceStyle: "amoled",
        artworkTint: true,
        overdriveMode: true,
        gpuPreference: "high-performance"
    });
    const reset = store.reset();
    assert.equal(reset.bgMode, "dynamic");
    assert.equal(reset.surfaceStyle, "glass");
    assert.equal(reset.artworkTint, false);
    assert.equal(reset.overdriveMode, false);
    assert.equal(reset.gpuPreference, "default");
});
