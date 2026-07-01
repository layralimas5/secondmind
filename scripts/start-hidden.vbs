' ===================================================================
'  SecondMind OS - lanca o servidor SEM abrir janela de terminal.
'  Este e o arquivo usado pela tarefa de inicializacao do Windows.
' ===================================================================
Set fso = CreateObject("Scripting.FileSystemObject")
scriptDir = fso.GetParentFolderName(WScript.ScriptFullName)
Set sh = CreateObject("WScript.Shell")
' 0 = janela oculta ; False = nao espera terminar
sh.Run """" & scriptDir & "\start-server.cmd""", 0, False
