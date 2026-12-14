$ErrorActionPreference = 'Stop'

$root = Resolve-Path (Join-Path $PSScriptRoot '..')
Set-Location $root

Write-Host '[1/5] Building frontend (dist/client)...'
pnpm build
if ($LASTEXITCODE -ne 0) { throw 'Frontend build failed.' }

Write-Host '[2/5] Embedding migrations & frontend assets...'
node scripts/generate-standalone-assets.mjs
if ($LASTEXITCODE -ne 0) { throw 'Asset embedding failed.' }

$outDir = Join-Path $root 'dist\windows'
New-Item -ItemType Directory -Force -Path $outDir | Out-Null

$serverExe = Join-Path $outDir 'openhr-server.exe'
$serverGz  = Join-Path $outDir 'openhr-server.exe.gz'
$finalExe  = Join-Path $outDir 'openHR.exe'
$icoPath   = Join-Path $outDir 'openhr.ico'

Write-Host '[3/5] Compiling standalone Bun server binary...'
bun build --compile --minify --target=bun-windows-x64 standalone/server.ts --outfile $serverExe
if ($LASTEXITCODE -ne 0) { throw 'bun build --compile failed.' }

Write-Host '[4/5] Compressing server binary & generating app icon...'
$inStream = [IO.File]::OpenRead($serverExe)
$outStream = [IO.File]::Create($serverGz)
$gz = New-Object IO.Compression.GZipStream($outStream, [IO.Compression.CompressionLevel]::Optimal)
try {
  $inStream.CopyTo($gz)
} finally {
  $gz.Dispose()
  $outStream.Dispose()
  $inStream.Dispose()
}

# Build PNG-wrapped 256x256 .ico from client/public/openhr-icon.png (valid on Windows Vista+)
Add-Type -AssemblyName System.Drawing
$srcBmp = [System.Drawing.Image]::FromFile((Join-Path $root 'client\public\openhr-icon.png'))
$bmp256 = New-Object System.Drawing.Bitmap(256, 256)
$g = [System.Drawing.Graphics]::FromImage($bmp256)
$g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
$g.DrawImage($srcBmp, 0, 0, 256, 256)
$g.Dispose()
$srcBmp.Dispose()
$pngMs = New-Object IO.MemoryStream
$bmp256.Save($pngMs, [System.Drawing.Imaging.ImageFormat]::Png)
$bmp256.Dispose()
$pngBytes = $pngMs.ToArray()
$pngMs.Dispose()

$icoStream = [IO.File]::Create($icoPath)
$bw = New-Object IO.BinaryWriter($icoStream)
$bw.Write([UInt16]0)                 # Reserved
$bw.Write([UInt16]1)                 # Type: ICO
$bw.Write([UInt16]1)                 # Image count: 1
$bw.Write([Byte]0)                   # Width: 256 (0 means 256)
$bw.Write([Byte]0)                   # Height: 256
$bw.Write([Byte]0)                   # Color palette
$bw.Write([Byte]0)                   # Reserved
$bw.Write([UInt16]1)                 # Color planes
$bw.Write([UInt16]32)                # Bits per pixel
$bw.Write([UInt32]$pngBytes.Length)  # Size of PNG data
$bw.Write([UInt32]22)                # Offset of PNG data (6 + 16)
$bw.Write($pngBytes)
$bw.Dispose()
$icoStream.Dispose()

Write-Host '[5/5] Compiling single-file openHR.exe Control Panel...'
$csc = 'C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe'
if (-not (Test-Path $csc)) { throw "C# compiler not found at $csc" }

& $csc /nologo /target:winexe /optimize+ `
  /out:$finalExe `
  /win32icon:$icoPath `
  /resource:$serverGz,openhr-server.exe.gz `
  /reference:System.dll `
  /reference:System.Drawing.dll `
  /reference:System.Windows.Forms.dll `
  windows\OpenHrPanel.cs
if ($LASTEXITCODE -ne 0) { throw 'csc.exe compilation failed.' }

$sizeMb = [Math]::Round((Get-Item $finalExe).Length / 1MB, 1)
Write-Host ""
Write-Host "SUCCESS! Built single-file Windows release:" -ForegroundColor Green
Write-Host "  $finalExe ($sizeMb MB)"
