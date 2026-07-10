$ErrorActionPreference = "Stop"

$required = @(
  "00_READ_ME_FIRST.md",
  "01_NEXUSOS_MASTER_CONTEXT.md",
  "02_CURRENT_REALITY_STATUS.md",
  "docs\engineering\AI_COLLABORATION_INSTRUCTIONS.md",
  "docs\architecture\PLATFORM_ARCHITECTURE.md",
  "manifest.json"
)

foreach ($item in $required) {
  if (-not (Test-Path $item)) {
    throw "Missing required file: $item"
  }
}

Write-Host "Master Context Pack validation passed."
