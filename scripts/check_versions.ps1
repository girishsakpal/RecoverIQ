# Compare pinned versions against registries (run from repo root)
Write-Host "Python:"; python --version
Write-Host "Node:"; node --version
Write-Host "FastAPI latest on PyPI:"; (Invoke-RestMethod https://pypi.org/pypi/fastapi/json).info.version
Push-Location app_build/frontend
foreach ($p in "react","vite","tailwindcss","zustand","typescript") { Write-Host "$p latest:"; npm view $p version }
Pop-Location
