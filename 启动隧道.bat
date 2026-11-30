@echo off
chcp 65001 >nul
setlocal
title DATA-VIZ 公网隧道
cd /d "%~dp0"

set "ROOT=%~dp0"
set "BACKEND=%ROOT%backend"

echo.
echo   ==========================================================
echo     DATA-VIZ  公网隧道（后端 6166 + Cloudflare 免费隧道）
echo   ==========================================================
echo.

where node >nul 2>nul
if errorlevel 1 (
    echo   [错误] 没有找到 Node.js，请先安装 Node.js 18 以上版本。
    pause
    exit /b 1
)

rem ---------- 1. 后端 6166 ----------
call :port_up 6166
if "%PORT_UP%"=="1" (
    echo   [跳过] 后端已经在 6166 端口运行
) else (
    echo   [启动] 后端  node server.js
    start "DATA-VIZ backend" /d "%BACKEND%" cmd /k node server.js
    ping -n 4 127.0.0.1 >nul
)

rem ---------- 2. cloudflared ----------
set "CF=C:\Program Files (x86)\cloudflared\cloudflared.exe"
if not exist "%CF%" set "CF=C:\Program Files\cloudflared\cloudflared.exe"
if not exist "%CF%" set "CF=%LOCALAPPDATA%\Microsoft\WinGet\Links\cloudflared.exe"
if not exist "%CF%" (
    echo   [错误] 没有找到 cloudflared。
    echo          安装命令：winget install Cloudflare.cloudflared
    pause
    exit /b 1
)

echo.
echo   [启动] Cloudflare 临时隧道  -^>  http://localhost:6166
echo.
echo   ----------------------------------------------------------
echo   下面会出现一行 https://xxxx-xxxx.trycloudflare.com 地址，
echo   把它（末尾要带斜杠）填进 GitHub 仓库的 Actions 变量
echo   API_BASE_URL，然后重跑一次 Deploy 工作流。
echo.
echo   注意：这个窗口不能关，关了外网链接就断了。
echo         每次重启地址都会变，变了要重新填一遍变量。
echo   ----------------------------------------------------------
echo.

"%CF%" tunnel --url http://localhost:6166 --no-autoupdate

echo.
echo   [退出] 隧道已关闭。
pause
exit /b 0

rem ---------------------------------------------------------------
rem  端口监听检测：命中就设 PORT_UP=1
rem  用法：call :port_up 8080
rem ---------------------------------------------------------------
:port_up
set "PORT_UP="
for /f "tokens=*" %%L in ('netstat -ano ^| findstr ":%~1" ^| findstr "LISTENING"') do set "PORT_UP=1"
exit /b 0
