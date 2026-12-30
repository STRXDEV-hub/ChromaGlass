/**
 * Backdrop engine: manages #sd-bg-root with 4 seamless modes:
 * - dynamic: bundled @kawarp/core WebGL Kawase warp + Music-Reactive MotionClock
 * - static:  double-buffered overhang blur with smooth crossfade settle
 * - color:   layered deep + wash + dark fade driven by 3-tone album palette
 * - off:     solid base canvas
 *
 * Also adds optional cinematic film grain layer, smooth crossfade FPS burst,
 * 3-tone canvas palette extraction, and targeted zero-reflow --sd-pulse glow
 * modulation strictly on the player bar and NPV panel.
 */

import Kawarp from "@kawarp/core";
import {
    extractAlbumPaletteFromCanvas,
    extractDominantColorFromCanvas,
    getLuminance,
    isRedDominantHex,
    isValidHex
} from "./color.js";
import { MotionClock } from "./motion.js";
import { SuspendController } from "./compat.js";

const COVER_CACHE_MAX = 24;
const OVERDRIVE_COVER_CACHE_MAX = 96;
const DECODE_SIZE = 128;
const OVERDRIVE_DECODE_SIZE = 128;
const MAX_BACKING_PIXELS = 360000;
const OVERDRIVE_BACKING_PIXELS = 921600;
const MIN_BACKING_W = 280;
const MIN_BACKING_H = 160;
const TRANSITION_MS = 850;
const OVERDRIVE_TRANSITION_MS = 480;
const PAUSED_FPS = 12;
const PULSE_INTERVAL_MS = 50;
const OVERDRIVE_PULSE_INTERVAL_MS = 8;
const PULSE_MIN_DELTA = 0.025;
const OVERDRIVE_PULSE_MIN_DELTA = 0.008;
const PLAYBACK_SNAP_POLL_MS = 100;
const FPS_SAMPLE_WINDOW_MS = 600;

export function resolveBgMode(settingsMode, kawarpFailed) {
    // A failed WebGL init on Dynamic mode falls back to the Static Blur layer.
    return kawarpFailed && settingsMode === "dynamic" ? "static" : settingsMode;
}

export function formatGpuName(rawRenderer) {
    if (typeof rawRenderer !== "string" || !rawRenderer.trim()) return "";
    let s = rawRenderer.trim();
    const angleMatch = /^ANGLE\s*\(([^,]+),\s*(.+?)(?:,\s*(D3D11|D3D9|OpenGL|Vulkan|Metal|SwiftShader)[^)]*)?\)$/i.exec(s);
    if (angleMatch) {
        const inner = angleMatch[2]
            .replace(/\s*\(0x[0-9a-f]+\)/gi, "")
            .replace(/\s+Direct3D\d+\s+vs_[\d_]+\s+ps_[\d_]+/gi, "")
            .replace(/\s+vs_[\d_]+\s+ps_[\d_]+/gi, "")
            .trim();
        const api = angleMatch[3] ? ` (${angleMatch[3]})` : "";
        return `${inner}${api}`;
    }
    return s.replace(/\s*\(0x[0-9a-f]+\)/gi, "").trim();
}

function readPlayerStateFallback(spicetify) {
    try {
        return spicetify?.Platform?.PlayerAPI?._state ?? spicetify?.Player?.data ?? null;
    } catch {
        return null;
    }
}

export function readPlaybackSnapshot(spicetify = globalThis.Spicetify) {
    let playing = false;
    let positionMs = 0;
    let resolved = false;

    try {
        playing = spicetify?.Player?.isPlaying?.() === true;
        resolved = true;
    } catch {
        /* state not ready yet */
    }
    try {
        const progress = spicetify?.Player?.getProgress?.();
        if (Number.isFinite(progress)) positionMs = progress;
    } catch {
        /* state not ready yet */
    }

    if (!resolved || positionMs === 0) {
        const state = readPlayerStateFallback(spicetify);
        if (state && typeof state.isPaused === "boolean") {
            if (!resolved) playing = !state.isPaused;
            if (positionMs === 0 && Number.isFinite(state.positionAsOfTimestamp)) {
                const elapsed =
                    !state.isPaused && Number.isFinite(state.timestamp)
                        ? Math.max(0, Date.now() - state.timestamp)
                        : 0;
                positionMs = state.positionAsOfTimestamp + elapsed;
            }
        }
    }
    return { playing, positionMs };
}

export function createBackgroundEngine({ getSettings, onFallbackColor, onCoverPalette, onStatusChange }) {
    const coverCache = new Map(); // httpUrl -> { dataUrl, imageData, fallbackHex, palette }
    const motionClock = new MotionClock();
    const reducedMotionQuery =
        typeof window !== "undefined" && typeof window.matchMedia === "function"
            ? window.matchMedia("(prefers-reduced-motion: reduce)")
            : { matches: false };

    let activeSettings = getSettings();
    let hasLoadedRealCover = false;

    let rootEl = null;
    let canvasEl = null;
    let staticLayerEl = null;
    let colorLayerEl = null;
    let vignetteEl = null;
    let grainEl = null;

    // Targeted DOM refs for zero-reflow --sd-pulse glow updates
    let playerBarEl = null;
    let npvPanelEl = null;
    let lastPulseMs = 0;
    let lastPulseVal = -1;

    let kawarp = null;
    let activeGl = null;
    let activeGpuPreference = activeSettings.gpuPreference || "default";
    let gpuInfo = { raw: "", label: "", preference: activeGpuPreference };
    let kawarpFailed = false;
    let rafId = null;
    let lastFrameMs = 0;
    let lastMotionMs = 0;
    let lastPlaying = true;
    let transitionUntilMs = 0;
    let running = false;
    let renderErrorCount = 0;
    let measuredFps = 0;
    let lastEmittedFps = 0;
    let fpsWindowStart = 0;
    let fpsFrameCount = 0;
    const MAX_RENDER_ERRORS = 3;

    let currentCoverUrl = null;
    let currentDataUrl = null;
    let currentImageData = null;
    let appliedKawarpUrl = null;
    let currentAccentHex = "#1db954";
    let currentTrackMotion = null;
    let activeStaticSlide = null;
    let pendingDecodeUrl = null;
    let resizeTimer = null;
    let resizeListening = false;

    const playbackSnap = { playing: false, positionMs: 0, capturedAtMs: 0, valid: false };
    let decodeCanvas = null;
    let decodeCtx = null;

    const suspend = new SuspendController(() => {
        syncLoop();
        if (suspend.isSuspended()) resetPulseVars();
        emitStatus();
    });

    function invalidatePlaybackSnapshot() {
        playbackSnap.valid = false;
    }

    function getInterpolatedPlayback(nowMs) {
        if (!playbackSnap.valid || nowMs - playbackSnap.capturedAtMs >= PLAYBACK_SNAP_POLL_MS) {
            const snap = readPlaybackSnapshot();
            playbackSnap.playing = snap.playing;
            playbackSnap.positionMs = snap.positionMs;
            playbackSnap.capturedAtMs = nowMs;
            playbackSnap.valid = true;
            return snap;
        }
        const elapsed = playbackSnap.playing ? Math.max(0, nowMs - playbackSnap.capturedAtMs) : 0;
        return {
            playing: playbackSnap.playing,
            positionMs: playbackSnap.positionMs + elapsed
        };
    }

    function getDecodeContext(size = 128) {
        if (!decodeCanvas) {
            decodeCanvas = document.createElement("canvas");
            decodeCanvas.width = size;
            decodeCanvas.height = size;
            decodeCtx = decodeCanvas.getContext("2d", { willReadFrequently: true });
        } else if (decodeCanvas.width !== size || decodeCanvas.height !== size) {
            decodeCanvas.width = size;
            decodeCanvas.height = size;
        }
        return { canvas: decodeCanvas, ctx: decodeCtx };
    }

    function releaseDecodeCanvas() {
        if (decodeCanvas) {
            decodeCanvas.width = 1;
            decodeCanvas.height = 1;
            decodeCanvas = null;
            decodeCtx = null;
        }
    }

    function ensurePulseTargets() {
        if (!playerBarEl || !playerBarEl.isConnected) {
            playerBarEl = document.querySelector('[data-testid="now-playing-bar"]');
        }
        if (!npvPanelEl || !npvPanelEl.isConnected) {
            npvPanelEl = document.getElementById("Desktop_PanelContainer_Id");
        }
    }

    function writePulse(value, force = false) {
        const minDelta = isOverdrive() ? OVERDRIVE_PULSE_MIN_DELTA : PULSE_MIN_DELTA;
        if (!force && Math.abs(value - lastPulseVal) < minDelta) return;
        lastPulseVal = value;
        ensurePulseTargets();
        const str = value <= 0.001 ? "0" : value.toFixed(3);
        if (playerBarEl?.style) playerBarEl.style.setProperty("--sd-pulse", str);
        if (npvPanelEl?.style) npvPanelEl.style.setProperty("--sd-pulse", str);
    }

    function resetPulseVars() {
        if (lastPulseVal === 0) return;
        writePulse(0, true);
    }

    function ensureDom() {
        if (rootEl && rootEl.isConnected) return rootEl;
        const doc = document;
        const existing = doc.getElementById("sd-bg-root");
        if (existing) {
            rootEl = existing;
            canvasEl = existing.querySelector("#sd-kawarp-canvas");
            staticLayerEl = existing.querySelector("#sd-static-layer");
            colorLayerEl = existing.querySelector("#sd-color-layer");
            vignetteEl = existing.querySelector("#sd-vignette-layer");
            grainEl = existing.querySelector("#sd-grain-layer");
            if (!grainEl) {
                grainEl = doc.createElement("div");
                grainEl.id = "sd-grain-layer";
                rootEl.appendChild(grainEl);
            }
            return rootEl;
        }

        rootEl = doc.createElement("div");
        rootEl.id = "sd-bg-root";
        rootEl.setAttribute("aria-hidden", "true");

        canvasEl = doc.createElement("canvas");
        canvasEl.id = "sd-kawarp-canvas";

        staticLayerEl = doc.createElement("div");
        staticLayerEl.id = "sd-static-layer";

        colorLayerEl = doc.createElement("div");
        colorLayerEl.id = "sd-color-layer";

        vignetteEl = doc.createElement("div");
        vignetteEl.id = "sd-vignette-layer";

        grainEl = doc.createElement("div");
        grainEl.id = "sd-grain-layer";

        rootEl.append(canvasEl, staticLayerEl, colorLayerEl, vignetteEl, grainEl);
        if (doc.body?.firstChild) doc.body.insertBefore(rootEl, doc.body.firstChild);
        else if (doc.body) doc.body.appendChild(rootEl);
        else doc.documentElement.appendChild(rootEl);

        fitCanvas();
        if (!resizeListening) {
            window.addEventListener("resize", onResize, { passive: true });
            resizeListening = true;
        }
        return rootEl;
    }

    function onResize() {
        if (resizeTimer) clearTimeout(resizeTimer);
        resizeTimer = setTimeout(() => {
            resizeTimer = null;
            fitCanvas();
        }, 150);
    }

    function isOverdrive() {
        return Boolean(activeSettings.overdriveMode);
    }

    function getTransitionMs() {
        return isOverdrive() ? OVERDRIVE_TRANSITION_MS : TRANSITION_MS;
    }

    function getEffectiveGpuPreference(s = activeSettings) {
        const pref = s.gpuPreference || "default";
        if (s.overdriveMode && pref === "default") {
            return "high-performance";
        }
        return pref;
    }

    function encodeDataUrlFromImageData(imageData) {
        if (!imageData || !imageData.width || !imageData.height) return null;
        try {
            const { canvas: dc, ctx: cx } = getDecodeContext(imageData.width);
            if (!dc || !cx) return null;
            if (dc.width !== imageData.width || dc.height !== imageData.height) {
                dc.width = imageData.width;
                dc.height = imageData.height;
            }
            cx.putImageData(imageData, 0, 0);
            return dc.toDataURL("image/jpeg", 0.84);
        } catch {
            return null;
        }
    }

    function fitCanvas() {
        if (!canvasEl) return;
        const w = window.innerWidth || 1280;
        const h = window.innerHeight || 720;
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        const overdrive = isOverdrive();
        let pw = overdrive ? w * dpr : (w * dpr) / 2;
        let ph = overdrive ? h * dpr : (h * dpr) / 2;
        const maxPixels = overdrive ? OVERDRIVE_BACKING_PIXELS : MAX_BACKING_PIXELS;
        const cap = Math.sqrt(maxPixels / Math.max(1, pw * ph));
        if (cap < 1) {
            pw *= cap;
            ph *= cap;
        }
        const cw = Math.max(MIN_BACKING_W, Math.round(pw));
        const ch = Math.max(MIN_BACKING_H, Math.round(ph));
        if (canvasEl.width === cw && canvasEl.height === ch) return;
        canvasEl.width = cw;
        canvasEl.height = ch;
        if (kawarp) {
            try {
                kawarp.resize();
            } catch {
                /* ignore */
            }
        }
    }

    function getEffectiveMode() {
        return resolveBgMode(activeSettings.bgMode, kawarpFailed);
    }

    function syncBgModeDataset() {
        const root = document.documentElement;
        if (!root) return;
        const mode = getEffectiveMode();
        if (root.dataset.sdBgMode !== mode) root.dataset.sdBgMode = mode;
    }

    function computeTintIntensity(hex) {
        const luma = isValidHex(hex) ? getLuminance(hex) : 0.45;
        if (isRedDominantHex(hex)) return 0.18;
        if (luma <= 0.75) return 0;
        return Math.min(0.22, ((luma - 0.75) / 0.25) * 0.22);
    }

    function readGlRenderer(gl, preference) {
        if (!gl) return { raw: "", label: "", preference };
        let raw = "";
        try {
            const ext = gl.getExtension("WEBGL_debug_renderer_info");
            if (ext) {
                raw = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || "");
            }
            if (!raw) {
                raw = String(gl.getParameter(gl.RENDERER) || "");
            }
        } catch {
            /* ignore */
        }
        return { raw, label: formatGpuName(raw), preference };
    }

    function replaceKawarpCanvas() {
        if (!rootEl) return;
        const fresh = document.createElement("canvas");
        fresh.id = "sd-kawarp-canvas";
        if (canvasEl && canvasEl.parentNode === rootEl) {
            rootEl.replaceChild(fresh, canvasEl);
        } else {
            rootEl.insertBefore(fresh, rootEl.firstChild);
        }
        canvasEl = fresh;
    }

    function destroyKawarp({ loseContext = true } = {}) {
        stopLoop();
        if (kawarp) {
            try {
                kawarp.dispose();
            } catch {
                /* ignore */
            }
            kawarp = null;
        }
        if (activeGl && loseContext) {
            try {
                activeGl.getExtension("WEBGL_lose_context")?.loseContext();
            } catch {
                /* ignore */
            }
        }
        activeGl = null;
        appliedKawarpUrl = null;
        if (canvasEl) {
            canvasEl.width = 1;
            canvasEl.height = 1;
            replaceKawarpCanvas();
        }
    }

    function ensureKawarp() {
        if (kawarp) return kawarp;
        if (kawarpFailed) return null;
        ensureDom();
        fitCanvas();
        const s = activeSettings;
        const pref = getEffectiveGpuPreference(s);
        activeGpuPreference = pref;

        // Intercept canvas.getContext so @kawarp/core respects user's gpuPreference
        // instead of always forcing powerPreference: "high-performance".
        const origGetContext = canvasEl.getContext.bind(canvasEl);
        canvasEl.getContext = (type, attrs) => {
            if (type === "webgl2" || type === "webgl" || type === "experimental-webgl") {
                const nextAttrs = attrs && typeof attrs === "object" ? { ...attrs } : {};
                if (pref === "low-power" || pref === "high-performance") {
                    nextAttrs.powerPreference = pref;
                } else {
                    delete nextAttrs.powerPreference;
                }
                const gl = origGetContext(type, nextAttrs);
                if (gl) {
                    activeGl = gl;
                    gpuInfo = readGlRenderer(gl, pref);
                }
                return gl;
            }
            return origGetContext(type, attrs);
        };

        try {
            const overdrive = isOverdrive();
            kawarp = new Kawarp(canvasEl, {
                warpIntensity: overdrive ? 1.24 : 1.0,
                blurPasses: s.blurPasses,
                animationSpeed: 0.1,
                transitionDuration: 0,
                saturation: overdrive ? 1.65 : 1.5,
                dithering: 0.008,
                tintColor: [0, 0, 0],
                tintIntensity: computeTintIntensity(currentAccentHex),
                scale: 1
            });
            canvasEl.getContext = origGetContext;
            if (currentImageData) {
                kawarp.loadFromImageData(currentImageData);
                appliedKawarpUrl = currentCoverUrl;
                hasLoadedRealCover = true;
                kawarp.transitionDuration = getTransitionMs();
            } else if (currentDataUrl) {
                kawarp.loadBase64(currentDataUrl).catch(() => {});
                appliedKawarpUrl = currentCoverUrl;
                hasLoadedRealCover = true;
                kawarp.transitionDuration = getTransitionMs();
            }
            emitStatus();
            return kawarp;
        } catch (err) {
            canvasEl.getContext = origGetContext;
            kawarpFailed = true;
            suspend.set("error", true);
            console.warn("[ChromaGlass] WebGL Kawarp init failed, falling back to static blur:", err);
            syncBgModeDataset();
            emitStatus();
            return null;
        }
    }

    function renderFrameNow(nowMs) {
        if (!kawarp) return;
        const s = activeSettings;
        const dt = lastMotionMs > 0 ? (nowMs - lastMotionMs) / 1000 : 0.016;
        lastMotionMs = nowMs;
        const { playing, positionMs } = getInterpolatedPlayback(nowMs);
        lastPlaying = playing;

        if (s.musicReactive) {
            motionClock.step({
                dt,
                position: positionMs / 1000,
                playing,
                reducedMotion: reducedMotionQuery.matches,
                calm: false,
                track: currentTrackMotion,
                intensity: s.motionIntensity
            });
            if (Math.abs(kawarp.scale - motionClock.scale) > 0.0005) {
                kawarp.scale = motionClock.scale;
            }
            kawarp.renderFrame(motionClock.time);

            if (s.reactiveUiGlow && !reducedMotionQuery.matches && playing) {
                const pulseInterval = isOverdrive() ? OVERDRIVE_PULSE_INTERVAL_MS : PULSE_INTERVAL_MS;
                if (nowMs - lastPulseMs >= pulseInterval) {
                    lastPulseMs = nowMs;
                    const pulse = Math.min(1, Math.max(0, (motionClock.energy - 0.14) * 1.16));
                    writePulse(pulse);
                }
            } else {
                resetPulseVars();
            }
        } else {
            const targetSpeed = playing && !reducedMotionQuery.matches ? 0.85 * s.motionIntensity : 0.1;
            if (kawarp.animationSpeed !== targetSpeed) kawarp.animationSpeed = targetSpeed;
            if (kawarp.scale !== 1) kawarp.scale = 1;
            kawarp.renderFrame();
            resetPulseVars();
        }
    }

    function loop(nowMs) {
        if (!running) return;
        rafId = requestAnimationFrame(loop);
        const overdrive = isOverdrive();
        const inTransition = nowMs < transitionUntilMs;
        if (!overdrive) {
            const fpsSetting = activeSettings.fpsCap;
            const uncapped = fpsSetting === 0;
            if (!uncapped || (!lastPlaying && !inTransition)) {
                const targetFps = inTransition
                    ? Math.max(fpsSetting || 60, 60)
                    : lastPlaying
                      ? Math.max(15, fpsSetting || 30)
                      : PAUSED_FPS;
                const frameBudget = 1000 / targetFps;
                if (lastFrameMs > 0 && nowMs - lastFrameMs < frameBudget - 0.75) return;
            }
        }
        lastFrameMs = nowMs;
        try {
            renderFrameNow(nowMs);
            renderErrorCount = 0;
            if (fpsWindowStart === 0) {
                fpsWindowStart = nowMs;
                fpsFrameCount = 0;
            }
            fpsFrameCount++;
            const elapsed = nowMs - fpsWindowStart;
            if (elapsed >= FPS_SAMPLE_WINDOW_MS) {
                measuredFps = Math.round((fpsFrameCount * 1000) / elapsed);
                fpsWindowStart = nowMs;
                fpsFrameCount = 0;
                if (Math.abs(measuredFps - lastEmittedFps) >= 3) {
                    lastEmittedFps = measuredFps;
                    emitStatus();
                }
            }
        } catch (err) {
            renderErrorCount++;
            if (renderErrorCount === 1) {
                console.warn("[ChromaGlass] Kawarp render error:", err);
            }
            if (renderErrorCount >= MAX_RENDER_ERRORS) {
                console.warn("[ChromaGlass] Kawarp render failed repeatedly, suspending:", err);
                stopLoop();
                suspend.set("error", true);
            }
        }
    }

    function startLoop() {
        if (running) return;
        const k = ensureKawarp();
        if (!k) return;
        running = true;
        renderErrorCount = 0;
        lastFrameMs = 0;
        lastPlaying = true;
        lastMotionMs = performance.now();
        try {
            k.renderFrame(activeSettings.musicReactive ? motionClock.time : undefined);
        } catch {
            /* ignore */
        }
        rafId = requestAnimationFrame(loop);
    }

    function stopLoop() {
        if (!running) return;
        running = false;
        if (rafId !== null) {
            cancelAnimationFrame(rafId);
            rafId = null;
        }
        measuredFps = 0;
        lastEmittedFps = 0;
        fpsWindowStart = 0;
        fpsFrameCount = 0;
        resetPulseVars();
    }

    function syncLoop() {
        const wantDynamic = activeSettings.bgMode === "dynamic" && !kawarpFailed;
        suspend.set("mode-off", !wantDynamic);
        if (suspend.isSuspended()) {
            stopLoop();
        } else {
            startLoop();
        }
    }

    function crossfadeStaticSlide(dataUrl) {
        ensureDom();
        if (!staticLayerEl || !dataUrl) return;
        const prev = activeStaticSlide;
        const slide = document.createElement("div");
        slide.className = "sd-static-slide sd-pending";
        slide.style.setProperty("--sd-cover-image", `url("${dataUrl}")`);
        staticLayerEl.appendChild(slide);

        requestAnimationFrame(() => {
            requestAnimationFrame(() => {
                slide.classList.remove("sd-pending");
                slide.classList.add("sd-transition-in");
                if (prev && prev !== slide) {
                    prev.classList.remove("sd-transition-in");
                    prev.classList.add("sd-transition-away");
                    setTimeout(() => {
                        if (prev.parentNode === staticLayerEl) prev.remove();
                    }, 1020);
                }
            });
        });
        activeStaticSlide = slide;

        while (staticLayerEl.children.length > 2) {
            const first = staticLayerEl.firstElementChild;
            if (first && first !== activeStaticSlide) first.remove();
            else break;
        }
    }

    function applyCoverEntry({ dataUrl, imageData }, sourceUrl = currentCoverUrl) {
        currentDataUrl = dataUrl;
        currentImageData = imageData || null;
        const s = activeSettings;
        const transMs = getTransitionMs();
        if (kawarp) {
            if (sourceUrl && sourceUrl === appliedKawarpUrl) {
                // Already uploaded to WebGL; avoid restarting a redundant crossfade.
            } else {
                const instant = !hasLoadedRealCover || suspend.isSuspended() || !running;
                try {
                    const targetTint = computeTintIntensity(currentAccentHex);
                    if (kawarp.tintIntensity !== targetTint) {
                        kawarp.tintIntensity = targetTint;
                    }
                    kawarp.transitionDuration = instant ? 0 : transMs;

                    if (imageData && typeof kawarp.loadFromImageData === "function") {
                        kawarp.loadFromImageData(imageData);
                        appliedKawarpUrl = sourceUrl;
                        hasLoadedRealCover = true;
                        lastPlaying = true;
                        if (!instant) {
                            transitionUntilMs = performance.now() + transMs + 120;
                        }
                        renderFrameNow(performance.now());
                        kawarp.transitionDuration = transMs;
                    } else if (dataUrl) {
                        appliedKawarpUrl = sourceUrl;
                        kawarp.loadBase64(dataUrl).then(() => {
                            hasLoadedRealCover = true;
                            lastPlaying = true;
                            if (!instant) {
                                transitionUntilMs = performance.now() + transMs + 120;
                            }
                            renderFrameNow(performance.now());
                            kawarp.transitionDuration = transMs;
                        }).catch(() => {
                            kawarp.transitionDuration = transMs;
                        });
                    }
                } catch {
                    try {
                        kawarp.transitionDuration = transMs;
                    } catch {
                        /* ignore */
                    }
                }
            }
        } else if (s.bgMode === "dynamic" && !suspend.isSuspended()) {
            ensureKawarp();
        }

        if (getEffectiveMode() === "static") {
            const slideUrl = dataUrl || (imageData ? encodeDataUrlFromImageData(imageData) : null);
            if (slideUrl) {
                currentDataUrl = slideUrl;
                crossfadeStaticSlide(slideUrl);
            }
        } else if (activeStaticSlide && dataUrl) {
            activeStaticSlide.style.setProperty("--sd-cover-image", `url("${dataUrl}")`);
        }
    }

    function notifyPalette(entry, httpUrl, needsFallbackColor) {
        if (entry.palette && typeof onCoverPalette === "function") {
            try {
                onCoverPalette(entry.palette, httpUrl);
            } catch {
                /* ignore */
            }
        }
        if (needsFallbackColor && entry.fallbackHex && onFallbackColor) {
            onFallbackColor(entry.fallbackHex, httpUrl);
        }
    }

    function decodeAndCacheCover(httpUrl, { isPrefetch = false, needsFallbackColor = false } = {}) {
        const img = new Image();
        img.crossOrigin = "anonymous";
        img.onload = () => {
            try {
                const overdrive = isOverdrive();
                const size = overdrive ? OVERDRIVE_DECODE_SIZE : DECODE_SIZE;
                const { canvas: dc, ctx: cx } = getDecodeContext(size);
                if (!cx || !dc) return;
                const iw = img.naturalWidth || size;
                const ih = img.naturalHeight || size;
                const scale = Math.max(size / iw, size / ih);
                const dw = iw * scale;
                const dh = ih * scale;
                cx.clearRect(0, 0, size, size);
                cx.drawImage(img, (size - dw) / 2, (size - dh) / 2, dw, dh);

                const needDataUrl = !isPrefetch && getEffectiveMode() === "static";
                const dataUrl = needDataUrl ? dc.toDataURL("image/jpeg", 0.84) : null;
                let imageData = null;
                let palette = null;
                let fallbackHex = null;
                try {
                    const sampled = cx.getImageData(0, 0, size, size);
                    palette = extractAlbumPaletteFromCanvas(sampled);
                    fallbackHex = palette?.accent ?? extractDominantColorFromCanvas(sampled);
                    imageData = sampled;
                } catch {
                    /* ignore */
                }

                const entry = { dataUrl, imageData, fallbackHex, palette };
                const maxEntries = overdrive ? OVERDRIVE_COVER_CACHE_MAX : COVER_CACHE_MAX;
                while (coverCache.size >= maxEntries) {
                    const oldest = coverCache.keys().next().value;
                    if (oldest === undefined) break;
                    coverCache.delete(oldest);
                }
                coverCache.set(httpUrl, entry);

                if (isPrefetch || pendingDecodeUrl !== httpUrl) return;
                applyCoverEntry(entry, httpUrl);
                notifyPalette(entry, httpUrl, needsFallbackColor);
            } catch {
                /* ignore CORS/canvas decode failures */
            }
        };
        img.onerror = () => {
            /* keep previous frame — never flash black */
        };
        img.src = httpUrl;
    }

    function prefetchCover(httpUrl) {
        if (!httpUrl || !/^https?:/i.test(httpUrl)) return;
        if (coverCache.has(httpUrl)) return;
        decodeAndCacheCover(httpUrl, { isPrefetch: true, needsFallbackColor: false });
    }

    function setCoverUrl(httpUrl, { needsFallbackColor = false } = {}) {
        if (!httpUrl || !/^https?:/i.test(httpUrl)) return;
        currentCoverUrl = httpUrl;
        ensureDom();
        pendingDecodeUrl = httpUrl;

        const cached = coverCache.get(httpUrl);
        if (cached && (cached.dataUrl || cached.imageData)) {
            applyCoverEntry(cached, httpUrl);
            notifyPalette(cached, httpUrl, needsFallbackColor);
            return;
        }

        decodeAndCacheCover(httpUrl, { isPrefetch: false, needsFallbackColor });
    }

    function setAccent(hex) {
        if (!isValidHex(hex)) return;
        currentAccentHex = hex;
        if (kawarp) {
            try {
                kawarp.tintColor = [0, 0, 0];
                kawarp.tintIntensity = computeTintIntensity(hex);
            } catch {
                /* ignore */
            }
        }
    }

    function setTrackMotion(trackMotion) {
        const next = trackMotion || null;
        if (currentTrackMotion === next) return;
        currentTrackMotion = next;
        emitStatus();
    }

    function applySettings(settings) {
        const prevOverdrive = isOverdrive();
        const prevEffectiveGpu = activeGpuPreference;
        activeSettings = settings || getSettings();
        const nextOverdrive = isOverdrive();
        const nextEffectiveGpu = getEffectiveGpuPreference(activeSettings);

        ensureDom();
        const gpuChanged = nextEffectiveGpu !== prevEffectiveGpu;
        if (gpuChanged) {
            kawarpFailed = false;
            suspend.set("error", false);
            destroyKawarp({ loseContext: true });
            gpuInfo = { ...gpuInfo, preference: nextEffectiveGpu };
        }

        if (nextOverdrive !== prevOverdrive) {
            fitCanvas();
        }

        if (kawarp) {
            try {
                const targetWarp = nextOverdrive ? 1.24 : 1.0;
                const targetSat = nextOverdrive ? 1.65 : 1.5;
                if (kawarp.blurPasses !== activeSettings.blurPasses) kawarp.blurPasses = activeSettings.blurPasses;
                if (kawarp.warpIntensity !== targetWarp) kawarp.warpIntensity = targetWarp;
                if (kawarp.saturation !== targetSat) kawarp.saturation = targetSat;
                if (kawarp.dithering !== 0.008) kawarp.dithering = 0.008;
                kawarp.transitionDuration = getTransitionMs();
                kawarp.tintIntensity = computeTintIntensity(currentAccentHex);
            } catch {
                /* ignore */
            }
        }
        if (getEffectiveMode() === "static" && !currentDataUrl && currentImageData) {
            currentDataUrl = encodeDataUrlFromImageData(currentImageData);
        }
        if (getEffectiveMode() === "static" && currentDataUrl && !activeStaticSlide) {
            crossfadeStaticSlide(currentDataUrl);
        } else if (getEffectiveMode() === "static" && currentDataUrl && activeStaticSlide) {
            activeStaticSlide.style.setProperty("--sd-cover-image", `url("${currentDataUrl}")`);
        }
        if (!activeSettings.reactiveUiGlow || !activeSettings.musicReactive) {
            resetPulseVars();
        }
        syncBgModeDataset();
        syncLoop();
        emitStatus();
    }

    function getStatus() {
        const s = activeSettings;
        return {
            bgMode: getEffectiveMode(),
            overdriveMode: isOverdrive(),
            measuredFps,
            gpuPreference: s.gpuPreference || "default",
            gpuInfo: { ...gpuInfo },
            running,
            suspended: suspend.isSuspended(),
            suspendReasons: suspend.getReasons(),
            fpsCap: s.fpsCap,
            trackAnalyzed: currentTrackMotion !== null,
            musicReactive: s.musicReactive,
            kawarpFailed,
            highPrecisionOutput: Boolean(kawarp?.highPrecisionOutput),
            coverCacheSize: coverCache.size,
            hasCover: Boolean(currentImageData || currentDataUrl),
            coverUrl: currentCoverUrl
        };
    }

    function emitStatus() {
        if (typeof onStatusChange === "function") {
            try {
                onStatusChange(getStatus());
            } catch {
                /* ignore */
            }
        }
    }

    function setSuspended(reason, isSuspended) {
        suspend.set(reason, isSuspended);
    }

    function getCoverFallbackColor(httpUrl) {
        return coverCache.get(httpUrl)?.fallbackHex ?? null;
    }

    function getCoverPalette(httpUrl) {
        return coverCache.get(httpUrl)?.palette ?? null;
    }

    function dispose() {
        destroyKawarp({ loseContext: true });
        releaseDecodeCanvas();
        resetPulseVars();
        if (resizeListening) {
            window.removeEventListener("resize", onResize);
            resizeListening = false;
        }
        if (resizeTimer) clearTimeout(resizeTimer);
        if (rootEl && rootEl.parentNode) rootEl.remove();
    }

    return {
        init: () => {
            ensureDom();
            syncBgModeDataset();
            syncLoop();
            emitStatus();
        },
        setCoverUrl,
        prefetchCover,
        invalidatePlaybackSnapshot,
        setAccent,
        setTrackMotion,
        setSuspended,
        applySettings,
        getStatus,
        getCoverFallbackColor,
        getCoverPalette,
        dispose
    };
}
