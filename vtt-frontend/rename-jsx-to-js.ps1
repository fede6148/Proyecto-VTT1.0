# rename-jsx-to-js.ps1
# Ejecutar desde la raíz del proyecto: .\rename-jsx-to-js.ps1
# Renombra todos los .jsx a .js y actualiza los imports internamente.

$srcDir = "src"

Write-Host "=== Renombrando .jsx → .js ===" -ForegroundColor Cyan

# 1. Renombrar todos los archivos .jsx a .js
Get-ChildItem -Path $srcDir -Recurse -Filter "*.jsx" | ForEach-Object {
    $newName = $_.FullName -replace '\.jsx$', '.js'
    Rename-Item -Path $_.FullName -NewName $newName
    Write-Host "  Renombrado: $($_.Name) → $(Split-Path $newName -Leaf)"
}

Write-Host ""
Write-Host "=== Actualizando imports .jsx → .js ===" -ForegroundColor Cyan

# 2. En todos los .js, reemplazar imports que referencien .jsx
Get-ChildItem -Path $srcDir -Recurse -Filter "*.js" | ForEach-Object {
    $content = Get-Content $_.FullName -Raw -Encoding UTF8
    $newContent = $content -replace "\.jsx(['`"])", ".js`$1"
    if ($newContent -ne $content) {
        Set-Content -Path $_.FullName -Value $newContent -Encoding UTF8 -NoNewline
        Write-Host "  Actualizado: $($_.Name)"
    }
}

Write-Host ""
Write-Host "=== Listo! ===" -ForegroundColor Green
Write-Host "Ahora ejecutá: npm run dev"
