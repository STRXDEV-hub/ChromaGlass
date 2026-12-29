import test from "node:test";
import assert from "node:assert/strict";
import { buildOverdriveGuideUrl, buildWindowsGpuCommand, formatStatusText } from "../src/settingsUI.js";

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
    assert.equal(formatStatusText({ bgMode: "off", ecoMode: true }, "en"), "Ultra Eco • Min RAM");
    assert.equal(formatStatusText({ bgMode: "off", ecoMode: true }, "uk"), "Ультра-Еко • Мін. RAM");
});

test("buildWindowsGpuCommand maps GPU preference to Windows registry flags", () => {
    assert.ok(buildWindowsGpuCommand("low-power").includes('GpuPreference=1;'));
    assert.ok(buildWindowsGpuCommand("high-performance").includes('GpuPreference=2;'));
    assert.ok(buildWindowsGpuCommand("default").includes('GpuPreference=0;'));
    assert.ok(buildWindowsGpuCommand("low-power").includes("Spotify.exe"));
});

test("formatStatusText handles Overdrive Mode and uncapped Max FPS", () => {
    assert.equal(
        formatStatusText({
            bgMode: "dynamic",
            overdriveMode: true,
            fpsCap: 0,
            measuredFps: 120,
            suspended: false,
            suspendReasons: [],
            musicReactive: true,
            trackAnalyzed: true
        }),
        "Overdrive • 120 FPS • Music-Reactive"
    );
    assert.equal(
        formatStatusText({
            bgMode: "dynamic",
            overdriveMode: true,
            fpsCap: 0,
            measuredFps: 0,
            suspended: false,
            suspendReasons: [],
            musicReactive: false,
            trackAnalyzed: false
        }),
        "Overdrive • Max FPS • Smooth Warp"
    );
    assert.equal(
        formatStatusText({
            bgMode: "dynamic",
            overdriveMode: false,
            fpsCap: 0,
            measuredFps: 144,
            suspended: false,
            suspendReasons: [],
            musicReactive: false,
            trackAnalyzed: false
        }),
        "WebGL • 144 FPS • Smooth Warp"
    );
});

test("buildOverdriveGuideUrl points directly to localized #overdrive-gpu section", () => {
    assert.equal(buildOverdriveGuideUrl("uk"), "https://chromaglass.pages.dev/?lang=uk#overdrive-gpu");
    assert.equal(buildOverdriveGuideUrl("UA"), "https://chromaglass.pages.dev/?lang=uk#overdrive-gpu");
    assert.equal(buildOverdriveGuideUrl("de"), "https://chromaglass.pages.dev/?lang=de#overdrive-gpu");
    assert.equal(buildOverdriveGuideUrl("unknown"), "https://chromaglass.pages.dev/?lang=en#overdrive-gpu");
    assert.equal(buildOverdriveGuideUrl(), "https://chromaglass.pages.dev/?lang=en#overdrive-gpu");
});
