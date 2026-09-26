@echo off
chcp 65001 >nul
cd /d "%~dp0"
node --env-file=.env --import tsx scripts/database-info.ts
pause
