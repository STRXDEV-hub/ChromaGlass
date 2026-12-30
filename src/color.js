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
    let sumLuma = 0;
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
        sumLuma += (0.299 * r + 0.587 * g + 0.114 * b) / 255;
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

    const avgLuma = fallbackCount > 0 ? +(sumLuma / fallbackCount).toFixed(3) : 0.35;
    const isMonochrome = fallbackCount > 0 && coloredCount < fallbackCount * 0.08;

    const artworkRamp = extractArtworkColorRamp(imageData);

    if (fallbackCount > 0 && coloredCount < fallbackCount * 0.05) {
        return {
            accent: rgbToHex([fallbackR / fallbackCount, fallbackG / fallbackCount, fallbackB / fallbackCount]),
            accent2: null,
            accent3: null,
            isMonochrome: true,
            avgLuma,
            artworkRamp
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
                accent3: null,
                isMonochrome: true,
                avgLuma,
                artworkRamp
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
        accent3: b3 >= 0 ? bucketToHex(b3) : null,
        isMonochrome,
        avgLuma,
        artworkRamp
    };
}

function rgbLuma([r, g, b]) {
    return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
}

function perceptualDistSq(a, b) {
    const dr = a[0] - b[0];
    const dg = a[1] - b[1];
    const db = a[2] - b[2];
    return dr * dr * 0.3 + dg * dg * 0.59 + db * db * 0.11 + (dr * dr + dg * dg + db * db) * 0.25;
}

function smoothstep(x) {
    const t = Math.min(1, Math.max(0, x));
    return t * t * (3 - 2 * t);
}

/**
 * Extracts the exact dominant color ramp directly from the cover image pixels
 * using an 8×8×8 3D RGB histogram + weighted farthest-point K-means (K<=7).
 * Filters out tiny noise/stickers (e.g. 1–2% white Parental Advisory logos)
 * so dark/red covers keep their exact vivid shades without pastel washout.
 */
export function extractArtworkColorRamp(imageData) {
    const data = imageData?.data;
    if (!data || data.length < 4) return null;

    const cells = new Map();
    let total = 0;
    let colored = 0;
    const totalPixels = Math.floor(data.length / 4);
    const stride = totalPixels > 2048 ? Math.max(1, Math.floor(totalPixels / 1600)) : 1;

    for (let p = 0; p < totalPixels; p += stride) {
        const o = p * 4;
        if (data[o + 3] < 180) continue;
        const r = data[o];
        const g = data[o + 1];
        const b = data[o + 2];

        const [, s, l] = rgbToHsl([r, g, b]);
        if (s >= 0.14 && l >= 0.08 && l <= 0.92) colored++;

        const key = ((r >> 5) << 6) | ((g >> 5) << 3) | (b >> 5);
        let cell = cells.get(key);
        if (!cell) {
            cell = { r: 0, g: 0, b: 0, n: 0 };
            cells.set(key, cell);
        }
        cell.r += r;
        cell.g += g;
        cell.b += b;
        cell.n++;
        total++;
    }

    if (total === 0 || cells.size === 0) return null;
    const isMono = colored < total * 0.08;

    const list = [];
    for (const c of cells.values()) {
        list.push({
            rgb: [c.r / c.n, c.g / c.n, c.b / c.n],
            n: c.n,
            w: c.n / total
        });
    }
    list.sort((a, b) => b.n - a.n);

    const K = Math.min(7, list.length);
    const centers = [list[0].rgb.slice()];
    for (let k = 1; k < K; k++) {
        let best = null;
        let bestScore = -1;
        for (const c of list) {
            if (c.w < 0.004) continue;
            let minD = Infinity;
            for (const ct of centers) {
                const d = perceptualDistSq(c.rgb, ct);
                if (d < minD) minD = d;
            }
            const [, sat] = rgbToHsl(c.rgb);
            const score = minD * Math.pow(c.w, 0.35) * (1 + (isMono ? 0 : sat * 0.9));
            if (score > bestScore) {
                bestScore = score;
                best = c.rgb;
            }
        }
        if (!best) break;
        centers.push(best.slice());
    }

    let clusters = [];
    for (let iter = 0; iter < 8; iter++) {
        const acc = centers.map(() => ({ r: 0, g: 0, b: 0, n: 0 }));
        for (const c of list) {
            let bi = 0;
            let bd = Infinity;
            for (let i = 0; i < centers.length; i++) {
                const d = perceptualDistSq(c.rgb, centers[i]);
                if (d < bd) {
                    bd = d;
                    bi = i;
                }
            }
            acc[bi].r += c.rgb[0] * c.n;
            acc[bi].g += c.rgb[1] * c.n;
            acc[bi].b += c.rgb[2] * c.n;
            acc[bi].n += c.n;
        }
        for (let i = 0; i < centers.length; i++) {
            if (acc[i].n > 0) {
                centers[i] = [acc[i].r / acc[i].n, acc[i].g / acc[i].n, acc[i].b / acc[i].n];
            }
        }
        clusters = acc.map((a, i) => ({
            rgb: centers[i],
            w: a.n / total,
            luma: rgbLuma(centers[i]),
            hsl: rgbToHsl(centers[i])
        }));
    }

    let kept = clusters.filter((c) => {
        if (c.w <= 0) return false;
        const isAchromatic = c.hsl[1] < 0.16;
        if (isMono) return c.w >= 0.04;
        if (isAchromatic && c.luma > 0.72) return c.w >= 0.07;
        if (isAchromatic) return c.w >= 0.05;
        return c.w >= 0.02;
    });
    if (kept.length === 0) {
        kept = clusters
            .filter((c) => c.w > 0)
            .sort((a, b) => b.w - a.w)
            .slice(0, 2);
    }
    kept.sort((a, b) => a.luma - b.luma);

    if (isMono) {
        const minL = Math.min(0.08, kept[0].luma);
        const maxL = Math.max(0.9, kept[kept.length - 1].luma);
        const midL = (minL + maxL) * 0.48;
        return {
            mode: "mono",
            stops: [
                [minL * 255, minL * 255, minL * 255],
                [midL * 255, midL * 255, midL * 255],
                [maxL * 255, maxL * 255, maxL * 255]
            ]
        };
    }

    const merged = [];
    for (const c of kept) {
        const prev = merged[merged.length - 1];
        if (prev && Math.abs(c.luma - prev.luma) < 0.065) {
            const scorePrev = prev.w * (1 + prev.hsl[1] * 1.4);
            const scoreCurr = c.w * (1 + c.hsl[1] * 1.4);
            if (scoreCurr > scorePrev) merged[merged.length - 1] = c;
        } else {
            merged.push(c);
        }
    }

    let stops = merged.slice(0, 5).map((c) => c.rgb.slice());
    if (stops.length === 1) {
        const [h, s, l] = rgbToHsl(stops[0]);
        if (l >= 0.35) {
            stops = [hslToRgb([h, Math.min(0.85, s * 0.9), Math.max(0.06, l * 0.2)]), stops[0]];
        } else {
            stops = [stops[0], hslToRgb([h, Math.min(0.95, Math.max(0.5, s)), 0.52])];
        }
    } else {
        if (rgbLuma(stops[0]) > 0.3) {
            const [h, s] = rgbToHsl(stops[0]);
            stops.unshift(hslToRgb([h, Math.min(0.88, Math.max(0.45, s)), 0.14]));
        }
        const lastIdx = stops.length - 1;
        if (rgbLuma(stops[lastIdx]) < 0.28) {
            const [h, s] = rgbToHsl(stops[lastIdx]);
            stops[lastIdx] = hslToRgb([h, s, 0.38]);
        }
    }

    return {
        mode: "palette",
        stops
    };
}

function sampleStopLut(stops, positions, steepFinalSegment) {
    const LUT_SIZE = 9;
    const lastIdx = stops.length - 1;
    const out = [];
    for (let i = 0; i < LUT_SIZE; i++) {
        const t = i / (LUT_SIZE - 1);
        if (t <= positions[0]) {
            out.push(stops[0]);
            continue;
        }
        if (t >= positions[lastIdx]) {
            out.push(stops[lastIdx]);
            continue;
        }
        let seg = 0;
        for (let s = 0; s < lastIdx; s++) {
            if (t >= positions[s] && t <= positions[s + 1]) {
                seg = s;
                break;
            }
        }
        const span = Math.max(1e-5, positions[seg + 1] - positions[seg]);
        let u = (t - positions[seg]) / span;
        if (steepFinalSegment && seg === lastIdx - 1) {
            u = smoothstep(smoothstep(u));
        }
        const a = stops[seg];
        const b = stops[seg + 1];
        out.push([
            a[0] + (b[0] - a[0]) * u,
            a[1] + (b[1] - a[1]) * u,
            a[2] + (b[2] - a[2]) * u
        ]);
    }
    return out;
}

/**
 * Builds a 9-stop SVG `<feComponentTransfer>` LUT mapping artwork luminance
 * directly onto the real extracted colors of the active album cover
 * (with anti-pastel shaping for vivid color→white transitions).
 * Falls back to a non-pastel hue ramp if `meta.artworkRamp` is unavailable.
 */
export function buildArtworkDuotoneTable(primaryHex, meta = null) {
    const ramp = meta?.artworkRamp;
    let mode;
    let stops;
    let positions;
    let steepFinalSegment = false;

    if (Array.isArray(ramp?.stops) && ramp.stops.length >= 2) {
        mode = ramp.mode === "mono" ? "mono" : "palette";
        stops = ramp.stops.map((c) => [c[0], c[1], c[2]]);
        const M = stops.length;

        if (M === 2) {
            positions = [0, 0.85];
        } else {
            const lumas = stops.map(rgbLuma);
            const minL = lumas[0];
            const range = Math.max(0.05, lumas[M - 1] - minL);
            positions = lumas.map((lv, i) => {
                if (i === 0) return 0;
                if (i === M - 1) return 0.94;
                const relLuma = (lv - minL) / range;
                const rankPos = i / (M - 1);
                return 0.55 * relLuma + 0.45 * rankPos;
            });
            for (let i = 1; i < M - 1; i++) {
                if (positions[i] <= positions[i - 1] + 0.02) {
                    positions[i] = positions[i - 1] + 0.02;
                }
            }
            if (positions[M - 2] >= 0.9) {
                positions[M - 2] = 0.88;
            }
        }

        if (mode === "palette" && M >= 2) {
            const topStop = stops[M - 1];
            const prevStop = stops[M - 2];
            const topHsl = rgbToHsl(topStop);
            const prevHsl = rgbToHsl(prevStop);
            if (topHsl[1] < 0.16 && rgbLuma(topStop) > 0.8 && prevHsl[1] >= 0.35) {
                positions[M - 2] = Math.min(0.88, Math.max(positions[M - 2], 0.58));
                positions[M - 1] = 0.94;
                steepFinalSegment = true;
            }
        }
    } else {
        const safeHex = isValidHex(primaryHex) ? primaryHex.trim().toLowerCase() : DEFAULT_ACCENT;
        const [h, s, l] = rgbToHsl(hexToRgb(safeHex));
        const effectiveLuma =
            typeof meta?.avgLuma === "number" && Number.isFinite(meta.avgLuma) ? meta.avgLuma : l;

        if (meta?.isMonochrome === true || s < 0.14) {
            mode = "mono";
            stops = [
                [8, 8, 10],
                [122, 122, 130],
                [245, 245, 247]
            ];
            positions = [0, 0.5, 1];
        } else if (effectiveLuma < 0.45) {
            mode = "dark-duotone";
            stops = [
                hslToRgb([h, Math.min(0.45, s * 0.55), 0.035]),
                hslToRgb([h, Math.min(0.92, Math.max(0.65, s)), 0.28]),
                hslToRgb([h, Math.min(0.95, Math.max(0.72, s)), Math.min(0.54, Math.max(0.42, l))])
            ];
            positions = [0, 0.48, 0.88];
        } else {
            mode = "light-duotone";
            stops = [
                hslToRgb([h, Math.min(0.85, Math.max(0.55, s * 0.9)), 0.14]),
                hslToRgb([h, Math.min(0.96, Math.max(0.68, s)), 0.48]),
                hslToRgb([h, Math.min(0.1, s * 0.15), 0.97])
            ];
            positions = [0, 0.58, 0.94];
            steepFinalSegment = true;
        }
    }

    const lut = sampleStopLut(stops, positions, steepFinalSegment);
    const norm = (v) => Math.min(1, Math.max(0, (Number(v) || 0) / 255)).toFixed(4);
    const makeTable = (idx) => lut.map((c) => norm(c[idx])).join(" ");
    const stopsHex = stops.map(rgbToHex);

    return {
        mode,
        stopsHex,
        shadowHex: stopsHex[0],
        midtoneHex: stopsHex[Math.floor(stopsHex.length / 2)],
        highlightHex: stopsHex[stopsHex.length - 1],
        rTable: makeTable(0),
        gTable: makeTable(1),
        bTable: makeTable(2)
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
