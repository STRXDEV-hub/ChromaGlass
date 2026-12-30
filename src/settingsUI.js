/**
 * In-Spotify Settings Panel v2.0 — Apple Spatial Liquid Glass modal,
 * 5-language reactive UI (EN default + UK/DE/ES/PL), visual mode swatches,
 * gradient sliders, 5 presets with JSON export/import, instant Before/After
 * Stock Spotify comparison (hold or toggle), Windows caption glass overlay,
 * and CEF-safe no-drag controls.
 */

import {
    BG_MODES,
    DEFAULT_SETTINGS,
    FPS_CAPS,
    GPU_PREFERENCES,
    PRESETS,
    PROGRESS_STYLES,
    SURFACE_STYLES,
    detectActivePreset,
    exportSettingsJson,
    parseSettingsImport
} from "./settings.js";
import { LANGUAGE_LABELS, SUPPORTED_LANGUAGES, resolveLanguage, t } from "./i18n.js";

const ICON_LOGO = `<svg viewBox="0 0 64 64" width="24" height="24" aria-hidden="true" style="pointer-events:none"><defs><linearGradient id="cgLogoGrad" x1="14" y1="14" x2="50" y2="50" gradientUnits="userSpaceOnUse"><stop offset="0%" stop-color="#FFD166"/><stop offset="50%" stop-color="#FF7A45"/><stop offset="100%" stop-color="#F13D72"/></linearGradient><radialGradient id="cgLogoAmb" cx="54%" cy="54%" r="50%"><stop offset="0%" stop-color="#FF7A45" stop-opacity="0.75"/><stop offset="58%" stop-color="#F13D72" stop-opacity="0.24"/><stop offset="100%" stop-color="#0B0B0F" stop-opacity="0"/></radialGradient><filter id="cgLogoHalo" x="-45%" y="-45%" width="190%" height="190%"><feGaussianBlur stdDeviation="3.6"/></filter></defs><rect x="2" y="2" width="60" height="60" rx="15" fill="#0B0B0F"/><rect x="2" y="2" width="60" height="60" rx="15" fill="url(#cgLogoAmb)" opacity="0.6"/><rect x="2.6" y="2.6" width="58.8" height="58.8" rx="14.4" fill="none" stroke="rgba(255,255,255,.16)" stroke-width="1"/><rect x="22" y="16" width="24" height="24" rx="7" transform="rotate(14 34 28)" fill="url(#cgLogoGrad)" filter="url(#cgLogoHalo)" opacity="0.6"/><rect x="23" y="16" width="24" height="24" rx="7" transform="rotate(14 35 28)" fill="url(#cgLogoGrad)" opacity="0.92"/><rect x="16" y="22" width="26" height="26" rx="8" fill="rgba(18,18,26,.72)" stroke="rgba(255,255,255,.72)" stroke-width="1.8"/><path d="M21 33C25.5 30.5 31.5 31 36.5 34" fill="none" stroke="#FFFFFF" stroke-width="2.6" stroke-linecap="round"/><path d="M22.5 38.5C26.2 36.8 30.8 37.2 34.8 39.4" fill="none" stroke="url(#cgLogoGrad)" stroke-width="2.4" stroke-linecap="round"/></svg>`;

const ICON_SLIDERS = `<svg viewBox="0 0 16 16" width="15" height="15" fill="currentColor" aria-hidden="true" style="pointer-events:none"><path d="M10.5 2a1.5 1.5 0 0 1 1.415 1H14.5a.75.75 0 0 1 0 1.5h-2.585a1.5 1.5 0 0 1-2.83 0H1.5a.75.75 0 0 1 0-1.5h7.585A1.5 1.5 0 0 1 10.5 2zm-5 4.5a1.5 1.5 0 0 1 1.415 1H14.5a.75.75 0 0 1 0 1.5H6.915a1.5 1.5 0 0 1-2.83 0H1.5a.75.75 0 0 1 0-1.5h2.585A1.5 1.5 0 0 1 5.5 6.5zm5 4.5a1.5 1.5 0 0 1 1.415 1H14.5a.75.75 0 0 1 0 1.5h-2.585a1.5 1.5 0 0 1-2.83 0H1.5a.75.75 0 0 1 0-1.5h7.585A1.5 1.5 0 0 1 10.5 11z"/></svg>`;

const ICON_COMPARE = `<svg viewBox="0 0 16 16" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="pointer-events:none"><rect x="2" y="2.5" width="12" height="11" rx="2.5"/><path d="M8 2.5v11"/><path d="M4.5 6.5h1.5M4.5 9.5h1.5M10 8h1.5" opacity=".75"/></svg>`;

const ICON_CLOSE = `<svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true" style="pointer-events:none"><path d="m3.5 3.5 9 9M12.5 3.5l-9 9"/></svg>`;

const ICON_TAB_BG = `<svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="pointer-events:none"><rect x="2" y="2.5" width="12" height="11" rx="2.5"/><path d="m2.5 11 3.2-3.2a1 1 0 0 1 1.4 0L10 10.7l1.8-1.8a1 1 0 0 1 1.4 0l.5.5"/><circle cx="10.75" cy="5.75" r="1"/></svg>`;

const ICON_TAB_MOTION = `<svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true" style="pointer-events:none"><path d="M1.5 8c1.5-3.5 3-3.5 4.5 0s3 3.5 4.5 0 2.5-3 4-1.2"/></svg>`;

const ICON_TAB_UI = `<svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="pointer-events:none"><rect x="2" y="2.5" width="12" height="11" rx="2.5"/><path d="M2 6h12M6 6v7.5"/></svg>`;

const ICON_TAB_PRESETS = `<svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="pointer-events:none"><path d="M8 1.8c.5 3.6 2.6 5.7 6.2 6.2-3.6.5-5.7 2.6-6.2 6.2-.5-3.6-2.6-5.7-6.2-6.2 3.6-.5 5.7-2.6 6.2-6.2Z"/></svg>`;

const ICON_TAB_BETA = `<svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="pointer-events:none"><path d="M6 2h4M6.5 2v4.1L3.3 12a1.4 1.4 0 0 0 1.2 2.1h7a1.4 1.4 0 0 0 1.2-2.1L9.5 6.1V2"/><path d="M4.8 10h6.4"/></svg>`;

const ICON_ALERT = `<svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="pointer-events:none"><path d="M7.14 2.6a1 1 0 0 1 1.72 0l5.4 9.25A1 1 0 0 1 13.4 13.4H2.6a1 1 0 0 1-.86-1.55l5.4-9.25Z"/><path d="M8 6v3.2M8 11.4v.1"/></svg>`;

const ICON_EXTERNAL = `<svg width="12" height="12" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="pointer-events:none"><path d="M5 11 11 5M6 5h5v5"/></svg>`;

const ICON_COPY = `<svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="pointer-events:none"><rect x="5.5" y="5.5" width="8" height="8" rx="1.8"/><path d="M10.5 5.5v-1.7a1.3 1.3 0 0 0-1.3-1.3H3.8a1.3 1.3 0 0 0-1.3 1.3v5.4a1.3 1.3 0 0 0 1.3 1.3h1.7"/></svg>`;

const ICON_IMPORT = `<svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="pointer-events:none"><path d="M8 2.5v7.5M5 7l3 3 3-3"/><path d="M2.5 11.5v1a1 1 0 0 0 1 1h9a1 1 0 0 0 1-1v-1"/></svg>`;

const VERSION_LABEL = typeof __SD_VERSION__ !== "undefined" ? `v${__SD_VERSION__}` : "v2.3.2";
const HOLD_DELAY_MS = 160;

export function buildOverdriveGuideUrl(lang = "en") {
    return `https://chromaglass.pages.dev/?lang=${resolveLanguage(lang)}#overdrive-gpu`;
}

export function buildWindowsGpuCommand(preference = "default") {
    const code = preference === "low-power" ? 1 : preference === "high-performance" ? 2 : 0;
    return `$p="$env:APPDATA\\Spotify\\Spotify.exe"; $k="HKCU:\\Software\\Microsoft\\DirectX\\UserGpuPreferences"; if(!(Test-Path $k)){New-Item -Path $k -Force | Out-Null}; Set-ItemProperty -Path $k -Name $p -Value "GpuPreference=${code};"`;
}

export function formatStatusText(status, lang = "en") {
    const code = resolveLanguage(lang);
    if (!status) return t(code, "status.init");
    if (status.suspended && status.suspendReasons?.includes("compare")) {
        return t(code, "status.pausedCompare");
    }
    if (status.suspended && status.suspendReasons?.includes("error")) {
        return t(code, "status.fallback");
    }
    if (status.bgMode === "off") return t(code, "status.off");
    if (status.bgMode === "color") return t(code, "status.color");
    if (status.bgMode === "static") return t(code, "status.static");
    if (status.suspended) {
        if (status.suspendReasons?.includes("spicy-lyrics")) return t(code, "status.pausedLyrics");
        if (status.suspendReasons?.includes("hidden")) return t(code, "status.pausedHidden");
        return t(code, "status.paused");
    }
    const motion = status.musicReactive
        ? status.trackAnalyzed
            ? t(code, "status.motionReactive")
            : t(code, "status.motionAmbient")
        : t(code, "status.motionSmooth");
    const fpsDisplay =
        status.overdriveMode || status.fpsCap === 0
            ? status.measuredFps > 0
                ? status.measuredFps
                : t(code, "fps.max")
            : status.fpsCap;
    if (status.overdriveMode) {
        return t(code, "status.overdrive", { fps: fpsDisplay, motion });
    }
    return t(code, "status.webgl", { fps: fpsDisplay, motion });
}

function isWindowsPlatform() {
    if (globalThis.document?.documentElement?.classList?.contains("spotify__os--is-windows")) {
        return true;
    }
    return /Windows/i.test(globalThis.navigator?.userAgent || "");
}

function findTopbarHost() {
    try {
        const avatar = document.querySelector('[data-testid="user-widget-link"]');
        if (avatar) {
            let p = avatar.parentElement;
            let depth = 0;
            while (p && depth < 6) {
                if (p.querySelectorAll("button").length >= 2) return p;
                p = p.parentElement;
                depth++;
            }
        }
    } catch {
        /* ignore */
    }
    for (const sel of [
        '[data-testid="topbar-content-wrapper"]',
        '[data-testid="topbar-content"]',
        '[data-testid="topbar"]'
    ]) {
        const el = document.querySelector(sel);
        if (el) return el;
    }
    return null;
}

function updateRangeFill(input) {
    const min = Number(input.min) || 0;
    const max = Number(input.max) || 100;
    const val = Number(input.value);
    const pct = max > min ? Math.min(100, Math.max(0, ((val - min) / (max - min)) * 100)) : 0;
    input.style.setProperty("--fill", `${pct.toFixed(1)}%`);
}

async function copyTextSafe(text) {
    try {
        if (navigator?.clipboard?.writeText) {
            await navigator.clipboard.writeText(text);
            return true;
        }
    } catch {
        /* fall back to execCommand */
    }
    try {
        const ta = document.createElement("textarea");
        ta.value = text;
        ta.setAttribute("readonly", "");
        ta.style.position = "fixed";
        ta.style.left = "-9999px";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        const ok = document.execCommand("copy");
        ta.remove();
        return ok;
    } catch {
        return false;
    }
}

export function createSettingsUI({ store, getStatus, onCompareChange, getCompareActive }) {
    let backdropEl = null;
    let statusPillEl = null;
    let statusTextEl = null;
    let gpuNameEl = null;
    let paneTitleEl = null;
    let modalCompareBtn = null;
    let winControlsGlassEl = null;

    let isOpen = false;
    let activeTab = "background";
    let lastRenderedLang = null;
    let compareActive = false;
    let holdTimer = null;
    let holdEngaged = false;
    let importOpen = false;

    let controls = new Map();
    let tabButtons = new Map();
    let tabPanes = new Map();
    let langButtons = new Map();
    let presetCards = new Map();
    let activePresetBadgeEl = null;
    let mountRetries = 0;
    let mountTimer = null;
    let flashTimer = null;
    let winResizeTimer = null;
    let winControlsMeasured = false;

    const lang = () => resolveLanguage(store.get().language);
    const tr = (key, vars) => t(lang(), key, vars);

    function syncWinControlsGlass({ force = false } = {}) {
        if (!isWindowsPlatform() || !globalThis.document?.body) return;
        if (!winControlsGlassEl || !winControlsGlassEl.isConnected) {
            winControlsGlassEl = document.getElementById("sd-win-controls-glass");
            if (!winControlsGlassEl) {
                winControlsGlassEl = document.createElement("div");
                winControlsGlassEl.id = "sd-win-controls-glass";
                winControlsGlassEl.setAttribute("aria-hidden", "true");
                document.body.appendChild(winControlsGlassEl);
            }
            winControlsMeasured = false;
        }

        const hide = Boolean(document.fullscreenElement);
        winControlsGlassEl.classList.toggle("is-hidden", hide);
        if (hide) return;
        if (!force && winControlsMeasured) return;

        let width = 0;
        let height = 0;
        try {
            const navBar = document.querySelector("#global-nav-bar, .Root__globalNav");
            const rightRow = document.querySelector(".main-globalNav-contentRight");
            const spacer = rightRow?.lastElementChild;
            if (spacer && spacer.childElementCount === 0 && spacer.offsetWidth > 0) {
                const rect = spacer.getBoundingClientRect();
                width = Math.ceil(window.innerWidth - rect.left);
                if (navBar) {
                    height = Math.ceil(navBar.getBoundingClientRect().bottom || 64);
                }
            }
        } catch {
            /* fall back to zoom estimate */
        }

        if (!width || !height) {
            const zoom =
                window.outerHeight && window.innerHeight ? window.outerHeight / window.innerHeight : 1;
            width = width || Math.round(135 / zoom);
            height = height || Math.round(64 / zoom);
        }

        width = Math.min(260, Math.max(90, width));
        height = Math.min(96, Math.max(32, height));

        const wVal = `${width}px`;
        const hVal = `${height}px`;
        if (winControlsGlassEl.style.getPropertyValue("--sd-winctrl-w") !== wVal) {
            winControlsGlassEl.style.setProperty("--sd-winctrl-w", wVal);
        }
        if (winControlsGlassEl.style.getPropertyValue("--sd-winctrl-h") !== hVal) {
            winControlsGlassEl.style.setProperty("--sd-winctrl-h", hVal);
        }
        winControlsMeasured = true;
    }

    function onWindowResize() {
        if (winResizeTimer) clearTimeout(winResizeTimer);
        winResizeTimer = setTimeout(() => {
            winResizeTimer = null;
            syncWinControlsGlass({ force: true });
        }, 150);
    }

    function onFullscreenChange() {
        syncWinControlsGlass({ force: true });
    }

    function setCompare(next) {
        const bool = Boolean(next);
        if (typeof onCompareChange === "function") {
            onCompareChange(bool);
        }
        compareActive = typeof getCompareActive === "function" ? Boolean(getCompareActive()) : bool;
        updateCompareUI();
    }

    function updateCompareUI() {
        const topBtn = document.getElementById("sd-compare-btn");
        if (topBtn) {
            topBtn.classList.toggle("is-active", compareActive);
            topBtn.setAttribute("aria-pressed", compareActive ? "true" : "false");
        }
        if (modalCompareBtn) {
            modalCompareBtn.classList.toggle("is-active", compareActive);
            modalCompareBtn.setAttribute("aria-pressed", compareActive ? "true" : "false");
        }
        updateStatus(getStatus());
    }

    function buildRangeRow({ key, label, min, max, step, format }) {
        const row = document.createElement("div");
        row.className = "sd-field sd-field-range";

        const head = document.createElement("div");
        head.className = "sd-field-head";

        const title = document.createElement("label");
        title.className = "sd-field-label";
        title.textContent = label;
        title.htmlFor = `sd-input-${key}`;

        const valueEl = document.createElement("span");
        valueEl.className = "sd-field-value";

        head.append(title, valueEl);

        const input = document.createElement("input");
        input.type = "range";
        input.id = `sd-input-${key}`;
        input.className = "sd-range";
        input.min = String(min);
        input.max = String(max);
        input.step = String(step);

        let pendingRaf = null;
        let pendingVal = null;
        input.addEventListener("input", () => {
            const val = Number(input.value);
            valueEl.textContent = format(val);
            updateRangeFill(input);
            pendingVal = val;
            if (pendingRaf !== null) return;
            const schedule =
                typeof requestAnimationFrame === "function"
                    ? requestAnimationFrame
                    : (cb) => setTimeout(cb, 16);
            pendingRaf = schedule(() => {
                pendingRaf = null;
                if (pendingVal !== null) {
                    store.update({ [key]: pendingVal });
                    pendingVal = null;
                }
            });
        });

        row.append(head, input);
        controls.set(key, {
            sync: (s) => {
                input.value = String(s[key]);
                valueEl.textContent = format(s[key]);
                updateRangeFill(input);
            }
        });
        return row;
    }

    function buildToggleRow({ key, label, description, badges = null, extraClass = "" }) {
        const row = document.createElement("label");
        row.className = extraClass ? `sd-field sd-field-toggle ${extraClass}` : "sd-field sd-field-toggle";

        const textWrap = document.createElement("div");
        textWrap.className = "sd-field-text";
        if (Array.isArray(badges) && badges.length > 0) {
            const labelRow = document.createElement("span");
            labelRow.className = "sd-label-row";
            const title = document.createElement("span");
            title.className = "sd-field-label";
            title.textContent = label;
            labelRow.appendChild(title);
            for (const b of badges) {
                const tag = document.createElement("span");
                tag.className = `sd-tag ${b.className || ""}`.trim();
                tag.textContent = b.text;
                labelRow.appendChild(tag);
            }
            textWrap.appendChild(labelRow);
        } else {
            const title = document.createElement("span");
            title.className = "sd-field-label";
            title.textContent = label;
            textWrap.appendChild(title);
        }

        if (description) {
            const desc = document.createElement("span");
            desc.className = "sd-field-desc";
            desc.textContent = description;
            textWrap.appendChild(desc);
        }

        const input = document.createElement("input");
        input.type = "checkbox";
        input.className = "sd-switch-input";
        input.addEventListener("change", () => {
            store.update({ [key]: input.checked });
        });

        const slider = document.createElement("span");
        slider.className = "sd-switch";

        row.append(textWrap, input, slider);
        controls.set(key, {
            sync: (s) => {
                input.checked = Boolean(s[key]);
            }
        });
        return row;
    }

    function buildOverdriveField() {
        const card = document.createElement("div");
        card.className = "sd-field sd-field-danger";

        const toggleRow = document.createElement("label");
        toggleRow.className = "sd-field-toggle sd-danger-toggle";

        const textWrap = document.createElement("div");
        textWrap.className = "sd-field-text";

        const labelRow = document.createElement("span");
        labelRow.className = "sd-label-row";
        const title = document.createElement("span");
        title.className = "sd-field-label";
        title.textContent = tr("field.overdriveMode");

        const betaTag = document.createElement("span");
        betaTag.className = "sd-tag sd-tag-beta";
        betaTag.textContent = tr("badge.beta");

        const dangerTag = document.createElement("span");
        dangerTag.className = "sd-tag sd-tag-danger";
        dangerTag.textContent = tr("badge.danger");

        labelRow.append(title, betaTag, dangerTag);
        textWrap.appendChild(labelRow);

        const desc = document.createElement("span");
        desc.className = "sd-field-desc";
        desc.textContent = tr("field.overdriveMode.desc");
        textWrap.appendChild(desc);

        const input = document.createElement("input");
        input.type = "checkbox";
        input.className = "sd-switch-input";

        const slider = document.createElement("span");
        slider.className = "sd-switch sd-switch-danger";

        toggleRow.append(textWrap, input, slider);

        const warning = document.createElement("div");
        warning.className = "sd-danger-note";
        warning.innerHTML = `${ICON_ALERT}<span>${tr("overdrive.warning")}</span>`;

        const confirmBar = document.createElement("div");
        confirmBar.className = "sd-danger-confirm";
        confirmBar.hidden = true;

        const confirmText = document.createElement("span");
        confirmText.className = "sd-danger-confirm-text";
        confirmText.textContent = tr("overdrive.confirmText");

        const confirmActions = document.createElement("div");
        confirmActions.className = "sd-danger-confirm-actions";

        const enableBtn = document.createElement("button");
        enableBtn.type = "button";
        enableBtn.className = "sd-danger-btn";
        enableBtn.textContent = tr("overdrive.confirmEnable");

        const cancelBtn = document.createElement("button");
        cancelBtn.type = "button";
        cancelBtn.className = "sd-chip-btn";
        cancelBtn.textContent = tr("overdrive.confirmCancel");

        confirmActions.append(cancelBtn, enableBtn);
        confirmBar.append(confirmText, confirmActions);

        const footer = document.createElement("div");
        footer.className = "sd-danger-footer";

        const guideLink = document.createElement("a");
        guideLink.className = "sd-chip-btn sd-danger-link";
        guideLink.href = buildOverdriveGuideUrl(lang());
        guideLink.target = "_blank";
        guideLink.rel = "noopener noreferrer";
        guideLink.innerHTML = `<span>${tr("overdrive.guideLink")}</span>${ICON_EXTERNAL}`;
        footer.appendChild(guideLink);

        input.addEventListener("change", () => {
            if (input.checked) {
                const cur = store.get();
                if (!cur.overdriveMode) {
                    input.checked = false;
                    confirmBar.hidden = false;
                    return;
                }
            }
            confirmBar.hidden = true;
            store.update({ overdriveMode: false });
        });

        enableBtn.addEventListener("click", () => {
            confirmBar.hidden = true;
            store.update({ overdriveMode: true });
        });

        cancelBtn.addEventListener("click", () => {
            input.checked = false;
            confirmBar.hidden = true;
        });

        card.append(toggleRow, warning, confirmBar, footer);
        controls.set("overdriveMode", {
            sync: (s) => {
                const active = Boolean(s.overdriveMode);
                input.checked = active;
                card.classList.toggle("is-armed", active);
                if (active) confirmBar.hidden = true;
            }
        });
        return card;
    }

    function buildSegmentedRow({ key, label, options, labelMap }) {
        const row = document.createElement("div");
        row.className = "sd-field sd-field-segmented";

        const title = document.createElement("span");
        title.className = "sd-field-label";
        title.textContent = label;

        const group = document.createElement("div");
        group.className = "sd-segmented";
        const buttons = new Map();

        for (const opt of options) {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "sd-seg-btn";
            btn.textContent = labelMap ? labelMap[opt] : String(opt);
            btn.addEventListener("click", () => {
                store.update({ [key]: opt });
            });
            group.appendChild(btn);
            buttons.set(opt, btn);
        }

        row.append(title, group);
        controls.set(key, {
            sync: (s) => {
                for (const [opt, btn] of buttons) {
                    const active = s[key] === opt;
                    btn.classList.toggle("is-active", active);
                    btn.setAttribute("aria-pressed", active ? "true" : "false");
                }
            }
        });
        return row;
    }

    function buildModeSwatchRow() {
        const row = document.createElement("div");
        row.className = "sd-field sd-field-segmented";

        const title = document.createElement("span");
        title.className = "sd-field-label";
        title.textContent = tr("field.style");

        const group = document.createElement("div");
        group.className = "sd-mode-grid";
        group.setAttribute("role", "group");
        group.setAttribute("aria-label", tr("field.style"));

        const buttons = new Map();
        for (const mode of BG_MODES) {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "sd-mode-btn";
            btn.dataset.mode = mode;

            const swatch = document.createElement("span");
            swatch.className = `sd-mode-swatch sw-${mode}`;
            swatch.setAttribute("aria-hidden", "true");

            const meta = document.createElement("span");
            meta.className = "sd-mode-meta";
            const name = document.createElement("strong");
            name.textContent = tr(`mode.${mode}`);
            const sub = document.createElement("em");
            sub.textContent = tr(`mode.${mode}.desc`);
            meta.append(name, sub);

            btn.append(swatch, meta);
            btn.addEventListener("click", () => {
                store.update({ bgMode: mode });
            });
            group.appendChild(btn);
            buttons.set(mode, btn);
        }

        row.append(title, group);
        controls.set("bgMode", {
            sync: (s) => {
                for (const [mode, btn] of buttons) {
                    const active = s.bgMode === mode;
                    btn.classList.toggle("is-active", active);
                    btn.setAttribute("aria-pressed", active ? "true" : "false");
                }
            }
        });
        return row;
    }

    function buildSurfaceSwatchRow() {
        const row = document.createElement("div");
        row.className = "sd-field sd-field-segmented";

        const title = document.createElement("span");
        title.className = "sd-field-label";
        title.textContent = tr("field.surfaceStyle");

        const group = document.createElement("div");
        group.className = "sd-mode-grid sd-surface-grid";
        group.setAttribute("role", "group");
        group.setAttribute("aria-label", tr("field.surfaceStyle"));

        const buttons = new Map();
        for (const style of SURFACE_STYLES) {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "sd-mode-btn";
            btn.dataset.surface = style;

            const swatch = document.createElement("span");
            swatch.className = `sd-mode-swatch sw-surface-${style}`;
            swatch.setAttribute("aria-hidden", "true");

            const meta = document.createElement("span");
            meta.className = "sd-mode-meta";
            const name = document.createElement("strong");
            name.textContent = tr(`surface.${style}`);
            const sub = document.createElement("em");
            sub.textContent = tr(`surface.${style}.desc`);
            meta.append(name, sub);

            btn.append(swatch, meta);
            btn.addEventListener("click", () => {
                store.update({ surfaceStyle: style });
            });
            group.appendChild(btn);
            buttons.set(style, btn);
        }

        row.append(title, group);
        controls.set("surfaceStyle", {
            sync: (s) => {
                for (const [style, btn] of buttons) {
                    const active = s.surfaceStyle === style;
                    btn.classList.toggle("is-active", active);
                    btn.setAttribute("aria-pressed", active ? "true" : "false");
                }
            }
        });
        return row;
    }

    function buildPresetsPane() {
        const pane = document.createElement("section");
        pane.className = "sd-sp-pane";
        pane.setAttribute("role", "tabpanel");

        presetCards.clear();

        const headerRow = document.createElement("div");
        headerRow.className = "sd-presets-meta";
        activePresetBadgeEl = document.createElement("span");
        activePresetBadgeEl.className = "sd-preset-current";
        headerRow.appendChild(activePresetBadgeEl);

        const grid = document.createElement("div");
        grid.className = "sd-preset-grid";

        for (const preset of PRESETS) {
            const card = document.createElement("button");
            card.type = "button";
            card.className = "sd-preset-card";
            card.dataset.preset = preset.id;
            if (preset.id === "overdrive") card.classList.add("is-danger-preset");

            const top = document.createElement("div");
            top.className = "sd-preset-top";

            const swatches = document.createElement("span");
            swatches.className = "sd-preset-swatches";
            swatches.setAttribute("aria-hidden", "true");
            for (const c of preset.swatches) {
                const dot = document.createElement("i");
                dot.style.background = c;
                swatches.appendChild(dot);
            }

            const badgesWrap = document.createElement("span");
            badgesWrap.className = "sd-preset-tags";

            if (preset.id === "overdrive") {
                const betaPill = document.createElement("span");
                betaPill.className = "sd-tag sd-tag-beta";
                betaPill.textContent = tr("badge.beta");
                const dangerPill = document.createElement("span");
                dangerPill.className = "sd-tag sd-tag-danger";
                dangerPill.textContent = tr("badge.danger");
                badgesWrap.append(betaPill, dangerPill);
            }

            const badge = document.createElement("span");
            badge.className = "sd-preset-badge";
            badge.textContent = tr("preset.active");
            badgesWrap.appendChild(badge);

            top.append(swatches, badgesWrap);

            const name = document.createElement("strong");
            name.className = "sd-preset-name";
            name.textContent = tr(`preset.${preset.id}.name`);

            const desc = document.createElement("span");
            desc.className = "sd-preset-desc";
            desc.textContent = tr(`preset.${preset.id}.desc`);

            card.append(top, name, desc);
            let armTimer = null;
            card.addEventListener("click", () => {
                if (preset.id === "overdrive" && !store.get().overdriveMode) {
                    if (!card.classList.contains("is-confirming")) {
                        card.classList.add("is-confirming");
                        badge.textContent = tr("overdrive.presetArm");
                        if (armTimer) clearTimeout(armTimer);
                        armTimer = setTimeout(() => {
                            card.classList.remove("is-confirming");
                            badge.textContent = tr("preset.active");
                            armTimer = null;
                        }, 4000);
                        return;
                    }
                    if (armTimer) {
                        clearTimeout(armTimer);
                        armTimer = null;
                    }
                    card.classList.remove("is-confirming");
                    badge.textContent = tr("preset.active");
                }
                store.update({ ...preset.settings });
            });

            grid.appendChild(card);
            presetCards.set(preset.id, card);
        }

        const cfgCard = document.createElement("div");
        cfgCard.className = "sd-field sd-config-card";

        const cfgHead = document.createElement("div");
        cfgHead.className = "sd-config-head";

        const cfgTitle = document.createElement("span");
        cfgTitle.className = "sd-field-label";
        cfgTitle.textContent = tr("config.title");

        const cfgBtns = document.createElement("div");
        cfgBtns.className = "sd-config-actions";

        const copyBtn = document.createElement("button");
        copyBtn.type = "button";
        copyBtn.className = "sd-chip-btn";
        copyBtn.innerHTML = `${ICON_COPY}<span>${tr("config.copy")}</span>`;
        const copyLabel = copyBtn.querySelector("span");

        const importToggleBtn = document.createElement("button");
        importToggleBtn.type = "button";
        importToggleBtn.className = "sd-chip-btn";
        importToggleBtn.innerHTML = `${ICON_IMPORT}<span>${tr("config.import")}</span>`;

        cfgBtns.append(copyBtn, importToggleBtn);
        cfgHead.append(cfgTitle, cfgBtns);

        const drawer = document.createElement("div");
        drawer.className = "sd-import-drawer";
        drawer.hidden = !importOpen;

        const textarea = document.createElement("textarea");
        textarea.className = "sd-import-textarea";
        textarea.rows = 4;
        textarea.spellcheck = false;
        textarea.placeholder = tr("config.placeholder");

        const drawerFoot = document.createElement("div");
        drawerFoot.className = "sd-import-foot";

        const feedback = document.createElement("span");
        feedback.className = "sd-config-feedback";
        feedback.setAttribute("aria-live", "polite");

        const applyBtn = document.createElement("button");
        applyBtn.type = "button";
        applyBtn.className = "sd-apply-btn";
        applyBtn.textContent = tr("config.apply");

        drawerFoot.append(feedback, applyBtn);
        drawer.append(textarea, drawerFoot);

        copyBtn.addEventListener("click", async () => {
            const json = exportSettingsJson(store.get());
            const ok = await copyTextSafe(json);
            if (copyLabel) copyLabel.textContent = ok ? tr("config.copied") : tr("config.copyFailed");
            copyBtn.classList.toggle("is-ok", ok);
            setTimeout(() => {
                if (copyLabel) copyLabel.textContent = tr("config.copy");
                copyBtn.classList.remove("is-ok");
            }, 1800);
        });

        importToggleBtn.addEventListener("click", () => {
            importOpen = !importOpen;
            drawer.hidden = !importOpen;
            importToggleBtn.classList.toggle("is-active", importOpen);
            if (importOpen) {
                textarea.focus();
            }
        });

        applyBtn.addEventListener("click", () => {
            const res = parseSettingsImport(textarea.value);
            if (res.ok) {
                store.update(res.settings);
                feedback.textContent = tr("config.imported");
                feedback.classList.remove("is-error");
                feedback.classList.add("is-ok");
            } else {
                feedback.textContent = tr("config.invalid");
                feedback.classList.remove("is-ok");
                feedback.classList.add("is-error");
            }
        });

        cfgCard.append(cfgHead, drawer);
        pane.append(headerRow, grid, cfgCard);
        return pane;
    }

    function getTabsMeta() {
        return [
            { id: "background", label: tr("tabs.background"), icon: ICON_TAB_BG },
            { id: "motion", label: tr("tabs.motion"), icon: ICON_TAB_MOTION },
            { id: "interface", label: tr("tabs.interface"), icon: ICON_TAB_UI },
            { id: "presets", label: tr("tabs.presets"), icon: ICON_TAB_PRESETS },
            { id: "beta", label: tr("tabs.beta"), icon: ICON_TAB_BETA, badge: tr("badge.beta") }
        ];
    }

    function selectTab(id) {
        activeTab = id;
        const meta = getTabsMeta();
        for (const [key, btn] of tabButtons) {
            const active = key === id;
            btn.toggleAttribute("data-active", active);
            btn.classList.toggle("is-active", active);
            btn.setAttribute("aria-selected", active ? "true" : "false");
            btn.tabIndex = active ? 0 : -1;
        }
        for (const [key, pane] of tabPanes) {
            const match = key === id;
            pane.hidden = !match;
            pane.classList.toggle("is-active", match);
        }
        if (paneTitleEl) {
            paneTitleEl.textContent = meta.find((m) => m.id === id)?.label || tr("tabs.background");
        }
    }

    function renderModalContents() {
        if (!backdropEl) return;
        const modal = backdropEl.querySelector("#sd-settings-modal");
        if (!modal) return;

        modal.replaceChildren();
        controls.clear();
        tabButtons.clear();
        tabPanes.clear();
        langButtons.clear();
        lastRenderedLang = lang();

        modal.setAttribute("aria-label", tr("action.settingsTitle"));

        // ── Left Sidebar ──
        const sidebar = document.createElement("aside");
        sidebar.className = "sd-sp-sidebar";

        const brand = document.createElement("div");
        brand.className = "sd-sp-brand";
        const brandRow = document.createElement("div");
        brandRow.className = "sd-sp-brand-row";

        const logoWrap = document.createElement("span");
        logoWrap.className = "sd-sp-logo";
        logoWrap.innerHTML = ICON_LOGO;

        const h2 = document.createElement("h2");
        h2.className = "sd-sp-title";
        h2.textContent = "ChromaGlass";

        const ver = document.createElement("span");
        ver.className = "sd-sp-version";
        ver.textContent = VERSION_LABEL;

        brandRow.append(logoWrap, h2, ver);

        const statusPill = document.createElement("span");
        statusPill.className = "sd-status-pill";
        statusPillEl = statusPill;
        statusTextEl = document.createElement("span");
        statusTextEl.textContent = formatStatusText(getStatus(), lang());
        statusPill.appendChild(statusTextEl);

        brand.append(brandRow, statusPill);

        const nav = document.createElement("nav");
        nav.className = "sd-sp-tabs";
        nav.setAttribute("role", "tablist");
        nav.setAttribute("aria-label", tr("tabs.aria"));

        const tabsMeta = getTabsMeta();
        tabsMeta.forEach((tab, idx) => {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.id = `sd-tab-${tab.id}`;
            btn.className = "sd-sp-tab";
            btn.setAttribute("role", "tab");
            btn.setAttribute("aria-controls", `sd-pane-${tab.id}`);
            const badgeHtml = tab.badge ? `<span class="sd-tab-badge">${tab.badge}</span>` : "";
            btn.innerHTML = `<span class="sd-sp-tab-icon">${tab.icon}</span><span>${tab.label}</span>${badgeHtml}`;
            btn.addEventListener("click", (e) => {
                e.preventDefault();
                selectTab(tab.id);
            });
            btn.addEventListener("keydown", (e) => {
                if (e.key === "ArrowDown" || e.key === "ArrowRight") {
                    e.preventDefault();
                    const nextTab = tabsMeta[(idx + 1) % tabsMeta.length];
                    selectTab(nextTab.id);
                    tabButtons.get(nextTab.id)?.focus();
                } else if (e.key === "ArrowUp" || e.key === "ArrowLeft") {
                    e.preventDefault();
                    const prevTab = tabsMeta[(idx - 1 + tabsMeta.length) % tabsMeta.length];
                    selectTab(prevTab.id);
                    tabButtons.get(prevTab.id)?.focus();
                }
            });
            nav.appendChild(btn);
            tabButtons.set(tab.id, btn);
        });

        const langWrap = document.createElement("div");
        langWrap.className = "sd-lang-block";
        const langLabel = document.createElement("span");
        langLabel.className = "sd-lang-label";
        langLabel.textContent = tr("action.language");

        const langGroup = document.createElement("div");
        langGroup.className = "sd-lang-switch";
        langGroup.setAttribute("role", "group");
        langGroup.setAttribute("aria-label", tr("action.language"));

        for (const code of SUPPORTED_LANGUAGES) {
            const btn = document.createElement("button");
            btn.type = "button";
            btn.className = "sd-lang-btn";
            btn.dataset.lang = code;
            btn.textContent = LANGUAGE_LABELS[code];
            btn.addEventListener("click", () => {
                store.update({ language: code });
            });
            langGroup.appendChild(btn);
            langButtons.set(code, btn);
        }
        langWrap.append(langLabel, langGroup);

        const sidebarFooter = document.createElement("div");
        sidebarFooter.className = "sd-sp-sidebar-footer";

        const resetBtn = document.createElement("button");
        resetBtn.type = "button";
        resetBtn.className = "sd-reset-btn";
        resetBtn.textContent = tr("action.reset");
        resetBtn.addEventListener("click", () => {
            store.update({ ...DEFAULT_SETTINGS, language: lang() });
            const confirmBar = modal.querySelector(".sd-danger-confirm");
            if (confirmBar) confirmBar.hidden = true;
            resetBtn.classList.remove("is-flashing");
            void resetBtn.offsetWidth;
            resetBtn.classList.add("is-flashing");
            if (flashTimer) clearTimeout(flashTimer);
            flashTimer = setTimeout(() => resetBtn.classList.remove("is-flashing"), 620);
        });

        const hint = document.createElement("span");
        hint.className = "sd-footer-hint";
        hint.textContent = tr("hint.shortcuts");

        sidebarFooter.append(resetBtn, hint);
        sidebar.append(brand, nav, langWrap, sidebarFooter);

        // ── Right Pane ──
        const mainPane = document.createElement("div");
        mainPane.className = "sd-sp-main";

        const paneHeader = document.createElement("header");
        paneHeader.className = "sd-sp-pane-header";

        paneTitleEl = document.createElement("h3");
        paneTitleEl.className = "sd-sp-pane-title";

        const headerActions = document.createElement("div");
        headerActions.className = "sd-sp-header-actions";

        modalCompareBtn = document.createElement("button");
        modalCompareBtn.type = "button";
        modalCompareBtn.id = "sd-modal-compare-btn";
        modalCompareBtn.className = "sd-compare-pill-btn";
        modalCompareBtn.title = tr("action.compareTip");
        modalCompareBtn.innerHTML = `${ICON_COMPARE}<span>${tr("action.compare")}</span>`;
        modalCompareBtn.addEventListener("click", (e) => {
            e.preventDefault();
            e.stopPropagation();
            setCompare(!compareActive);
        });

        const closeBtn = document.createElement("button");
        closeBtn.type = "button";
        closeBtn.id = "sd-modal-close-btn";
        closeBtn.className = "sd-close-btn";
        closeBtn.setAttribute("aria-label", tr("action.close"));
        closeBtn.innerHTML = ICON_CLOSE;
        closeBtn.addEventListener("pointerdown", (e) => e.stopPropagation());
        closeBtn.addEventListener("click", (e) => {
            e.preventDefault();
            e.stopPropagation();
            close();
        });

        headerActions.append(modalCompareBtn, closeBtn);
        paneHeader.append(paneTitleEl, headerActions);

        const body = document.createElement("div");
        body.className = "sd-modal-body";

        const bgPane = document.createElement("section");
        bgPane.id = "sd-pane-background";
        bgPane.className = "sd-sp-pane";
        bgPane.setAttribute("role", "tabpanel");
        bgPane.setAttribute("aria-labelledby", "sd-tab-background");
        bgPane.append(
            buildModeSwatchRow(),
            buildSegmentedRow({
                key: "fpsCap",
                label: tr("field.fpsCap"),
                options: FPS_CAPS,
                labelMap: { 15: "15", 30: "30", 60: "60", 120: "120", 144: "144", 0: tr("fps.max") }
            }),
            buildRangeRow({
                key: "blurPasses",
                label: tr("field.blurPasses"),
                min: 4,
                max: 12,
                step: 1,
                format: (v) => tr("field.blurPasses.val", { v })
            }),
            buildRangeRow({
                key: "saturation",
                label: tr("field.saturation"),
                min: 0.8,
                max: 2.4,
                step: 0.05,
                format: (v) => `${v.toFixed(2)}×`
            }),
            buildRangeRow({
                key: "brightness",
                label: tr("field.brightness"),
                min: 0.25,
                max: 1.0,
                step: 0.02,
                format: (v) => `${Math.round(v * 100)}%`
            }),
            buildRangeRow({
                key: "vignette",
                label: tr("field.vignette"),
                min: 0,
                max: 1,
                step: 0.05,
                format: (v) => `${Math.round(v * 100)}%`
            }),
            buildToggleRow({
                key: "filmGrain",
                label: tr("field.filmGrain"),
                description: tr("field.filmGrain.desc")
            })
        );

        const motionPane = document.createElement("section");
        motionPane.id = "sd-pane-motion";
        motionPane.className = "sd-sp-pane";
        motionPane.setAttribute("role", "tabpanel");
        motionPane.setAttribute("aria-labelledby", "sd-tab-motion");
        motionPane.append(
            buildToggleRow({
                key: "musicReactive",
                label: tr("field.musicReactive"),
                description: tr("field.musicReactive.desc")
            }),
            buildRangeRow({
                key: "motionIntensity",
                label: tr("field.motionIntensity"),
                min: 0.5,
                max: 2.5,
                step: 0.05,
                format: (v) => `${v.toFixed(2)}×`
            }),
            buildToggleRow({
                key: "reactiveUiGlow",
                label: tr("field.reactiveUiGlow"),
                description: tr("field.reactiveUiGlow.desc")
            })
        );

        const interfacePane = document.createElement("section");
        interfacePane.id = "sd-pane-interface";
        interfacePane.className = "sd-sp-pane";
        interfacePane.setAttribute("role", "tabpanel");
        interfacePane.setAttribute("aria-labelledby", "sd-tab-interface");
        interfacePane.append(
            buildSurfaceSwatchRow(),
            buildSegmentedRow({
                key: "progressBarStyle",
                label: tr("field.progressBarStyle"),
                options: PROGRESS_STYLES,
                labelMap: {
                    accent: tr("progress.accent"),
                    white: tr("progress.white")
                }
            }),
            buildRangeRow({
                key: "glassOpacity",
                label: tr("field.glassOpacity"),
                min: 0.1,
                max: 0.42,
                step: 0.02,
                format: (v) => `${Math.round(v * 100)}%`
            }),
            buildToggleRow({
                key: "npvCanvasStyle",
                label: tr("field.npvCanvasStyle"),
                description: tr("field.npvCanvasStyle.desc")
            }),
            buildToggleRow({
                key: "enhancedPlayerBar",
                label: tr("field.enhancedPlayerBar"),
                description: tr("field.enhancedPlayerBar.desc")
            }),
            buildToggleRow({
                key: "showYearLine",
                label: tr("field.showYearLine"),
                description: tr("field.showYearLine.desc")
            }),
            buildToggleRow({
                key: "autoPauseSpicyLyrics",
                label: tr("field.autoPauseSpicyLyrics"),
                description: tr("field.autoPauseSpicyLyrics.desc")
            })
        );

        const betaPane = document.createElement("section");
        betaPane.id = "sd-pane-beta";
        betaPane.className = "sd-sp-pane";
        betaPane.setAttribute("role", "tabpanel");
        betaPane.setAttribute("aria-labelledby", "sd-tab-beta");

        const betaBanner = document.createElement("div");
        betaBanner.className = "sd-beta-banner";
        betaBanner.innerHTML = `<span class="sd-beta-banner-icon">${ICON_TAB_BETA}</span><div><strong>${tr("beta.bannerTitle")}</strong><span>${tr("beta.bannerDesc")}</span></div>`;

        const gpuCard = document.createElement("div");
        gpuCard.className = "sd-field sd-gpu-card";

        const gpuRow = document.createElement("div");
        gpuRow.className = "sd-gpu-row";
        const gpuLabel = document.createElement("span");
        gpuLabel.className = "sd-field-label";
        gpuLabel.textContent = tr("gpu.activeLabel");
        gpuNameEl = document.createElement("span");
        gpuNameEl.className = "sd-gpu-name";
        gpuRow.append(gpuLabel, gpuNameEl);

        const gpuNote = document.createElement("p");
        gpuNote.className = "sd-gpu-note";
        gpuNote.textContent = tr("gpu.winNote");

        const gpuActions = document.createElement("div");
        gpuActions.className = "sd-gpu-actions";

        const copyGpuBtn = document.createElement("button");
        copyGpuBtn.type = "button";
        copyGpuBtn.className = "sd-chip-btn";
        copyGpuBtn.innerHTML = `${ICON_COPY}<span>${tr("gpu.copyPs")}</span>`;
        const copyGpuLabel = copyGpuBtn.querySelector("span");
        copyGpuBtn.addEventListener("click", async () => {
            const cmd = buildWindowsGpuCommand(store.get().gpuPreference);
            const ok = await copyTextSafe(cmd);
            if (copyGpuLabel) copyGpuLabel.textContent = ok ? tr("gpu.copiedPs") : tr("config.copyFailed");
            copyGpuBtn.classList.toggle("is-ok", ok);
            setTimeout(() => {
                if (copyGpuLabel) copyGpuLabel.textContent = tr("gpu.copyPs");
                copyGpuBtn.classList.remove("is-ok");
            }, 2200);
        });
        gpuActions.appendChild(copyGpuBtn);

        if (isWindowsPlatform()) {
            const winBtn = document.createElement("a");
            winBtn.className = "sd-chip-btn";
            winBtn.href = "ms-settings:display-advancedgraphics";
            winBtn.textContent = tr("gpu.openWinSettings");
            gpuActions.appendChild(winBtn);
        }

        const gpuGuideBtn = document.createElement("a");
        gpuGuideBtn.className = "sd-chip-btn sd-danger-link";
        gpuGuideBtn.href = buildOverdriveGuideUrl(lang());
        gpuGuideBtn.target = "_blank";
        gpuGuideBtn.rel = "noopener noreferrer";
        gpuGuideBtn.innerHTML = `<span>${tr("overdrive.guideLink")}</span>${ICON_EXTERNAL}`;
        gpuActions.appendChild(gpuGuideBtn);

        gpuCard.append(gpuRow, gpuNote, gpuActions);

        betaPane.append(
            betaBanner,
            buildToggleRow({
                key: "artworkTint",
                label: tr("field.artworkTint"),
                description: tr("field.artworkTint.desc"),
                extraClass: "sd-field-beta",
                badges: [{ text: tr("badge.beta"), className: "sd-tag-beta" }]
            }),
            buildOverdriveField(),
            buildSegmentedRow({
                key: "gpuPreference",
                label: tr("field.gpuPreference"),
                options: GPU_PREFERENCES,
                labelMap: {
                    default: tr("gpu.default"),
                    "low-power": tr("gpu.lowPower"),
                    "high-performance": tr("gpu.highPerf")
                }
            }),
            gpuCard
        );

        const presetsPane = buildPresetsPane();
        presetsPane.id = "sd-pane-presets";
        presetsPane.setAttribute("aria-labelledby", "sd-tab-presets");

        tabPanes.set("background", bgPane);
        tabPanes.set("motion", motionPane);
        tabPanes.set("interface", interfacePane);
        tabPanes.set("presets", presetsPane);
        tabPanes.set("beta", betaPane);
        body.append(bgPane, motionPane, interfacePane, presetsPane, betaPane);

        mainPane.append(paneHeader, body);
        modal.append(sidebar, mainPane);

        selectTab(activeTab);
        syncControls(store.get());
        updateCompareUI();
    }

    function createModal() {
        if (backdropEl) return backdropEl;

        backdropEl = document.createElement("div");
        backdropEl.id = "sd-settings-backdrop";
        backdropEl.className = "sd-hidden";
        backdropEl.hidden = true;
        backdropEl.setAttribute("aria-hidden", "true");
        backdropEl.style.setProperty("display", "none", "important");

        const modal = document.createElement("div");
        modal.id = "sd-settings-modal";
        modal.className = "sd-sp";
        modal.setAttribute("role", "dialog");
        modal.setAttribute("aria-modal", "true");

        backdropEl.appendChild(modal);

        let pressedBackdrop = false;
        backdropEl.addEventListener("pointerdown", (e) => {
            pressedBackdrop = e.target === backdropEl;
        });
        backdropEl.addEventListener("click", (e) => {
            if (pressedBackdrop && e.target === backdropEl) {
                e.preventDefault();
                close();
            }
            pressedBackdrop = false;
        });

        document.body.appendChild(backdropEl);
        renderModalContents();
        return backdropEl;
    }

    function syncControls(settings) {
        const currentLang = resolveLanguage(settings.language);
        if (backdropEl && lastRenderedLang !== currentLang) {
            renderModalContents();
            syncTopbarLabels();
            return;
        }

        for (const ctrl of controls.values()) {
            ctrl.sync(settings);
        }

        for (const [code, btn] of langButtons) {
            const active = code === currentLang;
            btn.classList.toggle("is-active", active);
            btn.setAttribute("aria-pressed", active ? "true" : "false");
        }

        const activePreset = detectActivePreset(settings);
        for (const [id, card] of presetCards) {
            const active = id === activePreset;
            card.classList.toggle("is-active", active);
            card.setAttribute("aria-pressed", active ? "true" : "false");
            if (id === "overdrive" && settings.overdriveMode && card.classList.contains("is-confirming")) {
                card.classList.remove("is-confirming");
                const badge = card.querySelector(".sd-preset-badge");
                if (badge) badge.textContent = tr("preset.active");
            }
        }
        if (activePresetBadgeEl) {
            activePresetBadgeEl.textContent = activePreset
                ? `${tr("preset.active")}: ${tr(`preset.${activePreset}.name`)}`
                : tr("preset.custom");
        }

        syncTopbarLabels();
        updateStatus(getStatus());
    }

    function syncTopbarLabels() {
        const cmpBtn = document.getElementById("sd-compare-btn");
        if (cmpBtn) {
            cmpBtn.title = tr("action.compareTip");
            cmpBtn.setAttribute("aria-label", tr("action.compare"));
        }
        const setBtn = document.getElementById("sd-topbar-settings-btn");
        if (setBtn) {
            setBtn.title = tr("action.settingsTip");
            setBtn.setAttribute("aria-label", tr("action.settingsTitle"));
        }
    }

    function updateStatus(status) {
        if (statusTextEl) statusTextEl.textContent = formatStatusText(status, lang());
        if (statusPillEl) {
            statusPillEl.classList.toggle("is-danger", Boolean(status?.overdriveMode));
        }
        if (gpuNameEl) {
            if (status?.bgMode !== "dynamic") {
                gpuNameEl.textContent = tr("gpu.unloaded");
            } else if (status?.gpuInfo?.label) {
                gpuNameEl.textContent = status.gpuInfo.label;
            } else {
                gpuNameEl.textContent = tr("gpu.detecting");
            }
        }
    }

    function open() {
        createModal();
        syncControls(store.get());
        updateStatus(getStatus());
        isOpen = true;
        backdropEl.hidden = false;
        backdropEl.setAttribute("aria-hidden", "false");
        backdropEl.style.removeProperty("display");
        backdropEl.classList.remove("sd-hidden");
    }

    function close() {
        if (!backdropEl) return;
        isOpen = false;
        backdropEl.classList.add("sd-hidden");
        backdropEl.hidden = true;
        backdropEl.setAttribute("aria-hidden", "true");
        backdropEl.style.setProperty("display", "none", "important");
    }

    function toggle() {
        if (isOpen) close();
        else open();
    }

    function clearHoldTimer() {
        if (holdTimer) {
            clearTimeout(holdTimer);
            holdTimer = null;
        }
    }

    function releaseHold() {
        clearHoldTimer();
        if (holdEngaged) {
            holdEngaged = false;
            setCompare(false);
        }
    }

    function ensureTopbarButtons() {
        const host = findTopbarHost();
        if (!host) return false;

        let pill = document.getElementById("sd-topbar-pill");
        if (!pill) {
            pill = document.createElement("div");
            pill.id = "sd-topbar-pill";
            pill.className = "sd-topbar-pill";
            host.insertBefore(pill, host.firstChild);
        } else if (pill.parentElement !== host) {
            host.insertBefore(pill, host.firstChild);
        }

        if (!pill.querySelector("#sd-compare-btn")) {
            const cmpBtn = document.createElement("button");
            cmpBtn.id = "sd-compare-btn";
            cmpBtn.type = "button";
            cmpBtn.className = "sd-topbar-btn";
            cmpBtn.setAttribute("aria-label", tr("action.compare"));
            cmpBtn.setAttribute("aria-pressed", compareActive ? "true" : "false");
            cmpBtn.title = tr("action.compareTip");
            cmpBtn.innerHTML = ICON_COMPARE;

            let pointerDownAt = 0;
            cmpBtn.addEventListener("pointerdown", (e) => {
                if (e.button !== 0) return;
                e.stopPropagation();
                pointerDownAt = performance.now();
                holdEngaged = false;
                clearHoldTimer();
                if (!compareActive) {
                    holdTimer = setTimeout(() => {
                        holdEngaged = true;
                        setCompare(true);
                    }, HOLD_DELAY_MS);
                }
            });
            cmpBtn.addEventListener("pointerup", (e) => {
                e.stopPropagation();
                clearHoldTimer();
                if (holdEngaged) {
                    holdEngaged = false;
                    setCompare(false);
                    return;
                }
                if (pointerDownAt > 0) {
                    setCompare(!compareActive);
                }
                pointerDownAt = 0;
            });
            cmpBtn.addEventListener("pointercancel", () => {
                pointerDownAt = 0;
                releaseHold();
            });
            cmpBtn.addEventListener("pointerleave", () => {
                if (holdEngaged) releaseHold();
                else clearHoldTimer();
            });
            cmpBtn.addEventListener("click", (e) => {
                e.preventDefault();
                e.stopPropagation();
                if (e.detail === 0) {
                    setCompare(!compareActive);
                }
            });

            pill.appendChild(cmpBtn);
        }

        if (!pill.querySelector("#sd-topbar-settings-btn")) {
            const btn = document.createElement("button");
            btn.id = "sd-topbar-settings-btn";
            btn.type = "button";
            btn.className = "sd-topbar-btn";
            btn.setAttribute("aria-label", tr("action.settingsTitle"));
            btn.title = tr("action.settingsTip");
            btn.innerHTML = ICON_SLIDERS;
            btn.addEventListener("click", (e) => {
                e.stopPropagation();
                toggle();
            });
            pill.appendChild(btn);
        }

        syncWinControlsGlass({ force: true });
        updateCompareUI();
        return true;
    }

    function scheduleTopbarMount() {
        if (mountTimer) clearTimeout(mountTimer);
        if (ensureTopbarButtons()) {
            mountRetries = 0;
            return;
        }
        if (mountRetries++ < 30) {
            mountTimer = setTimeout(scheduleTopbarMount, 350);
        }
    }

    function ensureMounted() {
        syncWinControlsGlass({ force: false });
        const pill = document.getElementById("sd-topbar-pill");
        if (
            pill?.isConnected &&
            pill.querySelector("#sd-compare-btn") &&
            pill.querySelector("#sd-topbar-settings-btn")
        ) {
            return true;
        }
        mountRetries = 0;
        scheduleTopbarMount();
        return false;
    }

    function registerSpicetifyMenu() {
        try {
            const Menu = globalThis.Spicetify?.Menu;
            if (typeof Menu?.Item === "function") {
                const item = new Menu.Item("ChromaGlass Settings", false, open);
                item.register();
            }
        } catch {
            /* ignore */
        }
    }

    function onKeyDown(e) {
        const tag = e.target?.tagName?.toLowerCase();
        const isTyping = tag === "input" || tag === "textarea" || e.target?.isContentEditable;

        if (e.key === "Escape") {
            if (isOpen) {
                e.preventDefault();
                close();
                return;
            }
            if (compareActive) {
                e.preventDefault();
                setCompare(false);
                return;
            }
        }
        if (e.ctrlKey && e.shiftKey && (e.key === "D" || e.key === "d" || e.code === "KeyD")) {
            e.preventDefault();
            toggle();
            return;
        }
        if (!isTyping && e.altKey && !e.ctrlKey && !e.metaKey && (e.key === "B" || e.key === "b" || e.code === "KeyB")) {
            e.preventDefault();
            setCompare(!compareActive);
        }
    }

    function onWindowBlur() {
        releaseHold();
    }

    function init() {
        registerSpicetifyMenu();
        syncWinControlsGlass({ force: true });
        scheduleTopbarMount();
        window.addEventListener("keydown", onKeyDown);
        window.addEventListener("blur", onWindowBlur);
        window.addEventListener("resize", onWindowResize, { passive: true });
        document.addEventListener("fullscreenchange", onFullscreenChange);

        try {
            globalThis.Spicetify?.Platform?.History?.listen?.(() => {
                mountRetries = 0;
                scheduleTopbarMount();
            });
        } catch {
            /* ignore */
        }
    }

    return {
        init,
        ensureMounted,
        open,
        close,
        toggle,
        syncControls,
        updateStatus,
        setCompareState: (active) => {
            compareActive = Boolean(active);
            updateCompareUI();
        },
        dispose: () => {
            clearHoldTimer();
            if (flashTimer) clearTimeout(flashTimer);
            if (mountTimer) clearTimeout(mountTimer);
            if (winResizeTimer) clearTimeout(winResizeTimer);
            window.removeEventListener("keydown", onKeyDown);
            window.removeEventListener("blur", onWindowBlur);
            window.removeEventListener("resize", onWindowResize);
            document.removeEventListener("fullscreenchange", onFullscreenChange);
            document.getElementById("sd-topbar-pill")?.remove();
            document.getElementById("sd-win-controls-glass")?.remove();
            backdropEl?.remove();
        }
    };
}
