@echo off
chcp 936 >nul
setlocal
title DATA-VIZ 数据可视化平台
cd /d "%~dp0"

set "ROOT=%~dp0"
set "BACKEND=%ROOT%backend"
set "FRONTEND=%ROOT%frontend"
set "PAGE=http://localhost:8080/"

echo.
echo   ==========================================
echo      DATA-VIZ 数据可视化平台   一键启动
echo   ==========================================
echo.

where node >nul 2>nul
if errorlevel 1 (
    echo   [错误] 没找到 Node.js，请先安装 Node.js 18 以上版本。
    echo.
    pause
    exit /b 1
)
for /f "delims=" %%v in ('node -v') do echo   Node.js  %%v
echo.

rem ---------------- 后端：先甩出去，不等待 ----------------
call :port_up 6166
if "%PORT_UP%"=="1" (
    echo   [跳过] 后端 6166 已经在运行
) else (
    echo   [启动] 后端 6166
    start "DATA-VIZ backend" /d "%BACKEND%" cmd /k node server.js
)

rem ---------------- 前端 ----------------
if not exist "%FRONTEND%\node_modules" (
    echo   [准备] 首次运行，安装前端依赖（只需一次，可能要几分钟）
    pushd "%FRONTEND%"
    call npm install
    popd
    echo.
)

call :port_up 8080
if "%PORT_UP%"=="1" (
    echo   [跳过] 前端 8080 已经在运行
    echo.
    start "" "%PAGE%"
    echo   [就绪] %PAGE%
) else (
    echo   [启动] 前端 8080
    start "DATA-VIZ frontend" /d "%FRONTEND%" cmd /k npm run dev
    echo.
    echo   [提示] 正在编译，浏览器马上会打开，编好后自动进入平台
    start "" "%ROOT%starting.html"
)

echo.
echo   ----------------------------------------------------------
echo    测试账号  admin / zhangsan / lisi     密码都是 123456
echo    停止服务  关掉 backend 和 frontend 两个黑窗口
echo   ----------------------------------------------------------
echo.
pause
exit /b 0

rem ---------------------------------------------------------------
rem 端口监听检测
rem ---------------------------------------------------------------
:port_up
set "PORT_UP="
for /f "tokens=*" %%L in ('netstat -ano ^| findstr ":%~1" ^| findstr "LISTENING"') do set "PORT_UP=1"
exit /b 0
