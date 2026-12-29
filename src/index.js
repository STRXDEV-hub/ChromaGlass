/**
 * ChromaGlass v2.0 entry point — wires settings, 3-tone album palettes,
 * Kawarp backdrop, Music-Reactive audio analysis & UI glow, Before/After
 * Stock Spotify compare mode, compatibility guards, player enhancements, and UI.
 */

import {
    DEFAULT_ACCENT,
    buildColorMatrixSvg,
    buildThemePalette,
    createThemeVarWriter,
    isValidHex,
    pickFromPalette
} from "./color.js";
import {
    applySettingsToDom,
    createSettingsStore,
    exportSettingsJson,
    getPresetById,
    parseSettingsImport
} from "./settings.js";
import { resolveLanguage } from "./i18n.js";
import { TrackMotion } from "./motion.js";
import { getAudioAnalysis } from "./audioAnalysis.js";
import { createEcoResourceSlayer, setupHiddenCanvasPauser, setupSpicyLyricsObserver } from "./compat.js";
import { createBackgroundEngine } from "./background.js";
import { createPlayerEnhancements, getCoverInfo, readDomNowPlayingCover } from "./playerEnhancements.js";
import { createSettingsUI } from "./settingsUI.js";

const VERSION = typeof __SD_VERSION__ !== "undefined" ? __SD_VERSION__ : "2.3.1";
const COLOR_CACHE_MAX = 200;
const PROBE_DELAYS_MS = [60, 180, 450, 900];
const STALE_COVER_GUARD_MS = 650;
const DOM_FALLBACK_AFTER_MS = 180;
const WATCHER_INTERVAL_MS = 4000;
const MOTION_RETRY_MS = 15000;
const YEAR_LINE_GUARD_MS = 120;
const YEAR_LINE_WIDGET_SELECTOR = '[data-testid="now-playing-widget"]';
const YEAR_LINE_BAR_SELECTOR = '[data-testid="now-playing-bar"]';

function waitForSpotify(cb) {
    if (
        globalThis.Spicetify?.Player &&
        globalThis.Spicetify?.Platform &&
        globalThis.document?.body
    ) {
        cb();
        return;
    }
    setTimeout(() => waitForSpotify(cb), 120);
}

function boot() {
    const store = createSettingsStore();
    const writer = createThemeVarWriter(document.documentElement);
    const colorCache = new Map();

    let appliedPaletteKey = "";
    let currentPrimaryHex = DEFAULT_ACCENT;
    let currentCanvasPalette = null;
    let activeTrackUri = "";
    let activeAlbumUri = "";
    let appliedCoverUrl = "";
    let appliedYearLineKey = "";
    let accentResolvedForUri = "";
    let coverAccentAppliedForUri = "";
    let motionAttemptUri = "";
    let motionFailedUri = "";
    let motionRetryAt = 0;

    let previousTrackCoverUrl = "";
    let previousTrackAlbumUri = "";
    let trackChangedAt = 0;
    let probeTimers = [];

    let spicyLyricsVisible = false;
    let compareActive = false;
    let prevEcoActive = Boolean(store.get().ecoMode);
    let watcherTick = 0;
    let settingsUI = null;
    let yearLineObserver = null;
    let yearLineObserverTarget = null;
    let yearLineGuardTimer = null;

    const ecoSlayer = createEcoResourceSlayer(document);

    applySettingsToDom(store.get(), document.documentElement);
    document.documentElement.dataset.sdCompare = "0";
    document.documentElement.style.setProperty("--warning_message", " ");

    function maybeClearHydrationProbes() {
        if (
            appliedCoverUrl &&
            !previousTrackCoverUrl &&
            activeTrackUri &&
            accentResolvedForUri === activeTrackUri
        ) {
            clearProbeTimers();
        }
    }

    const background = createBackgroundEngine({
        getSettings: () => store.get(),
        onCoverPalette: (palette, coverUrl) => {
            if (!palette || coverUrl !== appliedCoverUrl) return;
            currentCanvasPalette = palette;
            if (isValidHex(palette.accent)) {
                accentResolvedForUri = activeTrackUri;
                coverAccentAppliedForUri = activeTrackUri;
                applyAccentColor(palette.accent, activeTrackUri, palette);
            } else if (accentResolvedForUri === activeTrackUri && isValidHex(currentPrimaryHex)) {
                applyAccentColor(currentPrimaryHex, activeTrackUri, palette);
            }
            maybeClearHydrationProbes();
        },
        onFallbackColor: (hex, coverUrl) => {
            if (isValidHex(hex) && coverUrl === appliedCoverUrl && accentResolvedForUri !== activeTrackUri) {
                accentResolvedForUri = activeTrackUri;
                applyAccentColor(hex, activeTrackUri, currentCanvasPalette);
            }
            maybeClearHydrationProbes();
        },
        onStatusChange: (status) => {
            settingsUI?.updateStatus(status);
        }
    });

    const enhancements = createPlayerEnhancements({
        getSettings: () => store.get()
    });

    function setCompareMode(next) {
        const bool = Boolean(next);
        if (compareActive === bool) return compareActive;
        compareActive = bool;
        document.documentElement.dataset.sdCompare = compareActive ? "1" : "0";
        background.setSuspended("compare", compareActive);
        settingsUI?.setCompareState?.(compareActive, { showBanner: compareActive });
        return compareActive;
    }

    settingsUI = createSettingsUI({
        store,
        getStatus: () => background.getStatus(),
        onCompareChange: (next) => setCompareMode(next),
        getCompareActive: () => compareActive
    });

    function clearProbeTimers() {
        for (const id of probeTimers) clearTimeout(id);
        probeTimers = [];
    }

    function scheduleHydrationProbes() {
        clearProbeTimers();
        for (const delay of PROBE_DELAYS_MS) {
            const id = setTimeout(() => {
                probeTimers = probeTimers.filter((t) => t !== id);
                syncPlaybackState(null);
            }, delay);
            probeTimers.push(id);
        }
    }

    function applyFlatEcoThemeVars() {
        appliedPaletteKey = "eco-flat";
        writer.setMany({
            "--spice-button": "#1db954",
            "--spice-rgb-button": "29,185,84",
            "--spice-button-active": "#1ed760",
            "--spice-rgb-button-active": "30,215,96",
            "--spice-text": "#e8e8ec",
            "--spice-rgb-text": "232,232,236",
            "--spice-subtext": "#9e9ea8",
            "--spice-rgb-subtext": "158,158,168",
            "--spice-selected-row": "#1ed760",
            "--spice-rgb-selected-row": "30,215,96",
            "--sd-accent": "#1db954",
            "--sd-accent-rgb": "29,185,84",
            "--sd-accent-active": "#1ed760",
            "--sd-accent-2": "#1ed760",
            "--sd-accent-2-rgb": "30,215,96",
            "--sd-accent-3": "#1db954",
            "--sd-accent-3-rgb": "29,185,84",
            "--colormatrix": "none"
        });
    }

    function cacheColor(uri, hex) {
        if (!uri || !isValidHex(hex) || store.get().ecoMode) return;
        while (colorCache.size >= COLOR_CACHE_MAX) {
            const oldest = colorCache.keys().next().value;
            if (oldest === undefined) break;
            colorCache.delete(oldest);
        }
        colorCache.set(uri, hex);
    }

    function applyAccentColor(rawHex, trackUri, canvasPalette = null) {
        const safeHex = isValidHex(rawHex) ? rawHex : DEFAULT_ACCENT;
        if (trackUri) cacheColor(trackUri, safeHex);

        const palSrc = canvasPalette || currentCanvasPalette;
        const pal = buildThemePalette(safeHex, palSrc?.accent2 ?? null, palSrc?.accent3 ?? null);
        const palKey = `${pal.accent}|${pal.accent2}|${pal.accent3}`;
        currentPrimaryHex = safeHex;
        if (appliedPaletteKey === palKey) return;
        appliedPaletteKey = palKey;

        background.setAccent(pal.accent);

        writer.setMany({
            "--spice-button": pal.accent,
            "--spice-rgb-button": pal.accentRgb.join(","),
            "--spice-button-active": pal.accentActive,
            "--spice-rgb-button-active": pal.accentActiveRgb.join(","),
            "--spice-text": "#f5f1ea",
            "--spice-rgb-text": "245,241,234",
            "--spice-subtext": "#b8b2a8",
            "--spice-rgb-subtext": "184,178,168",
            "--spice-selected-row": pal.accentActive,
            "--spice-rgb-selected-row": pal.accentActiveRgb.join(","),
            "--sd-accent": pal.accent,
            "--sd-accent-rgb": pal.accentRgb.join(","),
            "--sd-accent-active": pal.accentActive,
            "--sd-accent-2": pal.accent2,
            "--sd-accent-2-rgb": pal.accent2Rgb.join(","),
            "--sd-accent-3": pal.accent3,
            "--sd-accent-3-rgb": pal.accent3Rgb.join(","),
            "--sd-glow": pal.glow,
            "--sd-glow-rgb": pal.glowRgb.join(","),
            "--sd-deep": pal.deep,
            "--sd-deep-rgb": pal.deepRgb.join(","),
            "--sd-wash": pal.wash,
            "--sd-wash-rgb": pal.washRgb.join(","),
            "--colormatrix": buildColorMatrixSvg(pal.accent)
        });
    }

    async function resolveTrackAccent(info) {
        const { uri, albumUri, coverUrl, isLocal, isAd } = info;
        if (isLocal || isAd) return false;

        const canvasPal = background.getCoverPalette(coverUrl) || currentCanvasPalette;

        if (uri && colorCache.has(uri)) {
            applyAccentColor(colorCache.get(uri), uri, canvasPal);
            return true;
        }

        const sp = globalThis.Spicetify;
        if (typeof sp?.colorExtractor === "function") {
            try {
                if (uri) {
                    const pal = await sp.colorExtractor(uri);
                    const hex = pickFromPalette(pal);
                    if (hex) {
                        if (uri === activeTrackUri && coverAccentAppliedForUri !== uri && accentResolvedForUri !== uri) {
                            applyAccentColor(hex, uri, background.getCoverPalette(appliedCoverUrl));
                        }
                        return true;
                    }
                }
                if (albumUri && albumUri !== uri) {
                    const albumPal = await sp.colorExtractor(albumUri);
                    const hex = pickFromPalette(albumPal);
                    if (hex) {
                        if (uri === activeTrackUri && coverAccentAppliedForUri !== uri && accentResolvedForUri !== uri) {
                            applyAccentColor(hex, uri, background.getCoverPalette(appliedCoverUrl));
                        }
                        return true;
                    }
                }
            } catch {
                /* fall through */
            }
        }

        try {
            if (uri && sp?.GraphQL?.Request && sp?.GraphQL?.Definitions?.fetchExtractedColorForTrackEntity) {
                const res = await sp.GraphQL.Request(
                    sp.GraphQL.Definitions.fetchExtractedColorForTrackEntity,
                    { uri }
                );
                const hex = res?.data?.trackUnion?.albumOfTrack?.coverArt?.extractedColors?.colorDark?.hex;
                if (isValidHex(hex)) {
                    if (uri === activeTrackUri && coverAccentAppliedForUri !== uri && accentResolvedForUri !== uri) {
                        applyAccentColor(hex.trim(), uri, background.getCoverPalette(appliedCoverUrl));
                    }
                    return true;
                }
            }
        } catch {
            /* fall through */
        }

        const fallback = background.getCoverFallbackColor(coverUrl);
        if (fallback && uri === activeTrackUri && accentResolvedForUri !== uri) {
            applyAccentColor(fallback, uri, canvasPal);
            return true;
        }
        return false;
    }

    async function loadMotionForTrack(uri) {
        const s = store.get();
        if (s.ecoMode || !s.musicReactive || !uri || !uri.startsWith("spotify:track:")) {
            background.setTrackMotion(null);
            return false;
        }
        const data = await getAudioAnalysis(uri);
        if (uri !== activeTrackUri) return Boolean(data);
        const cur = store.get();
        if (cur.ecoMode || !cur.musicReactive) {
            background.setTrackMotion(null);
            return false;
        }
        background.setTrackMotion(data ? new TrackMotion(data) : null);
        return Boolean(data);
    }

    function requestMotionForTrack(uri) {
        if (!uri || !uri.startsWith("spotify:track:")) return;
        motionAttemptUri = uri;
        motionFailedUri = "";
        motionRetryAt = Date.now() + MOTION_RETRY_MS;
        loadMotionForTrack(uri)
            .then((ok) => {
                if (uri !== activeTrackUri) return;
                if (ok) {
                    motionRetryAt = 0;
                } else {
                    motionFailedUri = uri;
                    motionRetryAt = Date.now() + MOTION_RETRY_MS;
                }
            })
            .catch(() => {
                if (uri === activeTrackUri) {
                    motionFailedUri = uri;
                    motionRetryAt = Date.now() + MOTION_RETRY_MS;
                }
            });
    }

    function ensureYearLineGuard() {
        enhancements.ensureYearLineMounted();
        if (typeof MutationObserver !== "function") return;
        const target =
            document.querySelector(YEAR_LINE_WIDGET_SELECTOR) ||
            document.querySelector(YEAR_LINE_BAR_SELECTOR);
        if (!target || target === yearLineObserverTarget) return;
        if (yearLineObserver) yearLineObserver.disconnect();
        yearLineObserverTarget = target;
        yearLineObserver = new MutationObserver(() => {
            if (yearLineGuardTimer) return;
            yearLineGuardTimer = setTimeout(() => {
                yearLineGuardTimer = null;
                enhancements.ensureYearLineMounted();
            }, YEAR_LINE_GUARD_MS);
        });
        yearLineObserver.observe(target, { childList: true, subtree: true });
    }

    function syncPlaybackState(overrideState = null) {
        const sNow = store.get();
        if (sNow.ecoMode) {
            const ecoInfo = getCoverInfo(overrideState);
            if (ecoInfo.uri) activeTrackUri = ecoInfo.uri;
            if (ecoInfo.albumUri) activeAlbumUri = ecoInfo.albumUri;
            clearProbeTimers();
            background.setTrackMotion(null);
            return;
        }
        const info = getCoverInfo(overrideState);
        if (!info.uri && !info.coverUrl) return;

        const now = Date.now();
        const trackChanged = Boolean(info.uri && info.uri !== activeTrackUri);

        if (trackChanged) {
            previousTrackCoverUrl = appliedCoverUrl;
            previousTrackAlbumUri = activeAlbumUri;
            trackChangedAt = now;
            activeTrackUri = info.uri;
            activeAlbumUri = info.albumUri;
            accentResolvedForUri = "";
            coverAccentAppliedForUri = "";
            currentCanvasPalette = null;
            motionAttemptUri = "";
            motionFailedUri = "";
            motionRetryAt = 0;
            background.setTrackMotion(null);
            scheduleHydrationProbes();
        } else if (info.albumUri) {
            activeAlbumUri = info.albumUri;
        }

        const elapsedSinceChange = trackChangedAt > 0 ? now - trackChangedAt : Infinity;
        if (previousTrackCoverUrl && elapsedSinceChange > STALE_COVER_GUARD_MS) {
            previousTrackCoverUrl = "";
            previousTrackAlbumUri = "";
        }

        let coverUrl = info.coverUrl;
        const yearLineKey = `${info.uri}::${info.albumUri}::${info.albumTitle}::${info.isAd}::${info.isEpisode}`;
        const wantsMotion =
            !sNow.ecoMode && sNow.musicReactive && Boolean(info.uri) && info.uri.startsWith("spotify:track:");

        // Fast-path exit when nothing about track, cover, year line, or accent changed.
        if (
            !trackChanged &&
            !previousTrackCoverUrl &&
            coverUrl === appliedCoverUrl &&
            yearLineKey === appliedYearLineKey &&
            (!info.uri || accentResolvedForUri === info.uri)
        ) {
            if (wantsMotion) {
                if (
                    motionAttemptUri !== info.uri ||
                    (motionFailedUri === info.uri && now >= motionRetryAt)
                ) {
                    requestMotionForTrack(info.uri);
                }
            } else {
                background.setTrackMotion(null);
            }
            return;
        }

        const isDifferentAlbum =
            !info.albumUri || !previousTrackAlbumUri || info.albumUri !== previousTrackAlbumUri;
        let isStalePrevCover = Boolean(
            previousTrackCoverUrl && coverUrl === previousTrackCoverUrl && isDifferentAlbum
        );

        if (isStalePrevCover && elapsedSinceChange >= DOM_FALLBACK_AFTER_MS) {
            const domCover = readDomNowPlayingCover();
            if (domCover && domCover !== previousTrackCoverUrl) {
                coverUrl = domCover;
                isStalePrevCover = false;
            }
        }

        if (coverUrl && !isStalePrevCover && coverUrl !== appliedCoverUrl) {
            appliedCoverUrl = coverUrl;
            previousTrackCoverUrl = "";
            previousTrackAlbumUri = "";
            const hasCachedColor = Boolean(info.uri && colorCache.has(info.uri));
            background.setCoverUrl(coverUrl, { needsFallbackColor: !hasCachedColor });
        } else if (previousTrackCoverUrl && coverUrl && coverUrl !== previousTrackCoverUrl) {
            previousTrackCoverUrl = "";
            previousTrackAlbumUri = "";
        }

        if (yearLineKey !== appliedYearLineKey) {
            appliedYearLineKey = yearLineKey;
            enhancements.updateForTrack(info, { pulse: trackChanged });
        }
        ensureYearLineGuard();

        if (info.uri && accentResolvedForUri !== info.uri) {
            const reqUri = info.uri;
            resolveTrackAccent({ ...info, coverUrl: isStalePrevCover ? "" : coverUrl })
                .then((ok) => {
                    if (ok && reqUri === activeTrackUri) {
                        accentResolvedForUri = reqUri;
                        maybeClearHydrationProbes();
                    }
                })
                .catch(() => {});
        }

        if (wantsMotion) {
            if (
                motionAttemptUri !== info.uri ||
                (motionFailedUri === info.uri && now >= motionRetryAt)
            ) {
                requestMotionForTrack(info.uri);
            }
        } else {
            background.setTrackMotion(null);
        }
    }

    function syncSpicyLyricsSuspend() {
        const shouldPause = store.get().autoPauseSpicyLyrics && spicyLyricsVisible;
        background.setSuspended("spicy-lyrics", shouldPause);
    }

    function enterEcoMode() {
        clearProbeTimers();
        colorCache.clear();
        currentCanvasPalette = null;
        if (yearLineObserver) {
            yearLineObserver.disconnect();
            yearLineObserver = null;
            yearLineObserverTarget = null;
        }
        if (yearLineGuardTimer) {
            clearTimeout(yearLineGuardTimer);
            yearLineGuardTimer = null;
        }
        enhancements.clearCaches?.();
        background.setTrackMotion(null);
        applyFlatEcoThemeVars();
        ecoSlayer.setEnabled(true);
    }

    store.subscribe((next) => {
        const nowEco = Boolean(next.ecoMode);
        applySettingsToDom(next, document.documentElement);
        background.applySettings(next);
        settingsUI.syncControls(next);
        syncSpicyLyricsSuspend();

        if (nowEco) {
            enterEcoMode();
            prevEcoActive = true;
            return;
        }

        if (prevEcoActive && !nowEco) {
            ecoSlayer.setEnabled(false);
            appliedPaletteKey = "";
            appliedCoverUrl = "";
            appliedYearLineKey = "";
            accentResolvedForUri = "";
            coverAccentAppliedForUri = "";
            prevEcoActive = false;
            enhancements.syncVisibility();
            syncPlaybackState(null);
            return;
        }

        prevEcoActive = false;
        enhancements.syncVisibility();
        if (next.musicReactive && activeTrackUri) {
            requestMotionForTrack(activeTrackUri);
        } else if (!next.musicReactive) {
            background.setTrackMotion(null);
        }
    });

    background.init();
    if (prevEcoActive) {
        enterEcoMode();
    } else {
        applyAccentColor(DEFAULT_ACCENT, "");
    }
    settingsUI.init();

    document.addEventListener("visibilitychange", () => {
        background.setSuspended("hidden", Boolean(document.hidden));
        if (!document.hidden && !store.get().ecoMode) syncPlaybackState(null);
    });
    background.setSuspended("hidden", Boolean(document.hidden));

    setupSpicyLyricsObserver(
        (active) => {
            spicyLyricsVisible = active;
            syncSpicyLyricsSuspend();
        },
        { isPaused: () => Boolean(store.get().ecoMode) }
    );

    setupHiddenCanvasPauser();

    globalThis.Spicetify.Player.addEventListener("songchange", (e) => syncPlaybackState(e?.data));
    globalThis.Spicetify.Player.addEventListener("onplaypause", () => {
        settingsUI.updateStatus(background.getStatus());
        if (!store.get().ecoMode) syncPlaybackState(null);
    });

    try {
        const playerApi = globalThis.Spicetify?.Platform?.PlayerAPI ?? globalThis.Spicetify?.Player?.origin;
        playerApi?._events?.addListener?.("update", (e) => {
            if (!store.get().ecoMode) syncPlaybackState(e?.data);
        });
    } catch {
        /* ignore */
    }

    setInterval(() => {
        if (document.hidden) return;
        watcherTick++;
        if (store.get().ecoMode) {
            if (watcherTick % 4 === 0) settingsUI?.ensureMounted?.();
            return;
        }
        settingsUI?.ensureMounted?.();
        syncPlaybackState(null);
        ensureYearLineGuard();
    }, WATCHER_INTERVAL_MS);

    if (!prevEcoActive) {
        syncPlaybackState(null);
        ensureYearLineGuard();
    }

    globalThis.ChromaGlass = {
        version: VERSION,
        openSettings: () => settingsUI.open(),
        closeSettings: () => settingsUI.close(),
        getSettings: () => store.get(),
        setSettings: (patch) => store.update(patch),
        resetSettings: () => store.reset(),
        setCompare: (next) => setCompareMode(next),
        setEcoMode: (next) => store.update({ ecoMode: Boolean(next) }),
        setOverdriveMode: (next) => store.update({ overdriveMode: Boolean(next) }),
        setGpuPreference: (pref) => store.update({ gpuPreference: pref }),
        applyPreset: (id) => {
            const preset = getPresetById(id);
            if (!preset) return false;
            store.update({ ...preset.settings });
            return true;
        },
        exportSettings: () => exportSettingsJson(store.get()),
        importSettings: (rawJson) => {
            const res = parseSettingsImport(rawJson);
            if (res.ok) store.update(res.settings);
            return res;
        },
        setLanguage: (lang) => store.update({ language: resolveLanguage(lang) }),
        getStatus: () => ({
            ...background.getStatus(),
            compareActive,
            activeTrackUri,
            appliedCoverUrl
        }),
        resync: () => syncPlaybackState(null)
    };

    try {
        if (typeof globalThis.Spicetify.showNotification === "function") {
            globalThis.Spicetify.showNotification(`ChromaGlass v${VERSION} active`);
        }
    } catch {
        /* ignore */
    }
}

waitForSpotify(boot);
