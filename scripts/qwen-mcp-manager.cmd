@echo off
REM scripts/qwen-mcp-manager.cmd

REM This script is used to launch the Qwen MCP Manager on Windows.
REM It assumes that Node.js is installed and available in the PATH.

node "%~dp0..\dist\index.js" %*