@echo off
chcp 65001 >nul
cd /d "%~dp0"
if not exist "node_modules\tsx" (
  echo 请先运行“启动网站.cmd”完成项目依赖安装。
  pause
  exit /b 1
)
node --import tsx scripts/admin-account.mjs
pause
