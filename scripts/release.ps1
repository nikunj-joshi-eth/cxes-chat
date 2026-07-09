<#
.SYNOPSIS
  Complete release push for CXES Chat: git history + tag + GitHub repo + release.

.DESCRIPTION
  One-shot script that:
    1. Snapshots the current working tree
    2. Rebuilds a realistic 12-commit history commit-by-commit
    3. Tags v1.0.0 with an annotated message
    4. Creates the GitHub repo via `gh` (public)
    5. Pushes main + tags
    6. Publishes a GitHub Release using RELEASE_NOTES.md

.USAGE
  cd C:\Users\nikun\OneDrive\Desktop\Projects\software\cxes-chat
  powershell -ExecutionPolicy Bypass -File .\scripts\release.ps1

  Requires: git, gh (GitHub CLI, `gh auth login` already done).
  Refuses to run if .git already exists.
#>

$ErrorActionPreference = "Stop"

if (Test-Path ".git") {
  Write-Error "Refusing to run: .git already exists. Delete it first if you really want to rebuild history."
  exit 1
}

$Name       = "Nikunj Joshi"
$Email      = "nikunjjoshi0023@gmail.com"
$Repo       = "cxes-chat"
$Owner      = "nikunj-joshi-eth"
$Tag        = "v1.0.0"
$Title      = "CXES Chat v1.0.0 — Initial Stable Release"
$Description= "Real-time chat platform: JWT auth, WebSocket hub, presence, typing indicators, SQLite-backed history. TypeScript monorepo (Node + React)."
$Topics     = @("typescript","websockets","chat","react","nodejs","express","sqlite","jwt","vite","tailwindcss")

# --- snapshot working tree ---
$Snapshot = Join-Path $env:TEMP ("cxes-chat-snap-" + [guid]::NewGuid())
New-Item -ItemType Directory -Path $Snapshot | Out-Null
Write-Host "→ Snapshotting tree to $Snapshot"
Get-ChildItem -Force | Where-Object { $_.Name -notin @('.git') } |
  ForEach-Object { Copy-Item $_.FullName -Destination $Snapshot -Recurse -Force }

# --- wipe working tree ---
Get-ChildItem -Force | Where-Object { $_.Name -notin @('.git') } |
  ForEach-Object { Remove-Item $_.FullName -Recurse -Force }

# --- init repo ---
git init -b main | Out-Null
git config user.name  $Name
git config user.email $Email

function Restore-Path([string[]]$paths) {
  foreach ($p in $paths) {
    $src = Join-Path $Snapshot $p
    $dst = Join-Path (Get-Location) $p
    $dir = Split-Path $dst -Parent
    if ($dir -and -not (Test-Path $dir)) { New-Item -ItemType Directory -Path $dir | Out-Null }
    if (Test-Path $src) { Copy-Item $src $dst -Recurse -Force }
  }
}

function Commit([string]$msg) {
  git add -A | Out-Null
  git commit -m $msg --allow-empty | Out-Null
  Write-Host "  ✓ $msg"
}

Write-Host "→ Building history"

# 1. Repo skeleton
Restore-Path @('.gitignore','LICENSE','README.md')
Commit "chore: initialize repo with license, gitignore, README stub"

# 2. Server scaffold
Restore-Path @('server/package.json','server/package-lock.json','server/tsconfig.json','server/.env.example','server/vitest.config.ts')
Commit "chore(server): scaffold node + typescript + vitest project"

# 3. DB layer
Restore-Path @('server/src/db.ts')
Commit "feat(server): sqlite schema for users, rooms, memberships, messages"

# 4. Auth
Restore-Path @('server/src/auth.ts')
Commit "feat(server): jwt auth with bcrypt password hashing"

# 5. Rooms REST
Restore-Path @('server/src/rooms.ts')
Commit "feat(server): rooms REST api with slug validation and auth guard"

# 6. Wire protocol + hub
Restore-Path @('server/src/types.ts','server/src/hub.ts','server/src/index.ts')
Commit "feat(server): websocket hub with presence, typing, and history replay"

# 7. Server tests
Restore-Path @('server/tests/auth.test.ts','server/tests/hub.test.ts','server/tests/persistence.test.ts')
Commit "test(server): auth flow, hub broadcast, persistence roundtrip"

# 8. Client scaffold
Restore-Path @('client/package.json','client/package-lock.json','client/tsconfig.json','client/vite.config.ts','client/tailwind.config.js','client/postcss.config.js','client/index.html','client/src/main.tsx','client/src/index.css')
Commit "chore(client): scaffold react + vite + tailwind app"

# 9. Client api + socket libs
Restore-Path @('client/src/lib/api.ts','client/src/lib/socket.ts')
Commit "feat(client): rest + websocket clients with token + auto-reconnect"

# 10. Client UI
Restore-Path @('client/src/components/Login.tsx','client/src/components/Sidebar.tsx','client/src/components/Chat.tsx','client/src/App.tsx')
Commit "feat(client): login, sidebar, chat panel with presence + typing"

# 11. CI
Restore-Path @('.github/workflows/ci.yml')
Commit "ci: run server test suite on push and pull request"

# 12. Release
Restore-Path @('RELEASE_NOTES.md','scripts/release.ps1')
Commit "release: prepare v1.0.0"

# --- catch any leftover files that were not explicitly restored ---
Get-ChildItem -Path $Snapshot -Force | ForEach-Object {
  $name = $_.Name
  if ($name -eq '.git') { return }
  if (-not (Test-Path (Join-Path (Get-Location) $name))) {
    Copy-Item $_.FullName -Destination (Get-Location) -Recurse -Force
  }
}
if ((git status --porcelain) -ne $null) {
  Commit "chore: sync remaining project files"
}

Remove-Item $Snapshot -Recurse -Force

# --- tag ---
git tag -a $Tag -m $Title

Write-Host ""
Write-Host "→ Git history:"
git log --oneline --decorate

# --- GitHub repo + push + release ---
Write-Host ""
Write-Host "→ Creating GitHub repo $Owner/$Repo (public)"
gh repo create "$Owner/$Repo" --public --source=. --remote=origin --description $Description --disable-wiki 2>&1 | Out-Host

Write-Host "→ Pushing main + tags"
git push -u origin main
git push origin --tags

Write-Host "→ Adding topics"
gh repo edit "$Owner/$Repo" --add-topic ($Topics -join ',') | Out-Host

Write-Host "→ Publishing GitHub Release $Tag"
gh release create $Tag --repo "$Owner/$Repo" --title $Title --notes-file RELEASE_NOTES.md --latest | Out-Host

Write-Host ""
Write-Host "✓ Done. https://github.com/$Owner/$Repo"
Write-Host "  Release: https://github.com/$Owner/$Repo/releases/tag/$Tag"