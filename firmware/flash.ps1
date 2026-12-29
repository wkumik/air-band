# Builds the baton firmware and uploads it to the XIAO.
# Seeed's toolchain breaks on folders with spaces, so this builds from a copy in TEMP.
param([switch]$BuildOnly)
$ErrorActionPreference = 'Stop'
$cli = "$env:LOCALAPPDATA\Programs\Arduino IDE\resources\app\lib\backend\resources\arduino-cli.exe"
$fqbn = 'Seeeduino:nrf52:xiaonRF52840Sense'
$work = "$env:TEMP\motorchoir"
New-Item -ItemType Directory -Force "$work\baton" | Out-Null
Copy-Item "$PSScriptRoot\baton\*" "$work\baton" -Force
& $cli compile --fqbn $fqbn --output-dir "$work\baton_out" "$work\baton"
if ($LASTEXITCODE) { exit 1 }
if ($BuildOnly) { exit 0 }
$port = (Get-CimInstance Win32_PnPEntity | Where-Object { $_.PNPClass -eq 'Ports' -and $_.DeviceID -like 'USB\VID_2886*' } | Select-Object -First 1).Name -replace '.*\((COM\d+)\).*', '$1'
if (-not $port) { throw 'XIAO not found. Plug it in, or double-tap its reset button.' }
"Uploading to $port"
& $cli upload --fqbn $fqbn --port $port --input-dir "$work\baton_out" "$work\baton"
exit $LASTEXITCODE
