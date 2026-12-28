<p align="center">
  <a href="https://strxdev-hub.github.io/SpicyTheme-landing/">
    <img src="assets/branding/logo.svg" width="88" height="88" alt="SpicyTheme logo">
  </a>
</p>

<h1 align="center">SpicyTheme</h1>

<p align="center">
  <strong>Liquid Spotify for Spicetify.</strong><br>
  Kawarp WebGL blur, Liquid Glass UI and music-reactive motion — one theme, zero CDN.
</p>

<p align="center">
  <a href="https://strxdev-hub.github.io/SpicyTheme-landing/"><img src="https://img.shields.io/badge/live_demo-GitHub_Pages-FF6B4A?style=for-the-badge&labelColor=140A06" alt="Live demo"></a>
  <a href="https://github.com/STRXDEV-hub/SpicyTheme/releases"><img src="https://img.shields.io/badge/release-v1.2.0-FFC25C?style=for-the-badge&labelColor=140A06" alt="Release v1.2.0"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-63E2C6?style=for-the-badge&labelColor=140A06" alt="MIT license"></a>
  <img src="https://img.shields.io/badge/CDN_requests-0-FF6B4A?style=for-the-badge&labelColor=140A06" alt="0 CDN requests">
</p>

<p align="center">
  <a href="https://strxdev-hub.github.io/SpicyTheme-landing/">
    <img src="assets/branding/banner-en.jpg" alt="SpicyTheme — Liquid Spotify for Spicetify" width="100%">
  </a>
</p>

<p align="center">
  <a href="https://strxdev-hub.github.io/SpicyTheme-landing/"><strong>Open the interactive landing page</strong></a> — scroll = track = colour, a silent WebGL demo and eight album palettes.
  <br>
  <sub>Landing source: <a href="https://github.com/STRXDEV-hub/SpicyTheme-landing">STRXDEV-hub/SpicyTheme-landing</a></sub>
</p>

A clean-room rework of [JulienMaille/spicetify-dynamic-theme](https://github.com/JulienMaille/spicetify-dynamic-theme), redesigned and optimized with the blur engine, Liquid Glass aesthetic, and motion feel of [Spikerko/spicy-lyrics](https://github.com/Spikerko/spicy-lyrics).

## Features

- **Offline Bundled `@kawarp/core` WebGL Blur** — Smooth Kawase blur + domain warping + dithering (`0.008`) compiled directly into `spicy-theme.js` (~123 KB). Zero CDN requests, zero `Vibrant.min.js`.
- **4 Background Modes** — Switch live between:
  - **Dynamic**: Luminous WebGL Kawarp fluid warp
  - **Static Blur**: Double-buffered overhang blur with Spicy Lyrics-style fade + scale settle (`1.035 → 1`)
  - **Color Wash**: Deep + highlight gradient wash derived from album art
  - **Off**: Clean dark minimal base
- **Music-Reactive Motion** — Ports Spicy Lyrics' `TrackMotion` & `MotionClock` with Spotify audio analysis so background speed and subtle zoom follow track energy and ease smoothly on pause.
- **Instant Track Sync & Spicy Lyrics Compat** — Reactive `songchange` + `PlayerAPI` `update` sync with synchronous `loadFromImageData()` upload. Automatically suspends WebGL only when Spicy Lyrics is open fullscreen (never on the sidebar NPV Lyrics card!). Also pauses Spotify's hidden NPV Canvas `<video>` when minimized.
- **Pure Dark-Only Liquid Glass UI** — Full Spotify 1.3.14 shell transparency, subtle glass bevel panels/cards/chips, zero Home header red box, NPV Canvas Glow & Mask, luminous white pill progress bar, track-swap pulse, and optional album/release-year line.
- **Zen / Compact Mode** — Hides upgrade/promo clutter and softens idle navigation chrome.
- **Two-Pane Settings Panel** — Dark frosted glass modal (`Background` / `Motion` / `Interface`) with live preview, FPS cap (`15 / 30 / 60`), blur, saturation, brightness, vignette, motion intensity, and instant reset.

## Shortcuts & Controls

| Shortcut / Control | Action |
|---|---|
| `Ctrl+Shift+D` | Open / close SpicyTheme Settings |
| `Alt+Z` | Toggle Zen / Compact Mode |
| Topbar sliders icon | Open SpicyTheme Settings |
| Topbar expand icon | Toggle Zen Mode |
| Profile menu → `SpicyTheme Settings` | Guaranteed fallback entry |

## Install

### Windows (PowerShell)

```powershell
Invoke-WebRequest -UseBasicParsing "https://raw.githubusercontent.com/STRXDEV-hub/SpicyTheme/main/install.ps1" | Invoke-Expression
```

### Linux / macOS (Bash)

```bash
curl -fsSL https://raw.githubusercontent.com/STRXDEV-hub/SpicyTheme/main/install.sh | sh
```

### Manual Install

1. Copy `user.css`, `color.ini`, and `manifest.json` into `<spicetify userdata>/Themes/SpicyTheme/`.
2. Copy `spicy-theme.js` into `<spicetify userdata>/Extensions/spicy-theme.js`.
3. Run:
   ```bash
   spicetify config current_theme SpicyTheme color_scheme SpicyDark inject_css 1 replace_colors 1
   spicetify config extensions spicy-theme.js
   spicetify apply
   ```

## Uninstall

### Windows (PowerShell)

```powershell
Invoke-WebRequest -UseBasicParsing "https://raw.githubusercontent.com/STRXDEV-hub/SpicyTheme/main/uninstall.ps1" | Invoke-Expression
```

### Linux / macOS (Bash)

```bash
curl -fsSL https://raw.githubusercontent.com/STRXDEV-hub/SpicyTheme/main/uninstall.sh | sh
```

## Development

```bash
npm install
npm run build   # Bundles src/ + @kawarp/core into spicy-theme.js
npm test        # Runs Node unit & bundle sanity tests
```

## Credits

- Base concept: [JulienMaille/spicetify-dynamic-theme](https://github.com/JulienMaille/spicetify-dynamic-theme)
- Blur aesthetic, motion math, Liquid Glass tokens & NPV style inspiration: [Spikerko/spicy-lyrics](https://github.com/Spikerko/spicy-lyrics)
- WebGL Kawase warp renderer: [`@kawarp/core`](https://github.com/better-lyrics/kawarp)
