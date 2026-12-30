/**
 * ChromaGlass v2.0 entry point — wires settings, 3-tone album palettes,
 * Kawarp backdrop, Music-Reactive audio analysis & UI glow, Before/After
 * Stock Spotify compare mode, compatibility guards, player enhancements, and UI.
 */

import {
    DEFAULT_ACCENT,
    buildArtworkDuotoneTable,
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
import { setupHiddenCanvasPauser, setupSpicyLyricsObserver } from "./compat.js";
import { createBackgroundEngine } from "./background.js";
import { createPlayerEnhancements, extractCoverUrlFromItem, getCoverInfo, readDomNowPlayingCover } from "./playerEnhancements.js";
import { createSettingsUI } from "./settingsUI.js";

const VERSION = typeof __SD_VERSION__ !== "undefined" ? __SD_VERSION__ : "2.3.2";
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
    let appliedArtworkKey = "";
    let currentArtworkTable = null;
    let artworkSvgEl = null;
    let artworkFuncR = null;
    let artworkFuncG = null;
    let artworkFuncB = null;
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
    let prevMusicReactive = store.get().musicReactive;

    let previousTrackCoverUrl = "";
    let previousTrackAlbumUri = "";
    let trackChangedAt = 0;
    let probeTimers = [];

    let spicyLyricsVisible = false;
    let compareActive = false;
    let settingsUI = null;
    let yearLineObserver = null;
    let yearLineObserverTarget = null;
    let yearLineGuardTimer = null;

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

    function cacheColor(uri, hex) {
        if (!uri || !isValidHex(hex)) return;
        while (colorCache.size >= COLOR_CACHE_MAX) {
            const oldest = colorCache.keys().next().value;
            if (oldest === undefined) break;
            colorCache.delete(oldest);
        }
        colorCache.set(uri, hex);
    }

    function syncArtworkTintSvg(enabled, primaryHex, canvasPalette = null) {
        if (!enabled) {
            if (artworkSvgEl) {
                artworkSvgEl.remove();
                artworkSvgEl = null;
                artworkFuncR = null;
                artworkFuncG = null;
                artworkFuncB = null;
            }
            const stray = document.getElementById("sd-art-filter-svg");
            if (stray) stray.remove();
            appliedArtworkKey = "";
            currentArtworkTable = null;
            return;
        }
        if (typeof document?.createElementNS !== "function" || !document.body) return;
        const table = buildArtworkDuotoneTable(primaryHex, canvasPalette);
        currentArtworkTable = table;
        const key = `${table.mode}|${table.rTable}|${table.gTable}|${table.bTable}`;
        if (key === appliedArtworkKey && artworkSvgEl?.isConnected) return;

        if (!artworkSvgEl || !artworkSvgEl.isConnected) {
            const existing = document.getElementById("sd-art-filter-svg");
            if (existing) existing.remove();
            const svgNS = "http://www.w3.org/2000/svg";
            const svg = document.createElementNS(svgNS, "svg");
            svg.setAttribute("id", "sd-art-filter-svg");
            svg.setAttribute("aria-hidden", "true");
            svg.setAttribute("width", "0");
            svg.setAttribute("height", "0");
            svg.style.cssText = "position:fixed;width:0;height:0;overflow:hidden;pointer-events:none";

            const defs = document.createElementNS(svgNS, "defs");
            const filter = document.createElementNS(svgNS, "filter");
            filter.setAttribute("id", "sd-art-duotone");
            filter.setAttribute("color-interpolation-filters", "sRGB");

            const sat = document.createElementNS(svgNS, "feColorMatrix");
            sat.setAttribute("type", "saturate");
            sat.setAttribute("values", "0");

            const transfer = document.createElementNS(svgNS, "feComponentTransfer");
            const fR = document.createElementNS(svgNS, "feFuncR");
            const fG = document.createElementNS(svgNS, "feFuncG");
            const fB = document.createElementNS(svgNS, "feFuncB");
            for (const fn of [fR, fG, fB]) fn.setAttribute("type", "table");

            transfer.append(fR, fG, fB);
            filter.append(sat, transfer);
            defs.appendChild(filter);
            svg.appendChild(defs);
            document.body.appendChild(svg);

            artworkSvgEl = svg;
            artworkFuncR = fR;
            artworkFuncG = fG;
            artworkFuncB = fB;
        }

        artworkFuncR.setAttribute("tableValues", table.rTable);
        artworkFuncG.setAttribute("tableValues", table.gTable);
        artworkFuncB.setAttribute("tableValues", table.bTable);
        appliedArtworkKey = key;
    }

    function applyAccentColor(rawHex, trackUri, canvasPalette = null) {
        const safeHex = isValidHex(rawHex) ? rawHex : DEFAULT_ACCENT;
        if (trackUri) cacheColor(trackUri, safeHex);

        const palSrc = canvasPalette || currentCanvasPalette;
        const pal = buildThemePalette(safeHex, palSrc?.accent2 ?? null, palSrc?.accent3 ?? null);
        const palKey = `${pal.accent}|${pal.accent2}|${pal.accent3}`;
        currentPrimaryHex = safeHex;
        syncArtworkTintSvg(store.get().artworkTint, safeHex, palSrc);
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
        if (!s.musicReactive || !uri || !uri.startsWith("spotify:track:")) {
            background.setTrackMotion(null);
            return false;
        }
        const data = await getAudioAnalysis(uri);
        if (uri !== activeTrackUri) return Boolean(data);
        const cur = store.get();
        if (!cur.musicReactive) {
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
            sNow.musicReactive && Boolean(info.uri) && info.uri.startsWith("spotify:track:");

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
            prefetchUpcomingForOverdrive();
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

    function prefetchUpcomingForOverdrive() {
        const s = store.get();
        if (!s.overdriveMode) return;
        try {
            const nextTracks = globalThis.Spicetify?.Queue?.nextTracks;
            if (!Array.isArray(nextTracks) || nextTracks.length === 0) return;
            const slice = nextTracks.slice(0, 2);
            slice.forEach((entry, idx) => {
                const item = entry?.contextTrack ?? entry;
                const url = extractCoverUrlFromItem(item);
                if (url) background.prefetchCover?.(url);
                if (idx === 0 && s.musicReactive) {
                    const uri = item?.uri;
                    if (typeof uri === "string" && uri.startsWith("spotify:track:")) {
                        getAudioAnalysis(uri).catch(() => {});
                    }
                }
            });
        } catch {
            /* ignore */
        }
    }

    store.subscribe((next) => {
        applySettingsToDom(next, document.documentElement);
        syncArtworkTintSvg(next.artworkTint, currentPrimaryHex, currentCanvasPalette);
        background.applySettings(next);
        settingsUI.syncControls(next);
        syncSpicyLyricsSuspend();
        enhancements.syncVisibility();
        if (next.musicReactive && activeTrackUri) {
            if (!prevMusicReactive || motionAttemptUri !== activeTrackUri) {
                requestMotionForTrack(activeTrackUri);
            }
        } else if (!next.musicReactive) {
            background.setTrackMotion(null);
        }
        prevMusicReactive = next.musicReactive;
        if (next.overdriveMode) {
            prefetchUpcomingForOverdrive();
        }
    });

    background.init();
    applyAccentColor(DEFAULT_ACCENT, "");
    settingsUI.init();

    document.addEventListener("visibilitychange", () => {
        background.setSuspended("hidden", Boolean(document.hidden));
        if (!document.hidden) syncPlaybackState(null);
    });
    background.setSuspended("hidden", Boolean(document.hidden));

    setupSpicyLyricsObserver((active) => {
        spicyLyricsVisible = active;
        syncSpicyLyricsSuspend();
    });

    setupHiddenCanvasPauser();

    globalThis.Spicetify.Player.addEventListener("songchange", (e) => {
        background.invalidatePlaybackSnapshot?.();
        syncPlaybackState(e?.data);
        prefetchUpcomingForOverdrive();
    });
    globalThis.Spicetify.Player.addEventListener("onplaypause", () => {
        background.invalidatePlaybackSnapshot?.();
        settingsUI.updateStatus(background.getStatus());
        syncPlaybackState(null);
    });

    try {
        const playerApi = globalThis.Spicetify?.Platform?.PlayerAPI ?? globalThis.Spicetify?.Player?.origin;
        playerApi?._events?.addListener?.("update", (e) => syncPlaybackState(e?.data));
    } catch {
        /* ignore */
    }

    setInterval(() => {
        if (document.hidden) return;
        settingsUI?.ensureMounted?.();
        syncPlaybackState(null);
        ensureYearLineGuard();
    }, WATCHER_INTERVAL_MS);

    syncPlaybackState(null);
    ensureYearLineGuard();

    globalThis.ChromaGlass = {
        version: VERSION,
        openSettings: () => settingsUI.open(),
        closeSettings: () => settingsUI.close(),
        getSettings: () => store.get(),
        setSettings: (patch) => store.update(patch),
        resetSettings: () => store.reset(),
        setCompare: (next) => setCompareMode(next),
        setSurfaceStyle: (style) => store.update({ surfaceStyle: style }),
        setArtworkTint: (next) => store.update({ artworkTint: Boolean(next) }),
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
            appliedCoverUrl,
            artworkPalette: currentArtworkTable
                ? { mode: currentArtworkTable.mode, stops: currentArtworkTable.stopsHex }
                : null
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
