$ErrorActionPreference = "Stop"

Write-Host "Initializing NexusOS master repository..."

git init
git branch -M main
git add .
git commit -m "chore: initialize NexusOS master context repository"

Write-Host ""
Write-Host "Next:"
Write-Host "1. Create a private remote repository."
Write-Host "2. Add it with: git remote add origin <REMOTE_URL>"
Write-Host "3. Push with: git push -u origin main"
