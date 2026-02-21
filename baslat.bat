@echo off
title Nexus Mailer Baslatici
color 0b

echo ===================================================
echo             NEXUS MAILER KURULUMU               
echo ===================================================
echo.
echo Gerekli Python kutuphaneleri yukleniyor...
pip install -r requirements.txt
echo.
echo ===================================================
echo             NEXUS MAILER BASLATILIYOR            
echo ===================================================
echo.
python app.py
pause
