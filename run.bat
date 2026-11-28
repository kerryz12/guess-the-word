@echo off
call "%~dp0build.bat" || exit /b 1
call npm --prefix "%~dp0." start
