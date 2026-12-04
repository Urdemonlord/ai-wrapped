> Status note, 4 Dec 2026: the site is live at aiwrapped.meowlabs.id with 13 adapters. The draft claims below about domain and scope are stale and kept for history.

# AI Wrapped, Design Doc

- **Produk:** AI Wrapped
- **Tagline:** Your AI Life, Wrapped
- **Status:** Draf reposisi, 4 Des 2026
- **Pendahulu:** 9Router Wrapped 2026 (`wrapped.meowlabs.id`, live)
- **Desain:** Editorial Brutalism (diwarisi dari `design.md` v1.0 dan `design-v2.md` v2.0)
- **Dokumen pendamping:** `DATA-SCHEMA.md` (schema internal universal dan mapping adapter)

Dokumen ini adalah keputusan arah, bukan klaim fitur yang sudah jadi. Yang jalan hari ini hanya upload `data.sqlite` 9Router dan input manual di generator yang live. Semua sumber lain di dokumen ini adalah rencana V0.2 dan V0.3, bukan fitur yang ada.

## 1. Masalah

Pemakaian AI seseorang sekarang tersebar di banyak tempat: chat dengan ChatGPT atau Claude, coding dengan OpenCode atau Codex, gateway seperti 9Router atau OpenRouter, dan model lokal seperti Ollama. Tidak ada satu tempat yang menunjukkan setahun pemakaian AI itu sebagai satu cerita.

Spotify Wrapped bekerja karena musik seseorang ada di satu tempat. Pemakaian AI tidak begitu. Jadi produk ini harus mengumpulkan jejak dari banyak sumber, menormalkannya ke satu dataset, lalu menceritakannya sebagai identitas, bukan sebagai dashboard.

Produk lama, 9Router Wrapped, membuktikan mesinnya jalan: upload satu file SQLite, statistik dan kartu personal ter-render lokal di browser, tanpa server menyimpan apa pun. Batasnya adalah identitas. Produk itu hanya bercerita tentang satu gateway. Pengguna yang sebagian besar kerjanya di ChatGPT atau Claude Code tidak terwakili.

## 2. Bentuk produk

AI Wrapped adalah satu tempat melihat pemakaian AI setahun, lepas dari platform, provider, model, dan tools.

- Satu cerita setahun, dari semua sumber yang pengguna pilih untuk diimpor.
- Satu identitas AI (personality, Model DNA, ekosistem), dihitung dari dataset gabungan, bukan dari satu sumber.
- Satu pengalaman Wrapped yang bisa dieksplorasi (The Archive) dan satu kartu personal yang bisa dibagikan (The Identity).
- Local-first. File pengguna dibaca di perangkatnya sendiri. Tidak ada API key yang dibutuhkan untuk impor file.

Yang tidak berubah dari produk lama: desain Editorial Brutalism, pemisahan Archive dan Identity, mesin personality, dan ekspor PNG serta Story 9:16.

Yang berubah: 9Router turun dari identitas produk menjadi salah satu sumber data. Routing Flow, yang dulu fitur utama halaman, menjadi fitur khusus pengguna AI gateway, tampil hanya bila dataset mengandung data routing.

## 3. Scope V0.1

V0.1 hanya berisi schema dan import engine. Bukan semua adapter.

Yang masuk V0.1:

1. Schema internal universal (`DATA-SCHEMA.md`), lengkap dengan aturan null vs nol dan tiga tingkat akurasi.
2. Import Manager: deteksi format file (ZIP, JSON, JSONL, CSV, SQLite), routing ke adapter yang tepat, dan laporan hasil impor per sumber.
3. Schema Detection: kenali struktur file yang masuk sebelum parsing, tolak dengan pesan yang jelas bila struktur tidak dikenal.
4. Normalization Engine: ubah output tiap adapter menjadi record schema universal yang sama.
5. Adapter referensi 9Router, dipindah dari perilaku `parseDB` di `generator.html` yang sudah jalan, bukan ditulis ulang dari nol. Perilakunya didokumentasikan di `DATA-SCHEMA.md` bagian 6.
6. Input manual tetap didukung sebagai sumber data, dengan aturan jujur yang sama seperti sekarang (angka ketikan tangan, bukan dari file).

Yang TIDAK masuk V0.1:

- Adapter ChatGPT, Claude, Gemini, OpenRouter, OpenCode, Codex, Cursor, Ollama, dan generic CSV/JSON. Itu V0.2 dan V0.3.
- Personality Engine dan Intelligence Engine versi multi-sumber (V0.4). Mesin personality yang ada tetap dipakai apa adanya untuk dataset 9Router dan manual.
- Wrapped Experience dan card generator versi universal (V0.5). Generator yang live tetap dipakai apa adanya sampai V0.5.
- Akun pengguna, sinkronisasi cloud, dan Compare with Community. Tidak ada data komunitas, jadi fitur itu tidak dibangun dan tidak dipura-pura ada.

## 4. Arsitektur

Alur data, dari file mentah sampai kartu:

```
Data Sources
     |
     v
Import Manager (deteksi format, routing, laporan per sumber)
     |
     v
Source Adapters (satu adapter per platform, output mentah terstruktur)
     |
     v
Schema Detection (kenali struktur, tolak yang tidak dikenal)
     |
     v
Normalization Engine (Postel di input, ketat di output)
     |
     v
Unified AI Dataset (satu schema, lihat DATA-SCHEMA.md)
     |
     v
Statistics Engine + Personality Engine + Timeline Engine
     |
     v
Wrapped Renderer (Archive + Identity)
     |
     v
Interactive Experience (web)
     |
     v
PNG / Story Export (1080x1350 kartu 4:5, 1080x1920 story 9:16)
```

Aturan arsitektur:

- Statistics Engine, Personality Engine, dan Timeline Engine tidak tahu sumber datanya. Mereka hanya membaca Unified AI Dataset. Adapter baru tidak boleh mengubah mesin hitung.
- Satu adapter, satu platform, satu tanggung jawab: membaca format sumber itu dan mengeluarkannya sebagai record universal. Adapter tidak menghitung statistik dan tidak me-render.
- Normalization Engine adalah satu-satunya tempat aturan Postel hidup (lihat `DATA-SCHEMA.md` bagian 4). Adapter menyerahkan nilai mentah, normalizer yang memutuskan.
- Semua pemrosesan file terjadi lokal di browser. Tidak ada upload file ke server, tidak ada API key yang disimpan, tidak ada isi prompt atau completion yang dibawa ke kartu publik.
- Nama field kanonik sama di kedua dokumen: satu record adalah `source` (`platform`, `type`, `import_id`), `activity` (`timestamp`, `model`, `provider`, `requests`), `usage` (`input_tokens`, `output_tokens`, `cached_tokens`), dan `cost` (`amount`, `currency`, `accuracy`). Definisi lengkapnya ada di `DATA-SCHEMA.md` bagian 1.

## 5. Struktur modul

Struktur target untuk reposisi ini. Kode yang live hari ini masih satu file `generator.html`; struktur di bawah adalah arah refactor, bukan keadaan sekarang.

```
ai-wrapped/
  apps/
    web/                  # pengalaman Wrapped (Archive + Identity + upload)
  packages/
    core/                 # schema, normalization, statistics, personality, insights
    adapters/
      chatgpt/            # V0.2, rencana
      claude/             # V0.2, rencana
      gemini/             # V0.2, rencana
      openrouter/         # V0.3, rencana
      9router/            # adapter referensi, perilaku sudah jalan di generator.html
      opencode/           # V0.2, rencana
      codex/              # V0.3, rencana
      cursor/             # V0.3, rencana
      ollama/             # V0.3, rencana
      generic/            # V0.3, CSV/JSON/SQLite generik, rencana
    visualizations/       # Routing Flow, Usage Orbit, Timeline, Provider Wars
    export/               # PNG kartu 4:5, Story 9:16, QR
  docs/
    DATA-SCHEMA.md        # dokumen ini di samping design doc
    ADAPTER-GUIDE.md      # rencana, panduan menulis adapter baru
  design.md               # arah desain Editorial Brutalism (diwarisi dari v1.0/v2.0)
```

Prinsip modul: `packages/core` tidak boleh mengimpor apa pun dari `packages/adapters`. Adapter bergantung pada core, bukan sebaliknya. `packages/visualizations` dan `packages/export` hanya membaca output mesin hitung, tidak membaca file sumber langsung.

## 6. Fitur universal

Fitur ini dihitung dari Unified AI Dataset, apa pun sumbernya:

- **Your AI Year.** Total request, total token, hari aktif, streak, bulan dan hari tersibuk, jam tersibuk. Tahun yang ditampilkan adalah tahun modal, yaitu tahun dengan request terbanyak, mengikuti perilaku `computeStats` yang sudah jalan.
- **Your AI Ecosystem.** Model dan provider yang dipakai, top 5 plus agregat Lainnya, model unik dan provider unik. Persen dibulatkan dan disesuaikan ke 100, mengikuti `topList`.
- **Your AI Timeline.** Aktivitas bulanan Januari sampai Desember, strip 24 jam, anotasi peak. Hanya dari timestamp yang berhasil dinormalisasi. Baris tanpa timestamp yang bisa dibaca dibuang dan dihitung sebagai baris terlewat di laporan impor, bukan diam-diam dihitung nol.
- **Your AI Personality.** Tujuh arketipe dari mesin yang sudah jalan (`computePersonality`): THE NIGHT OWL, THE MODEL HUNTER, THE TOKEN BEAST, THE ROUTING MASTER, THE POWER USER, THE SPECIALIST, THE EXPLORER. Skor ternormalisasi 0 sampai 1, primary tertinggi, secondary bila selisih tidak lebih dari 0,10. Aturan dan jangkarnya (200 model, 20 provider, 100 ribu request, 10 miliar token log) adalah keputusan desain, bukan fakta, dan harus tetap didokumentasikan begitu di V0.4.
- **Your Model DNA.** Model favorit, share-nya, dan seberapa besar ketergantungan pada satu model (skor SPECIALIST).
- **Your AI Identity.** Kartu personal: personality, total request, total token, model favorit, provider favorit. Delapan gaya kartu yang ada (Bento, Headline, Poster, OG, Brutalist, Terminal, Cybernetic, Swiss Editorial) tetap dipakai. Satu mesin perilaku, delapan skin visual, mengikuti arsitektur yang didokumentasikan di `work/sdk-primitives/PRIMITIVES.md`, termasuk 10 kebocoran yang diketahui di sana dan belum diperbaiki.

### Routing Flow, fitur khusus gateway

Routing Flow hanya tampil bila dataset mengandung pasangan provider dan model yang bisa dihitung (kolom `source.platform` bertipe gateway, atau record membawa `provider` dan `model` dari sumber gateway). Untuk dataset yang hanya berisi ekspor chat, seksi ini tidak tampil dan tidak diganti placeholder yang mengarang alur.

Alasan: Routing Flow bercerita tentang perjalanan request dari gateway ke provider ke model. Tanpa data routing, tidak ada perjalanan yang bisa digambar dengan jujur. Panel yang sudah live (4 pasangan teratas, pita proporsional terhadap total, caption cakupan jujur) adalah referensi tampilannya.

## 7. Halaman upload universal

Satu halaman upload untuk semua sumber:

- Format yang diterima: ZIP, JSON, JSONL, CSV, SQLite. Tiap format dirutekan ke adapter berdasarkan deteksi struktur, bukan berdasarkan nama file saja.
- Pesan halaman, verbatim: "YOUR DATA STAYS YOURS. NO API KEY REQUIRED FOR FILE IMPORTS."
- Penjelasan di bawahnya, dalam bahasa pengguna: file dibaca di browser, tidak pernah keluar dari perangkat, tidak ada isi percakapan yang disimpan atau ditampilkan di kartu.
- Hasil impor dilaporkan per sumber: jumlah record yang masuk, jumlah baris yang terlewat dan alasannya (misal timestamp tidak bisa dibaca), field yang bernilai null karena tidak ada di sumber, dan tingkat akurasi tiap angka yang ditampilkan.
- Input manual tetap ada sebagai jalan bagi pengguna yang sumbernya belum punya adapter. Angka manual ditandai sebagai `accuracy: estimated` di mana pun ia dipakai, dan visualisasi yang butuh distribusi (timeline, routing, orbit) menampilkan status tidak tersedia dari input manual, bukan grafik karangan.

## 8. Keputusan yang sudah diambil

| Keputusan | Isi | Sumber |
|---|---|---|
| Nama produk | AI Wrapped | Arya, 4 Des 2026 |
| Tagline | Your AI Life, Wrapped | Arya, 4 Des 2026 |
| Desain | Editorial Brutalism, diwarisi dari v1.0 dan v2.0 | `design.md`, `design-v2.md` |
| Local-first | File dibaca di browser, tanpa upload ke server | `design.md` bagian 12 |
| Tanpa API key untuk impor file | Impor file tidak butuh API key | Arya, 4 Des 2026 |
| 9Router sebagai satu sumber | 9Router adalah adapter referensi, bukan identitas produk | Arya, 4 Des 2026 |
| Routing Flow dipertahankan | Tetap ada sebagai fitur khusus pengguna AI gateway | Arya, 4 Des 2026 |
| Pemisahan Archive dan Identity | Website yang bisa dieksplorasi, plus kartu personal yang bisa diekspor | `design-v2.md` bagian 6 |
| Delapan gaya kartu | Bento, Headline, Poster, OG, Brutalist, Terminal, Cybernetic, Swiss Editorial | Build live 3 sampai 4 Des 2026 |
| Empat adapter akurat lebih baik dari sepuluh yang keliru | Adapter hanya dirilis bila mapping-nya terverifikasi dari sumbernya | Arya, 4 Des 2026 |
| Tahapan | V0.1 schema dan import engine, V0.2 ChatGPT/Claude/OpenCode/9Router, V0.3 Codex/OpenRouter/Ollama/generic CSV/JSON, V0.4 personality dan intelligence engine, V0.5 wrapped experience dan card generator, V1.0 public launch | Arya, 4 Des 2026 |

## 9. Keputusan terbuka

- **Domain.** Kandidat `aiwrapped.meowlabs.id`. Ini kandidat, belum diputuskan, jangan perlakukan sebagai final. Domain live hari ini tetap `wrapped.meowlabs.id`.
- **Urutan adapter V0.2.** Tahapan menyebut ChatGPT, Claude, OpenCode, dan 9Router di V0.2, tapi urutan pengerjaan di dalam V0.2 belum diputuskan. 9Router sudah jalan sebagai adapter referensi; tiga lainnya masih rencana.
- **Nama akhir.** Nama AI Wrapped sudah diputuskan untuk reposisi ini. Bila masih ada keraguan soal nama akhir sebelum V1.0, keputusan itu dicatat di sini saat diambil, bukan diam-diam diganti di kode.
- **Batas akurasi biaya.** Total biaya 9Router tercatat 2.060,45 tanpa satuan label di database. Sampai ada sumber yang melabeli satuannya, biaya tidak pernah ditampilkan dengan simbol mata uang. Lihat `DATA-SCHEMA.md` bagian 6.
- **Compare with Community.** Tidak dibangun. Tidak ada data komunitas. Keputusan ini sudah diambil di v2.0 dan tetap berlaku, dicatat di sini supaya tidak dibuka lagi tanpa data.

## 10. Prinsip kejujuran

Prinsip ini berlaku untuk semua versi, dan dilanggar berarti cacat, bukan selera:

1. Setiap angka berasal dari data yang diimpor, atau diberi label jelas sebagai contoh, ilustrasi, atau estimasi. Tidak ada angka yang dikarang supaya halaman terlihat penuh.
2. Field yang tidak diketahui bernilai null, bukan nol. Nol adalah klaim. Null adalah pengakuan tidak tahu. Lihat `DATA-SCHEMA.md` bagian 3.
3. Angka estimasi dan angka aktual tidak pernah dicampur tanpa penanda. Tiga tingkat akurasi (`actual`, `estimated`, `unavailable`) dipakai di schema dan di tampilan.
4. Perbandingan dengan periode sebelumnya hanya tampil bila data periode itu ada. Tidak ada data 2025 berarti tidak ada klaim naik sekian persen.
5. Visualisasi tidak menciptakan relasi yang tidak ada di data. Contoh yang sudah diputuskan: Neural Network Map tidak dibangun karena akan menduplikasi Routing Flow dan menebak relasi user dan provider.
6. Kartu contoh ditandai sebagai contoh. Statistik contoh tidak boleh disajikan sebagai statistik pengguna.
7. Klaim kemampuan adapter hanya ditulis bila sudah diverifikasi dari sumbernya. Bila belum tahu, tulis "belum terverifikasi" dan apa yang harus dicek. Lihat `DATA-SCHEMA.md` bagian 7.

## 11. Yang jalan hari ini, dan apa yang rencana

Keadaan sekarang yang terverifikasi (generator live, 4 Des 2026):

- Upload `data.sqlite` 9Router, dibaca lokal dengan sql.js, hanya SELECT dari `usageHistory`, tabel `apiKeys` tidak pernah disentuh.
- Input manual (total, streak, peak hour, bulan dan hari terbaik, token masuk dan keluar, top 5 model dan provider, biaya opsional).
- Demo dari data Arya: 73.531 request, 6,5 miliar token, streak 82 hari, 90 model unik, 16 provider unik, jam puncak 23:00 WIB, personality THE TOKEN BEAST (0,9533) dengan secondary THE NIGHT OWL (0,9423).
- The Archive (8 subseksi), kartu personality, grid 8 gaya kartu, ekspor PNG 1080x1350 dan Story 1080x1920, QR ke `https://wrapped.meowlabs.id/`, galeri display-only.
- Yang sudah dihapus atas permintaan Arya dan tidak kembali tanpa keputusannya: tombol global Bagikan, Salin caption, dan Buat kartu baru; tampilan biaya; keterangan data; submit galeri dari UI.

Rencana (bukan fitur yang ada):

- V0.1: schema dan import engine, adapter 9Router sebagai referensi.
- V0.2: adapter ChatGPT, Claude, OpenCode, dan 9Router sebagai paket.
- V0.3: adapter Codex, OpenRouter, Ollama, dan generic CSV/JSON.
- V0.4: personality dan intelligence engine versi multi-sumber.
- V0.5: wrapped experience dan card generator versi universal.
- V1.0: public launch.

## 12. Non-goal

- Bukan dashboard monitoring. Tidak ada data live, tidak ada refresh otomatis.
- Bukan alat analisis isi percakapan. Isi prompt dan completion tidak dibaca, tidak disimpan, dan tidak ditampilkan.
- Bukan tiruan Spotify Wrapped atau GitHub Wrapped. Identitas visual dan fitur pembedanya adalah AI Usage Identity: personality, Model DNA, dan Routing Flow.
- Bukan layanan yang menyimpan data pengguna. Local-first bukan slogan, ini batas arsitektur.

## 13. Rancangan MCP server (usulan, belum dibangun)

Seluruh seksi ini adalah USULAN, belum dibangun, belum diputuskan, dan belum ada satu pun bagiannya yang jalan. Setiap baris di bawah ini berstatus usulan. Jangan perlakukan satu pun tool, transport, atau keputusan di sini sebagai fitur yang ada. Tujuan seksi ini hanya mencatat rancangan supaya Arya bisa memutuskan apakah MCP server dibangun atau tidak, dan bila dibangun, apa bentuknya.

Alasan usulan ini ada: skill pack di `skills/ai-wrapped/SKILL.md` mengajarkan AI agent cara memakai AI Wrapped, tapi skill itu berasumsi agent bisa membaca `generator.html` dan menjalankan JavaScript di browser. MCP server akan memberi agent lain (Claude Desktop, Codex, dan sejenisnya) akses yang sama lewat tool yang terstruktur, tanpa harus membuka halaman web. Usulan ini tidak mengubah produk web. Generator tetap local-first dan tetap jalan tanpa server.

### 13.1 Tool yang diusulkan

Empat tool diusulkan. Nama tool, input, dan output di bawah ini adalah usulan, bukan kontrak yang sudah ada.

**Tool 1 (usulan): `import_file`.** Mengimpor satu file pengguna dan mengembalikan stats.

- Input (usulan): `file` (bytes file yang diimpor, base64), `fileName` (string, nama file untuk pesan error), `importId` (string, opsional, bila tidak diisi server membuatnya dengan pola `imp_YYYYMMDD_<platform>_<4 karakter acak>`).
- Output (usulan): objek stats yang sama seperti hasil `computeStats` ditambah metadata (`source`, `tokensAccuracy`, `costAccuracy`, `importReport`, `hasRealProviders`), atau error yang jelas bila format tidak dikenali. Bentuk stats mengikuti `DATA-SCHEMA.md` dan `SKILL.md` bagian A5.
- Perilaku yang diusulkan: server menjalankan logika yang sama seperti `routeImport` di `generator.html` (deteksi dari isi file, routing ke `adaptXxx`, lalu `computeStats`). Bila server memakai ulang kode generator, kode itu harus satu sumber yang sama, bukan salinan kedua yang bisa drift. Bila server menulis ulang logika itu, hasil keduanya harus diuji byte-identik pada fixture yang sama.
- Batas yang diusulkan: ukuran file maksimum diputuskan saat membangun, mengikuti batas ZIP yang sudah ada (entri di atas 256 MB ditolak). File yang diimpor tidak disimpan sesudah respons dikirim, mengikuti prinsip local-first.

**Tool 2 (usulan): `get_stats`.** Mengembalikan stats dari satu impor yang sudah dilakukan, tanpa mengimpor ulang.

- Input (usulan): `importId` (string, ID impor dari `import_file`).
- Output (usulan): objek stats yang sama seperti `import_file`, atau error bila `importId` tidak dikenal atau sudah kedaluwarsa.
- Pertanyaan terbuka (usulan, belum diputuskan): apakah server menyimpan stats antar panggilan sama sekali, dan bila ya, berapa lama. Bila server tidak menyimpan apa pun, tool ini tidak ada gunanya dan harus dihapus dari rancangan. Alternatif yang diusulkan: tool ini tidak menyimpan stats, melainkan menerima `rows` atau file yang sama dan menghitung ulang. Keputusan ini ada di tangan Arya.

**Tool 3 (usulan): `list_adapters`.** Mengembalikan daftar adapter dan statusnya.

- Input (usulan): tidak ada.
- Output (usulan): daftar yang sama seperti tabel status di `SKILL.md`, `llms.txt`, dan `llms-full.txt`: satu baris per adapter (`platform`, `status` live atau soon, catatan singkat). Status harus dibaca dari satu sumber yang sama dengan tabel itu, bukan ditulis ulang di server.
- Perilaku yang diusulkan: tool ini hanya membaca status, tidak mengubah apa pun.

**Tool 4 (usulan): `generate_card`.** Men-generate satu kartu dari stats yang sudah ada.

- Input (usulan): `importId` (string) atau objek stats, `style` (string, satu dari 8 gaya: `bento`, `headline`, `poster`, `og`, `brutalist`, `terminal`, `cybernetic`, `swiss`), `format` (string, usulan: `png` atau `story`, story berarti 9:16 1080x1920), `handle` (string, opsional).
- Output (usulan): PNG sebagai base64 atau URL unduhan sementara, beserta ukuran piksel dan nama file yang diusulkan (`ai-wrapped-<tahun>-<gaya>.png` atau `ai-wrapped-<tahun>-story-<gaya>.png`).
- Pertanyaan terbuka (usulan, belum diputuskan): render kartu hari ini memakai html2canvas di browser. Server harus menjalankan render yang sama di headless Chromium, atau memakai renderer lain yang hasilnya diuji identik. Bila hasilnya tidak identik, tool ini tidak boleh diklaim menghasilkan kartu yang sama dengan web. QR di kartu harus tetap mengarah ke `https://aiwrapped.meowlabs.id/` dan harus ter-decode dari PNG hasil server.

Tool yang sengaja TIDAK diusulkan: tidak ada tool untuk mengunggah ke galeri publik, tidak ada tool untuk membandingkan dengan komunitas (tidak ada data komunitas), tidak ada tool untuk membaca isi prompt atau completion, dan tidak ada tool untuk mengimpor lewat API dengan API key pengguna. Impor lewat API tetap di luar rancangan ini.

### 13.2 Transport yang diusulkan

Transport yang diusulkan adalah MCP lewat Streamable HTTP (usulan), mengikuti praktik MCP saat ini, dengan server yang di-host terpisah dari situs statis. Alternatif yang dicatat tapi belum dipilih (usulan): MCP lewat stdio untuk pemakaian lokal di mesin pengguna, tanpa server sama sekali. Stdio lebih cocok dengan prinsip local-first, karena file tidak pernah keluar dari mesin pengguna. Streamable HTTP lebih cocok bila agent yang memanggil tidak berada di mesin yang sama. Keputusan transport belum diambil dan harus diputuskan Arya sebelum membangun. Satu hal yang sudah diputuskan di produk dan berlaku juga di sini: tidak ada API key yang dibutuhkan untuk impor file. Bila satu transport butuh autentikasi, autentikasi itu tidak boleh berupa API key pengguna untuk platform sumber.

### 13.3 Apa yang harus di-host dan dirawat (usulan)

Bila server dibangun dengan transport HTTP (usulan), yang harus di-host dan dirawat adalah:

- Satu server MCP (usulan), terpisah dari situs statis `aiwrapped.meowlabs.id`. Situs statis tetap jalan tanpa server ini.
- Runtime render kartu (usulan), bila `generate_card` dibangun: headless Chromium atau renderer yang setara, beserta font yang dipakai kartu (Archivo, Inter, JetBrains Mono, Rethink Sans, Instrument Serif bila masih dipakai). Font harus di-self-host, mengikuti praktik situs yang sudah ada.
- Mesin SQLite (usulan), bila `import_file` menerima SQLite: sql.js atau SQLite yang setara, dengan aturan yang sama seperti generator (hanya SELECT dari tabel yang dikenali, tidak pernah menyentuh tabel kredensial).
- Daftar adapter dan statusnya (usulan), dibaca dari satu sumber yang sama dengan `ADAPTER_STATUS` di `generator.html` dan tabel status di `SKILL.md`, `llms.txt`, dan `llms-full.txt`. Bila status berubah di satu tempat dan tidak di tempat lain, itu cacat rekonsiliasi.
- Log dan batas pemakaian (usulan): batas ukuran file, batas jumlah request per klien, dan log error tanpa isi file pengguna. Log tidak boleh menyimpan isi file, prompt, atau completion.

Bila server dibangun dengan transport stdio lokal (usulan), yang harus dirawat adalah paket yang bisa dipasang pengguna, bukan server yang di-host. Keputusan ini mengikuti keputusan transport di 13.2.

### 13.4 Risiko dan pertanyaan terbuka untuk diputuskan Arya

1. **Local-first vs server (usulan, belum diputuskan).** Produk ini local-first: file dibaca di browser, tidak pernah keluar dari perangkat. MCP server HTTP berarti file pengguna dikirim ke server. Itu mengubah janji privasi produk. Pertanyaan untuk Arya: apakah janji "YOUR DATA STAYS YOURS" masih berlaku bila ada server MCP, dan bila ya, bagaimana bentuknya (server di mesin pengguna, server sekali pakai tanpa penyimpanan, atau tidak ada server sama sekali dan hanya stdio lokal).
2. **Penyimpanan antar panggilan (usulan, belum diputuskan).** `get_stats` dan `generate_card` butuh stats dari impor sebelumnya. Apakah server boleh menyimpan stats, berapa lama, dan di mana. Alternatifnya adalah stateless: tiap panggilan membawa file atau stats-nya sendiri. Stateless lebih sesuai local-first, tapi lebih boros.
3. **Kesetaraan render (usulan, belum diputuskan).** Kartu di web dirender html2canvas di browser. Server harus membuktikan PNG-nya identik (angka sama, QR ter-decode ke URL yang sama, story di safe zone 269 sampai 1651). Bila tidak identik, tool `generate_card` tidak boleh diklaim sama dengan web.
4. **Kesetaraan angka (usulan, belum diputuskan).** Logika `routeImport`, `adaptXxx`, `computeStats`, dan `computePersonality` harus satu sumber atau diuji byte-identik pada fixture yang sama. Dua implementasi yang drift akan menghasilkan dua Wrapped yang berbeda untuk file yang sama.
5. **Autentikasi dan batasan (usulan, belum diputuskan).** Siapa yang boleh memanggil server ini, apakah butuh autentikasi, dan apa batas pemakaiannya. Tanpa batas, server bisa dipakai untuk mengimpor file besar berulang kali. Tanpa autentikasi, siapa pun bisa memanggilnya. Keduanya harus diputuskan sebelum membangun.
6. **Biaya dan perawatan (usulan, belum diputuskan).** Server HTTP butuh hosting, monitoring, dan update saat adapter baru ditambahkan. Paket stdio lokal butuh rilis dan instalasi. Keduanya butuh perawatan yang situs statis tidak butuhkan. Pertanyaan untuk Arya: apakah manfaat MCP (agent lain bisa memakai AI Wrapped) sepadan dengan biaya perawatan ini, atau apakah skill pack saja sudah cukup.
7. **Apakah MCP dibangun sama sekali (usulan, belum diputuskan).** Ini pertanyaan terbesar. Skill pack di `skills/ai-wrapped/SKILL.md` sudah memberi agent cara memakai AI Wrapped tanpa server. MCP server hanya berguna bila ada agent yang tidak bisa membaca skill pack atau tidak bisa menjalankan JavaScript browser. Bila tidak ada agent seperti itu yang jelas, server ini tidak perlu dibangun. Keputusan ini ada di tangan Arya, dan jawaban "tidak dibangun" adalah jawaban yang sah.

