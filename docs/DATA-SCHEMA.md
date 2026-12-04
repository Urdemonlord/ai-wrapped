> Status note, 4 Dec 2026: this schema is live in 0.7.0 with 13 adapters, not only 9Router. The V0.1 header below is stale and kept for history.

# AI Wrapped, Data Schema

- **Produk:** AI Wrapped
- **Status:** Draf V0.1, 4 Des 2026
- **Dokumen pendamping:** `DESIGN-DOC.md` (arah produk, arsitektur, tahapan)
- **Adapter yang terverifikasi:** 9Router saja. Semua adapter lain di dokumen ini adalah rencana V0.2 dan V0.3, bukan fitur yang ada.

Dokumen ini mendefinisikan schema internal universal AI Wrapped. Semua adapter, apa pun sumbernya, harus menghasilkan struktur yang sama. Statistics Engine, Personality Engine, dan Timeline Engine hanya membaca schema ini dan tidak tahu sumber datanya.

## 1. Bentuk schema

Satu dataset adalah satu envelope impor ditambah daftar record aktivitas. Satu record adalah satu unit pemakaian yang bisa dihitung: satu request ke satu model, atau satu baris agregat dari sumber yang tidak menyediakan data per request.

```json
{
  "dataset": {
    "import_id": "imp_20261204_9router_01",
    "imported_at": "2026-12-04T03:30:00Z",
    "year": 2026,
    "sources": [
      {
        "platform": "9router",
        "type": "gateway",
        "import_id": "imp_20261204_9router_01",
        "records_imported": 73531,
        "records_skipped": 0,
        "notes": "Semua baris usageHistory berstatus ok pada snapshot 3 Des 2026."
      }
    ]
  },
  "records": [
    {
      "source": {
        "platform": "9router",
        "type": "gateway",
        "import_id": "imp_20261204_9router_01"
      },
      "activity": {
        "timestamp": "2026-10-11T16:00:00Z",
        "model": "deepseek-v4-flash-free",
        "provider": "opencode",
        "requests": 1
      },
      "usage": {
        "input_tokens": 87741,
        "output_tokens": 698,
        "cached_tokens": null
      },
      "cost": {
        "amount": 0.0012,
        "currency": null,
        "accuracy": "actual"
      }
    },
    {
      "source": {
        "platform": "9router",
        "type": "gateway",
        "import_id": "imp_20261204_9router_01"
      },
      "activity": {
        "timestamp": "2026-10-11T16:05:00Z",
        "model": "deepseek-v4-flash-free",
        "provider": "opencode",
        "requests": 1
      },
      "usage": {
        "input_tokens": 1204,
        "output_tokens": 310,
        "cached_tokens": null
      },
      "cost": {
        "amount": null,
        "currency": null,
        "accuracy": "unavailable"
      }
    }
  ]
}
```

Contoh di atas memakai angka ilustrasi per record, bukan baris asli Arya. Total agregat Arya yang terverifikasi ada di bagian 6, bukan di contoh ini.

### Field record

| Blok | Field | Tipe | Wajib | Arti |
|---|---|---|---|---|
| `source` | `platform` | string | Ya | Nama platform sumber, huruf kecil, misal `9router`, `chatgpt`, `claude`, `opencode`, `ollama` |
| `source` | `type` | string | Ya | Kategori sumber: `chat`, `gateway`, `coding`, `local`. Lihat bagian 5 |
| `source` | `import_id` | string | Ya | ID impor yang menghasilkan record ini, sama dengan `dataset.sources[].import_id` |
| `activity` | `timestamp` | string ISO 8601 | Ya | Waktu aktivitas, UTC, format `YYYY-MM-DDTHH:MM:SSZ`. Aturan parsing di bagian 4 |
| `activity` | `model` | string atau null | Ya | Nama model. Null bila sumber tidak mencatat model |
| `activity` | `provider` | string atau null | Ya | Nama provider. Null bila sumber tidak mencatat provider |
| `activity` | `requests` | integer | Ya | Jumlah request yang diwakili record ini. 1 untuk data per request, lebih dari 1 untuk baris agregat |
| `usage` | `input_tokens` | integer atau null | Ya | Token masuk (prompt). Null bila sumber tidak mencatatnya |
| `usage` | `output_tokens` | integer atau null | Ya | Token keluar (completion). Null bila sumber tidak mencatatnya |
| `usage` | `cached_tokens` | integer atau null | Ya | Token dari cache, bila sumber membedakannya. Null bila tidak ada data cache |
| `cost` | `amount` | number atau null | Ya | Biaya yang tercatat untuk record ini. Null bila sumber tidak mencatat biaya |
| `cost` | `currency` | string atau null | Ya | Kode mata uang, misal `USD`. Null bila sumber tidak melabeli satuannya |
| `cost` | `accuracy` | string | Ya | Tingkat akurasi: `actual`, `estimated`, atau `unavailable`. Lihat bagian 3 |

## 2. Aturan keras

1. Field yang tidak diketahui bernilai null, BUKAN nol. Nol adalah klaim bahwa nilainya nol. Null adalah pengakuan bahwa sumber tidak memberi tahu. Aturan ini berlaku untuk `model`, `provider`, `input_tokens`, `output_tokens`, `cached_tokens`, `amount`, dan `currency`.
2. Semua adapter harus menghasilkan struktur internal yang sama seperti di bagian 1. Adapter yang tidak bisa mengisi satu field mengisinya null dan mencatat alasannya di laporan impor, bukan mengarang nilai.
3. Statistik tidak perlu tahu sumber datanya. Statistics Engine, Personality Engine, dan Timeline Engine hanya membaca record schema universal. Bila satu statistik butuh field yang null di semua record, statistik itu menampilkan status tidak tersedia, bukan angka nol.
4. Tidak ada isi prompt atau completion yang masuk ke schema. Record hanya membawa metadata pemakaian (waktu, model, provider, token, biaya). Adapter yang membaca file berisi isi percakapan harus membuang isi itu di tahap adapter.
5. Satu record tidak pernah mencampur angka dari dua sumber. Penggabungan antar sumber terjadi di level dataset, dengan `source.import_id` yang berbeda per sumber, bukan di dalam satu record.

## 3. Tiga tingkat akurasi

Setiap angka yang ditampilkan ke pengguna membawa satu dari tiga tingkat ini. Tingkat ini berlaku per nilai, bukan per dataset, karena satu sumber bisa mencatat token secara aktual tapi biayanya hanya estimasi.

| Tingkat | Nilai `accuracy` | Arti | Kapan dipakai |
|---|---|---|---|
| Langsung | `actual` | Angka tercatat langsung oleh sumber | Token dan biaya dari database gateway, jumlah request dari log |
| Dihitung atau diperkirakan | `estimated` | Angka dihitung dari data lain, atau diketik manual oleh pengguna | Token yang dihitung dari total kolom `tokens` saat `promptTokens` dan `completionTokens` kosong; semua angka dari input manual; biaya dari tarif per token yang diasumsikan |
| Tidak tersedia | `unavailable` | Sumber tidak menyediakan angka ini | Biaya yang tidak tercatat; token dari ekspor percakapan yang tidak menyertakan hitungan token |

Aturan tampilan:

- Angka `actual` dan `estimated` tidak pernah dijumlahkan lalu ditampilkan sebagai satu total tanpa penanda. Total gabungan harus menyebut bagian estimasinya, atau menampilkan keduanya terpisah.
- Angka `estimated` yang berasal dari input manual ditandai di tampilan sebagai angka manual, mengikuti perilaku generator yang sudah jalan.
- Nilai `unavailable` tidak pernah ditampilkan sebagai 0, tidak pernah masuk ke rata-rata, dan tidak pernah dipakai sebagai pembagi.
- Biaya dengan `currency` null tidak pernah ditampilkan dengan simbol mata uang apa pun, bukan `$`, bukan `USD`, bukan `Rp`. Tampilkan angkanya saja dengan catatan satuannya tidak diketahui, atau jangan tampilkan sama sekali.

## 4. Aturan timestamp

Aturan ini mengikuti Postel yang sudah jalan di modul engine `ai-wrapped/engine/ai-wrapped-engine.js` (`parseTs` baris 44, jalur cepat `fastEpochExpr` baris 771, dan fallback `parseDBSlow` baris 857). Normalizer menerima banyak bentuk di input, tapi output selalu satu bentuk: string ISO 8601 UTC `YYYY-MM-DDTHH:MM:SSZ`.

Bentuk input yang diterima:

- Epoch detik sebagai integer, misal `1767225600`.
- Epoch milidetik sebagai integer, misal `1767225600000`. Batasnya: nilai di bawah 1.000.000.000.000 dianggap detik, sisanya dianggap milidetik.
- Epoch detik atau milidetik sebagai string digit, misal `"1767225600"` atau `"1767225600000"`.
- ISO 8601 dengan `Z`, misal `2026-01-01T16:00:00Z`.
- ISO 8601 dengan offset, misal `2026-01-01T23:00:00+07:00`.
- ISO 8601 tanpa `Z`, misal `2026-01-01T16:00:00`, dan ISO dengan spasi sebagai pemisah tanggal dan jam, misal `2026-01-01 16:00:00`. Dua bentuk terakhir ini TIDAK ditangani jalur cepat SQL (jatuh ke NULL di CASE cepat) dan hanya lolos lewat fallback `parseDBSlow` yang memakai `parseTs` di JavaScript. Adapter baru harus menguji kedua bentuk ini secara eksplisit, bukan menganggap jalur cepat menanganinya.

Aturan lanjutan:

- Semua timestamp dinormalisasi ke UTC sebelum disimpan ke `activity.timestamp`. Statistik jam, hari, dan streak dihitung dalam zona waktu lokal pengguna, mengikuti perilaku `computeStats` yang sudah jalan.
- Baris dengan timestamp yang tidak bisa dibaca dibuang dari dataset dan dihitung sebagai `records_skipped` dengan alasan yang tercatat di laporan impor. Baris itu tidak pernah diberi timestamp tebakan.
- Kolom timestamp yang hilang di sumber diganti NULL di query (pola `sel` di `parseDB`), yang berarti seluruh impor gagal dengan pesan yang jelas, bukan dataset kosong yang diam-diam tampil sebagai nol.
- Tahun yang ditampilkan adalah tahun modal, yaitu tahun dengan request terbanyak di dataset. Bila dataset melewati pergantian tahun, hanya tahun modal yang dipakai untuk statistik tahunan, mengikuti perilaku `computeStats`.

## 5. Kategori sumber dan metode impor

| Kategori | `type` | Platform | Metode impor | Status |
|---|---|---|---|---|
| AI Chat | `chat` | ChatGPT | ZIP atau JSON export | Live (adapter V0.2) |
| AI Chat | `chat` | Claude | ZIP atau JSON export | Live (adapter V0.2) |
| AI Chat | `chat` | Gemini | ZIP atau JSON export | Live (adapter V0.3) |
| AI Gateway | `gateway` | 9Router | SQLite (`data.sqlite`) | Terverifikasi, adapter referensi, lihat bagian 6 |
| AI Gateway | `gateway` | OpenRouter | CSV, JSON, atau API | Live (adapter V0.3) |
| AI Gateway | `gateway` | LiteLLM | JSON/CSV dari GET /spend/logs/v2 | Live (adapter V0.3) |
| AI Coding | `coding` | OpenCode | SQLite opencode.db | Live (adapter V0.2) |
| AI Coding | `coding` | Codex | JSONL rollout (~/.codex/sessions/) | Live (adapter V0.3) |
| AI Coding | `coding` | Claude Code | JSONL transkrip (~/.claude/projects/) | Live (adapter V0.3) |
| AI Coding | `coding` | Cursor | SQLite state.vscdb | Live (adapter V0.3) |
| Local AI | `local` | Ollama | server.log (baris `[GIN]`) | Live (adapter V0.4) |
| Local AI | `local` | LM Studio | File `.conversation.json` | Live (adapter V0.5, token estimated) |
| Generik | sesuai sumber | Generic CSV/JSON/SQLite | CSV, JSON, atau SQLite | Live (adapter V0.3) |

Catatan status: "rencana" berarti mapping-nya belum ditulis dan belum diuji terhadap file asli dari platform itu. Jangan perlakukan baris mana pun di tabel ini sebagai klaim bahwa adapter itu sudah jalan. Prinsip yang berlaku: empat adapter yang akurat lebih baik dari sepuluh yang keliru. Status per 4 Des 2026: 13 live, 0 ditangguhkan. "Live" berarti adapter terverifikasi di fixture sintetis mengikuti bentuk format yang terdokumentasi. Ollama dan LM Studio juga terverifikasi terhadap file nyata (log server Ollama 0.40.19 dan dua file `.conversation.json` LM Studio); ketujuh adapter V0.3 belum satu pun diuji terhadap file ekspor nyata dari platformnya.

Untuk impor API (OpenRouter, LiteLLM, Ollama): impor lewat API adalah rencana, dan API key untuk impor API adalah pengecualian dari prinsip "tidak butuh API key untuk impor file". Impor file tidak pernah butuh API key. Bila satu adapter API dibangun, key-nya dipakai sekali di perangkat pengguna dan tidak pernah disimpan di server.

## 6. Mapping adapter 9Router yang sudah ada

Adapter referensi. Perilakunya diambil dari modul engine `ai-wrapped/engine/ai-wrapped-engine.js` yang live: `parseDB` (baris 1001), `parseDBSlow` (baris 857), `computeStatsFast` (baris 780), `computeStats` (baris 690), dan `buildManualStats` di template `generator.html` (baris 2538). Mapping ini mendokumentasikan perilaku itu, bukan merancangnya ulang.

Sumber: file `data.sqlite` 9Router, dibaca lokal di browser dengan sql.js. Hanya SELECT dari tabel `usageHistory`. Tabel `apiKeys` tidak pernah disentuh.

### Mapping kolom

| Kolom `usageHistory` | Field schema | Perilaku |
|---|---|---|
| `timestamp` | `activity.timestamp` | Lewat aturan Postel bagian 4. Kolom hilang diganti NULL di query, lalu fallback lambat |
| `model` | `activity.model` | Null atau string kosong menjadi `"unknown"` di statistik. Di schema, `"unknown"` adalah label tampilan, bukan nilai asli |
| `provider` | `activity.provider` | Sama seperti model: null atau kosong menjadi `"unknown"` |
| `promptTokens` | `usage.input_tokens` | Nilai hilang atau bukan angka menjadi 0 di agregasi. Bila `promptTokens` dan `completionTokens` sama-sama 0 tapi `tokens` ada isinya, seluruh nilai `tokens` dihitung sebagai input. Ini aturan yang sudah jalan di `computeStatsFast` dan `parseDBSlow` |
| `completionTokens` | `usage.output_tokens` | Nilai hilang atau bukan angka menjadi 0 di agregasi |
| `tokens` | cadangan | Hanya dipakai sebagai fallback input seperti di atas. Tidak ada field `total_tokens` di schema |
| `cost` | `cost.amount` | Dijumlahkan apa adanya. `cost.currency` selalu null, `cost.accuracy` selalu `actual` untuk nilai yang tercatat |
| (tidak ada kolom) | `usage.cached_tokens` | Selalu null. 9Router tidak membedakan token cache di `usageHistory` |
| (tidak ada kolom) | `activity.requests` | Selalu 1 per baris. Satu baris `usageHistory` adalah satu request |

### Yang TIDAK ada di sumbernya

- **Request gagal tidak tercatat.** Semua 73.531 baris `usageHistory` pada snapshot 3 Des 2026 berstatus ok. Tidak ada baris gagal yang bisa dihitung. Akibatnya: tidak ada field tingkat keberhasilan di schema untuk sumber ini, dan tidak ada statistik yang boleh menampilkan tingkat keberhasilan 100 persen. Seratus persen dari nol baris gagal bukan bukti nol kegagalan, melainkan bukti tidak ada pencatatan.
- **Biaya tanpa satuan label.** Total biaya tercatat 2.060,45 di database, tanpa label satuan. `cost.currency` selalu null untuk adapter ini. Jangan beri simbol mata uang. Jangan asumsikan dolar.
- **`requestDetails` hanya 1.000 baris.** Tabel itu hanya mencakup 11 Agu sampai 2 Sep 2026 dan tidak dipakai adapter ini. Adapter hanya membaca `usageHistory`.
- **Kolom `endpoint` tidak dibawa ke schema.** Nilai endpoint tercatat di database (`/v1/chat/completions` 64.346 baris, null 9.062 baris, `/api/v1/chat/completions` 119 baris, `/v1/messages` 4 baris), tapi bukan bagian dari schema universal V0.1. Bila V0.2 butuh analisis endpoint, field itu ditambahkan lewat revisi schema, bukan diam-diam di adapter.
- **Pasangan provider dan model dihitung, bukan dibaca.** `provModel` (top 10 pasangan provider dan model) dihitung dari kombinasi kolom `provider` dan `model` per baris. Routing Flow memakai pasangan ini, dan caption cakupannya dihitung dari data (contoh demo: 4 pasangan teratas mencakup 50.876 dari 73.531 request, 69 persen).

### Total agregat terverifikasi (snapshot 3 Des 2026, DB VPS `~/.9router/db/data.sqlite`)

Angka ini adalah ground truth untuk menguji adapter, bukan contoh ilustrasi:

- Periode: 9 Mei 2026 13:53 UTC sampai 3 Des 2026 03:09 UTC. `usageHistory` 73.531 baris.
- Token: prompt 6.451.656.945, completion 51.330.357, total 6.502.987.302. Rata-rata prompt 87.741 per request, prompt terbesar 1.011.564.
- Biaya tercatat: 2.060,45, satuan tidak diketahui.
- Bulanan (request): Mei 615, Jun 17.980, Jul 11.671, Agu 3.295, Sep 10.621, Okt 18.310, Nov 10.999, Des 1 sampai 3: 40.
- Hari tersibuk: 11 Okt 2026, 2.299 request. Jam tersibuk: 16:00 UTC, sama dengan 23:00 WIB.
- Model teratas: `deepseek-v4-flash-free` 21.594 (29 persen), `deepseek-v4.1-flash` 14.215, `deepseek-v4.1-flash-free` 7.616.
- Provider teratas: `opencode` 42.341 (58 persen), `codebuddy-intl` 14.840 (20 persen), `nous` 7.325.
- Model unik 90, provider unik 16. Streak 82 hari (13 Sep sampai 3 Des 2026). Hari aktif 166.

Selisih yang diketahui dan tidak material: hitungan live sesudah snapshot menulis `opencode` 42.344 dan pasangan `opencode` dan `deepseek-v4.1-flash-free` 7.619, selisih 3 baris pasca-snapshot. Literal DEMO memakai angka snapshot. Adapter tidak perlu menyelesaikan selisih ini; ia membaca file yang diimpor pengguna, bukan snapshot ini.

### Perilaku impor yang harus dipertahankan

- Jalur cepat SQL menghitung epoch milidetik di database tanpa `localtime`, lalu `computeStatsFast` mengagregasi satu pass. Bila satu saja epoch bernilai NULL (format timestamp di luar CASE cepat), seluruh impor jatuh ke `parseDBSlow`, yaitu badan `parseDB` lama verbatim. Hasil kedua jalur sudah terverifikasi byte-identik pada 17 fixture, termasuk 8 varian Postel, di dua zona waktu (Asia/Jakarta dan America/New_York, termasuk DST).
- Kolom yang tidak ada di tabel diganti default di query: `timestamp` jadi NULL, `model` dan `provider` jadi NULL, token jadi 0, `cost` jadi 0. Impor gagal dengan pesan jelas bila tabel `usageHistory` tidak ada atau kosong, atau bila tidak ada satu pun baris dengan timestamp yang bisa dibaca.
- Input manual (`buildManualStats`) menghasilkan record yang sama strukturnya dengan aturan jujur berikut: `nightShare` null (tanpa distribusi jam, tidak bisa dihitung), `dailyDays` semua nol (tanpa data harian, heatmap dan bar bulanan tidak tersedia), `bestMonthCount` dan `bestDayCount` sama dengan total (bukan hitungan dari data), `maxPrompt` 0, `avgPrompt` sama dengan token masuk dibagi total, tahun ditulis 2026, `firstDate` dan `lastDate` adalah placeholder. Mode manual tidak membawa `hours` dan `provModel`, sehingga Timeline, Routing Flow, dan Usage Orbit menampilkan status tidak tersedia dari input manual.

## 7. Keterbatasan data tiap sumber yang diketahui

Ditulis jujur. Bila satu kemampuan belum diverifikasi dari sumbernya, tertulis "belum terverifikasi" beserta apa yang harus dicek. Jangan klaim kemampuan adapter yang belum diuji.

### 9Router (terverifikasi)

- Tidak mencatat request gagal. Tidak ada tingkat keberhasilan.
- Biaya tanpa satuan label. Tidak ada konversi mata uang.
- `requestDetails` hanya 1.000 baris dan tidak dipakai.
- Token prompt mencakup context re-reads pada pemakaian tertentu, jadi rasio input dan output yang ekstrem bukan pemakaian unik. Perilaku ini tercatat pada sumber Muse, dan berlaku sebagai peringatan umum untuk token gateway juga: angka token adalah apa yang tercatat, bukan apa yang "seharusnya" dipakai.

### ChatGPT, ekspor percakapan (terverifikasi 4 Des 2026, lihat EXPORT-FORMATS.md)

- Ekspor resmi (ZIP, Settings, Data controls, Export data; tiba sampai 7 hari, link kedaluwarsa 24 jam) berisi `conversations.json`, aset percakapan, dan metadata akun. Tidak ada hitungan token dan tidak ada biaya di ekspor mana pun.
- Model per pesan: actual (dilaporkan dua sumber independen, konfirmasi di ekspor nyata sebelum adapter ditulis). Timestamp per pesan: actual.
- Token input/output: estimated (tokenizer dari teks). Biaya: unavailable (langganan flat, tidak ada harga per request).
- Adapter V0.2 live, terverifikasi di fixture sintetis mengikuti tree `conversations.json` yang terdokumentasi (cabang di luar current path dihitung di skipped, bukan dihitung diam-diam). Konfirmasi field model per pesan + file JSON bernomor di ekspor nyata MASIH menunggu satu ekspor asli.
- Tidak tersedia self-service untuk workspace Business, Enterprise, dan Healthcare. Memori, chat terhapus, dan file unggahan tidak ikut.

### Claude, ekspor percakapan (terverifikasi 4 Des 2026, lihat EXPORT-FORMATS.md; adapter V0.2 live)

- Ekspor resmi (ZIP JSON, Settings, Privacy, Export data, web atau Desktop; tiba dalam hitungan menit, link kedaluwarsa 24 jam dan bisa jadi hanya berlaku sekali) berisi data percakapan dan data pengguna. Halaman resmi tidak merinci daftar file dan tidak menyebut token atau biaya.
- Model: actual per percakapan (model yang dipilih, bukan model di balik tiap balasan). Timestamp per pesan: actual.
- Token: adapter menangani kedua kasus, terverifikasi di fixture sintetis (bukan ekspor nyata): kalau `usage.json` ada dan berisi token per request yang valid, token actual; kalau tidak ada, token estimated (tokenizer dari teks, sama seperti ChatGPT). Keberadaan `usage.json` di ekspor nyata MASIH belum terverifikasi, satu panduan pihak ketiga mengklaim ada, importer Hansard tidak menyebutnya. Struktur ZIP yang dipakai adapter (manifest + `conversations-000.zip` bersarang + `usage.json` opsional) mengikuti dokumentasi Hansard.
- Biaya: unavailable untuk personal. Laporan spend CSV dan Analytics API hanya untuk Team/Enterprise.
- File yang diunggah tidak ikut. Projects dan memori tidak ada di ekspor standar.

### Gemini (terverifikasi 4 Des 2026, lihat EXPORT-FORMATS.md)

- Ekspor lewat Google Takeout (takeout.google.com): My Activity, hanya Gemini Apps. Item "Gemini" yang terpisah hanya mengekspor Gems, bukan chat. Tiba 4-48 jam.
- Isi: `MyActivity.html` atau JSON berisi prompt, respons, media, dan unggahan. JSON lebih dangkal dari HTML (turn jadi stub satu baris); pilih HTML untuk teks lengkap, JSON untuk presisi timestamp.
- Model: unavailable. Token dan tool calls: tidak ada di Takeout, token hanya bisa estimated. Tidak ada waktu respons terpisah, hanya waktu aktivitas. Percakapan harus direkonstruksi dari entri aktivitas per link chat.
- Biaya: unavailable. Model DNA tidak bisa ditampilkan untuk Gemini dari ekspor ini.
- Adapter V0.3 live, terverifikasi di fixture sintetis (5 baris, prompt 30, completion 37, total 67, skipped 4). Adapter hanya membaca `MyActivity.json`, bukan `MyActivity.html`. Ekspor nyata belum dicek.

### OpenRouter (terverifikasi 4 Des 2026 dari spec OpenAPI ActivityItem + docs Activity Export; adapter V0.3 live)

- Ekspor resmi adalah data AGREGAT per model + endpoint + hari (`GET /api/v1/activity`, CSV atau JSON envelope `{data: [...]}`), bukan per request. Satu baris agregat mewakili N request (`requests`); `computeStats` menjumlah `r.requests`.
- Token actual (`prompt_tokens`, `completion_tokens`); reasoning sudah termasuk di completion, cache sudah termasuk di prompt, jangan ditambah ganda. Biaya actual USD dari `usage`; `estimated` bila ada `byok_usage_inference` di atas 0 (BYOK adalah estimasi menurut docs). Bila tidak ada satu pun baris membawa `usage`, biaya unavailable, bukan 0.
- Timestamp tiap baris adalah tanggalnya pada 00:00:00 UTC; distribusi jam tidak tersedia, jadi peak hour dan nightShare tidak bermakna (adapter menulisnya di notes). API hanya menyimpan 30 hari UTC terakhir.
- Docs tidak menyebut apakah angka `requests` mencakup request gagal; tidak ada klaim tingkat keberhasilan.
- Fixture terverifikasi: 4 baris agregat sama dengan 20 request, prompt 6.280, completion 2.585, cost 0,081 USD estimated. Ekspor nyata belum dicek.

### OpenCode (terverifikasi 4 Des 2026 dari struktur database yang terdokumentasi; adapter V0.2 live)

- KOREKSI premis lama: OpenCode modern TIDAK menyimpan JSONL. Datanya satu SQLite WAL `opencode.db`: 2.x memakai tabel `session_v2` + `session_message`, 1.x legacy memakai `session` + `message`. Adapter mendeteksi keduanya dari nama tabel, bukan dari ekstensi.
- Per baris asisten: timestamp epoch ms, model + provider dari kolom model JSON `{id, providerID}`, token actual (prompt = input + cache.read + cache.write, completion = output), biaya actual USD. `cost: 0` adalah sentinel biaya tak diketahui, bukan gratis.
- Caveat yang masih belum terverifikasi: belum ada sumber upstream langsung yang dibaca (fetch GitHub gagal jaringan saat itu) dan belum ada `opencode.db` nyata yang dicek; belum jelas apakah kolom output sudah mencakup reasoning; baris WAL bisa hilang kalau hanya file `.db` yang diunggah tanpa `-wal`; sesi subagent dihitung sebagai request nyata (keputusan yang didokumentasikan).
- Yang harus dicek di data nyata: satu `opencode.db` asli + baca sumber upstream langsung.

### Codex (terverifikasi 4 Des 2026 dari docs Codex + issue openai/codex #14489/#17539; adapter V0.3 live)

- Log lokal: rollout JSONL di `~/.codex/sessions/YYYY/MM/DD/rollout-<ts>-<thread_id>.jsonl`. Token HANYA dari event `token_count` (`total_token_usage` kumulatif, delta antar snapshot); jangan pernah menjumlah `last_token_usage`, itu basi dan menghitung ganda. Model dari `turn_context`, provider dari `session_meta`.
- Biaya unavailable. Fixture terverifikasi: 4 baris, prompt 4.100, completion 510. Rollout nyata belum dicek.

### Claude Code (terverifikasi 4 Des 2026 dari docs code.claude.com + AgentTape; adapter V0.3 live)

- Log lokal: transkrip JSONL di `~/.claude/projects/<slug>/<session-id>.jsonl`. Satu baris sama dengan 1 balasan asisten dengan `message.id` unik; dedup dua lapis (`uuid` lalu `message.id`), karena satu balasan ditulis berulang di beberapa baris. Prompt sama dengan `input_tokens` ditambah `cache_read_input_tokens` ditambah `cache_creation_input_tokens` (bagian `cache_creation` adalah penalaran dari analogi OpenCode, belum terverifikasi ke sumber resmi), completion sama dengan `output_tokens`.
- Model dari `message.model`, provider selalu null, biaya unavailable. Baris `<synthetic>` adalah panggilan gagal dan dibuang. File subagent tidak termasuk.
- Fixture terverifikasi: 3 baris, prompt 5.810, completion 135. Transkrip nyata belum dicek.

### Cursor (terverifikasi 4 Des 2026 dari source cursor-helper + struktur `state.vscdb`; adapter V0.3 live)

- Log lokal: SQLite `state.vscdb` per workspace, tabel `cursorDiskKV`, kunci `composerData:*` dan `bubbleId:*`. Satu bubble asisten sama dengan 1 request. Token actual bila `tokenCount` ada, estimated dari teks bila tidak. Model dari `modelInfo.modelName`, provider selalu null, biaya selalu null dan unavailable.
- Tutup Cursor sebelum menyalin `state.vscdb`; file `-wal` yang belum ter-checkpoint bisa menghilangkan baris terbaru.
- Fixture terverifikasi: 4 baris, prompt 1.817, completion 373. `state.vscdb` nyata belum dicek; arti `tokenCount` belum dibandingkan dengan billing Cursor; format internal Cursor bisa berubah tanpa pemberitahuan.

### Ollama (live, adapter V0.4, 4 Des 2026; premis penangguhan V0.3 terbukti salah)

- Log server adalah stream diagnostik llama.cpp, tapi baris `[GIN]` masih dipancarkan Ollama 0.40.19 (`routes.go`, `gin.Default()`) dan membawa timestamp per request (waktu lokal server, tanpa offset) plus status HTTP. Satu baris `[GIN]` 2xx `/api/generate` atau `/api/chat` sama dengan 1 request sukses. Verifikasi penuh: `work/v04-ollama/REPORT.md`, check 45/45.
- Token tetap tidak ada di log: hanya ada di respons API live. Model dan provider selalu null. `tokensAccuracy` dan `costAccuracy` sama dengan `"unavailable"`, biaya null. Mengarang token dari durasi tetap ditolak.
- `OLLAMA_DEBUG=1` terbukti tidak menambah nama model per request (254 baris debug diperiksa, tidak ada `msg="chat handler"`). Endpoint `/v1/chat/completions` sengaja tidak dihitung (di luar kontrak V0.4).
- Fixture terverifikasi: log sintetis 4 baris, 2 hari, skipped status bukan 2xx 1, unparseable_gin_line 1, unreadable_timestamp 1; log nyata 3 baris, skipped status bukan 2xx 2. Log nyata diawali baris slog atau konfigurasi, jadi `detectFormat` memindai satu baris `[GIN]` di mana pun sebelum cek CSV.

### LM Studio (live, adapter V0.5, 4 Des 2026; token dari tokensCount, prompt estimasi)

- V0.4 membawa token `unavailable` walau file nyata membawa `tokensCount` per blok; kontrak itu direvisi di V0.5 (keputusan pemetaan: `work/v05/DIAGNOSIS.md` §3). Premis V0.3 salah untuk model: file `<id>.conversation.json` membawa model per balasan di `senderInfo.senderName` versi terpilih (7 kemunculan di satu file nyata), fallback `genInfo.identifier`, lalu `lastUsedModel`. Verifikasi penuh V0.5: `work/v05-lmstudio/REPORT.md`, check 94/94.
- Completion per balasan sama dengan jumlah `tokensCount` semua blok konten teks pada version terpilih balasan itu, TERMASUK blok thinking (token penalaran adalah token keluar, preseden OpenRouter). Blok tanpa `tokensCount` valid (bukan number, NaN/Infinity, negatif) diestimasi dari teks blok itu `ceil(len(teks)/4)`; `tokensCount` 0 valid diterima apa adanya; blok non-teks diabaikan; `fromDraftModel`/`isStructural` tidak mengubah perlakuan. Status: INFERENSI KUAT, bukan fakta terdokumentasi. Tidak ada satu pun sumber resmi LM Studio, parser ThreadShelf, atau plugin export-chat yang mendefinisikan arti `tokensCount`; pembacaan ini bersandar pada posisi field dan UI LM Studio yang menampilkan hitungan token per pesan. Bila LM Studio 0.5 mengubah arti field ini, pemetaan ini harus diuji ulang.
- Prompt per balasan sama dengan estimasi `ceil(len(teks)/4)` dari teks pesan user yang LANGSUNG mendahului balasan itu. Dua balasan asisten berturut-turut tanpa pesan user di antaranya memakai teks pesan user terakhir yang sama untuk estimasi prompt keduanya (keputusan koordinator V0.5: balasan kedua tetap digenerasi sebagai respons terhadap pesan user itu; prompt 0 untuk row kedua akan mengklaim tanpa prompt, itu salah). Balasan tanpa pesan user sebelumnya: prompt 0 untuk row itu dan dicatat di notes. Estimasi ini hanya dari pesan user tersebut, BUKAN konteks penuh (riwayat, system prompt, template tidak dihitung), jadi prompt sebenarnya lebih besar.
- `tokensAccuracy` keseluruhan sama dengan `"estimated"` (prompt selalu estimasi; total mencampur completion aktual dan prompt estimasi). Notes laporan impor wajib menyatakan pemisahannya: "Completion aktual dari tokensCount per blok jawaban (LM Studio); prompt estimasi 1 token ~ 4 karakter dari teks pesan user sebelumnya; total adalah estimasi." Biaya tetap null/`unavailable`, provider selalu null.
- `tokenCount` level percakapan DIABAIKAN. Artinya tidak terverifikasi (bisa jadi ukuran konteks saat disimpan, bukan pemakaian kumulatif) dan tidak bisa diatribusikan per balasan.
- Satu balasan asisten sama dengan 1 request. Semua balasan satu percakapan memakai `createdAt` percakapan, jadi pola harian, jam, dan streak adalah perkiraan kasar; adapter menulisnya di notes dan halaman menampilkannya di baris Archive. Model per balasan tetap `senderInfo`/`genInfo`/`lastUsedModel` seperti V0.4.
- Fixture terverifikasi: normal 2 baris, prompt 19, completion 1288; model-switch 3 baris, 17/83; geninfo-fallback 1 baris, 3/37; missing-tokens 1 baris, 5/76 (3 blok diestimasi dari teks, termasuk `tokensCount` negatif dan string, 0 valid, blok file diabaikan); no-user-first 2 baris, 4/54 (prompt 0 satu row); gabungan 6 fixture 9 baris, prompt 48, completion 1538; ZIP 3 percakapan 6 baris digabung. Dua file `.conversation.json` nyata dibaca utuh saat verifikasi V0.4.

### Generic CSV, JSON, SQLite (terverifikasi 4 Des 2026; adapter V0.3 live)

- Adapter generik bekerja bila file mengikuti kolom yang dikenali (tabel pemetaan di `work/v03-generic/REPORT.md` section 2.4). Minimum: kolom timestamp plus satu dari model, provider, atau token; bila minimum tidak ada, adapter melempar dan menyebut kolom yang hilang.
- Baris sumber dengan `requests` atau `count` di atas 1 diekspansi menjadi N baris (token dibagi rata), bukan dibawa sebagai `r.requests`, jadi tidak ada double-count dengan perubahan `computeStats` V0.3.
- Token actual bila kolom token ada; bila tidak ada kolom token sama sekali, prompt dan completion 0 di semua baris dan `tokensAccuracy` sama dengan `"unavailable"`. Biaya actual bila kolom biaya punya nilai di atas 0; `cost` sama dengan 0 adalah sentinel tak diketahui. Biaya tanpa label mata uang diisi amount-nya, currency null.
- Fixture terverifikasi: `full.csv` 8 baris, prompt 2.100, completion 1.050, cost 0,21 USD; `array.json` 3 baris, prompt 3.700, completion 1.500, cost 4,5 USD; `lines.jsonl` 5 baris (ekspansi), prompt 45, completion 65; `two-tables.db` 3 baris, prompt 600, completion 300, cost 0,6 USD.

### Prinsip umum untuk semua sumber

- Tidak semua platform menyediakan data yang sama. Satu statistik hanya tampil bila sumber yang diimpor menyediakannya. Dataset gabungan dari dua sumber tidak boleh mengisi kekosongan satu sumber dengan angka sumber lain.
- Bila satu sumber hanya menyediakan hitungan pesan tanpa token (kasus yang mungkin pada ekspor chat), maka `usage.input_tokens` dan `usage.output_tokens` bernilai null dengan `accuracy` `unavailable`, dan `activity.requests` tetap terisi. Total request bisa tampil, total token tidak.

## 8. Aturan null vs nol

| Situasi | Nilai | Alasan |
|---|---|---|
| Sumber tidak mencatat model | `model: null` | Tidak diketahui, bukan model bernama "unknown" di schema. Label `"unknown"` hanya dipakai di tampilan agregasi lama |
| Sumber tidak mencatat provider | `provider: null` | Sama seperti model |
| Sumber tidak mencatat token masuk | `input_tokens: null` | Bukan nol token. Nol berarti request tanpa prompt, yang tidak masuk akal |
| Sumber tidak mencatat token keluar | `output_tokens: null` | Sama seperti token masuk |
| Sumber tidak mencatat biaya | `amount: null`, `accuracy: "unavailable"` | Bukan gratis. Gratis adalah klaim `amount: 0` dengan `accuracy: "actual"` |
| Biaya tercatat tapi tanpa satuan | `amount: <angka>`, `currency: null` | Angka tampil tanpa simbol mata uang |
| Token cache tidak dibedakan sumber | `cached_tokens: null` | Bukan nol token cache |
| Baris agregat dari sumber agregat | `requests: <jumlah>` | Satu record boleh mewakili banyak request, asal `requests` terisi jujur |
| Timestamp tidak bisa dibaca | Baris dibuang, `records_skipped` bertambah | Bukan diberi timestamp tebakan |
| Statistik butuh field yang null di semua record | Statistik menampilkan tidak tersedia | Bukan nol |

## 9. Validasi adapter

Setiap adapter, termasuk adapter referensi 9Router bila diubah, harus lolos pemeriksaan ini sebelum dirilis:

1. Contoh JSON di bagian 1 valid dan semua field yang wajib ada terisi.
2. Field yang tidak diketahui bernilai null, bukan nol, di semua record hasil adapter.
3. Tidak ada angka `estimated` yang tampil tanpa penanda di output adapter.
4. Biaya tanpa satuan tidak membawa simbol mata uang di output mana pun.
5. Timestamp dari semua bentuk di bagian 4 dinormalisasi ke satu bentuk ISO UTC, dan bentuk ISO tanpa `Z` serta ISO dengan spasi diuji secara eksplisit.
6. Baris dengan timestamp yang tidak bisa dibaca dibuang dan dihitung di `records_skipped`, bukan diam-diam lolos.
7. Hasil adapter untuk file fixture 9Router sama dengan agregat di bagian 6 (73.531 request, token prompt 6.451.656.945, completion 51.330.357, biaya 2.060,45 tanpa satuan).
8. Adapter tidak membaca isi prompt atau completion, dan tidak mengirim apa pun ke server.

## 10. Versioning

- Schema ini versi 0.1, 4 Des 2026.
- Perubahan yang menambah field opsional (nullable) menaikkan minor. Perubahan yang mengubah arti field yang ada, menghapus field, atau mengubah aturan null menaikkan major dan wajib dicatat di sini dengan tanggal dan alasan.
- Adapter yang ditulis untuk schema 0.1 harus tetap jalan bila field opsional baru ditambahkan. Adapter tidak boleh gagal karena ada field yang tidak dikenalnya di file sumber; ia mengabaikan field itu dan mencatatnya di laporan impor bila relevan.
