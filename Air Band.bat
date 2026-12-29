@echo off
title Air Band
python "%~dp0app\serve.py"
if errorlevel 1 pause
