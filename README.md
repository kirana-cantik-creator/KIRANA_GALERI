# Kirana Gallery 1.0.0 (KIRANA CANTIK)

## Web
Jalankan `npx serve .` lalu buka alamat yang muncul.

## GitHub Pages
Unggah isi folder ke repositori, lalu Settings > Pages > Deploy from a branch > main / root.

## APK (Node 20+, Android Studio, di komputer; perintah build memakai shell Linux/macOS/Git Bash)
1. `npm install`
2. `npm run build`
3. `npx cap add android` (sekali saja, membuat folder android/)
4. `npm run sync && npx cap open android`
5. Debug: Build > Build APK(s). Release: Build > Generate Signed App Bundle / APK.

Versi ini memakai pemilih file sistem, jadi tidak perlu izin media.

## Belum ada
MediaStore native, PIN/album tersembunyi, ZIP dan cadangan media, crop/resize/teks/stiker, pindah file asli, riwayat video.
