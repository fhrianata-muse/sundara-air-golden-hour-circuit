# LOOK — Sundara Air: Golden Hour Circuit

Satu ide yang terbaca: **terbang sore keemasan di atas pulau tropis yang dikenali, mengejar ring bercahaya, pulang mendarat sebelum bahan bakar habis.**

## Referensi (riset referensi-dulu, pool ≥$100)
1. Microsoft Flight Simulator golden-hour screenshots (flyingmag.com "Is It Real or a Flight Sim?", forums.flightsimulator.com "Post your sunset") — sore akhir / golden hour membuat warna "pop", visibilitas jauh jernih. → Perubahan konkret: matahari rendah 9° di barat-barat laut, warna hangat #ffb36b, kabut hanya di garis horizon, langit jernih di atas.
2. Aerofly FS (PC Gamer review) — terrain texture tajam + cockpit "beautifully crafted". → Perubahan konkret: tekstur terrain dilukis di canvas 2048 (patchwork sawah, garis pantai, grid kota terbaca dari 300 m), panel cockpit canvas 2048 dengan gauge menyala.
3. MSFS screenshot culture (Instagram @msfsofficial carousel) — shot yang menang perhatian: cockpit view di atas terrain ikonik + pesawat kecil di atas kota tepi sungai. → Perubahan konkret: komposisi cover = chase view, pesawat di sepertiga bawah, coastline + sungai + kota dalam satu frame, ring berikutnya tepat di depan.

## Palet (hex)
- Langit zenith #2e5f8a → horizon #f7c873 → pita matahari #ffdf9e
- Matahari / cahaya kunci #ffb36b; ambient hemisphere: sky #ffe3b3, ground #4a6741
- Laut dangkal #2fa3a0, laut dalam #17617d, pasir pantai #ecd9a0
- Daratan: rumput #69a84f, sawah #8fbf5a / #c9d169, tanah kering #b99b5f, hutan #3d7038
- Kota: atap #b0563a / #7a8894, jalan #5c6066
- Runway: aspal #3c4043, marka #f5f2e8, lampu tepi #ffd76a
- Pesawat (Kestrel M-2): fuselage putih hangat #f2ede2, aksen oranye senja #e86a2a, trim biru laut #175d7d, kaca canopy #1c2f3a metalik
- Ring aktif #ffd23e emissive; ring berikutnya berdenyut; ring selesai #57e6a3
- HUD: teks #eaf6ff, aksen #ffd23e, panel gelap rgba(8,18,28,.55)

## Cahaya & rendering
- Golden hour preset utuh: DirectionalLight #ffb36b intensitas 2,6 dari azimut barat-barat laut elevasi 9°, bayangan 2048; HemisphereLight; fog eksponensial tipis #f2b879; ACESFilmicToneMapping exposure 1,15; PMREM environment dari sky dome gradien.
- Antialias ON, pixelRatio min(devicePixelRatio, 2) — capture di-set 2 untuk ketajaman, file submit di-downscale ke 1280.
- Tekstur canvas 2048 (terrain paint, panel cockpit, livery), anisotropy = max renderer.

## Kamera
- Chase: FOV 55, di belakang-atas pesawat, lag halus, tidak pernah memotong terrain.
- Cockpit: FOV 62 dari kursi pilot, panel + coaming dalam frame bawah, hidung pesawat terlihat.
- Screenshot harus terbaca sekilas saat diciutkan ke 768×480: siluet pesawat besar, ring/runway di tengah-depan, HUD kontras.

## Yang dilarang
- Tidak ada 2D di mana pun (perintah Bos): semua 3D three.js.
- Tidak ada bentuk boxy mentah yang terlihat kamera (lihat BAR.md — kegagalan otomatis).
- Tidak ada aset luar / network: semua file di game/ atau data: URI.
