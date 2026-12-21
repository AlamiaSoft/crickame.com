<#
.SYNOPSIS
  Setup & diagnostic helper for Local GPU Image Generation (GTX 1080 Ti · Pascal sm_61)
  using ComfyUI Windows Portable Legacy CUDA 12.6 (cu126) + SD 1.5 DreamShaper 8 + Spiffy Asset Studio MCP.

.EXAMPLES
  .\scripts\assets\setup-local-gpu-tools.ps1 -CheckOnly
  .\scripts\assets\setup-local-gpu-tools.ps1 -InstallRoot E:\AI-Tools -CloneSpiffy
  .\scripts\assets\setup-local-gpu-tools.ps1 -ComfyArchivePath C:\Users\ali\Downloads\ComfyUI_windows_portable_nvidia_cu126.7z
#>
param(
  [string]$InstallRoot = "E:\AI-Tools",
  [string]$ComfyArchivePath = "",
  [switch]$CloneSpiffy,
  [switch]$DownloadDreamShaper8,
  [switch]$CheckOnly
)

$ErrorActionPreference = "Continue"
$ComfyDir = Join-Path $InstallRoot "ComfyUI_windows_portable"
$SpiffyDir = Join-Path $InstallRoot "GameAssetStudio"
$CkptDir = Join-Path $ComfyDir "ComfyUI\models\checkpoints"
$DreamShaperPath = Join-Path $CkptDir "dreamshaper_8.safetensors"

Write-Host "=== GamePad Local GPU & Spiffy Asset Studio Diagnostics ===" -ForegroundColor Cyan
Write-Host "Install Root: $InstallRoot"

# 1. Hardware & disk checks
try {
  $gpuLine = nvidia-smi --query-gpu=name,memory.total,driver_version --format=csv,noheader 2>$null
  if ($gpuLine) {
    Write-Host "[OK] GPU: $gpuLine" -ForegroundColor Green
  } else {
    Write-Host "[WARN] nvidia-smi returned no GPU info." -ForegroundColor Yellow
  }
} catch {
  Write-Host "[WARN] nvidia-smi not found on PATH." -ForegroundColor Yellow
}

$driveLetter = ($InstallRoot.Substring(0, 1))
$drive = Get-PSDrive -Name $driveLetter -ErrorAction SilentlyContinue
if ($drive) {
  $freeGb = [math]::Round($drive.Free / 1GB, 1)
  Write-Host "[OK] Drive ${driveLetter}: free space = ${freeGb} GB" -ForegroundColor Green
}

foreach ($tool in @("git", "python", "node")) {
  $cmd = Get-Command $tool -ErrorAction SilentlyContinue
  if ($cmd) {
    Write-Host "[OK] $tool : $($cmd.Source)" -ForegroundColor Green
  } else {
    Write-Host "[MISSING] $tool not found on PATH" -ForegroundColor Red
  }
}

# 2. ComfyUI Legacy cu126 status
if (Test-Path $ComfyDir) {
  Write-Host "[OK] ComfyUI Portable found: $ComfyDir" -ForegroundColor Green
  $pyExe = Join-Path $ComfyDir "python_embeded\python.exe"
  if (Test-Path $pyExe) {
    $cudaCheck = & $pyExe -c "import torch; print(f'torch={torch.__version__} cuda={torch.cuda.is_available()} arch={torch.cuda.get_arch_list()}')" 2>&1
    Write-Host "     PyTorch check: $cudaCheck"
  }
} else {
  Write-Host "[PENDING] ComfyUI Portable (cu126) not installed at $ComfyDir" -ForegroundColor Yellow
  Write-Host "          Download ComfyUI_windows_portable_nvidia_cu126.7z from:"
  Write-Host "          https://github.com/Comfy-Org/ComfyUI/releases"
  Write-Host "          (IMPORTANT: Use the legacy cu126 build for GTX 1080 Ti Pascal sm_61!)"
}

if (-not $CheckOnly -and $ComfyArchivePath -and (Test-Path $ComfyArchivePath)) {
  if (-not (Test-Path $InstallRoot)) { New-Item -ItemType Directory -Path $InstallRoot -Force | Out-Null }
  $7z = Get-Command 7z -ErrorAction SilentlyContinue
  if (-not $7z) {
    foreach ($p in @("C:\Program Files\7-Zip\7z.exe", "C:\Program Files (x86)\7-Zip\7z.exe")) {
      if (Test-Path $p) { $7z = @{ Source = $p }; break }
    }
  }
  if ($7z) {
    Write-Host "[ACTION] Extracting $ComfyArchivePath -> $InstallRoot ..." -ForegroundColor Cyan
    & $7z.Source x $ComfyArchivePath "-o$InstallRoot" -y
  } elseif (Get-Command tar -ErrorAction SilentlyContinue) {
    Write-Host "[ACTION] Extracting $ComfyArchivePath -> $InstallRoot using built-in bsdtar ..." -ForegroundColor Cyan
    tar -xf $ComfyArchivePath -C $InstallRoot
  } else {
    Write-Host "[WARN] Neither 7-Zip nor bsdtar found. Extract $ComfyArchivePath into $InstallRoot manually." -ForegroundColor Yellow
  }
}

# 3. SD 1.5 Checkpoint check
if (Test-Path $DreamShaperPath) {
  $mb = [math]::Round((Get-Item $DreamShaperPath).Length / 1MB, 1)
  Write-Host "[OK] dreamshaper_8.safetensors present (${mb} MB)" -ForegroundColor Green
} else {
  Write-Host "[PENDING] dreamshaper_8.safetensors missing at $DreamShaperPath" -ForegroundColor Yellow
  Write-Host "          Recommended SD 1.5 checkpoints: DreamShaper 8 (primary), RevAnimated v1.2.2 (characters)."
}

if (-not $CheckOnly -and $DownloadDreamShaper8 -and (Test-Path $ComfyDir)) {
  if (-not (Test-Path $CkptDir)) { New-Item -ItemType Directory -Path $CkptDir -Force | Out-Null }
  $hfUrl = "https://huggingface.co/Lykon/DreamShaper/resolve/main/DreamShaper_8_pruned.safetensors"
  Write-Host "[ACTION] Downloading DreamShaper 8 pruned FP16 -> $DreamShaperPath ..." -ForegroundColor Cyan
  Invoke-WebRequest -Uri $hfUrl -OutFile $DreamShaperPath
}

# 4. ComfyUI live HTTP status
try {
  $res = Invoke-WebRequest -Uri "http://127.0.0.1:8188/system_stats" -TimeoutSec 2 -UseBasicParsing
  Write-Host "[OK] ComfyUI API live on http://127.0.0.1:8188 ($($res.StatusCode))" -ForegroundColor Green
} catch {
  Write-Host "[PENDING] ComfyUI API not running on http://127.0.0.1:8188 (launch run_nvidia_gpu.bat)" -ForegroundColor Yellow
}

# 5. Spiffy Asset Studio repo
if (Test-Path $SpiffyDir) {
  Write-Host "[OK] Spiffy Asset Studio found: $SpiffyDir" -ForegroundColor Green
} elseif (-not $CheckOnly -and $CloneSpiffy) {
  if (-not (Test-Path $InstallRoot)) { New-Item -ItemType Directory -Path $InstallRoot -Force | Out-Null }
  Write-Host "[ACTION] Cloning Spiffy Asset Studio (GameAssetStudio) -> $SpiffyDir ..." -ForegroundColor Cyan
  git clone https://github.com/JaySpiffy/GameAssetStudio.git $SpiffyDir
} else {
  Write-Host "[PENDING] Spiffy Asset Studio not cloned at $SpiffyDir (pass -CloneSpiffy to clone)" -ForegroundColor Yellow
}

# 6. Print Antigravity MCP snippet
Write-Host ""
Write-Host "=== Antigravity MCP Snippet (Spiffy Asset Studio studio_mcp) ===" -ForegroundColor Cyan
$mcpServerPath = ($SpiffyDir -replace '\\', '/') + "/studio_mcp/server.py"
Write-Host @"
{
  "mcpServers": {
    "spiffy-asset-studio": {
      "command": "python",
      "args": ["$mcpServerPath", "--profile", "slim"],
      "env": {
        "GAME_ASSET_STUDIO_URL": "http://127.0.0.1:8190"
      }
    }
  }
}
"@
Write-Host "Note: Spiffy MCP talks to Spiffy backend (127.0.0.1:8190); our native scripts/assets/generate-local-gpu.mjs talks directly to ComfyUI legacy cu126 (127.0.0.1:8188)." -ForegroundColor Gray
