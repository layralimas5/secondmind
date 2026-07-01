@echo off
REM ===================================================================
REM  SecondMind OS - inicia API + Web em segundo plano.
REM  Nao rode direto: use o start-hidden.vbs (roda sem janela).
REM ===================================================================
setlocal
cd /d "%~dp0.."

REM Se ja houver algo escutando na porta 5173, nao inicia de novo.
netstat -ano | findstr :5173 | findstr LISTENING >nul 2>&1
if %errorlevel%==0 (
  echo [%date% %time%] Servidor ja esta rodando. Nada a fazer.
  exit /b 0
)

REM Pasta de logs fora do OneDrive (evita sincronizacao constante).
set "LOGDIR=%LOCALAPPDATA%\SecondMind"
if not exist "%LOGDIR%" mkdir "%LOGDIR%"

echo [%date% %time%] Iniciando SecondMind OS... >> "%LOGDIR%\server.log"
call npm run dev >> "%LOGDIR%\server.log" 2>&1
