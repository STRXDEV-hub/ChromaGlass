<p align="center">
  <a href="https://chromaglass.pages.dev/">
    <img src="assets/branding/logo.svg" width="88" height="88" alt="ChromaGlass logo">
  </a>
</p>

<h1 align="center">ChromaGlass</h1>

<p align="center">
  <strong>Liquid Spotify for Spicetify.</strong>
</p>

<p align="center">
  <a href="https://github.com/STRXDEV-hub/ChromaGlass/stargazers"><img src="https://img.shields.io/github/stars/STRXDEV-hub/ChromaGlass?style=for-the-badge&color=FFD166&labelColor=140A06&logo=github" alt="GitHub stars"></a>
  <a href="https://chromaglass.pages.dev/"><img src="https://img.shields.io/badge/live_demo-chromaglass.pages.dev-FF6B4A?style=for-the-badge&labelColor=140A06" alt="Live demo"></a>
  <a href="https://github.com/STRXDEV-hub/ChromaGlass#spicetify-marketplace-recommended"><img src="https://img.shields.io/badge/Spicetify-Marketplace-1DB954?style=for-the-badge&labelColor=140A06&logo=spotify&logoColor=white" alt="Spicetify Marketplace"></a>
  <a href="https://github.com/STRXDEV-hub/ChromaGlass/releases"><img src="https://img.shields.io/badge/release-v2.3.2-FFC25C?style=for-the-badge&labelColor=140A06" alt="Release v2.3.2"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-63E2C6?style=for-the-badge&labelColor=140A06" alt="MIT license"></a>
  <img src="https://img.shields.io/badge/CDN_requests-0-FF6B4A?style=for-the-badge&labelColor=140A06" alt="0 CDN requests">
</p>

<p align="center">
  <a href="https://chromaglass.pages.dev/">
    <img src="assets/branding/preview.gif" alt="ChromaGlass live preview — Kawarp WebGL album transitions and Before/After compare" width="100%">
  </a>
</p>

<p align="center">
  <sub>Real-time Kawarp WebGL blur, 3-tone album palettes &amp; instant Before/After compare — <a href="https://chromaglass.pages.dev/"><strong>try the interactive demo at chromaglass.pages.dev</strong></a>.</sub>
</p>

<p align="center">
  An Apple Spatial / Liquid Glass theme and WebGL backdrop extension for Spicetify featuring 3-tone album palette extraction, music-reactive motion, instant Before/After preview, and presets with import/export.
</p>

## Install

### Spicetify Marketplace (Recommended)

1. Open Spotify with [Spicetify Marketplace](https://github.com/spicetify/marketplace) installed.
2. Go to **Marketplace → Themes** and search for **`ChromaGlass`**.
3. Click **Install**.

### Windows (PowerShell)

```powershell
Invoke-WebRequest -UseBasicParsing "https://raw.githubusercontent.com/STRXDEV-hub/ChromaGlass/main/install.ps1" | Invoke-Expression
```

### Linux / macOS (Bash)

```bash
curl -fsSL https://raw.githubusercontent.com/STRXDEV-hub/ChromaGlass/main/install.sh | sh
```

### Manual Install

1. Copy `user.css`, `color.ini`, and `manifest.json` into `<spicetify userdata>/Themes/ChromaGlass/`.
2. Copy `chroma-glass.js` into `<spicetify userdata>/Extensions/chroma-glass.js`.
3. Run:
   ```bash
   spicetify config current_theme ChromaGlass color_scheme ChromaDark inject_css 1 replace_colors 1
   spicetify config extensions chroma-glass.js
   spicetify apply
   ```

## Features

- **Offline Bundled `@kawarp/core` WebGL Blur** — Smooth Kawase blur, domain warping, and dithering (`0.008`) compiled directly into `chroma-glass.js`. Zero external CDN requests.
- **4 Background Modes** — Switch live without restarting Spotify:
  - **Dynamic**: Luminous WebGL Kawarp fluid warp
  - **Static Blur**: Double-buffered overhang blur with smooth crossfade settle
  - **Color Wash**: Deep + highlight gradient wash derived from the album palette
  - **Off**: Clean dark minimal base
- **3-Tone Album Palettes** — Extracts primary, secondary, and highlight tones from album art and morphs CSS variables smoothly via `@property`.
- **Music-Reactive Motion** — Uses Spotify audio analysis to drive warp speed and subtle zoom from track energy, easing smoothly on pause.
- **Liquid Glass UI & Zero-Lag Performance Build** — Full Spotify 1.3.14 shell transparency, GPU compositor-only cards/shortcuts/chips (zero `box-shadow` repaint on hover), eliminated `:root` `@property` transition storms for stutter-free track switches, floating glass player capsule, native-aligned accent/white progress & volume bars, low-cost film grain, GPU opacity-only reactive glow, and borderless Windows caption glass overlay.
- **Instant Before/After Compare** — Hold or click the topbar compare button, use the settings modal pill, or press `Alt+B` (`Esc` to restore) to preview stock Spotify.
- **Spicy Lyrics NPV CardMode Sync & Fullscreen Compatibility** — Replaces the slow duplicate sidebar `.spicy-dynamic-bg` inside `#SpicyLyricsNPVCard` with instant ChromaGlass palette tinting & `contain: layout style paint` isolation, while automatically pausing WebGL only when Spicy Lyrics is open fullscreen and keeping fullscreen pointer interaction unblocked.
- **Beta Tab (`Artwork Color Sync`, `Overdrive` & GPU Selection)** — Experimental features live in their own **Beta** settings tab: GPU SVG duotone **Artwork Color Sync** (re-grades album covers into the active track's B&W, dark duotone, or bright duotone palette), danger confirmation on **Overdrive**, 2-step arming on the Overdrive preset card, GPU preference selection, and a direct link to the [Windows GPU Registry Guide](https://chromaglass.pages.dev/#overdrive-gpu).
- **Overdrive Mode (Beta · Danger — 120–144+ Native Hz)** — Uncaps WebGL frame rate (`15` / `30` / `60` / `120` / `144` / `Max` native display Hz), lifts backing resolution to crisp HD, reports live measured FPS in the status pill, speeds up reactive glow to 120Hz, prefetches upcoming covers, and automatically prefers your discrete GPU.
- **GPU Selection & Live Diagnostics** — Switch WebGL `powerPreference` (`Auto` / `Integrated (iGPU)` / `Discrete (dGPU)`), inspect the active GPU renderer live, and copy a 1-line Windows `Spotify.exe` GPU binding command (for laptops with iGPU + dGPU).
- **5 Surface Styles (with & without Glass Cards)** — Switch live between `Liquid Glass`, `Dimmed Blur` (no glass cards, darkened blur), `Matte Smoked` (velvet dark flat tiles), `Borderless Air` (floating covers directly over blur), and `Obsidian OLED` (pitch-black surfaces with album-accent micro-edges).
- **9 Presets & JSON Import/Export** — Switch between `Spatial Glass`, `Cinema`, `Vibrant`, `Minimal`, `Midnight`, `Noir Blur`, `Borderless Air`, `Obsidian OLED`, and `Overdrive` (`BETA · DANGER`), or export/import custom configs.
- **5-Language Settings Panel** — Frosted glass modal (`Background`, `Motion`, `Interface`, `Presets`, `Beta`) localized in `EN`, `UK`, `DE`, `ES`, and `PL`.

## Shortcuts & Controls

| Shortcut / Control | Action |
|---|---|
| `Ctrl+Shift+D` | Open / close ChromaGlass Settings |
| `Alt+B` | Toggle Before/After stock Spotify compare (`Esc` restores) |
| Topbar compare icon | Hold (>160ms) or click to preview stock Spotify |
| Topbar sliders icon | Open ChromaGlass Settings |
| Profile menu → `ChromaGlass Settings` | Guaranteed fallback entry |

## Uninstall

### Windows (PowerShell)

```powershell
Invoke-WebRequest -UseBasicParsing "https://raw.githubusercontent.com/STRXDEV-hub/ChromaGlass/main/uninstall.ps1" | Invoke-Expression
```

### Linux / macOS (Bash)

```bash
curl -fsSL https://raw.githubusercontent.com/STRXDEV-hub/ChromaGlass/main/uninstall.sh | sh
```

## Development

```bash
npm install
npm run build   # Bundles src/ + @kawarp/core into chroma-glass.js
npm test        # Runs Node unit & bundle sanity tests
```

## Built With

- WebGL Kawase warp renderer: [`@kawarp/core`](https://github.com/better-lyrics/kawarp)

## Support

If you enjoy **ChromaGlass**, consider giving it a ⭐ on GitHub — it helps more Spicetify users discover the theme in the Marketplace!
