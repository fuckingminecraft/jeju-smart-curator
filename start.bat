@echo off
chcp 65001 >nul
cd /d "%~dp0"
title 제주 실시간 스마트 관광 큐레이터

echo ========================================================
echo   🍊 제주 실시간 스마트 관광 큐레이터 (Node.js 실행기)
echo ========================================================
echo.

:: Node.js 설치 확인
where node >nul 2>&1
if %ERRORLEVEL% NEQ 0 (
    echo [오류] Node.js가 설치되어 있지 않거나 환경 변수에 등록되지 않았습니다.
    echo 기본 브라우저로 index.html 파일을 직접 실행합니다...
    start "" "%~dp0index.html"
    echo.
    pause
    exit /b
)

:: Node.js 서버 실행
echo [1/2] Node.js 웹 서버를 시작합니다...
echo [2/2] 브라우저(http://localhost:3000)가 자동으로 실행됩니다.
echo.
echo ※ 프로그램을 종료하려면 이 창을 닫거나 [Ctrl + C]를 누르세요.
echo ========================================================
echo.

node server.js

if %ERRORLEVEL% NEQ 0 (
    echo.
    echo [오류 발생] 서버 실행 중 문제가 발생했습니다.
    pause
)
