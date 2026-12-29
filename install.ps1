$ErrorActionPreference = "Stop"

$spicetifyCmd = Get-Command spicetify -ErrorAction SilentlyContinue
if (-not $spicetifyCmd) {
    Write-Error "Spicetify CLI not found in PATH. Install Spicetify first: https://spicetify.app"
    exit 1
}

$userdata = (spicetify path userdata).Trim()
$themeDir = Join-Path $userdata "Themes\ChromaGlass"
$extDir = Join-Path $userdata "Extensions"
$repoRaw = "https://raw.githubusercontent.com/STRXDEV-hub/ChromaGlass/main"

New-Item -ItemType Directory -Force -Path $themeDir | Out-Null
New-Item -ItemType Directory -Force -Path $extDir | Out-Null

Write-Host "Downloading ChromaGlass files..." -ForegroundColor Cyan
foreach ($f in @("user.css", "color.ini", "manifest.json")) {
    Invoke-WebRequest -UseBasicParsing "$repoRaw/$f" -OutFile (Join-Path $themeDir $f)
}
Invoke-WebRequest -UseBasicParsing "$repoRaw/chroma-glass.js" -OutFile (Join-Path $extDir "chroma-glass.js")

Write-Host "Configuring Spicetify..." -ForegroundColor Cyan
spicetify config current_theme ChromaGlass color_scheme ChromaDark inject_css 1 replace_colors 1
spicetify config extensions chroma-glass.js
spicetify apply

Write-Host "ChromaGlass installed and applied!" -ForegroundColor Green
