$ErrorActionPreference = 'Stop'
try {
    $root = Split-Path -Parent $PSScriptRoot
    Add-Type -Path (Join-Path $PSScriptRoot 'TeacherServer.cs')
    $server = New-Object DetectiveTeacherServer -ArgumentList $root
    $server.Start()
    Write-Host 'AI Object Detective: http://localhost:8080/?train=1'
    Write-Host 'Keep this window open while training. Ctrl+C to stop.'
    Start-Process 'http://localhost:8080/?train=1'
    try { while ($true) { Start-Sleep -Seconds 1 } } finally { $server.Stop() }
} catch {
    Write-Host $_.Exception.Message -ForegroundColor Red
    Write-Host 'Check whether port 8080 is already in use, or use Python http.server 8080 if installed.'
    exit 1
}
