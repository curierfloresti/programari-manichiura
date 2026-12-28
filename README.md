# Programări Manichiură

Calendar pentru programări la manichiură, în limba română.

- Luna curentă se deschide singură; la începutul lunii noi trece automat la luna următoare.
- Poți trece manual la luna anterioară sau următoare.
- Apeși pe o zi, apeși pe „+”, alegi ora (08:00–20:00, din 30 în 30 de minute) și scrii numele și prenumele.
- Sub fiecare dată apar ora și numele programărilor.
- Notificare cu sunet cu 30 de minute înainte de fiecare programare.

## Descărcare

- Aplicație web: https://programari-manichiura-94wsbz.freebuff.site
- APK Android: https://programari-manichiura-94wsbz.freebuff.site/download/programari-manichiura.apk

## Structura

- `public/` — aplicația web (PWA), rulează în orice browser.
- `android/` — aplicația Android: un WebView care încarcă `public/` din assets și setează alarme native pentru notificări (funcționează și cu aplicația închisă).
- `scripts/make_icons.py` — generează iconițele din `public/icons/` (rulează `python3 scripts/make_icons.py`).
- `deploy.json`, `worker.js` — publicarea site-ului pe Freebuff Sites.

## Cum se construiește APK-ul

Ai nevoie de JDK 17, Android build-tools 34 și Android platform 34 (`android.jar`).

```bash
JAVA_HOME=/cale/jdk17 \
ANDROID_BT=/cale/build-tools/android-14 \
ANDROID_JAR=/cale/platforms/android-34/android.jar \
bash android/build.sh
```

Rezultatul este `android/build/programari-manichiura.apk`.
