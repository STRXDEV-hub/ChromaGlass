import test from "node:test";
import assert from "node:assert/strict";
import {
    adjustAccentForDarkBg,
    buildColorMatrixSvg,
    buildThemePalette,
    extractAlbumPaletteFromCanvas,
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
});
