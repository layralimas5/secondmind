@echo off
REM ===================================================================
REM  SecondMind OS - adiciona o dominio amigavel "secondmind.test"
REM  ao arquivo hosts, apontando para 127.0.0.1 (uso local no PC).
REM
REM  >>> Precisa de admin: clique com o botao direito e escolha
REM  >>> "Executar como administrador". (Rode so uma vez.)
REM ===================================================================
set "HOSTS=%SystemRoot%\System32\drivers\etc\hosts"
findstr /C:"secondmind.test" "%HOSTS%" >nul 2>&1
if %errorlevel%==0 (
  echo O dominio secondmind.test ja esta configurado.
) else (
  echo.>> "%HOSTS%"
  echo 127.0.0.1    secondmind.test>> "%HOSTS%"
  echo Dominio secondmind.test configurado com sucesso.
)
pause
