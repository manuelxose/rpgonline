@echo off
setlocal
chcp 65001 >nul
title Ashes of the Hollow - servidor local
cd /d "%~dp0"

echo.
echo   ASHES OF THE HOLLOW - La Cripta de las Cenizas
echo   ---------------------------------------------
echo.

where node >nul 2>nul
if errorlevel 1 (
  echo [ERROR] No se encontro Node.js. Instala Node 22 o superior desde https://nodejs.org y vuelve a ejecutar.
  pause
  exit /b 1
)

where pnpm >nul 2>nul
if errorlevel 1 (
  echo Instalando pnpm...
  call npm install -g pnpm@10
  if errorlevel 1 ( echo [ERROR] No se pudo instalar pnpm. & pause & exit /b 1 )
)

if not exist node_modules (
  echo Instalando dependencias ^(solo la primera vez^)...
  call pnpm install
  if errorlevel 1 ( echo [ERROR] Fallo pnpm install. & pause & exit /b 1 )
)

if not exist apps\web\dist\browser\index.html (
  echo Compilando el cliente ^(solo la primera vez^)...
  call pnpm --filter @aoth/web build
  if errorlevel 1 ( echo [ERROR] Fallo la compilacion del cliente. & pause & exit /b 1 )
)

echo.
echo   Juego:            http://localhost:2567
echo   Otros equipos LAN: http://^<IP-de-este-equipo^>:2567  ^(la IP se muestra abajo^)
echo   Cierra esta ventana para detener el servidor.
echo.
start "" http://localhost:2567
set PORT=2567
call pnpm start
pause
