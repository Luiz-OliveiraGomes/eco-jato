@echo off
chcp 65001 >nul
cd /d "%~dp0"

echo.
echo === 1/3 Verificando build web do Eco Jato ===
if not exist "dist\index.html" (
  echo Gerando pasta dist...
  call .\node_modules\.bin\expo.cmd export --platform web
  if errorlevel 1 (
    echo Erro ao gerar o build web.
    pause
    exit /b 1
  )
) else (
  echo Pasta dist ja pronta. (Para gerar uma versao nova depois de editar o app, apague a pasta dist e rode novamente.)
)

echo.
echo === 2/3 Verificando login na Cloudflare ===
call npx -y wrangler whoami >nul 2>&1
if errorlevel 1 (
  echo Abrindo o navegador para autenticar na sua conta Cloudflare...
  call npx -y wrangler login
  if errorlevel 1 (
    echo Nao foi possivel concluir o login na Cloudflare.
    pause
    exit /b 1
  )
)

echo.
echo === 3/3 Publicando no Cloudflare Pages (eco-jato) ===
call npx -y wrangler pages deploy dist --project-name eco-jato

echo.
echo Pronto! Copie o link .pages.dev exibido acima para abrir ou enviar aos socios.
pause
