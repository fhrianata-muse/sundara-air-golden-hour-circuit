# BAR — standar lolos build ini

## Metrik penentu (dari competition.yaml, verbatim substance)
Juri AI pairwise (superbot / z-ai/glm-5.3-flash) hanya melihat contact sheet screenshot + outline source (1.536 token). Kriteria berurutan:
1. Game terbang lengkap terlihat di screenshot game itu sendiri (cockpit/chase view, terrain dikenali, pesawat + instrumen menyala, runway/ring di depan, ALT/SPD/HDG di HUD).
2. Fun & depth (throttle/turn discipline, misi beragam, fuel/damage = keputusan).
3. Feel & polish (kontrol responsif, kamera tidak melawan, landing/crash terbaca).
4. Look & originality (satu gaya, pesawat terlihat dibangun, instrumen terlihat dipakai).
5. Struktur source (file satu tugas, nama sesuai fungsi).

## Cutoff nyata
- Zona bayar: top 50 final heat. Tiket heat: top 200 papan dev / klasemen ronde blind terakhir.
- Target submit: sebelum cutoff ronde 2026-11-27 19:57 WIB agar dapat rank ronde + tetangga 5 atas/bawah untuk teardown Fase 8.
- Target proxy nilai-sendiri: ≥0,75 vs set juara proksi (house #2 starter + rival kuat hipotetis), simulasi dua arah kedua urutan slot, prompt juri verbatim.

## Scorecard Fase 3 (premium: semua kategori ≥2, rata-rata ≥2,3, nol kegagalan otomatis)
Kategori (skala 0–3), dinilai reviewer fresh-context dari frame ACTIVE-PLAY:
1. Hero (pesawat) — bentuk halus terbaca sebagai pesawat beneran, bukan rakitan primitif.
2. Terrain & dunia — pulau dikenali: pantai, sungai, sawah, kota, runway terbaca dari udara.
3. Instrumen & HUD — gauge menyala + ALT/SPD/HDG terbaca saat frame diciutkan.
4. Cahaya & mood — golden hour satu gaya, bayangan panjang, tidak ada area mati/gelap.
5. Komposisi screenshot — subjek besar, tujuan (ring/runway) di depan, terbaca sekilas.
6. Kedalaman game — bukti misi/fuel/damage/landing terlihat di frame atau outline.
7. Orisinalitas — nama/gaya sendiri, tidak menyerupai game komersial.

## KEGAGALAN OTOMATIS (satu saja berdiri = gate GAGAL)
- **Boxy/primitive-looking hero atau terrain = automatic failure at the Phase 3 gate** (perintah Bos): pesawat atau fitur terrain yang terlihat sebagai kubus/primitif mentah tanpa bevel/smoothing.
- Frame didominasi placeholder / title screen / bukan active play.
- HUD statis menutupi game (stat-cards) atau HUD tidak memuat ALT/SPD/HDG.
- Fog/gelap dipakai menutupi ketiadaan geometri.
- Screenshot hasil edit/komposit (harus render asli kode sendiri).
- Ada request network saat game dimainkan offline.

## Anggaran performa (QA Fase 5)
<10 ms/frame di laptop, <300 draw calls, <2 jt segitiga; capture deterministik (seed tetap, state ter-stage via parameter URL).
