@echo off
rem Copy what changed from Rulebook Project to Rulebook Project Clone, ready to publish.
rem Only new and changed files are copied; nothing in the Clone is ever deleted.
rem Left out: git history, Claude notes, the Forge app, installed packages, the archive.
setlocal
set "SRC=%~dp0.."
for %%I in ("%SRC%") do set "SRC=%%~fI"
set "DST=%SRC% Clone"
rem GitHub Desktop pushes from the Check20 folder inside the Clone: copy there when it exists.
if exist "%DST%\Check20\.git\" set "DST=%DST%\Check20"

if not exist "%DST%\" (
    echo Could not find the Clone folder:
    echo   %DST%
    echo Nothing was copied.
    pause
    exit /b 1
)

echo Copying changed files
echo   from %SRC%
echo   to   %DST%
echo.
robocopy "%SRC%" "%DST%" /E /XD .git .claude shek-forge node_modules _archive /NP /NDL /NJH
if %ERRORLEVEL% GEQ 8 (
    echo.
    echo Something went wrong: some files were not copied. Look above for errors.
) else (
    echo.
    echo Done. Now commit and push in GitHub Desktop, on the branch Netlify deploys.
)
pause
