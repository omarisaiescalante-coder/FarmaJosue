@echo off
setlocal
set "FARMAJOSUE_EXE=%~dp0FarmaJosue.exe"
powershell.exe -NoProfile -NonInteractive -Command "$ErrorActionPreference = 'Stop'; $exe = $env:FARMAJOSUE_EXE; if (!(Test-Path -LiteralPath $exe -PathType Leaf)) { throw 'No se encontro FarmaJosue.exe' }; $shell = New-Object -ComObject WScript.Shell; foreach ($carpeta in @('Programs', 'DesktopDirectory')) { $ruta = Join-Path ([Environment]::GetFolderPath($carpeta)) 'Farmacia Josue.lnk'; $acceso = $shell.CreateShortcut($ruta); $acceso.TargetPath = $exe; $acceso.WorkingDirectory = Split-Path -Parent $exe; $acceso.IconLocation = $exe + ',0'; $acceso.Save() }"
if errorlevel 1 (
    echo No se pudo crear el acceso directo.
    pause
    exit /b 1
)
echo Accesos directos creados en Inicio y en el escritorio.
pause

