# Panduan Menulis Adapter Baru untuk AI Wrapped

Dokumen ini adalah panduan lengkap menulis adapter sumber data baru untuk AI Wrapped. Baca `DATA-SCHEMA.md` dulu sebelum menulis adapter. Baca `SKILL.md` di `skills/ai-wrapped/SKILL.md` untuk cara memakai AI Wrapped dari sisi pengguna. Implementasi live yang dirujuk di sini adalah dua file: modul engine `~/workspace/wrapped-2026/ai-wrapped/engine/ai-wrapped-engine.js` (209.680 byte, sha256 `b4b3c757be04aa8a13336a772e46ebcab7cdfc012b213635233c99be4e9021e8`, 4 Des 2026) dan template halaman `~/workspace/wrapped-2026/generator.html` (238.386 byte, sha256 `86bcef60ba4fbbe378dbeca11832598f614431e7a3747c6787e298e0e0a832c0`, 4 Des 2026). `build.py` meng-inline engine ke template saat build, jadi situs live tetap satu file. Nomor baris tanpa keterangan merujuk ke engine; nomor baris yang ditandai `(template)` merujuk ke `generator.html`.

Aturan yang sama berlaku untuk semua adapter: empat adapter yang akurat lebih baik dari sepuluh yang keliru. Adapter hanya dirilis bila mapping-nya terverifikasi dari sumbernya.

## 1. Di mana adapter hidup

Sejak V0.7 semua adapter hidup di modul `ai-wrapped/engine/ai-wrapped-engine.js`, mengikuti pola yang ada, dibatasi marker comment (contoh: `CHATGPT-ADAPTER-START` dan `CHATGPT-ADAPTER-END`). `build.py` meng-inline isi modul itu ke template `generator.html` saat build, jadi situs live tetap satu file dan tidak ada `<script src>` baru. Sebelum V0.7 adapter hidup langsung di dalam `generator.html`; struktur modular di `DESIGN-DOC.md` section 5 kini sudah diwujudkan sebagai modul engine ini, bukan lagi arah refactor. Jangan membangun struktur paket baru dari dokumen ini tanpa keputusan koordinator.

Adapter adalah fungsi murni: tanpa DOM, tanpa network, tanpa membaca file lain. Satu adapter, satu platform, satu tanggung jawab: membaca format sumber itu dan mengeluarkannya sebagai baris untuk `computeStats`. Adapter tidak menghitung statistik dan tidak me-render. Statistics Engine, Personality Engine, dan Timeline Engine tidak tahu sumber datanya.

## 2. Kontrak adaptXxx

Setiap adapter baru adalah satu function declaration di modul engine (`ai-wrapped/engine/ai-wrapped-engine.js`), bukan di template halaman:

```js
function adaptXxx(input, importId) {
  // ... baca input, buang baris yang tidak bisa dibaca ...
  return { rows: rows, report: report };
}
```

Nama fungsi memakai prefix platform dengan huruf besar di awal, contoh `adaptChatGPT`, `adaptClaude`, `adaptOpenCode`. Ganti `Xxx` dengan nama platform. Jangan memakai nama yang sudah ada.

### 2.1 Parameter

- `input`: bentuk input tergantung platform, dan bentuk itu adalah bagian dari kontrak adapter. Bentuk yang sudah ada di generator: string JSON atau array untuk ChatGPT (`adaptChatGPT`, baris 615), map `{files: {[basename]: string atau Uint8Array}}` atau `Map` untuk Claude (`adaptClaude`, baris 220), bytes `Uint8Array` untuk OpenCode (`adaptOpenCode`, baris 906), string JSON atau `Uint8Array` atau array atau `Map` untuk Gemini (`adaptGemini`, baris 1876), string JSONL atau array baris untuk Codex (`adaptCodex`, baris 1965) dan Claude Code (`adaptClaudeCode`, baris 2088), string CSV atau JSON atau objek ter-parse atau `Uint8Array` untuk OpenRouter (`adaptOpenRouter`, baris 2330) dan LiteLLM (`adaptLiteLLM`, baris 2606), objek Database sql.js atau bytes untuk Cursor (`adaptCursor`, baris 2740), string CSV/JSON/JSONL atau bytes SQLite atau objek Database untuk generik (`adaptGeneric`, baris 3501), string log server Ollama untuk Ollama (`adaptOllama`, baris 3578), dan string JSON atau `Map` untuk LM Studio (`adaptLMStudio`, baris 3799). Bentuk input adapter baru harus ditulis di komentar kepala adapter dan diuji di fixture, karena router harus menyiapkan bentuk itu sebelum memanggil adapter. Router tidak boleh mengoper bentuk yang salah. Insiden V0.2 membuktikan ini: router sempat mengoper `Uint8Array` mentah ke `adaptChatGPT` yang hanya menerima string atau array, dan mengoper bytes ZIP ke `adaptClaude` yang mengharapkan map yang sudah di-flatten. Keduanya throw. Perbaikannya ada di router, bukan di adapter.
- `importId`: string ID impor, dibuat oleh `importIdFor(platform)` (baris 1085) dengan bentuk `imp_YYYYMMDD_<platform>_<4 karakter acak>`. Adapter boleh mengabaikannya per baris, karena bentuk baris `computeStats` tidak membawa `import_id`. Engine mencatatnya di `st.importReport`. Jangan mengarang `importId` sendiri di adapter. Bila adapter mengembalikan `report.importId`, isinya harus `importId` yang diterima, atau null bila tidak diterima.

### 2.2 Return: rows

`rows` adalah array baris untuk `computeStats` (baris 690). Satu baris:

```js
{ d: Date, model: string atau null, provider: string atau null, prompt: number, completion: number }
```

- `d`: objek `Date` JavaScript yang valid. Bukan string, bukan epoch mentah. Normalisasi timestamp mengikuti section 4 di bawah. Baris dengan `d` yang tidak valid (`isNaN(d.getTime())`) tidak boleh masuk `rows`.
- `model`: nama model sebagai string, atau null bila sumber tidak mencatat model. String kosong diperlakukan sama seperti null oleh `computeStats`, keduanya menjadi `"unknown"` di agregasi.
- `provider`: nama provider sebagai string, atau null bila sumber tidak mencatat provider. Jangan isi provider dengan nama platform. Contoh yang sudah diputuskan: ChatGPT tidak mencatat provider, jadi provider null, bukan `"openai"`. Platform bukan provider di schema ini.
- `prompt`: token masuk sebagai integer 0 atau lebih. Bila sumber tidak mencatat token masuk, adapter harus memutuskan mengikuti section 3: isi 0 hanya bila aturan estimasi di section 3 mengizinkannya dan `report.tokensAccuracy` menandainya, atau bila sumber memberi total token dan aturan fallback total ke input berlaku. Jangan isi 0 diam-diam untuk token yang tidak diketahui tanpa menandainya.
- `completion`: token keluar sebagai integer 0 atau lebih. Aturan yang sama seperti `prompt`.
- Satu baris mewakili 1 request, kecuali baris agregat yang membawa field opsional `requests` (bilangan bulat di atas 0). `computeStats` menjumlah `r.requests` tiap baris (`reqCount`, baris 689), jadi satu baris OpenRouter dengan `requests` 5 dihitung 5 request. Bila sumber menyediakan data agregat, pakai `requests` dan tulis di `report.notes` bahwa baris itu agregat, termasuk kenapa distribusi jamnya tidak bermakna bila timestamp-nya hanya tanggal. Alternatifnya, ekspansi seperti adapter generik: satu baris sumber dengan `count` di atas 1 menjadi N baris (token dibagi rata). Pilih satu dari dua cara, jangan keduanya sekaligus, supaya tidak ada double-count. Jangan memalsukan N baris identik tanpa membagi token, dan jangan memasukkan satu baris agregat lalu mengklaim totalnya 1.

Perhatian: bentuk baris ini bukan bentuk record `DATA-SCHEMA.md` section 1. Bentuk record universal (`source`, `activity`, `usage`, `cost`) adalah schema internal yang didokumentasikan untuk reposisi, sedangkan baris `{d, model, provider, prompt, completion}` adalah bentuk yang benar-benar dipakai `computeStats` hari ini. Pemetaannya: `d` menjadi `activity.timestamp`, `model` dan `provider` langsung, `prompt` menjadi `usage.input_tokens`, `completion` menjadi `usage.output_tokens`, tiap baris menjadi `activity.requests` 1, kecuali baris agregat yang membawa `requests` lebih dari 1. Adapter baru yang ditulis hari ini mengembalikan bentuk baris `computeStats`, bukan bentuk record universal. Bila reposisi V0.1 mengubah bentuk ini, panduan ini harus diperbarui dulu.

### 2.3 Return: report

`report` adalah laporan hasil impor untuk satu sumber. Bentuknya:

```js
{
  platform: "namaplatform",   // string huruf kecil, sama dengan kunci ADAPTER_STATUS
  records: 123,               // jumlah baris di rows
  skipped: [{ reason: "alasan", count: 2 }],  // baris yang dibuang, per alasan
  notes: ["catatan bebas"]    // string, dibaca pengguna di #importReport
}
```

Aturan report:

- `platform` harus sama persis dengan kunci yang dipakai di `ADAPTER_STATUS` dan di kartu Sumber. Huruf kecil, tanpa spasi.
- `records` harus sama dengan `rows.length`. Jangan laporkan angka lain.
- `skipped` adalah array objek `{reason, count}`. `reason` adalah string snake_case yang stabil, contoh `branch_off_current_path`, `unparsable_timestamp`, `bad-json`, `no-tokens`. Satu alasan, satu entri, dengan `count` yang dijumlahkan. Jangan membuat satu entri per baris yang dibuang. Alasan yang dipakai adapter yang sudah ada, supaya konsisten: `invalid_conversation`, `no_mapping`, `no_current_node`, `branch_off_current_path`, `unreadable_timestamp` (ChatGPT); `conversation_not_object`, `conversation_without_messages`, `branch_not_on_active_path`, `message_not_object`, `unparsable_timestamp` (Claude); `bad-json`, `bad-timestamp`, `no-tokens`, `non-assistant` (OpenCode); `empty_entry`, `not_a_chat_activity`, `non_gemini_entry` (Gemini); `token-count-zero-delta`, `token-count-no-info`, `token-count-bad-usage` (Codex); `duplicate-message-id`, `duplicate-uuid`, `synthetic-failed-call`, `no-usage` (Claude Code); `request-gagal` (LiteLLM); `no-headers`, `no-bubble-id`, `missing-bubble` (Cursor); `unreadable_timestamp` (generik). Pakai alasan yang sudah ada bila artinya sama. Buat alasan baru hanya bila tidak ada yang cocok, dan dokumentasikan artinya di komentar adapter.
- `notes` adalah array string yang ditampilkan verbatim di `#importReport` oleh `renderImportReport` (baris 2047, template). Tulis catatan yang berguna bagi pengguna: layout yang terdeteksi, field yang tidak ada di sumber, peringatan biaya, dan caveat yang belum terverifikasi. Jangan menulis HTML di notes. `renderImportReport` meng-escape isinya dengan `archEsc`.
- Field tambahan di report diizinkan bila berguna, tapi harus didokumentasikan di komentar adapter. Contoh yang sudah ada: Claude menambahkan `tokensAccuracy`, `usageMode`, `usageMatched`, `usageUnused`, `conversations`, `modelMissingConversations`, dan `cost`. OpenCode menambahkan `costTotal` dan `costCurrency`. Jangan menambahkan field yang mengubah arti `records`, `skipped`, atau `notes`.

### 2.4 Pengecualian yang diketahui: adapt9Router

`adapt9Router` (baris 1265) tidak mengikuti kontrak di atas. Ia membungkus `parseDB` dan mengembalikan objek stats langsung, bukan `{rows, report}`. Laporan impornya dibangun sendiri dari stats `parseDB` dan ditempel lewat `applyAdapterMeta`. Pengecualian ini disengaja supaya tidak satu angka pun berubah dari perilaku `parseDB` yang sudah jalan. Jangan meniru bentuk ini untuk adapter baru. Adapter baru mengikuti kontrak section 2.2 dan 2.3, lalu router mengubah hasilnya menjadi stats lewat `statsFromAdapter`.

## 3. Aturan akurasi (DATA-SCHEMA.md section 3)

Setiap angka membawa satu dari tiga tingkat akurasi. Tingkat ini berlaku per nilai, bukan per dataset.

| Tingkat | Nilai `accuracy` | Arti | Kapan dipakai |
|---|---|---|---|
| Langsung | `actual` | Angka tercatat langsung oleh sumber | Token dan biaya dari database gateway, jumlah request dari log |
| Dihitung atau diperkirakan | `estimated` | Angka dihitung dari data lain, atau diketik manual oleh pengguna | Token yang dihitung dari total kolom `tokens` saat `promptTokens` dan `completionTokens` kosong; semua angka dari input manual; biaya dari tarif per token yang diasumsikan |
| Tidak tersedia | `unavailable` | Sumber tidak menyediakan angka ini | Biaya yang tidak tercatat; token dari ekspor percakapan yang tidak menyertakan hitungan token |

Aturan yang harus dipatuhi adapter:

1. Field yang tidak diketahui bernilai null, BUKAN nol. Nol adalah klaim bahwa nilainya nol. Null adalah pengakuan bahwa sumber tidak memberi tahu. Aturan ini berlaku untuk `model`, `provider`, dan, di level schema universal, `input_tokens`, `output_tokens`, `cached_tokens`, `amount`, dan `currency`. Di level baris `computeStats`, `prompt` dan `completion` adalah angka, jadi ketidakhadiran token harus diselesaikan dengan salah satu cara berikut, dan caranya harus tertulis di `report.notes` serta tercermin di `report.tokensAccuracy`:
   - Bila sumber memberi total token tapi tidak memisah input dan output, ikuti preseden 9Router: seluruh total dihitung sebagai input, output 0. Ini aturan yang sudah jalan di `computeStatsFast` dan `parseDBSlow`.
   - Bila sumber tidak memberi token sama sekali tapi memberi teks, estimasi token dari teks dengan rumus yang deterministik dan terdokumentasi. Rumus yang dipakai adapter chat: `ceil(len(teks) / 4)`, len adalah jumlah unit kode UTF-16 (`String.length`). Tulis rumus itu di komentar adapter dan di notes. Hasilnya selalu berlabel `estimated`.
   - Bila sumber tidak memberi token dan tidak memberi teks yang bisa diestimasi, jangan isi 0 diam-diam. Catat di notes bahwa token tidak tersedia, dan diskusikan dengan koordinator sebelum merilis. `accuracy` `unavailable` berarti nilai itu tidak pernah ditampilkan sebagai 0, tidak pernah masuk rata-rata, dan tidak pernah dipakai sebagai pembagi.
2. Angka `actual` dan `estimated` tidak pernah dijumlahkan lalu ditampilkan sebagai satu total tanpa penanda. Total gabungan harus menyebut bagian estimasinya, atau menampilkan keduanya terpisah. Di generator, penanda itu adalah `tokensAccuracy` di stats dan label "estimasi" di kartu, Archive, dan kartu personality.
3. Biaya yang tidak tercatat berarti `amount` null dengan `accuracy` `"unavailable"`. Bukan gratis. Gratis adalah klaim `amount` 0 dengan `accuracy` `"actual"`. Biaya tercatat tapi tanpa satuan berarti `amount` berisi angka, `currency` null, dan tidak ada simbol mata uang di output mana pun.
4. `cost: 0` dari sumber harus diperiksa dulu artinya. Preseden OpenCode: `cost: 0` adalah sentinel biaya tak diketahui, bukan gratis. `routeOpenCode` (baris 1498) mengubahnya menjadi `costTotal` null dan `costAccuracy` `"unavailable"` bila tidak ada satu pun baris bercost di atas 0. Bila sumber adapter baru memakai sentinel yang sama, ikuti pola ini dan tulis di notes.
5. Token yang dihitung dari teks harus berlabel `estimated` di mana pun ia dipakai. Adapter tidak menempel label itu sendiri ke tiap baris, label itu ditempel engine lewat `tokensAccuracy` di stats. Adapter yang memberi token estimated harus memastikan `report.tokensAccuracy` sama dengan `"estimated"`, atau memastikan router memakai default `estimated` untuk platform itu. Lihat section 5.

## 4. Aturan timestamp (Postel, DATA-SCHEMA.md section 4)

Normalizer menerima banyak bentuk di input, tapi output selalu satu bentuk: string ISO 8601 UTC `YYYY-MM-DDTHH:MM:SSZ` di schema universal, dan objek `Date` yang valid di baris `computeStats`.

Bentuk input yang diterima `parseTs` (`ai-wrapped/engine/ai-wrapped-engine.js` baris 44):

- Epoch detik sebagai integer, misal `1767225600`.
- Epoch milidetik sebagai integer, misal `1767225600000`. Batasnya: nilai di bawah 1.000.000.000.000 dianggap detik, sisanya dianggap milidetik.
- Epoch detik atau milidetik sebagai string digit, misal `"1767225600"` atau `"1767225600000"`.
- ISO 8601 dengan `Z`, misal `2026-01-01T16:00:00Z`.
- ISO 8601 dengan offset, misal `2026-01-01T23:00:00+07:00`.
- ISO 8601 tanpa `Z`, misal `2026-01-01T16:00:00`, dan ISO dengan spasi sebagai pemisah tanggal dan jam, misal `2026-01-01 16:00:00`. Dua bentuk terakhir ini TIDAK ditangani jalur cepat SQL 9Router (jatuh ke NULL di CASE cepat) dan hanya lolos lewat fallback `parseDBSlow` yang memakai `parseTs` di JavaScript. Adapter baru harus menguji kedua bentuk ini secara eksplisit, bukan menganggap jalur cepat menanganinya.

Aturan lanjutan:

- Semua timestamp dinormalisasi ke UTC sebelum disimpan. Statistik jam, hari, dan streak dihitung dalam zona waktu lokal pengguna, mengikuti perilaku `computeStats`.
- Baris dengan timestamp yang tidak bisa dibaca dibuang dari dataset dan dihitung sebagai `records_skipped` dengan alasan yang tercatat di laporan impor. Baris itu tidak pernah diberi timestamp tebakan. Alasan yang dipakai: `unreadable_timestamp` (ChatGPT), `unparsable_timestamp` (Claude), `bad-timestamp` (OpenCode). Pilih satu yang sudah ada bila artinya sama.
- Kolom timestamp yang hilang di sumber diganti NULL di query (pola `sel` di `parseDB`), yang berarti seluruh impor gagal dengan pesan yang jelas, bukan dataset kosong yang diam-diam tampil sebagai nol.
- Tahun yang ditampilkan adalah tahun modal, yaitu tahun dengan request terbanyak di dataset. Bila dataset melewati pergantian tahun, hanya tahun modal yang dipakai untuk statistik tahunan, mengikuti perilaku `computeStats`.
- Jaga rentang tanggal bila sumber bisa menghasilkan junk. Preseden OpenCode: tolak tanggal di luar tahun 2000 sampai 2100, supaya epoch 0 tidak menjadi baris 1970. Bila sumber adapter baru memakai epoch, terapkan guard yang sama dan tulis di komentar.

Fungsi `parseTs` di generator menerima number dan string, dan mengembalikan `new Date(NaN)` untuk bentuk lain. Adapter baru boleh memakai `parseTs` langsung bila bentuk inputnya sudah sesuai, atau menulis parser sendiri dengan nama berprefix platform (contoh `claudeParseTs`, `chatgptParseTs`) bila ada kebutuhan khusus. Bila menulis parser sendiri, ia harus lolos semua bentuk di atas, dan tesnya harus mencakup bentuk ISO tanpa `Z` dan ISO dengan spasi.

## 5. Cara mendaftar di router, ADAPTER_STATUS, dan kartu Sumber

Adapter yang tidak terdaftar di router tidak akan pernah dipanggil. Pendaftaran punya empat tempat, dan keempatnya harus diubah bersamaan.

### 5.1 Router: routeImport dan statsFromAdapter

`routeImport` (baris 1518) adalah satu-satunya pintu masuk file. Tambahkan cabang deteksi untuk format adapter baru di tempat yang tepat. File teks dirutekan lewat `routeText` (baris 1434), yang memanggil `detectTextPlatform` (baris 1349):

1. Bila formatnya SQLite, tambahkan deteksi tabel di `detectSqlitePlatform` (baris 1120). Prioritas bila dua tabel ada sekaligus harus ditulis di komentar, mengikuti preseden: `usageHistory` menang atas OpenCode, lalu `session_message`/`message`, lalu `cursorDiskKV`, lalu tabel generik (`isGenericSqlite`, baris 1484).
2. Bila formatnya ZIP, tambahkan pencarian entri penanda di cabang ZIP `routeImport`, sebelum cabang yang sudah ada bila penandanya bisa tertukar. Perhatikan urutan yang sudah ada: entri SQLite dulu, lalu `conversations.json` ChatGPT, lalu petunjuk Claude (`usage.json`, `conversations-<angka>.zip`, `manifest*.json`), lalu `MyActivity.json` Gemini, lalu entri teks (`.jsonl`, `.csv`, `.json`) yang di-sniff per entri dan digabung bila satu platform, ditolak bila campur dua platform. Bila penanda adapter baru tumpang tindih dengan penanda yang sudah ada, tulis di komentar kenapa urutan itu benar, dan uji ZIP yang berisi kedua penanda itu.
3. Bila formatnya JSON teks, tambahkan pengenal di `sniffJsonText` (baris 1202) atau `sniffJsonValue` (baris 1318). Pengenal harus memeriksa struktur, bukan nama file. Contoh yang sudah ada: array, elemen pertama punya `mapping` objek dan `title` string (ChatGPT); item dengan `time` dan `titleUrl` (Gemini); item dengan `startTime` atau `spend` (LiteLLM); item dengan `date` dan `provider_name` atau `requests` (OpenRouter); objek dengan `messages` array, `createdAt` number, dan `lastUsedModel` objek (LM Studio). Jangan mengenali JSON dari satu kunci yang umum. Bila formatnya log teks dengan baris `[GIN]`, tambahkan pemindaian di `detectFormat` (baris 1090) sebelum cek CSV, karena baris log bisa mengandung koma dan file nyata diawali baris lain; `detectTextPlatform` yang memastikan platformnya (preseden Ollama). Hati-hati: envelope `{data: [...]}` dipakai OpenRouter DAN LiteLLM, jadi bedakan dari isi itemnya, bukan dari kunci `data`.
4. Bila formatnya JSONL, tambahkan sniffing di `sniffJsonlPlatform` (baris 1300): marker spesifik per platform (Codex: `session_meta` dengan `model_provider`, atau `event_msg` dengan `token_count`; Claude Code: `assistant` dengan `message.usage`), selain itu generik. Sniffing harus mentolerir satu baris rusak (jangan memakai `isJsonLines` sebagai gate sebelum sniffing), karena file nyata bisa berisi satu baris rusak yang adapter sendiri skip sebagai `bad-json`. Bila formatnya CSV, tambahkan pengenal header di `sniffCsvHeaders` (baris 1339).

Setelah adapter mengembalikan `{rows, report}`, ubah menjadi stats lewat `statsFromAdapter(platform, res)` (baris 1252), kecuali bila adapter membungkus perilaku lama seperti `adapt9Router`. `statsFromAdapter` melempar bila `rows` kosong. Ia memanggil `computeStats(res.rows)`, lalu `applyAdapterMeta` (baris 1243). Akurasi token diambil dari `report.tokensAccuracy` bila bernilai `"actual"`, `"estimated"`, atau `"unavailable"`, selain itu dari default `ADAPTER_META` (baris 1230). Akurasi biaya diambil dari `report.costAccuracy` dengan cara yang sama; bila `costAccuracy` sama dengan `"actual"` atau `"estimated"` dan `report.costTotal` berupa angka, `stats.costTotal` diisi dari situ. Jadi ada dua cara menandai akurasi: isi di adapter, atau tambahkan entri default platform itu di `ADAPTER_META`. Pilih satu cara dan tulis di komentar adapter. Jangan memakai keduanya dengan nilai yang berbeda. Akurasi biaya default juga dari `ADAPTER_META`, kecuali bila adapter punya jalur sendiri seperti `routeOpenCode` (baris 1498), yang menentukan `costAccuracy` dari `report.costTotal`. Bila biaya adapter baru kondisional seperti OpenCode, tulis jalur sendiri dengan pola yang sama dan beri nama `routeXxx`.

`applyAdapterMeta` menempel `source`, `tokensAccuracy`, `costAccuracy`, `importReport`, dan `hasRealProviders` (`uniqueProviders > 0`). Bila `costAccuracy` sama dengan `"unavailable"`, `costTotal` dipaksa null. Jangan menempel field ini sendiri di adapter. Satu-satunya pengecualian adalah `adapt9Router`, yang memanggil `applyAdapterMeta` langsung karena ia mengembalikan stats.

Bila adapter belum ditulis tapi formatnya sudah dikenali, router harus melempar lewat `adapterMissing(platform, what)` (baris 1221), bukan fallback diam-diam ke adapter lain. Pesan itu menjelaskan bahwa adapter belum tersedia, bukan salah file pengguna.

### 5.2 ADAPTER_STATUS

`ADAPTER_STATUS` di engine (baris 755) adalah satu objek literal:

```js
var ADAPTER_STATUS={"9router":"live","chatgpt":"live","claude":"live","opencode":"live","gemini":"live","codex":"live","cursor":"live","ollama":"live","openrouter":"live","litellm":"live","claudecode":"live","lmstudio":"live","generic":"live"};
```

Nilainya hanya `"live"` atau `"soon"`. Tambahkan satu kunci untuk adapter baru dengan nilai `"soon"` saat pendaftaran pertama, lalu ubah menjadi `"live"` saat adapter dirilis. `applyAdapterStatus` (baris 1997, template) membaca kunci ini dari teks `h3` kartu sumber (huruf kecil, spasi dihapus) dan mengubah badge menjadi "Jalan sekarang" atau "Segera". Kunci harus cocok dengan teks kartu setelah normalisasi itu. Bila nama platform punya spasi atau tanda hubung, periksa dulu hasil normalisasinya.

### 5.3 Kartu Sumber di halaman

Tambahkan satu `<div class="src-card">` di seksi Sumber, mengikuti pola kartu yang ada (baris 1233 sampai 1245, template): `h3` berisi nama platform, `p` berisi satu kalimat cara impor, dan tombol badge dengan class awal yang sesuai status. Badge akan ditimpa `applyAdapterStatus` saat halaman dimuat, jadi class awal hanya fallback sebelum JavaScript jalan. Jangan menulis klaim kemampuan di kartu yang belum terverifikasi. Satu kalimat cara impor yang jujur lebih baik dari tiga kalimat janji.

Perhatian: per V0.4 semua 13 adapter di `DATA-SCHEMA.md` section 5 sudah punya kartu di halaman dan kunci di `ADAPTER_STATUS`, semuanya live, 0 soon. Ollama dan LM Studio menjadi live di V0.4 dengan alasan tertulis di `DATA-SCHEMA.md` section 7. Bila adapter baru adalah platform di luar daftar itu, tambahkan baris status di `DATA-SCHEMA.md` section 5, di tabel status `SKILL.md`, `llms.txt`, dan `llms-full.txt`, serta di kartu Sumber, supaya tidak ada status yang hanya hidup di satu tempat.

### 5.4 Nama platform

Nama platform di `report.platform`, kunci `ADAPTER_STATUS`, dan kunci `ADAPTER_PLATFORM_NAME` (baris 1996, template) harus sama. `ADAPTER_PLATFORM_NAME` memetakan kunci huruf kecil ke nama tampil, contoh `"9router"` ke `"9Router"`. Tambahkan entri di sana untuk adapter baru, supaya laporan impor menampilkan nama yang benar.

## 6. Cara membuat fixture

Setiap adapter wajib punya fixture sintetis sebelum diklaim lolos. Fixture adalah file contoh kecil yang mengikuti struktur sumber yang terdokumentasi, bukan file ekspor nyata. Jangan memasukkan data pengguna nyata ke fixture.

1. Buat fixture minimal yang menghasilkan setidaknya 2 sampai 4 baris, dengan model dan provider yang berbeda, timestamp yang berbeda hari dan jam, dan token yang berbeda. Hitung hasil yang diharapkan dengan tangan dulu: total baris, total prompt, total completion, dan alasan skipped yang diharapkan.
2. Buat fixture kedua untuk kasus tepi yang relevan dengan platform itu. Contoh dari adapter yang sudah ada: ChatGPT memakai fixture 2 percakapan dengan branch di luar current path dan satu timestamp yang tidak bisa dibaca; Claude memakai dua fixture, satu dengan `usage.json` dan satu tanpa; OpenCode memakai dua fixture, satu layout 2.x dan satu layout 1.x.
3. Uji bentuk timestamp Postel secara eksplisit: epoch detik integer, epoch milidetik integer, epoch sebagai string digit, ISO dengan `Z`, ISO dengan offset, ISO tanpa `Z`, dan ISO dengan spasi. Dua bentuk terakhir wajib ada, karena jalur cepat tidak menanganinya.
4. Uji baris yang harus dibuang: timestamp yang tidak bisa dibaca, JSON yang rusak di satu entri, percakapan tanpa pesan, dan pesan tanpa balasan asisten. Pastikan tiap baris yang dibuang muncul di `report.skipped` dengan alasan dan jumlah yang benar, dan tidak ada baris itu di `rows`.
5. Uji file yang bukan dari platform itu: file teks acak, ZIP kosong, dan ZIP berisi file lain. Pastikan errornya jelas dan menyebut apa yang dicari, bukan error mentah dari parser.
6. Simpan fixture dan skrip cek di folder kerja ronde itu, mengikuti pola ronde V0.2: `work/v02-chatgpt/`, `work/v02-claude/`, `work/v02-opencode/`, masing-masing dengan `REPORT.md` dan skrip cek. Jangan menyimpan fixture di folder live.

## 7. Cek yang harus lolos (DATA-SCHEMA.md section 9)

Setiap adapter, termasuk adapter referensi 9Router bila diubah, harus lolos pemeriksaan ini sebelum dirilis:

1. Contoh JSON di `DATA-SCHEMA.md` section 1 valid dan semua field yang wajib ada terisi.
2. Field yang tidak diketahui bernilai null, bukan nol, di semua record hasil adapter.
3. Tidak ada angka `estimated` yang tampil tanpa penanda di output adapter.
4. Biaya tanpa satuan tidak membawa simbol mata uang di output mana pun.
5. Timestamp dari semua bentuk di `DATA-SCHEMA.md` section 4 dinormalisasi ke satu bentuk ISO UTC, dan bentuk ISO tanpa `Z` serta ISO dengan spasi diuji secara eksplisit.
6. Baris dengan timestamp yang tidak bisa dibaca dibuang dan dihitung di `records_skipped`, bukan diam-diam lolos.
7. Hasil adapter untuk file fixture 9Router sama dengan agregat di `DATA-SCHEMA.md` section 6 (73.531 request, token prompt 6.451.656.945, completion 51.330.357, biaya 2.060,45 tanpa satuan). Butir ini berlaku untuk adapter 9Router. Adapter lain memakai fixture-nya sendiri dengan angka yang dihitung tangan, bukan angka ini.
8. Adapter tidak membaca isi prompt atau completion, dan tidak mengirim apa pun ke server.

Tambahan dari praktik V0.2, yang harus lolos juga:

9. Adapter adalah fungsi murni: tanpa DOM, tanpa network, tanpa membaca file lain. Uji dengan menjalankan adapter di luar browser: sejak V0.7, `require()` modul engine langsung di Node sudah cukup (`const e = require("./ai-wrapped/engine/ai-wrapped-engine.js")`, lalu panggil `e.adaptXxx` atau `e.importFile`), mengikuti pola `work/v07-engine/check-node.js`. Pola lama worker V0.2 yang memakai `vm` tanpa DOM sudah digantikan cara ini.
10. Router mengoper bentuk input yang benar ke adapter. Uji jalur upload penuh, bukan hanya adapter saja. Insiden V0.2 membuktikan adapter bisa lolos sendiri tapi gagal lewat router.
11. Label "estimasi" tampil di kartu, Archive, dan kartu personality bila `tokensAccuracy` sama dengan `"estimated"`, dan tidak tampil bila `"actual"`. Label itu ikut ke PNG, jadi uji satu PNG bila memungkinkan.
12. Gating `hasRealProviders` benar: bila provider null di semua baris, Routing Flow, Provider Loyalty, dan Provider Wars menampilkan status tidak tersedia, bukan chart "unknown".
13. Tidak ada regresi demo: data demo Arya tetap THE TOKEN BEAST 0,9533 dengan secondary THE NIGHT OWL 0,9423, dan total demo tetap 73.531 request.
14. Nol em dash di semua file dokumentasi baru, dan tidak ada klaim kemampuan yang belum terverifikasi.

## 8. Contoh adapter minimal yang benar

Contoh di bawah ini adalah contoh sintetis, bukan adapter nyata. Ia menunjukkan bentuk kontrak yang benar untuk platform khayalan bernama `contoh`. Platform `contoh` tidak ada. Jangan mendaftarkan contoh ini di router atau di `ADAPTER_STATUS`. Contoh ini memakai sumber JSON sederhana: array objek dengan `waktu`, `model`, dan `teks`.

```js
/* CONTOH-ADAPTER-START (contoh sintetis, bukan adapter nyata) */
// Input: string JSON, array objek {waktu, model, teks}.
//   waktu: epoch detik atau milidetik, atau string ISO.
//   model: string, boleh tidak ada (menjadi null).
//   teks: teks pesan asisten, hanya dipakai untuk estimasi token lalu dibuang.
// Token: estimated, rumus ceil(len(teks) / 4), sama seperti adapter chat.
// Biaya: tidak ada di sumber ini, jadi unavailable.
// Provider: tidak ada di sumber ini, jadi null di semua baris.
function contohEstimateTokens(text) {
  if (!text) return 0;
  return Math.ceil(text.length / 4);
}
function adaptContoh(input, importId) {
  void importId;
  var items;
  try {
    items = JSON.parse(typeof input === "string" ? input : new TextDecoder("utf-8").decode(input));
  } catch (e) {
    throw new Error("adaptContoh: JSON tidak bisa di-parse: " + e.message);
  }
  if (!Array.isArray(items)) throw new Error("adaptContoh: diharapkan array objek, bukan bentuk lain");
  var rows = [];
  var skippedMap = {};
  function skip(reason) { skippedMap[reason] = (skippedMap[reason] || 0) + 1; }
  var notes = [];
  items.forEach(function (it) {
    if (!it || typeof it !== "object") { skip("item_not_object"); return; }
    var d = parseTs(it.waktu);
    if (isNaN(d.getTime())) { skip("unparsable_timestamp"); return; }
    var text = (typeof it.teks === "string") ? it.teks : "";
    rows.push({
      d: d,
      model: (typeof it.model === "string" && it.model.trim()) ? it.model.trim() : null,
      provider: null,
      prompt: 0,
      completion: contohEstimateTokens(text)
    });
  });
  notes.push("Token estimated dari teks (ceil(karakter/4)); biaya unavailable; provider null di semua baris.");
  var skipped = Object.keys(skippedMap).sort().map(function (r) {
    return { reason: r, count: skippedMap[r] };
  });
  return {
    rows: rows,
    report: {
      platform: "contoh",
      records: rows.length,
      skipped: skipped,
      notes: notes,
      tokensAccuracy: "estimated",
      cost: { amount: null, currency: null, accuracy: "unavailable" }
    }
  };
}
/* CONTOH-ADAPTER-END */
```

Yang membuat contoh ini benar, dan yang harus ditiru:

- Ia mengembalikan `{rows, report}` dengan bentuk yang tepat.
- Ia membuang baris dengan timestamp yang tidak bisa dibaca dan menghitungnya di `skipped`.
- Ia mengisi `model` null bila tidak ada, dan `provider` null karena sumber tidak mencatat provider.
- Ia menandai token sebagai `estimated` di `report.tokensAccuracy` dan di notes, dan biaya sebagai `unavailable`.
- Ia tidak membaca isi teks ke mana pun selain estimasi token, dan teks itu dibuang sesudahnya.
- Ia tidak menyentuh DOM, network, statistik, atau render.

Yang membuat contoh ini belum cukup untuk dirilis, dan yang harus dilengkapi adapter nyata:

- Fixture dan angka yang dihitung tangan, mengikuti section 6.
- Pendaftaran di router, `ADAPTER_STATUS`, `ADAPTER_PLATFORM_NAME`, dan kartu Sumber, mengikuti section 5.
- Verifikasi terhadap satu file ekspor nyata dari platform itu, mengikuti section 7 dan `DATA-SCHEMA.md` section 7.
- Uji jalur upload penuh lewat router, bukan hanya adapter saja.

## 9. Yang panduan ini tidak klaim

- Panduan ini tidak mengklaim bentuk baris `computeStats` sama dengan bentuk record `DATA-SCHEMA.md` section 1. Keduanya berbeda, dan pemetaannya ditulis di section 2.2.
- Panduan ini tidak mengklaim adapter soon sudah bisa ditulis dari dokumen ini saja tanpa membaca sumber platform itu. Setiap adapter butuh pemeriksaan terhadap struktur file asli atau dokumentasi importer yang benar-benar mem-parse file itu, mengikuti preseden `EXPORT-FORMATS.md`.
- Panduan ini tidak mengklaim nomor baris di `DATA-SCHEMA.md` tetap benar selamanya. Nomor baris di panduan ini dan di `SKILL.md` sudah diverifikasi ulang terhadap engine 209.680 byte, sha256 `b4b3c757...`, dan template 238.386 byte, sha256 `86bcef60...`. Nomor baris di `DATA-SCHEMA.md` sendiri masih mengutip `generator.html` V0.5 dan basi sesudah ekstraksi V0.7.
