import test from "node:test";
import assert from "node:assert/strict";
import {
    adjustAccentForDarkBg,
    buildArtworkDuotoneTable,
    buildColorMatrixSvg,
    buildThemePalette,
    extractAlbumPaletteFromCanvas,
    extractArtworkColorRamp,
    extractDominantColorFromCanvas,
    getLuminance,
    hexToRgb,
    hslToRgb,
    isRedDominantHex,
    isValidHex,
    pickFromPalette,
    rgbToHex,
    rgbToHsl
} from "../src/color.js";

test("hex/rgb/hsl roundtrip and validation", () => {
    assert.equal(isValidHex("#1db954"), true);
    assert.equal(isValidHex("#FFF"), false);
    assert.deepEqual(hexToRgb("#1db954"), [29, 185, 84]);
    assert.equal(rgbToHex([29, 185, 84]), "#1db954");

    const hsl = rgbToHsl([66, 135, 245]);
    const rgb = hslToRgb(hsl).map((n) => Math.round(n));
    assert.ok(Math.abs(rgb[0] - 66) <= 1);
    assert.ok(Math.abs(rgb[1] - 135) <= 1);
    assert.ok(Math.abs(rgb[2] - 245) <= 1);
});

test("adjustAccentForDarkBg lifts dark colors for readable contrast", () => {
    const dark = adjustAccentForDarkBg("#0a1220");
    assert.ok(isValidHex(dark.hex));
    assert.ok(dark.luma >= 0.35, `expected lifted luma, got ${dark.luma}`);
    assert.equal(dark.deepRgb.length, 3);
    assert.equal(dark.washRgb.length, 3);
    assert.equal(dark.glowRgb.length, 3);
});

test("isRedDominantHex detects strong reds without flagging warm oranges/pinks falsely", () => {
    assert.equal(isRedDominantHex("#e01b1b"), true);
    assert.equal(isRedDominantHex("#1db954"), false);
    assert.equal(isRedDominantHex("#3a6ff8"), false);
});

test("pickFromPalette obeys key priority and case-insensitivity", () => {
    assert.equal(pickFromPalette({ dark_vibrant: "#112233", vibrant: "#44aa88" }), "#44aa88");
    assert.equal(pickFromPalette({ DESATURATED: "#778899", invalid: "nope" }), "#778899");
    assert.equal(pickFromPalette({}), null);
});

test("buildColorMatrixSvg encodes normalized RGB feColorMatrix URI", () => {
    const uri = buildColorMatrixSvg("#1db954");
    assert.ok(uri.startsWith('url("data:image/svg+xml;charset=utf-8,'));
    assert.ok(uri.includes("#sd"));
    const decoded = decodeURIComponent(uri);
    assert.ok(decoded.includes("feColorMatrix"));
});

test("extractDominantColorFromCanvas favors saturated mid-luminance pixels", () => {
    // 100 pixels: 80 dark gray + 20 vivid cyan (#00c8ff)
    const pixels = new Uint8ClampedArray(100 * 4);
    for (let i = 0; i < 80; i++) {
        pixels[i * 4] = 20;
        pixels[i * 4 + 1] = 20;
        pixels[i * 4 + 2] = 20;
        pixels[i * 4 + 3] = 255;
    }
    for (let i = 80; i < 100; i++) {
        pixels[i * 4] = 0;
        pixels[i * 4 + 1] = 200;
        pixels[i * 4 + 2] = 255;
        pixels[i * 4 + 3] = 255;
    }
    const hex = extractDominantColorFromCanvas({ data: pixels });
    assert.equal(hex, "#00c8ff");
    assert.ok(getLuminance(hex) > 0.5);
});

test("extractAlbumPaletteFromCanvas finds multiple distinct hues and handles monochrome", () => {
    const pixels = new Uint8ClampedArray(100 * 4);
    for (let i = 0; i < 50; i++) {
        pixels[i * 4] = 255;
        pixels[i * 4 + 1] = 90;
        pixels[i * 4 + 2] = 60;
        pixels[i * 4 + 3] = 255;
    }
    for (let i = 50; i < 80; i++) {
        pixels[i * 4] = 40;
        pixels[i * 4 + 1] = 210;
        pixels[i * 4 + 2] = 190;
        pixels[i * 4 + 3] = 255;
    }
    for (let i = 80; i < 100; i++) {
        pixels[i * 4] = 150;
        pixels[i * 4 + 1] = 90;
        pixels[i * 4 + 2] = 255;
        pixels[i * 4 + 3] = 255;
    }
    const pal = extractAlbumPaletteFromCanvas({ data: pixels });
    assert.ok(isValidHex(pal.accent));
    assert.ok(isValidHex(pal.accent2));
    assert.ok(isValidHex(pal.accent3));

    const mono = new Uint8ClampedArray(20 * 4);
    for (let i = 0; i < 20; i++) {
        mono[i * 4] = 40;
        mono[i * 4 + 1] = 40;
        mono[i * 4 + 2] = 40;
        mono[i * 4 + 3] = 255;
    }
    const monoPal = extractAlbumPaletteFromCanvas({ data: mono });
    assert.ok(isValidHex(monoPal.accent));
    assert.equal(monoPal.accent2, null);
    assert.equal(monoPal.accent3, null);
});

test("buildThemePalette produces complete 3-tone WCAG-legible palette", () => {
    const pal = buildThemePalette("#0d1526");
    assert.ok(isValidHex(pal.accent));
    assert.ok(isValidHex(pal.accent2));
    assert.ok(isValidHex(pal.accent3));
    assert.ok(isValidHex(pal.glow));
    assert.ok(isValidHex(pal.wash));
    assert.ok(isValidHex(pal.deep));
    assert.ok(pal.luma >= 0.35);
    assert.equal(pal.accentRgb.length, 3);
    assert.equal(pal.accent2Rgb.length, 3);
    assert.equal(pal.accent3Rgb.length, 3);
});

test("extractAlbumPaletteFromCanvas favors dominant album hue over tiny neon specks and handles B&W stickers", () => {
    // 75% moderate blue (#35689c), 15% dark shadow, 10% tiny neon magenta speck (#ff00aa)
    const pixels = new Uint8ClampedArray(100 * 4);
    for (let i = 0; i < 75; i++) {
        pixels[i * 4] = 0x35;
        pixels[i * 4 + 1] = 0x68;
        pixels[i * 4 + 2] = 0x9c;
        pixels[i * 4 + 3] = 255;
    }
    for (let i = 75; i < 90; i++) {
        pixels[i * 4] = 18;
        pixels[i * 4 + 1] = 22;
        pixels[i * 4 + 2] = 30;
        pixels[i * 4 + 3] = 255;
    }
    for (let i = 90; i < 100; i++) {
        pixels[i * 4] = 0xff;
        pixels[i * 4 + 1] = 0x00;
        pixels[i * 4 + 2] = 0xaa;
        pixels[i * 4 + 3] = 255;
    }
    const bluePal = extractAlbumPaletteFromCanvas({ data: pixels });
    const [br, bg, bb] = hexToRgb(bluePal.accent);
    assert.ok(bb > br && bb > bg, `expected dominant blue hue (not magenta speck), got ${bluePal.accent}`);

    // 97% dark neutral gray + 3% bright red sticker -> neutral grayscale average, NOT red
    const bwPixels = new Uint8ClampedArray(100 * 4);
    for (let i = 0; i < 97; i++) {
        bwPixels[i * 4] = 44;
        bwPixels[i * 4 + 1] = 44;
        bwPixels[i * 4 + 2] = 44;
        bwPixels[i * 4 + 3] = 255;
    }
    for (let i = 97; i < 100; i++) {
        bwPixels[i * 4] = 255;
        bwPixels[i * 4 + 1] = 0;
        bwPixels[i * 4 + 2] = 0;
        bwPixels[i * 4 + 3] = 255;
    }
    const bwPal = extractAlbumPaletteFromCanvas({ data: bwPixels });
    const [r, g, b] = hexToRgb(bwPal.accent);
    assert.ok(r - g < 20 && r - b < 20, `expected neutral average, got ${bwPal.accent}`);
    assert.equal(bwPal.accent2, null);
    assert.equal(bwPal.accent3, null);
    assert.equal(bwPal.isMonochrome, true);
    assert.ok(bwPal.avgLuma >= 0 && bwPal.avgLuma <= 1);
});

function makeSolidRampImage(specs) {
    const N = 1000;
    const data = new Uint8ClampedArray(N * 4);
    let idx = 0;
    for (const [hex, pct] of specs) {
        const [r, g, b] = hexToRgb(hex);
        const count = Math.round(N * pct);
        for (let i = 0; i < count && idx < N; i++, idx++) {
            data[idx * 4] = r;
            data[idx * 4 + 1] = g;
            data[idx * 4 + 2] = b;
            data[idx * 4 + 3] = 255;
        }
    }
    return { data };
}

test("extractArtworkColorRamp extracts exact cover stops and ignores tiny stickers", () => {
    // 1. Red + Black + 2% white Parental Advisory sticker -> NO white/pink highlight
    const redBlack = extractArtworkColorRamp(
        makeSolidRampImage([
            ["#060506", 0.68],
            ["#dc141c", 0.3],
            ["#ffffff", 0.02]
        ])
    );
    assert.equal(redBlack.mode, "palette");
    assert.equal(redBlack.stops.length, 2);
    assert.equal(rgbToHex(redBlack.stops[0]), "#060506");
    assert.equal(rgbToHex(redBlack.stops[1]), "#dc141c");

    // 2. Green + White -> deep green shadow + exact cover green + pure white highlight
    const greenWhite = extractArtworkColorRamp(
        makeSolidRampImage([
            ["#16a34a", 0.55],
            ["#f5faf6", 0.45]
        ])
    );
    assert.equal(greenWhite.mode, "palette");
    assert.equal(greenWhite.stops.length, 3);
    assert.ok(getLuminance(rgbToHex(greenWhite.stops[0])) < 0.25);
    assert.equal(rgbToHex(greenWhite.stops[1]), "#16a34a");
    assert.equal(rgbToHex(greenWhite.stops[2]), "#f5faf6");

    // 3. Brat Lime + Black -> dark green-black + exact #8ace00 lime green
    const brat = extractArtworkColorRamp(
        makeSolidRampImage([
            ["#8ace00", 0.88],
            ["#141a04", 0.12]
        ])
    );
    assert.equal(brat.mode, "palette");
    assert.equal(brat.stops.length, 2);
    assert.equal(rgbToHex(brat.stops[0]), "#141a04");
    assert.equal(rgbToHex(brat.stops[1]), "#8ace00");

    // 4. Pure B&W + 2% red sticker -> mono grayscale stops
    const bw = extractArtworkColorRamp(
        makeSolidRampImage([
            ["#0c0c0c", 0.5],
            ["#7e7e7e", 0.25],
            ["#f0f0f0", 0.23],
            ["#ff0000", 0.02]
        ])
    );
    assert.equal(bw.mode, "mono");
    assert.equal(bw.stops.length, 3);
    for (const [r, g, b] of bw.stops) {
        assert.ok(Math.abs(r - g) < 1 && Math.abs(g - b) < 1);
    }

    // 5. Multi-color Blue + Gold + Navy -> preserves all 3 distinct hues in luminance order
    const blueGold = extractArtworkColorRamp(
        makeSolidRampImage([
            ["#08122b", 0.35],
            ["#1d4ed8", 0.35],
            ["#f5c518", 0.3]
        ])
    );
    assert.equal(blueGold.mode, "palette");
    assert.equal(blueGold.stops.length, 3);
    assert.equal(rgbToHex(blueGold.stops[0]), "#08122b");
    assert.equal(rgbToHex(blueGold.stops[1]), "#1d4ed8");
    assert.equal(rgbToHex(blueGold.stops[2]), "#f5c518");
});

test("buildArtworkDuotoneTable returns 9-stop real-palette and non-pastel fallback SVG LUTs", () => {
    const redBlackImg = makeSolidRampImage([
        ["#060506", 0.68],
        ["#dc141c", 0.3],
        ["#ffffff", 0.02]
    ]);
    const redPal = extractAlbumPaletteFromCanvas(redBlackImg);
    assert.ok(redPal.artworkRamp);
    const fromRamp = buildArtworkDuotoneTable(redPal.accent, redPal);
    assert.equal(fromRamp.mode, "palette");
    assert.deepEqual(fromRamp.stopsHex, ["#060506", "#dc141c"]);
    assert.equal(fromRamp.shadowHex, "#060506");
    assert.equal(fromRamp.highlightHex, "#dc141c");

    const mono = buildArtworkDuotoneTable("#555555", { isMonochrome: true, avgLuma: 0.35 });
    assert.equal(mono.mode, "mono");
    assert.equal(mono.shadowHex, "#08080a");
    assert.equal(mono.highlightHex, "#f5f5f7");

    const monoFromLowSat = buildArtworkDuotoneTable("#808080", null);
    assert.equal(monoFromLowSat.mode, "mono");

    // Fallback dark red must stay vivid red — never bleached pastel pink!
    const darkRed = buildArtworkDuotoneTable("#e01b24", { isMonochrome: false, avgLuma: 0.22 });
    assert.equal(darkRed.mode, "dark-duotone");
    assert.ok(getLuminance(darkRed.shadowHex) < 0.12);
    assert.ok(getLuminance(darkRed.highlightHex) < 0.55, `expected vivid non-pastel red, got ${darkRed.highlightHex}`);
    const [hr, hg, hb] = hexToRgb(darkRed.highlightHex);
    assert.ok(hr > hg * 3 && hr > hb * 3, `expected pure red peak, got ${darkRed.highlightHex}`);

    const lightGreen = buildArtworkDuotoneTable("#1db954", { isMonochrome: false, avgLuma: 0.68 });
    assert.equal(lightGreen.mode, "light-duotone");
    assert.ok(getLuminance(lightGreen.highlightHex) > 0.88);
    const [lr, lg, lb] = hexToRgb(lightGreen.midtoneHex);
    assert.ok(lg > lr && lg > lb, `expected green midtone, got ${lightGreen.midtoneHex}`);

    // Vivid color -> white anti-pastel curve keeps mid-high LUT values vivid green, not washed pastel
    const wlrStops = {
        mode: "palette",
        stops: [
            [6, 6, 6],
            [217, 20, 27],
            [242, 242, 242]
        ]
    };
    const wlrLut = buildArtworkDuotoneTable("#d9141b", { artworkRamp: wlrStops });
    const gVals = wlrLut.gTable.split(" ").map(Number);
    const rVals = wlrLut.rTable.split(" ").map(Number);
    assert.ok(rVals[5] > 0.7 && gVals[5] < 0.25, `expected pure red at index 5 (t=0.625), got r=${rVals[5]} g=${gVals[5]}`);

    for (const t of [fromRamp, mono, darkRed, lightGreen, wlrLut]) {
        for (const table of [t.rTable, t.gTable, t.bTable]) {
            const vals = table.split(" ").map(Number);
            assert.equal(vals.length, 9);
            for (const v of vals) {
                assert.ok(Number.isFinite(v) && v >= 0 && v <= 1);
            }
        }
    }
});
