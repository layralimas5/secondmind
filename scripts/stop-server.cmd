@echo off
REM ===================================================================
REM  SecondMind OS - para o servidor (API + Web).
REM  Encerra os processos Node deste projeto (inclusive orfaos que
REM  ainda nao abriram porta), sem afetar outros apps Node.
REM ===================================================================
powershell -NoProfile -Command "Get-CimInstance Win32_Process -Filter \"Name='node.exe'\" | Where-Object { $_.CommandLine -like '*secondmind-os*' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }"
echo Servidor SecondMind OS parado.
