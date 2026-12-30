/**
 * ChromaGlass settings store — pure logic, presets, import/export, and DOM projection.
 */

import { DEFAULT_LANGUAGE, resolveLanguage } from "./i18n.js";

export const SETTINGS_STORAGE_KEY = "chroma-glass:settings:v2";

export const BG_MODES = Object.freeze(["dynamic", "static", "color", "off"]);
export const SURFACE_STYLES = Object.freeze(["glass", "dimmed", "matte", "borderless", "amoled"]);
export const FPS_CAPS = Object.freeze([15, 30, 60, 120, 144, 0]);
export const PROGRESS_STYLES = Object.freeze(["accent", "white"]);
export const GPU_PREFERENCES = Object.freeze(["default", "low-power", "high-performance"]);

export const DEFAULT_SETTINGS = Object.freeze({
    bgMode: "dynamic",
    surfaceStyle: "glass",
    fpsCap: 30,
    blurPasses: 4,
    saturation: 1.65,
    brightness: 0.31,
    vignette: 0.4,
    musicReactive: true,
    motionIntensity: 1.4,
    npvCanvasStyle: true,
    enhancedPlayerBar: true,
    autoPauseSpicyLyrics: true,
    showYearLine: true,
    language: DEFAULT_LANGUAGE,
    filmGrain: true,
    reactiveUiGlow: true,
    progressBarStyle: "accent",
    glassOpacity: 0.22,
    artworkTint: false,
    overdriveMode: false,
    gpuPreference: "default"
});

export const PRESETS = Object.freeze([
    Object.freeze({
        id: "spatial",
        swatches: Object.freeze(["#FFD166", "#FF7A45", "#F13D72"]),
        settings: Object.freeze({
            bgMode: "dynamic",
            surfaceStyle: "glass",
            fpsCap: 30,
            blurPasses: 4,
            saturation: 1.65,
            brightness: 0.31,
            vignette: 0.4,
            musicReactive: true,
            motionIntensity: 1.4,
            reactiveUiGlow: true,
            filmGrain: true,
            npvCanvasStyle: true,
            enhancedPlayerBar: true,
            progressBarStyle: "accent",
            glassOpacity: 0.22,
            overdriveMode: false
        })
    }),
    Object.freeze({
        id: "cinema",
        swatches: Object.freeze(["#D98A4E", "#7A2E3A", "#1B1224"]),
        settings: Object.freeze({
            bgMode: "dynamic",
            surfaceStyle: "glass",
            fpsCap: 30,
            blurPasses: 10,
            saturation: 1.45,
            brightness: 0.48,
            vignette: 0.55,
            musicReactive: true,
            motionIntensity: 1.1,
            reactiveUiGlow: true,
            filmGrain: true,
            npvCanvasStyle: true,
            enhancedPlayerBar: true,
            progressBarStyle: "accent",
            glassOpacity: 0.28,
            overdriveMode: false
        })
    }),
    Object.freeze({
        id: "vibrant",
        swatches: Object.freeze(["#63E2C6", "#FF6B4A", "#BC93FF"]),
        settings: Object.freeze({
            bgMode: "dynamic",
            surfaceStyle: "glass",
            fpsCap: 60,
            blurPasses: 6,
            saturation: 2.05,
            brightness: 0.78,
            vignette: 0.2,
            musicReactive: true,
            motionIntensity: 1.85,
            reactiveUiGlow: true,
            filmGrain: false,
            npvCanvasStyle: true,
            enhancedPlayerBar: true,
            progressBarStyle: "accent",
            glassOpacity: 0.16,
            overdriveMode: false
        })
    }),
    Object.freeze({
        id: "minimal",
        swatches: Object.freeze(["#E5E7EB", "#94A3B8", "#334155"]),
        settings: Object.freeze({
            bgMode: "static",
            surfaceStyle: "glass",
            fpsCap: 30,
            blurPasses: 9,
            saturation: 1.2,
            brightness: 0.56,
            vignette: 0.22,
            musicReactive: false,
            motionIntensity: 1.0,
            reactiveUiGlow: false,
            filmGrain: true,
            npvCanvasStyle: true,
            enhancedPlayerBar: true,
            progressBarStyle: "white",
            glassOpacity: 0.24,
            overdriveMode: false
        })
    }),
    Object.freeze({
        id: "midnight",
        swatches: Object.freeze(["#8FA2FF", "#3B4B8C", "#0D1021"]),
        settings: Object.freeze({
            bgMode: "color",
            surfaceStyle: "glass",
            fpsCap: 15,
            blurPasses: 8,
            saturation: 1.35,
            brightness: 0.42,
            vignette: 0.45,
            musicReactive: false,
            motionIntensity: 0.8,
            reactiveUiGlow: false,
            filmGrain: true,
            npvCanvasStyle: true,
            enhancedPlayerBar: true,
            progressBarStyle: "white",
            glassOpacity: 0.32,
            overdriveMode: false
        })
    }),
    Object.freeze({
        id: "noir",
        swatches: Object.freeze(["#2B2D42", "#8D99AE", "#EF233C"]),
        settings: Object.freeze({
            bgMode: "dynamic",
            surfaceStyle: "dimmed",
            fpsCap: 30,
            blurPasses: 8,
            saturation: 1.45,
            brightness: 0.27,
            vignette: 0.55,
            musicReactive: true,
            motionIntensity: 1.15,
            reactiveUiGlow: true,
            filmGrain: true,
            npvCanvasStyle: true,
            enhancedPlayerBar: true,
            progressBarStyle: "accent",
            glassOpacity: 0.28,
            overdriveMode: false
        })
    }),
    Object.freeze({
        id: "air",
        swatches: Object.freeze(["#A8DADC", "#457B9D", "#1D3557"]),
        settings: Object.freeze({
            bgMode: "dynamic",
            surfaceStyle: "borderless",
            fpsCap: 30,
            blurPasses: 7,
            saturation: 1.55,
            brightness: 0.29,
            vignette: 0.45,
            musicReactive: true,
            motionIntensity: 1.25,
            reactiveUiGlow: true,
            filmGrain: true,
            npvCanvasStyle: true,
            enhancedPlayerBar: true,
            progressBarStyle: "accent",
            glassOpacity: 0.18,
            overdriveMode: false
        })
    }),
    Object.freeze({
        id: "obsidian",
        swatches: Object.freeze(["#10B981", "#1E293B", "#050508"]),
        settings: Object.freeze({
            bgMode: "dynamic",
            surfaceStyle: "amoled",
            fpsCap: 30,
            blurPasses: 6,
            saturation: 1.5,
            brightness: 0.25,
            vignette: 0.65,
            musicReactive: true,
            motionIntensity: 1.1,
            reactiveUiGlow: true,
            filmGrain: false,
            npvCanvasStyle: true,
            enhancedPlayerBar: true,
            progressBarStyle: "accent",
            glassOpacity: 0.34,
            overdriveMode: false
        })
    }),
    Object.freeze({
        id: "overdrive",
        swatches: Object.freeze(["#FF3D7F", "#FF7A45", "#FFD166"]),
        settings: Object.freeze({
            bgMode: "dynamic",
            surfaceStyle: "glass",
            fpsCap: 0,
            blurPasses: 8,
            saturation: 1.85,
            brightness: 0.42,
            vignette: 0.32,
            musicReactive: true,
            motionIntensity: 1.65,
            reactiveUiGlow: true,
            filmGrain: true,
            npvCanvasStyle: true,
            enhancedPlayerBar: true,
            progressBarStyle: "accent",
            glassOpacity: 0.18,
            overdriveMode: true
        })
    })
]);

function clampNumber(value, min, max, fallback) {
    if (value === null || value === undefined) return fallback;
    if (typeof value === "string" && value.trim() === "") return fallback;
    const n = Number(value);
    if (!Number.isFinite(n)) return fallback;
    return Math.min(max, Math.max(min, n));
}

function roundTo(value, decimals) {
    const f = 10 ** decimals;
    return Math.round(value * f) / f;
}

export function sanitizeSettings(raw) {
    const src = raw && typeof raw === "object" ? raw : {};
    const bgMode = BG_MODES.includes(src.bgMode) ? src.bgMode : DEFAULT_SETTINGS.bgMode;
    const surfaceStyle = SURFACE_STYLES.includes(src.surfaceStyle)
        ? src.surfaceStyle
        : DEFAULT_SETTINGS.surfaceStyle;
    const rawFps = src.fpsCap === null || src.fpsCap === undefined || (typeof src.fpsCap === "string" && src.fpsCap.trim() === "")
        ? NaN
        : Number(src.fpsCap);
    const fpsCap = FPS_CAPS.includes(rawFps) ? rawFps : DEFAULT_SETTINGS.fpsCap;
    const progressBarStyle = PROGRESS_STYLES.includes(src.progressBarStyle)
        ? src.progressBarStyle
        : DEFAULT_SETTINGS.progressBarStyle;
    const gpuPreference = GPU_PREFERENCES.includes(src.gpuPreference)
        ? src.gpuPreference
        : DEFAULT_SETTINGS.gpuPreference;
    const overdriveMode =
        typeof src.overdriveMode === "boolean"
            ? src.overdriveMode
            : DEFAULT_SETTINGS.overdriveMode;
    const artworkTint =
        typeof src.artworkTint === "boolean"
            ? src.artworkTint
            : DEFAULT_SETTINGS.artworkTint;

    return {
        bgMode,
        surfaceStyle,
        fpsCap,
        blurPasses: Math.round(clampNumber(src.blurPasses, 4, 12, DEFAULT_SETTINGS.blurPasses)),
        saturation: roundTo(clampNumber(src.saturation, 0.8, 2.4, DEFAULT_SETTINGS.saturation), 2),
        brightness: roundTo(clampNumber(src.brightness, 0.25, 1.0, DEFAULT_SETTINGS.brightness), 2),
        vignette: roundTo(clampNumber(src.vignette, 0, 1, DEFAULT_SETTINGS.vignette), 2),
        musicReactive: typeof src.musicReactive === "boolean" ? src.musicReactive : DEFAULT_SETTINGS.musicReactive,
        motionIntensity: roundTo(clampNumber(src.motionIntensity, 0.5, 2.5, DEFAULT_SETTINGS.motionIntensity), 2),
        npvCanvasStyle: typeof src.npvCanvasStyle === "boolean" ? src.npvCanvasStyle : DEFAULT_SETTINGS.npvCanvasStyle,
        enhancedPlayerBar: typeof src.enhancedPlayerBar === "boolean" ? src.enhancedPlayerBar : DEFAULT_SETTINGS.enhancedPlayerBar,
        autoPauseSpicyLyrics:
            typeof src.autoPauseSpicyLyrics === "boolean" ? src.autoPauseSpicyLyrics : DEFAULT_SETTINGS.autoPauseSpicyLyrics,
        showYearLine: typeof src.showYearLine === "boolean" ? src.showYearLine : DEFAULT_SETTINGS.showYearLine,
        language: resolveLanguage(src.language),
        filmGrain: typeof src.filmGrain === "boolean" ? src.filmGrain : DEFAULT_SETTINGS.filmGrain,
        reactiveUiGlow: typeof src.reactiveUiGlow === "boolean" ? src.reactiveUiGlow : DEFAULT_SETTINGS.reactiveUiGlow,
        progressBarStyle,
        glassOpacity: roundTo(clampNumber(src.glassOpacity, 0.1, 0.42, DEFAULT_SETTINGS.glassOpacity), 2),
        artworkTint,
        overdriveMode,
        gpuPreference
    };
}

export function getPresetById(id) {
    return PRESETS.find((p) => p.id === id) || null;
}

export function detectActivePreset(settings) {
    const clean = sanitizeSettings(settings);
    for (const preset of PRESETS) {
        const match = Object.entries(preset.settings).every(([k, v]) => clean[k] === v);
        if (match) return preset.id;
    }
    return null;
}

export function exportSettingsJson(settings) {
    return JSON.stringify(
        {
            chromaGlass: "2.2",
            settings: sanitizeSettings(settings)
        },
        null,
        2
    );
}

const KNOWN_KEYS = new Set(Object.keys(DEFAULT_SETTINGS));

export function parseSettingsImport(rawText) {
    if (typeof rawText !== "string" || rawText.trim().length === 0) {
        return { ok: false, error: "Empty config" };
    }
    let parsed;
    try {
        parsed = JSON.parse(rawText);
    } catch {
        return { ok: false, error: "Invalid JSON syntax" };
    }
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
        return { ok: false, error: "Config must be a JSON object" };
    }
    const payload =
        parsed.settings && typeof parsed.settings === "object" && !Array.isArray(parsed.settings)
            ? parsed.settings
            : parsed;
    const hasRecognized = Object.keys(payload).some((k) => KNOWN_KEYS.has(k));
    if (!hasRecognized) {
        return { ok: false, error: "No recognized ChromaGlass settings found" };
    }
    return {
        ok: true,
        settings: sanitizeSettings(payload)
    };
}

export function loadSettings(storage = globalThis.localStorage) {
    try {
        if (!storage || typeof storage.getItem !== "function") return { ...DEFAULT_SETTINGS };
        const raw = storage.getItem(SETTINGS_STORAGE_KEY);
        if (!raw) return { ...DEFAULT_SETTINGS };
        return sanitizeSettings(JSON.parse(raw));
    } catch {
        return { ...DEFAULT_SETTINGS };
    }
}

export function saveSettings(settings, storage = globalThis.localStorage) {
    const clean = sanitizeSettings(settings);
    try {
        if (storage && typeof storage.setItem === "function") {
            storage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(clean));
        }
    } catch {
        /* ignore storage quota / privacy mode errors */
    }
    return clean;
}

export function applySettingsToDom(settings, root = globalThis.document?.documentElement) {
    if (!root) return;
    const s = sanitizeSettings(settings);
    const dataset = root.dataset || {};

    if (dataset.sdBgMode !== s.bgMode) dataset.sdBgMode = s.bgMode;
    if (dataset.sdSurface !== s.surfaceStyle) dataset.sdSurface = s.surfaceStyle;
    if ("sdEco" in dataset) delete dataset.sdEco;
    const artworkTintVal = s.artworkTint ? "1" : "0";
    if (dataset.sdArtworkTint !== artworkTintVal) dataset.sdArtworkTint = artworkTintVal;
    const overdriveVal = s.overdriveMode ? "1" : "0";
    if (dataset.sdOverdrive !== overdriveVal) dataset.sdOverdrive = overdriveVal;
    const npvVal = s.npvCanvasStyle ? "1" : "0";
    if (dataset.sdNpvCanvas !== npvVal) dataset.sdNpvCanvas = npvVal;
    const playerVal = s.enhancedPlayerBar ? "1" : "0";
    if (dataset.sdPlayerEnhanced !== playerVal) dataset.sdPlayerEnhanced = playerVal;
    if ("sdZen" in dataset) delete dataset.sdZen;
    const grainVal = s.filmGrain ? "1" : "0";
    if (dataset.sdGrain !== grainVal) dataset.sdGrain = grainVal;
    const glowVal = s.reactiveUiGlow ? "1" : "0";
    if (dataset.sdReactiveGlow !== glowVal) dataset.sdReactiveGlow = glowVal;
    if (dataset.sdProgressStyle !== s.progressBarStyle) dataset.sdProgressStyle = s.progressBarStyle;

    const style = root.style;
    if (!style || typeof style.setProperty !== "function") return;
    const setVar = (name, val) => {
        if (style.getPropertyValue(name) !== val) style.setProperty(name, val);
    };

    setVar("--sd-blur-px", `${s.blurPasses * 7}px`);
    setVar("--sd-bg-saturation", String(s.saturation));
    setVar("--sd-bg-brightness", String(s.brightness));
    setVar("--sd-vignette-opacity", String(s.vignette));
    setVar("--sd-glass-opacity", String(s.glassOpacity));
    setVar("--sd-panel-bg", `rgba(10, 10, 16, ${s.glassOpacity})`);
}

export function createSettingsStore(storage = globalThis.localStorage) {
    let current = loadSettings(storage);
    const listeners = new Set();

    return {
        get() {
            return { ...current };
        },
        update(patch) {
            const incoming = patch && typeof patch === "object" ? { ...patch } : {};
            const next = sanitizeSettings({ ...current, ...incoming });
            const changed = Object.keys(DEFAULT_SETTINGS).some((k) => next[k] !== current[k]);
            if (!changed) return { ...current };
            current = saveSettings(next, storage);
            for (const fn of listeners) {
                try {
                    fn({ ...current });
                } catch {
                    /* isolate subscriber errors */
                }
            }
            return { ...current };
        },
        reset() {
            return this.update(DEFAULT_SETTINGS);
        },
        subscribe(fn) {
            listeners.add(fn);
            return () => listeners.delete(fn);
        }
    };
}
