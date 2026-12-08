@echo off
title Autify-Evo Dev Tools v5.0.0
:menu
cls
echo ==========================================
echo        AUTIFY-EVO DEV TOOLS v5.0.0
echo ==========================================
echo  [1] Avvia Stack Completo (Docker Compose)
echo  [2] Ferma Stack (Docker Compose Down)
echo  [3] Avvia Backend Locale (FastAPI)
echo  [4] Avvia Frontend Locale (Next.js Dev)
echo  [5] Build Frontend Static Export (Next.js)
echo  [0] Esci
echo ==========================================
set /p choice="Scegli un'opzione: "

if "%choice%"=="1" docker compose up --build -d & pause & goto menu
if "%choice%"=="2" docker compose down & pause & goto menu
if "%choice%"=="3" cd backend && uvicorn app.main:app --reload --port 8000 & cd .. & pause & goto menu
if "%choice%"=="4" cd frontend && npm run dev & cd .. & pause & goto menu
if "%choice%"=="5" cd frontend && npm run build & cd .. & pause & goto menu
if "%choice%"=="0" exit
goto menu
