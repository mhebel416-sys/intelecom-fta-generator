@echo off
echo =========================================
echo  In-Telecom FTA Generator - Setup
echo =========================================
echo.
echo Get your API key at console.anthropic.com
echo.
set /p APIKEY="Enter your Anthropic API key: "

if "%APIKEY%"=="" (
  echo No key entered. Exiting.
  pause
  exit /b 1
)

echo ANTHROPIC_API_KEY=%APIKEY%> .env
echo PORT=3000>> .env

echo.
echo .env file created successfully.
echo You can now run: npm start
echo.
pause
