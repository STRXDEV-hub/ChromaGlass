import test from "node:test";
import assert from "node:assert/strict";
import { formatGpuName, readPlaybackSnapshot, resolveBgMode } from "../src/background.js";

test("resolveBgMode falls back to static only when WebGL failed and mode is dynamic", () => {
    assert.equal(resolveBgMode("dynamic", true), "static");
    assert.equal(resolveBgMode("dynamic", false), "dynamic");
    assert.equal(resolveBgMode("static", true), "static");
    assert.equal(resolveBgMode("color", true), "color");
    assert.equal(resolveBgMode("off", true), "off");
    assert.equal(resolveBgMode("dynamic", false, true), "off");
    assert.equal(resolveBgMode("static", false, true), "off");
    assert.equal(resolveBgMode("color", false, true), "off");
    assert.equal(resolveBgMode("off", false, true), "off");
});

test("formatGpuName simplifies ANGLE renderer strings cleanly", () => {
    assert.equal(
        formatGpuName("ANGLE (AMD, AMD Radeon(TM) Graphics (0x00001638) Direct3D11 vs_5_0 ps_5_0, D3D11)"),
        "AMD Radeon(TM) Graphics (D3D11)"
    );
    assert.equal(
        formatGpuName("ANGLE (NVIDIA, NVIDIA GeForce RTX 4060 Direct3D11 vs_5_0 ps_5_0, D3D11)"),
        "NVIDIA GeForce RTX 4060 (D3D11)"
    );
    assert.equal(formatGpuName(""), "");
});

test("readPlaybackSnapshot survives Player wrapper throwing during startup", () => {
    const notReady = {
        Player: {
            isPlaying() {
                throw new TypeError("Cannot read properties of undefined (reading '_state')");
            },
            getProgress() {
                throw new TypeError("Cannot read properties of undefined (reading '_state')");
            }
        }
    };
    assert.deepEqual(readPlaybackSnapshot(notReady), { playing: false, positionMs: 0 });

    const ready = {
        Player: {
            isPlaying: () => true,
            getProgress: () => 42150
        }
    };
    assert.deepEqual(readPlaybackSnapshot(ready), { playing: true, positionMs: 42150 });

    const invalidProgress = {
        Player: {
            isPlaying: () => false,
            getProgress: () => NaN
        }
    };
    assert.deepEqual(readPlaybackSnapshot(invalidProgress), { playing: false, positionMs: 0 });
});

test("readPlaybackSnapshot falls back to PlayerAPI state while Player wrapper is not hydrated", () => {
    const state = {
        isPaused: false,
        positionAsOfTimestamp: 12000,
        timestamp: Date.now() - 1000
    };
    const wrapperBroken = {
        Player: {
            isPlaying() {
                throw new TypeError("Cannot read properties of undefined (reading '_state')");
            },
            getProgress() {
                throw new TypeError("Cannot read properties of undefined (reading '_state')");
            }
        },
        Platform: { PlayerAPI: { _state: state } }
    };
    const snap = readPlaybackSnapshot(wrapperBroken);
    assert.equal(snap.playing, true);
    assert.ok(snap.positionMs >= 12000 && snap.positionMs < 15000, `unexpected position ${snap.positionMs}`);

    const paused = readPlaybackSnapshot({
        Player: {},
        Platform: { PlayerAPI: { _state: { isPaused: true, positionAsOfTimestamp: 500, timestamp: Date.now() - 5000 } } }
    });
    assert.deepEqual(paused, { playing: false, positionMs: 500 });
});
