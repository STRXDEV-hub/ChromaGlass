import test from "node:test";
import assert from "node:assert/strict";
import { buildWindowsGpuCommand, formatStatusText } from "../src/settingsUI.js";

test("formatStatusText labels WebGL fallback before generic static mode", () => {
    assert.equal(
        formatStatusText({
            bgMode: "static",
            suspended: true,
            suspendReasons: ["error", "mode-off"],
            fpsCap: 30,
            musicReactive: true,
            trackAnalyzed: false
        }),
        "Fallback • Static"
    );
    assert.equal(
        formatStatusText({
            bgMode: "static",
            suspended: true,
            suspendReasons: ["mode-off"],
            fpsCap: 30,
            musicReactive: true,
            trackAnalyzed: false
        }),
        "Static Blur Active"
    );
    assert.equal(
        formatStatusText({
            bgMode: "dynamic",
            suspended: true,
            suspendReasons: ["spicy-lyrics"],
            fpsCap: 30,
            musicReactive: true,
            trackAnalyzed: true
        }),
        "Paused • Spicy Lyrics"
    );
    assert.equal(
        formatStatusText({
            bgMode: "dynamic",
            suspended: false,
            suspendReasons: [],
            fpsCap: 30,
            musicReactive: true,
            trackAnalyzed: true
        }),
        "WebGL • 30 FPS • Music-Reactive"
    );
    assert.equal(
        formatStatusText({
            bgMode: "dynamic",
            suspended: false,
            suspendReasons: [],
            fpsCap: 60,
            musicReactive: false,
            trackAnalyzed: false
        }),
        "WebGL • 60 FPS • Smooth Warp"
    );
});

test("formatStatusText localizes compare pause and other languages", () => {
    assert.equal(
        formatStatusText({
            bgMode: "dynamic",
            suspended: true,
            suspendReasons: ["compare"],
            fpsCap: 30,
            musicReactive: true,
            trackAnalyzed: true
        }),
        "Paused • Comparing"
    );
    assert.equal(
        formatStatusText(
            {
                bgMode: "static",
                suspended: false,
                suspendReasons: [],
                fpsCap: 30,
                musicReactive: true,
                trackAnalyzed: false
            },
            "uk"
        ),
        "Static Blur активний"
    );
    assert.equal(formatStatusText({ bgMode: "color", ecoMode: true }, "en"), "Eco Mode • Low RAM");
    assert.equal(formatStatusText({ bgMode: "color", ecoMode: true }, "uk"), "Еко-режим • Мін. RAM");
});

test("buildWindowsGpuCommand maps GPU preference to Windows registry flags", () => {
    assert.ok(buildWindowsGpuCommand("low-power").includes('GpuPreference=1;'));
    assert.ok(buildWindowsGpuCommand("high-performance").includes('GpuPreference=2;'));
    assert.ok(buildWindowsGpuCommand("default").includes('GpuPreference=0;'));
    assert.ok(buildWindowsGpuCommand("low-power").includes("Spotify.exe"));
});
