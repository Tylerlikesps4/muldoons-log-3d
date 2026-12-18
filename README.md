# MULDOON'S LOG: Volume One (3D VHS Survival Horror)

A 3D first-person found-footage analog horror game built with Three.js, inspired by Ali Awada's **MULDOON'S LOG - Volume One** (*Jurassic Park* VHS analog horror series).

## Premise
**Isla Nublar — September 14, 1991, 23:41.**  
A tropical storm has tripped three perimeter junction relays in Sector 4 (Raptor Quarantine). Armed with Robert Muldoon's Franchi SPAS-12 shotgun and an InGen camcorder (`CAM #07`), enter the dark jungle compound, reboot **Junctions A, B, and C**, recover **4 missing VHS Field Logs**, and survive **The Big One's** pack to lock down the 10,000-volt perimeter fence.

## Play Now
- **Play Instantly in Browser (Desktop & Mobile PWA):** https://tylerlikesps4.github.io/muldoons-log-3d/
- **Android Mobile App (100% Offline APK):** Download `MuldoonsLog-Vol1.apk` from [Releases](https://github.com/Tylerlikesps4/muldoons-log-3d/releases)

## Running Locally (Web & Installable PWA)
```bash
python3 -m http.server 8080 --bind 127.0.0.1
```
Then open `http://127.0.0.1:8080/` in your browser (supports **Add to Home Screen** offline PWA on Android & iOS).

## Native Android Mobile App (APK)
A standalone, 100% offline Android APK (fullscreen landscape, hardware-accelerated WebGL, native haptic vibration, HTTPS WebView asset interception) is built from `android/` into `dist/MuldoonsLog-Vol1.apk`:
```bash
bash android/build_apk.sh
```

## Controls
- **Move:** `WASD` / Arrow Keys (or on-screen virtual joystick on touch devices)
- **Look:** Mouse (click canvas to lock cursor) or drag right side of screen on touch
- **Fire SPAS-12:** Left Click / `FIRE`
- **Reload Shell:** `R` / `RLD`
- **Interact / Hold to Reboot:** `E` / `USE`
- **Flashlight:** `F` / `LIGHT`
- **IR Night-Vision (NightShot):** `V` / `IR`
- **Sprint / Crouch:** `Shift` / `C`
- **VHS Log Archive / Pause:** `Tab` / `Esc`
