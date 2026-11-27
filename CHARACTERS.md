# CHARACTERS — aktor & bentuk

## Kestrel M-2 "Sundara" (pesawat pemain, satu-satunya hero)
- Peran: pesawat latih/touring bermesin tunggal baling-baling, siluet ramah dan terbaca dari belakang (chase) maupun dari kursi pilot (cockpit).
- Ukuran nyata: panjang 8,2 m, rentang sayap 11,0 m, tinggi 2,7 m; prop diameter 1,9 m.
- Bentuk (ANTI-BOXY, wajib): fuselage dari profil lathe (moncong bulat → kabin membesar → ekor meruncing), sayap extrude dari planform melengkung dengan bevel dan ujung meruncing, ekor horizontal + vertikal extrude bevel, canopy gelembung (sphere terpotong, glossy), spinner lathe + 2 bilah prop extrude melengkung, roda dengan spat melengkung. Semua smooth shading; tidak ada BoxGeometry mentah pada pesawat.
- Identitas: livery putih hangat + garis oranye senja di sisi fuselage + trim biru laut di ekor; terbaca dari warna DAN bentuk (canopy besar + prop depan) pada jarak gameplay.
- Cockpit: panel extrude bevel dengan 6 gauge menyala (airspeed, altimeter, attitude, heading, vertical speed, RPM/fuel) — jarum mesh 3D bergerak dari state terbang; glareshield melengkung; yoke sederhana.

## Pulau Sundara (terrain sebagai "karakter" kedua)
- Pulau lonjong ±2.400 × 1.700 m: pantai pasir melingkar, sungai berkelok dari bukit ke laut, patchwork sawah, hutan di punggung bukit, satu kota grid kecil di teluk, satu runway 700 m di dataran pantai timur.
- Bentuk: heightfield smooth-shaded (bukan flat-shaded low-poly), tekstur lukis 2048.

## Ring target (interactable)
- Torus radius 14 m, tabung 0,8 m, emissive emas; ring aktif berdenyut + pilar cahaya tipis agar terlihat dari jauh; 8 ring satu sirkuit.

## Properti pendukung
- Gedung kota: extrude bevel dengan atap miring, tekstur jendela canvas — tidak ada kubus mentah.
- Pohon: bola-bola organik menyatu (smooth), batang silinder meruncing.
- Awan: gumpalan sphere menyatu, material lembut transparan.
- Mercusuar kecil di ujung teluk (silinder meruncing + lampu emissive) sebagai penanda orientasi.
