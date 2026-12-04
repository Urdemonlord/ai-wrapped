# Format Ekspor Resmi ChatGPT, Claude, Gemini

Dicek 4 Des 2026 dari halaman bantuan resmi dan dokumentasi importer yang benar-benar mem-parse file ekspor ini. Menjawab pertanyaan terbuka DATA-SCHEMA.md §7: field apa yang benar-benar ada di ekspor resmi, dan apakah ada token dan biaya aktual per request.

## Ringkasan

| Field | ChatGPT | Claude | Gemini |
| --- | --- | --- | --- |
| Model | actual (per pesan) | actual (per percakapan, model yang dipilih) | unavailable (tidak ada di Takeout) |
| Token input/output | estimated (tokenizer dari teks) | belum terverifikasi (satu panduan klaim ada `usage.json`, belum dikonfirmasi) | estimated (tokenizer dari teks) |
| Biaya | unavailable (langganan flat, tidak ada harga per request) | unavailable untuk personal (laporan spend hanya Enterprise) | unavailable |
| Timestamp | actual (per pesan) | actual (per pesan) | actual (waktu aktivitas, tidak ada waktu respons terpisah) |

Konsekuensi untuk V0.2: adapter chat hanya bisa menjanjikan jumlah pesan, model, dan timeline sebagai data aktual. Statistik token dari sumber chat harus berlabel estimated. Kartu biaya tidak bisa menampilkan biaya aktual untuk sumber chat personal mana pun. Mekanisme tiga tingkat akurasi di DATA-SCHEMA.md (§3) memang dibuat untuk ini.

## ChatGPT

Sumber: OpenAI Help Center, "Exporting your ChatGPT history and data" (help.openai.com, diperbarui 4 hari sebelum pengecekan).

- Cara: Settings, Data controls, Export data, Confirm export. Atau Privacy Portal. Tiba sampai 7 hari, link kedaluwarsa 24 jam.
- Isi ZIP: `conversations.json` (atau file JSON bernomor untuk ekspor besar), file dan aset percakapan, metadata akun dan percakapan, viewer `index.html`.
- `conversations.json` berisi tiap percakapan sebagai tree (edit dan regenerate membuat branch), lengkap dengan pesan, timestamp, dan model yang dipakai tiap respons (dilaporkan dua sumber independen; konfirmasi di ekspor nyata sebelum adapter ditulis).
- Tidak ada hitungan token dan tidak ada biaya di ekspor mana pun, menurut semua sumber yang dicek. OpenAI sendiri hanya menyebut "chat history and other relevant account data".
- Tidak tersedia self-service untuk workspace Business, Enterprise, dan Healthcare.
- Yang tidak ikut: memori, chat yang sudah dihapus, file yang diunggah (hanya direferensikan).

## Claude

Sumber: Anthropic Help Center, "Export your Claude data" (support.claude.com, diperbarui 2 Des 2026).

- Cara: Settings, Privacy, Export data, di web atau Claude Desktop. Bukan dari aplikasi iOS/Android. Tiba dalam hitungan menit, link kedaluwarsa 24 jam dan bisa jadi hanya berlaku sekali.
- Isi ZIP (JSON): data percakapan dan data pengguna akun, plus rekaman suara yang dibagikan ke Anthropic. File yang diunggah tidak ikut. Halaman resmi TIDAK merinci daftar file dan TIDAK menyebut hitungan token atau biaya.
- Satu panduan pihak ketiga (takeoutday.org) mengklaim ada `usage.json` berisi model, hitungan token, dan timestamp request. Dokumentasi importer Hansard, yang benar-benar mem-parse ekspor Claude, tidak menyebut token sama sekali: ekspornya berupa manifest JSON plus ZIP terpisah (`conversations-000.zip`, `memories-000.zip`, `projects-000.zip`, `light_metadata-000.zip`, `frames-000.zip`), dan model yang tercatat adalah model yang dipilih per percakapan, bukan model di balik tiap balasan.
- Status token Claude: belum terverifikasi. Wajib cek di ekspor nyata sebelum adapter ditulis. Kalau `usage.json` tidak ada, token jatuh ke estimated seperti ChatGPT.
- Biaya: tidak ada di ekspor personal. Laporan spend CSV (per pengguna per model, request, token, spend, sampai 90 hari) dan Analytics API hanya untuk Team/Enterprise.
- Yang tidak ikut: Projects dan memori tidak ada di ekspor standar (menurut panduan pihak ketiga; halaman resmi menyebut artifact hanya sebagai daftar link, tanpa isi teks).

## Gemini

Sumber: Google Gemini Help, "Download your Gemini Apps data" (support.google.com/gemini/answer/16920332), dan dokumentasi importer Hansard.

- Cara: Google Takeout (takeout.google.com), bukan menu di aplikasi. Pilih Deselect all, lalu My Activity, All activity data included, hanya Gemini Apps. Item "Gemini" yang terpisah hanya mengekspor Gems, bukan chat. Tiba 4-48 jam.
- Isi: `MyActivity.html` (atau JSON) berisi prompt dan respons, media yang dibuat, dan unggahan. Format JSON lebih dangkal dari HTML untuk Gemini: turn percakapan jadi stub aktivitas satu baris, sementara HTML menyimpan prosa lengkap. Pilih HTML untuk teks lengkap, JSON untuk presisi timestamp dan referensi media.
- Hansard, yang mem-parse ekspor ini: "Takeout includes no models, tool calls, or token usage. Any token counts estimated from text are marked as estimates." Percakapan yang tidak menyebut model tampil sebagai "Unknown Gemini model".
- Percakapan harus direkonstruksi dari entri aktivitas (dikelompokkan per link chat), karena Takeout tidak mengelompokkan per percakapan. Tidak ada waktu respons terpisah, hanya waktu aktivitas.
- Tidak ada biaya. Model DNA tidak bisa ditampilkan untuk Gemini dari ekspor ini.

## Yang masih harus dicek di ekspor nyata

1. Claude: apakah `usage.json` benar ada dan berisi token per request.
2. ChatGPT: konfirmasi field model per pesan di `conversations.json` (dilaporkan, belum dilihat langsung).
3. Gemini: konfirmasi struktur `MyActivity.json` vs `.html` untuk satu akun nyata, dan apakah ada field model tersembunyi di varian JSON.
4. OpenRouter, OpenCode, Codex, Claude Code, Cursor, Ollama, LM Studio, generic CSV/JSON/SQLite: masih belum terverifikasi, lihat DATA-SCHEMA.md §7.

## Sumber

- OpenAI Help Center, "Exporting your ChatGPT history and data", https://help-lb.openai.com/en/articles/7260999-exporting-your-chatgpt-history-and-data
- OpenAI Help Center, "Exporting data from a ChatGPT Edu workspace", https://help.openai.com/en/articles/20001279-exporting-data-from-a-chatgpt-edu-workspace
- Anthropic Help Center, "Export your Claude data", https://support.claude.com/en/articles/9450526-export-your-claude-data
- Google Gemini Help, "Download your Gemini Apps data", https://support.google.com/gemini/answer/16920332?hl=en
- Hansard, "Import ChatGPT, Claude.ai, and Gemini conversation exports", https://www.hansard.dev/imports/web-exports/#muse-personal-agent
- Carry, "ChatGPT data export: what you get and why it fails", https://carry.md/blog/chatgpt-data-export-explained/
- TakeoutDay, "How to Export All Your Claude Data", https://takeoutday.org/guides/how-to-export-claude-data
- Worklytics, "Claude Analytics API and Data Export: Enterprise Guide", https://www.worklytics.co/blog/how-to-export-analyze-claude-enterprise-usage-data-csv-analytics-api
