import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { SuspendController, createEcoResourceSlayer, isSpicyLyricsActive } from "../src/compat.js";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");

test("SuspendController tracks multiple independent reasons", () => {
    const events = [];
    const ctrl = new SuspendController((suspended, reasons) => {
        events.push({ suspended, reasons });
    });

    assert.equal(ctrl.isSuspended(), false);
    ctrl.set("hidden", true);
    ctrl.set("spicy-lyrics", true);
    assert.equal(ctrl.isSuspended(), true);
    assert.deepEqual(ctrl.getReasons().sort(), ["hidden", "spicy-lyrics"]);

    // Lifting one reason keeps it suspended until all are lifted
    ctrl.set("hidden", false);
    assert.equal(ctrl.isSuspended(), true);
    ctrl.set("spicy-lyrics", false);
    assert.equal(ctrl.isSuspended(), false);
    assert.equal(events.length, 4);
});

test("isSpicyLyricsActive detects full Spicy Lyrics page and ignores CardMode/TippyMode/sidebar", () => {
    const makeClassList = (names = []) => ({
        contains: (name) => names.includes(name)
    });
    const makeDoc = (map, multi = null) => ({
        body: { classList: makeClassList(map._bodyClasses || []) },
        querySelector: (sel) => map[sel] ?? null,
        querySelectorAll: (sel) => {
            if (multi && multi[sel]) return multi[sel];
            return map[sel] ? [map[sel]] : [];
        }
    });

    assert.equal(isSpicyLyricsActive(makeDoc({})), false);
    assert.equal(
        isSpicyLyricsActive(
            makeDoc({
                "#SpicyLyricsPage": {
                    hidden: false,
                    style: {},
                    classList: makeClassList([]),
                    getBoundingClientRect: () => ({ width: 800, height: 600 })
                }
            })
        ),
        true
    );
    // Right-sidebar NPV lyrics card (#SpicyLyricsPage.CardMode, even > 160x160!) MUST return false!
    assert.equal(
        isSpicyLyricsActive(
            makeDoc({
                "#SpicyLyricsPage": {
                    hidden: false,
                    style: {},
                    classList: makeClassList(["CardMode"]),
                    getBoundingClientRect: () => ({ width: 320, height: 280 })
                }
            })
        ),
        false
    );
    assert.equal(
        isSpicyLyricsActive(
            makeDoc({
                "#SpicyLyricsPage": {
                    hidden: false,
                    style: {},
                    classList: makeClassList(["TippyMode"]),
                    getBoundingClientRect: () => ({ width: 470, height: 540 })
                }
            })
        ),
        false
    );
    // Inside right sidebar ancestor MUST return false even without CardMode class
    assert.equal(
        isSpicyLyricsActive(
            makeDoc({
                "#SpicyLyricsPage": {
                    hidden: false,
                    style: {},
                    classList: makeClassList([]),
                    closest: () => ({}),
                    getBoundingClientRect: () => ({ width: 320, height: 400 })
                }
            })
        ),
        false
    );
    // If both sidebar CardMode AND a full page exist, full page MUST return true
    assert.equal(
        isSpicyLyricsActive(
            makeDoc(
                {},
                {
                    "#SpicyLyricsPage": [
                        { hidden: false, style: {}, classList: makeClassList(["CardMode"]), getBoundingClientRect: () => ({ width: 320, height: 280 }) },
                        { hidden: false, style: {}, classList: makeClassList(["Fullscreen"]), getBoundingClientRect: () => ({ width: 1280, height: 720 }) }
                    ]
                }
            )
        ),
        true
    );
    assert.equal(
        isSpicyLyricsActive(
            makeDoc({
                "#SpicyLyricsPage": {
                    hidden: false,
                    style: {},
                    getBoundingClientRect: () => ({ width: 0, height: 0 })
                }
            })
        ),
        false
    );
    assert.equal(isSpicyLyricsActive(makeDoc({ "#SpicyLyricsPage": { hidden: true, style: {} } })), false);
    assert.equal(isSpicyLyricsActive(makeDoc({ "#SpicyLyricsPage": { hidden: false, style: { display: "none" } } })), false);
    assert.equal(isSpicyLyricsActive(makeDoc({ ".SpicyLyrics_Fullscreen": {} })), true);
    assert.equal(isSpicyLyricsActive(makeDoc({ _bodyClasses: ["SpicyLyrics_Fullscreen"] })), true);
});

test("createEcoResourceSlayer pauses decorative videos, blocks play, lazy-loads images, and restores cleanly", async () => {
    let pauseCalls = 0;
    let origPlayCalls = 0;
    const fakeVideo = {
        tagName: "VIDEO",
        paused: false,
        preload: "auto",
        isConnected: true,
        matches: (sel) => sel.includes("aside video"),
        pause() {
            this.paused = true;
            pauseCalls++;
        },
        play() {
            return fakeProto.play.call(this);
        }
    };
    const fakeAudio = {
        tagName: "AUDIO",
        paused: false,
        matches: () => false,
        pause() {
            this.paused = true;
        }
    };
    const fakeImg = { loading: "eager", decoding: "sync" };
    const fakeProto = {
        play() {
            origPlayCalls++;
            this.paused = false;
            return Promise.resolve();
        }
    };
    const fakeDoc = {
        hidden: false,
        querySelectorAll: (sel) => {
            if (sel.includes("video")) return [fakeVideo];
            if (sel.includes("img")) return [fakeImg];
            return [];
        }
    };

    const slayer = createEcoResourceSlayer(fakeDoc, { mediaProto: fakeProto });
    slayer.setEnabled(true);
    assert.equal(slayer.isEnabled(), true);
    assert.equal(fakeVideo.paused, true);
    assert.equal(fakeVideo.preload, "none");
    assert.equal(fakeImg.loading, "lazy");
    assert.equal(fakeImg.decoding, "async");
    assert.equal(pauseCalls, 1);

    // Decorative video play() is blocked while Eco Mode is enabled
    await fakeProto.play.call(fakeVideo);
    assert.equal(origPlayCalls, 0);
    assert.equal(fakeVideo.paused, true);

    // Non-decorative audio/media play() is NEVER blocked
    await fakeProto.play.call(fakeAudio);
    assert.equal(origPlayCalls, 1);

    // Disabling restores prototype & preload cleanly
    slayer.setEnabled(false);
    assert.equal(slayer.isEnabled(), false);
    assert.equal(fakeVideo.preload, "auto");
    await fakeProto.play.call(fakeVideo);
    assert.equal(origPlayCalls, 2);
});

test("built chroma-glass.js bundle exists, parses cleanly, and has zero CDN imports", () => {
    const bundlePath = resolve(root, "chroma-glass.js");
    assert.ok(existsSync(bundlePath), "chroma-glass.js must exist — run npm run build first");
    const code = readFileSync(bundlePath, "utf8");
    assert.ok(code.length > 20_000, "bundle looks unexpectedly tiny");
    assert.doesNotMatch(code, /cdn\.jsdelivr\.net/i);
    assert.doesNotMatch(code, /unpkg\.com/i);
    const banned = new RegExp(["Julien" + "Maille", "Spiker" + "ko", "Spicy" + "Theme"].join("|"), "i");
    assert.doesNotMatch(code, banned);
    // Syntax parse check without executing
    assert.doesNotThrow(() => new Function(code));
});
