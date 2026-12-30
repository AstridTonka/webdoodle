@echo off
rem Starts webdoodle on this computer / startet webdoodle auf diesem Rechner
chcp 65001 >nul
cd /d "%~dp0"
title webdoodle
powershell -NoProfile -ExecutionPolicy Bypass -File "scripts\start.ps1"
if errorlevel 1 pause
