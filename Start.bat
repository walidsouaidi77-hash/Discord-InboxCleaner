@echo off
setlocal EnableExtensions DisableDelayedExpansion
title SAKARAT77 - Discord Inbox
pushd "%~dp0" || exit /b 1
echo.
echo     S A K A R A T 7 7    /    Discord Inbox
echo.
if not exist "app\main.py" goto :extract
if not exist "app\controls.js" goto :extract
if not exist "app\servers.js" goto :extract
if not exist "app\servers.py" goto :extract
if not exist "app\index.html" goto :extract
if not exist "app\panel.js" goto :extract
if not exist "app\panel.css" goto :extract
if not exist "app\inbox.py" goto :extract
if not exist "requirements.txt" goto :extract
if not defined LOCALAPPDATA goto :failed
set "HOME77=%LOCALAPPDATA%\SAKARAT77\Inbox"
set "VENV=%HOME77%\venv-1.62"
set "PYEXE=%VENV%\Scripts\python.exe"
set "PLAYWRIGHT_BROWSERS_PATH=%HOME77%\browsers"
set "PYTHONPATH="
set "PYTHONHOME="
set "DEBUG="
set "PWDEBUG="
if exist "%PYEXE%" (
    "%PYEXE%" -I -c "from importlib.metadata import version; from playwright.async_api import async_playwright; assert version('playwright') == '1.62.0'" >nul 2>&1
    if not errorlevel 1 goto :launch
)
echo [1/3] Checking Python...
call :find_python
if defined BASEPY goto :prepare
where winget.exe >nul 2>&1
if errorlevel 1 goto :need_python
echo Python is missing. Installing Python 3.13 for this Windows user with WinGet...
winget.exe install --id Python.Python.3.13 --exact --source winget --scope user --silent
call :find_python
if not defined BASEPY goto :need_python
:prepare
echo [2/3] Preparing private environment...
"%BASEPY%" -I -m venv "%VENV%"
if errorlevel 1 goto :failed
"%PYEXE%" -I -m pip --isolated --disable-pip-version-check install --only-binary=:all: --requirement "%~dp0requirements.txt"
if errorlevel 1 goto :failed
:launch
echo [3/3] Opening SAKARAT77. Keep this window open.
"%PYEXE%" -E -s -B -u "app\main.py"
if errorlevel 1 goto :failed
popd
exit /b 0

:find_python
set "BASEPY="
for %%V in (313 312 314 311 310) do (
    if exist "%LOCALAPPDATA%\Programs\Python\Python%%V\python.exe" call :checkpy "%LOCALAPPDATA%\Programs\Python\Python%%V\python.exe"
    if defined BASEPY exit /b 0
)
for %%V in (3.13 3.12 3.14 3.11 3.10) do (
    if not defined BASEPY for /f "delims=" %%P in ('py.exe -%%V -I -c "import sys;print(sys.executable)" 2^>nul') do call :checkpy "%%P"
)
if defined BASEPY exit /b 0
for /f "delims=" %%P in ('where.exe python.exe 2^>nul ^| findstr.exe /v /i "WindowsApps"') do if not defined BASEPY call :checkpy "%%P"
exit /b 0

:checkpy
if not exist "%~1" exit /b 0
"%~1" -I -c "import sys,venv,ensurepip;sys.exit(0 if (3,10) <= sys.version_info[:2] <= (3,14) else 1)" >nul 2>&1
if not errorlevel 1 set "BASEPY=%~1"
exit /b 0

:extract
echo Extract the complete ZIP to a folder before opening Start.bat.
goto :end_error
:need_python
echo Please install 64-bit Python 3.13 from https://www.python.org/downloads/windows/
echo Include pip and venv, then run Start.bat again.
goto :end_error
:failed
echo Could not start. Check your Internet connection and close any second copy of SAKARAT77.
echo See README.txt for troubleshooting.
:end_error
pause
popd
exit /b 1
