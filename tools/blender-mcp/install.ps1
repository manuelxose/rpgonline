# Installs the Blender Lab MCP add-on (pinned) into the local Blender and its MCP server as a uv tool.
# Idempotent. Usage: pwsh tools/blender-mcp/install.ps1
# The MCP clients are configured by the repo itself: .codex/config.toml (Codex) and .mcp.json (Claude Code).
$ErrorActionPreference = 'Stop'
$Tag = 'v1.0.3'
$Repo = 'https://projects.blender.org/lab/blender_mcp.git'

$blender = $env:BLENDER_EXE
if (-not $blender) {
  $blender = Get-ChildItem 'C:/Program Files/Blender Foundation/*/blender.exe' -ErrorAction SilentlyContinue |
    Sort-Object { [version]($_.Directory.Name -replace '[^\d.]', '') } | Select-Object -Last 1 -Expand FullName
}
if (-not $blender) { throw 'Blender not found. Set BLENDER_EXE.' }
if (-not (Get-Command uvx -ErrorAction SilentlyContinue)) { throw 'uv not found: winget install --id=astral-sh.uv -e' }

$work = Join-Path ([IO.Path]::GetTempPath()) "ashes-blender-mcp-$Tag"
if (-not (Test-Path "$work/addon")) { git clone -q --depth 1 --branch $Tag $Repo $work }

# Build the extension zip and install it enabled in the user's default repository.
$out = Join-Path $work 'dist'
New-Item -ItemType Directory -Force $out | Out-Null
& $blender --background --factory-startup --command extension build --source-dir "$work/addon/blender_mcp_addon" --output-dir $out
if ($LASTEXITCODE) { throw 'extension build failed' }
$zip = Get-ChildItem $out -Filter '*.zip' | Select-Object -First 1 -Expand FullName
& $blender --background --command extension install-file -r user_default -e $zip
if ($LASTEXITCODE) { throw 'extension install failed' }

# Auto-start the socket server (localhost:9876) whenever interactive Blender opens.
$expr = "import bpy;p=bpy.context.preferences.addons['bl_ext.user_default.mcp'].preferences;p.use_autostart=True;bpy.ops.wm.save_userpref();print('MCP autostart', p.use_autostart, p.host, p.port)"
& $blender --background --python-exit-code 1 --python-expr $expr
if ($LASTEXITCODE) { throw 'could not enable autostart' }

# The MCP server becomes the `blender-mcp` command (uv tool, ~5 min the first time: it bundles the API docs).
uv tool install --force "$work/mcp"
if ($LASTEXITCODE) { throw 'MCP server install failed' }
Write-Host "Blender MCP $Tag installed for $blender"
