/**
 * Pure color utilities, dark-mode 3-tone album palette tuning, SVG colormatrix
 * builder, zero-dependency canvas palette extractor, and batched CSS var writer.
 */

export const HEX_RE = /^#[0-9a-f]{6}$/i;
export const EXTRACTOR_KEYS = Object.freeze([
    "VIBRANT",
    "VIBRANT_NON_ALARMING",
    "PROMINENT",
    "LIGHT_VIBRANT",
    "DESATURATED",
    "DARK_VIBRANT"
]);

export const DEFAULT_ACCENT = "#1db954";

export function isValidHex(hex) {
    return typeof hex === "string" && HEX_RE.test(hex.trim());
}

export function hexToRgb(hex) {
    if (!isValidHex(hex)) return [29, 185, 84];
    const clean = hex.trim();
    return [
        parseInt(clean.slice(1, 3), 16),
        parseInt(clean.slice(3, 5), 16),
        parseInt(clean.slice(5, 7), 16)
    ];
}

function clampByte(v) {
    return Math.min(255, Math.max(0, Math.round(Number(v) || 0)));
}

function wrapHue(h) {
    let out = h % 1;
    if (out < 0) out += 1;
    return out;
}

function circularHueDistance(h1, h2) {
    const d = Math.abs(wrapHue(h1) - wrapHue(h2));
    return Math.min(d, 1 - d);
}

export function rgbToHex([r, g, b]) {
    const rgb = (clampByte(r) << 16) | (clampByte(g) << 8) | clampByte(b);
    return "#" + (0x1000000 + rgb).toString(16).slice(1);
}

export function rgbToHsl([r, g, b]) {
    const rn = r / 255;
    const gn = g / 255;
    const bn = b / 255;
    const max = Math.max(rn, gn, bn);
    const min = Math.min(rn, gn, bn);
    const l = (max + min) / 2;
    let h = 0;
    let s = 0;

    if (max !== min) {
        const d = max - min;
        s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
        if (max === rn) h = (gn - bn) / d + (gn < bn ? 6 : 0);
        else if (max === gn) h = (bn - rn) / d + 2;
        else h = (rn - gn) / d + 4;
        h /= 6;
    }

    return [h, s, l];
}

export function hslToRgb([h, s, l]) {
    const hn = wrapHue(h);
    if (s === 0) {
        const v = l * 255;
        return [v, v, v];
    }
    const hue2rgb = (p, q, t) => {
        let tn = t;
        if (tn < 0) tn += 1;
        if (tn > 1) tn -= 1;
        if (tn < 1 / 6) return p + (q - p) * 6 * tn;
        if (tn < 1 / 2) return q;
        if (tn < 2 / 3) return p + (q - p) * (2 / 3 - tn) * 6;
        return p;
    };
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
    const p = 2 * l - q;
    return [
        hue2rgb(p, q, hn + 1 / 3) * 255,
        hue2rgb(p, q, hn) * 255,
        hue2rgb(p, q, hn - 1 / 3) * 255
    ];
}

export function getLuminance(hex) {
    const [r, g, b] = hexToRgb(hex);
    return Math.min(1, Math.max(0, (r * 0.299 + g * 0.587 + b * 0.114) / 255));
}

export function isRedDominantHex(hex) {
    if (!isValidHex(hex)) return false;
    const [r, g, b] = hexToRgb(hex);
    return r >= 150 && r - g >= 65 && r - b >= 65 && r > g * 1.65 && r > b * 1.65;
}

/**
 * Ensures the extracted accent color stays legible and rich on dark #07070a surfaces
 * and derives companion wash/deep tones for Color Wash mode.
 */
export function adjustAccentForDarkBg(inputHex) {
    const raw = isValidHex(inputHex) ? inputHex.trim().toLowerCase() : DEFAULT_ACCENT;
    const [h, s, l] = rgbToHsl(hexToRgb(raw));

    // Keep accent bright enough for buttons/icons against dark surfaces without bleaching.
    const accentS = s < 0.08 ? s : Math.min(0.88, Math.max(0.32, s));
    const accentL = Math.min(0.72, Math.max(0.52, l));
    const accentHex = rgbToHex(hslToRgb([h, accentS, accentL]));
    const accentRgb = hexToRgb(accentHex);

    const activeHex = rgbToHex(hslToRgb([h, Math.min(0.92, accentS * 1.05), Math.min(0.8, accentL + 0.07)]));
    const deepRgb = hslToRgb([h, Math.min(0.65, s * 0.85), 0.11]).map(clampByte);
    const washRgb = hslToRgb([h, Math.min(0.78, s * 0.95), 0.28]).map(clampByte);
    const glowRgb = hslToRgb([h, Math.min(0.85, accentS), Math.min(0.62, accentL)]).map(clampByte);

    return {
        hex: accentHex,
        rgb: accentRgb,
        activeHex,
        activeRgb: hexToRgb(activeHex),
        deepRgb,
        washRgb,
        glowRgb,
        luma: getLuminance(accentHex)
    };
}

/**
 * Builds a complete 3-tone Liquid Glass album palette (accent, accent2, accent3,
 * glow, wash, deep) derived from the primary cover hue plus optional secondary
 * and tertiary hues from the artwork.
 */
export function buildThemePalette(primaryHex, secondaryHex = null, tertiaryHex = null) {
    const base = adjustAccentForDarkBg(primaryHex);
    const [h1, s1, l1] = rgbToHsl(base.rgb);

    // Secondary bright highlight tone
    let accent2Hex = null;
    if (isValidHex(secondaryHex)) {
        const [h2, s2, l2] = rgbToHsl(hexToRgb(secondaryHex));
        if (circularHueDistance(h1, h2) >= 0.065) {
            const sat2 = s2 < 0.08 ? Math.max(0.18, s1 * 0.5) : Math.min(0.92, Math.max(0.42, s2));
            const lum2 = Math.min(0.78, Math.max(0.58, l2 + 0.04));
            accent2Hex = rgbToHex(hslToRgb([h2, sat2, lum2]));
        }
    }
    if (!accent2Hex) {
        accent2Hex = rgbToHex(
            hslToRgb([wrapHue(h1 + 28 / 360), Math.min(0.92, Math.max(0.45, s1 * 1.04)), Math.min(0.78, Math.max(0.62, l1 + 0.09))])
        );
    }

    // Tertiary vivid companion tone
    let accent3Hex = null;
    const [h2Final] = rgbToHsl(hexToRgb(accent2Hex));
    if (isValidHex(tertiaryHex)) {
        const [h3, s3, l3] = rgbToHsl(hexToRgb(tertiaryHex));
        if (circularHueDistance(h1, h3) >= 0.075 && circularHueDistance(h2Final, h3) >= 0.075) {
            const sat3 = s3 < 0.08 ? Math.max(0.28, s1 * 0.65) : Math.min(0.94, Math.max(0.48, s3));
            const lum3 = Math.min(0.72, Math.max(0.52, l3));
            accent3Hex = rgbToHex(hslToRgb([h3, sat3, lum3]));
        }
    }
    if (!accent3Hex) {
        accent3Hex = rgbToHex(
            hslToRgb([wrapHue(h1 - 34 / 360), Math.min(0.94, Math.max(0.52, s1 * 1.08)), Math.min(0.7, Math.max(0.54, l1 - 0.02))])
        );
    }

    const accent2Rgb = hexToRgb(accent2Hex);
    const accent3Rgb = hexToRgb(accent3Hex);

    return {
        accent: base.hex,
        accentRgb: base.rgb,
        accentActive: base.activeHex,
        accentActiveRgb: base.activeRgb,
        accent2: accent2Hex,
        accent2Rgb,
        accent3: accent3Hex,
        accent3Rgb,
        glow: rgbToHex(base.glowRgb),
        glowRgb: base.glowRgb,
        wash: rgbToHex(base.washRgb),
        washRgb: base.washRgb,
        deep: rgbToHex(base.deepRgb),
        deepRgb: base.deepRgb,
        luma: base.luma
    };
}

export function pickFromPalette(palette) {
    if (!palette || typeof palette !== "object") return null;
    const upper = {};
    for (const key of Object.keys(palette)) {
        upper[key.toUpperCase()] = palette[key];
    }
    for (const key of EXTRACTOR_KEYS) {
        const val = upper[key];
        if (typeof val === "string" && isValidHex(val.trim())) {
            return val.trim().toLowerCase();
        }
    }
    return null;
}

/**
 * Generates an SVG feColorMatrix data URI that remaps Spotify's hardcoded green
 * animated equalizer/heart icons to the active track accent color.
 */
export function buildColorMatrixSvg(hex) {
    const [r, g, b] = hexToRgb(hex);
    const rn = (r / 255).toFixed(3);
    const gn = (g / 255).toFixed(3);
    const bn = (b / 255).toFixed(3);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg"><filter id="sd"><feColorMatrix type="matrix" values="0 0 0 0 ${rn} 0 0 0 0 ${gn} 0 0 0 0 ${bn} 0 0 0 1 0"/></filter></svg>`;
    return `url("data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}#sd")`;
}

function circularBucketDist(a, b, count) {
    const d = Math.abs(a - b);
    return Math.min(d, count - d);
}

/**
 * Single-pass 36-hue-bucket palette extractor operating on raw ImageData pixels.
 * Returns up to 3 distinct vivid hues ({ accent, accent2, accent3 }).
 */
export function extractAlbumPaletteFromCanvas(imageData) {
    const data = imageData?.data;
    if (!data || data.length < 4) return null;

    const bucketCount = 36;
    const weights = new Float64Array(bucketCount);
    const sumR = new Float64Array(bucketCount);
    const sumG = new Float64Array(bucketCount);
    const sumB = new Float64Array(bucketCount);

    let fallbackR = 0;
    let fallbackG = 0;
    let fallbackB = 0;
    let fallbackCount = 0;
    let coloredCount = 0;

    const totalPixels = Math.floor(data.length / 4);
    const stride = totalPixels > 1600 ? Math.max(1, Math.floor(totalPixels / 1024)) : 1;

    for (let p = 0; p < totalPixels; p += stride) {
        const i = p * 4;
        const a = data[i + 3];
        if (a < 180) continue;
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];

        fallbackR += r;
        fallbackG += g;
        fallbackB += b;
        fallbackCount++;

        const [h, s, l] = rgbToHsl([r, g, b]);
        if (l < 0.07 || l > 0.93 || s < 0.1) continue;
        coloredCount++;

        const midBias = Math.max(0.35, 1 - Math.abs(l - 0.48) * 1.1);
        const weight = (0.25 + 0.75 * s) * midBias;
        const bucket = Math.min(bucketCount - 1, Math.floor(h * bucketCount));

        weights[bucket] += weight;
        sumR[bucket] += r * weight;
        sumG[bucket] += g * weight;
        sumB[bucket] += b * weight;
    }

    if (fallbackCount > 0 && coloredCount < fallbackCount * 0.05) {
        return {
            accent: rgbToHex([fallbackR / fallbackCount, fallbackG / fallbackCount, fallbackB / fallbackCount]),
            accent2: null,
            accent3: null
        };
    }

    const bucketToHex = (idx) =>
        rgbToHex([sumR[idx] / weights[idx], sumG[idx] / weights[idx], sumB[idx] / weights[idx]]);

    let b1 = -1;
    let w1 = 0;
    for (let i = 0; i < bucketCount; i++) {
        if (weights[i] > w1) {
            w1 = weights[i];
            b1 = i;
        }
    }

    if (b1 < 0 || w1 <= 0) {
        if (fallbackCount > 0) {
            return {
                accent: rgbToHex([fallbackR / fallbackCount, fallbackG / fallbackCount, fallbackB / fallbackCount]),
                accent2: null,
                accent3: null
            };
        }
        return null;
    }

    let b2 = -1;
    let w2 = 0;
    for (let i = 0; i < bucketCount; i++) {
        if (circularBucketDist(i, b1, bucketCount) < 4) continue;
        if (weights[i] >= w1 * 0.15 && weights[i] > w2) {
            w2 = weights[i];
            b2 = i;
        }
    }

    let b3 = -1;
    let w3 = 0;
    for (let i = 0; i < bucketCount; i++) {
        if (circularBucketDist(i, b1, bucketCount) < 4) continue;
        if (b2 >= 0 && circularBucketDist(i, b2, bucketCount) < 4) continue;
        if (weights[i] >= w1 * 0.1 && weights[i] > w3) {
            w3 = weights[i];
            b3 = i;
        }
    }

    return {
        accent: bucketToHex(b1),
        accent2: b2 >= 0 ? bucketToHex(b2) : null,
        accent3: b3 >= 0 ? bucketToHex(b3) : null
    };
}

/**
 * Zero-dependency fallback dominant color extractor operating on raw ImageData pixels.
 * Extracts dominant palette by bucketing quantized hues weighted by saturation & mid-luminance.
 */
export function extractDominantColorFromCanvas(imageData) {
    return extractAlbumPaletteFromCanvas(imageData)?.accent ?? null;
}

/**
 * Coalesces multiple CSS custom property updates into one animation frame
 * and skips unchanged inline values to avoid unnecessary style recalculations.
 */
export function createThemeVarWriter(root = globalThis.document?.documentElement) {
    let pending = null;
    let queued = false;

    const flush = () => {
        queued = false;
        const batch = pending;
        pending = null;
        if (!batch || batch.size === 0 || !root?.style) return;
        const style = root.style;
        for (const [name, value] of batch) {
            if (style.getPropertyValue(name) === value) continue;
            style.setProperty(name, value);
        }
    };

    return {
        set(name, value) {
            if (!pending) pending = new Map();
            pending.set(name, String(value));
            if (queued) return;
            queued = true;
            const schedule =
                typeof globalThis.requestAnimationFrame === "function"
                    ? globalThis.requestAnimationFrame.bind(globalThis)
                    : (cb) => setTimeout(cb, 16);
            schedule(flush);
        },
        setMany(entries) {
            if (!entries) return;
            for (const [name, value] of Object.entries(entries)) {
                this.set(name, value);
            }
        },
        flushNow: flush
    };
}
