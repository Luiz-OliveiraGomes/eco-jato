@echo off
chcp 65001 >nul
cd /d "%~dp0"

echo.
echo === 1/2 Gerando build estatico do site Eco Jato (pasta out) ===
call .\node_modules\.bin\next.cmd build
if errorlevel 1 (
  echo Erro ao gerar o build do site.
  pause
  exit /b 1
)

echo.
echo === 2/2 Publicando site no Cloudflare Pages (eco-jato) ===
call npx -y wrangler pages deploy out --project-name eco-jato

echo.
echo Pronto! Copie o link .pages.dev exibido acima para abrir o site.
pause
