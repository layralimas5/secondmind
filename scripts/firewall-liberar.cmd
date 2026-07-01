@echo off
REM ===================================================================
REM  SecondMind OS - libera as portas 5173 (web) e 4000 (api) no
REM  firewall, para o celular/outros aparelhos acessarem pela rede.
REM
REM  >>> RODE UMA UNICA VEZ: clique com o botao direito e escolha
REM  >>> "Executar como administrador".
REM ===================================================================
netsh advfirewall firewall delete rule name="SecondMind OS (dev)" >nul 2>&1
netsh advfirewall firewall add rule name="SecondMind OS (dev)" dir=in action=allow protocol=TCP localport=5173,4000 profile=private
echo.
echo Portas 5173 e 4000 liberadas no firewall (rede privada).
echo Pode fechar esta janela.
pause
