@echo off
chcp 936 >nul
setlocal
title DATA-VIZ 数据可视化大屏
cd /d "%~dp0"

set "ROOT=%~dp0"
set "BACKEND=%ROOT%backend"
set "FRONTEND=%ROOT%frontend"

echo.
echo   ==========================================
echo     DATA-VIZ  数据可视化大屏  一键启动
echo   ==========================================
echo.

where node >nul 2>nul
if errorlevel 1 (
    echo   [错误] 没有找到 Node.js，请先安装 Node.js 16 以上版本再运行。
    echo.
    pause
    exit /b 1
)
for /f "delims=" %%v in ('node -v') do echo   Node.js  %%v
echo.

rem ---------- 后端 6166 ----------
call :port_up 6166
if "%PORT_UP%"=="1" (
    echo   [跳过] 后端已经在 6166 端口运行
) else (
    echo   [启动] 后端  node server.js  - 端口 6166
    start "DATA-VIZ backend" /d "%BACKEND%" cmd /k node server.js
)

rem ---------- 前端 8080 ----------
if not exist "%FRONTEND%\node_modules" (
    echo   [准备] 第一次运行，正在安装前端依赖，可能要几分钟...
    pushd "%FRONTEND%"
    call npm install
    popd
    echo.
)

call :port_up 8080
if "%PORT_UP%"=="1" (
    echo   [跳过] 前端已经在 8080 端口运行
) else (
    echo   [启动] 前端  npm run dev  - 端口 8080
    start "DATA-VIZ frontend" /d "%FRONTEND%" cmd /k npm run dev
)
echo.

echo   [等待] 前端编译中，一般 20 - 40 秒，好了会自动打开浏览器...
set /a WAITED=0
:WAIT_FE
call :port_up 8080
if "%PORT_UP%"=="1" goto FE_READY
set /a WAITED+=1
if %WAITED% geq 60 goto FE_TIMEOUT
ping -n 3 127.0.0.1 >nul
goto WAIT_FE

:FE_READY
echo   [完成] http://localhost:8080
start "" http://localhost:8080
goto DONE

:FE_TIMEOUT
echo   [超时] 两分钟还没起来，去看 frontend 那个窗口里的红色报错。

:DONE
echo.
echo   测试账号  admin / zhangsan / lisi     密码  123456
echo   关闭服务  直接关掉 backend 和 frontend 两个窗口
echo.
pause
exit /b 0

rem ---------------------------------------------------------------
rem  子过程: 检查端口是否已在监听, 结果写入环境变量 PORT_UP
rem  用法: call :port_up 8080
rem ---------------------------------------------------------------
:port_up
set "PORT_UP="
for /f "tokens=*" %%L in ('netstat -ano ^| findstr ":%~1" ^| findstr "LISTENING"') do set "PORT_UP=1"
exit /b 0
