@echo off
setlocal
chcp 65001 >nul
cd /d "%~dp0"
where node.exe >nul 2>&1
if errorlevel 1 (
  echo 请先安装 Node.js 22.12 或更高版本。
  goto failed
)
if not exist node_modules\vite\bin\vite.js (
  echo 请在项目目录运行 npm ci 安装依赖。
  goto failed
)
echo 正在读取 public\posters 中的宣传图并生成大屏文件...
node node_modules\vue-tsc\bin\vue-tsc.js --noEmit
if errorlevel 1 goto failed
node node_modules\vite\bin\vite.js build
if errorlevel 1 goto failed
echo 更新完成。可打开 dist\offline.html 查看完整轮播。
echo 两台设备请分别使用 dist\personnel.html 和 dist\traffic.html。
pause
exit /b 0

:failed
echo 更新失败，请检查上方信息。
pause
exit /b 1
