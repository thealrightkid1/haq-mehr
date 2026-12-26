# Installs Yaad on Windows, for the person running it only, and opens it. No administrator rights.
# It downloads the app from this project's latest release, checks it against the published checksum
# and runs it. It does not touch any Windows security setting.
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'   # the progress bar makes Windows PowerShell downloads very slow

$Base = 'https://github.com/thealrightkid1/haq-mehr/releases/latest/download'
$Page = 'https://github.com/thealrightkid1/haq-mehr/releases/latest'
$File = 'Yaad-Windows.exe'

function Stop-Here($Message) { Write-Host $Message -ForegroundColor Red; exit 1 }

if ($env:OS -ne 'Windows_NT') { Stop-Here 'This script is for Windows. On a Mac, run install/install.sh.' }
if (-not [Environment]::Is64BitOperatingSystem -or [Environment]::OSVersion.Version.Major -lt 10) { Stop-Here 'Yaad needs 64-bit Windows 10 or newer.' }
[Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12

$Temp = Join-Path ([IO.Path]::GetTempPath()) ('yaad-' + [Guid]::NewGuid().ToString('N'))
New-Item -ItemType Directory -Path $Temp | Out-Null
$Problem = $null
try {
  $Setup = Join-Path $Temp $File
  $Sums = Join-Path $Temp 'SHA256SUMS'
  Write-Host "Downloading $File (this can take a few minutes)"
  try {
    Invoke-WebRequest -UseBasicParsing -Uri "$Base/$File" -OutFile $Setup
    Invoke-WebRequest -UseBasicParsing -Uri "$Base/SHA256SUMS" -OutFile $Sums
  } catch { throw "The download did not work: $($_.Exception.Message) You can get it by hand from $Page" }

  $Want = $null
  foreach ($Line in Get-Content -LiteralPath $Sums) {
    $Parts = $Line.Trim() -split '\s+', 2
    if ($Parts.Count -eq 2 -and $Parts[1].TrimStart('*') -eq $File) { $Want = $Parts[0] }
  }
  if (-not $Want) { throw "The checksum list does not mention $File, so nothing was installed." }
  $Have = (Get-FileHash -Algorithm SHA256 -LiteralPath $Setup).Hash
  if ($Have -ne $Want) { throw 'The download does not match its published checksum, so nothing was installed. Try again.' }
  Write-Host 'Checksum matches. Installing.'

  $Run = Start-Process -FilePath $Setup -ArgumentList '/S' -Wait -PassThru
  if ($Run.ExitCode -ne 0) { throw "The installer stopped with code $($Run.ExitCode)." }
} catch { $Problem = $_.Exception.Message }
finally { Remove-Item -LiteralPath $Temp -Recurse -Force -ErrorAction SilentlyContinue }
if ($Problem) { Stop-Here $Problem }

$App = Join-Path $env:LOCALAPPDATA 'Programs\yaad\Yaad.exe'
if (-not (Test-Path -LiteralPath $App)) { Stop-Here "The installer finished, but Yaad is not at $App. Look for Yaad in the Start menu." }
Write-Host "Installed in $(Split-Path $App)"
Start-Process -FilePath $App
Write-Host 'Yaad is opening. If Windows shows a blue SmartScreen box: More info, then Run anyway.'
