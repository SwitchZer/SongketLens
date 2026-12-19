# SongketLens: Identifikasi Motif Songket Berbasis AI

Aplikasi web berbasis kecerdasan buatan (AI) untuk **Tekinfo Hackathon 2026** (Kategori *Non-Game Development*, HMJ Tekinfo Politeknik Negeri Padang). SongketLens membantu pengguna mengidentifikasi motif songket Minangkabau dari foto, mempelajari asal daerah, filosofi, dan penggunaan adatnya melalui tanya jawab AI yang terverifikasi, serta mencatat riwayat pemindaian sebagai arsip digital pelestarian budaya.

## Fitur Utama
- **Identifikasi Motif Berbasis AI (`POST /scan`):** Mendeteksi motif songket Minangkabau beserta skor kepercayaan (*confidence*), *top-3* kandidat, serta deteksi otomatis untuk foto buram/kurang jelas (`low_confidence`) maupun bukan songket (`not_songket`).
- **Tanya Jawab Budaya Berbasis RAG (`POST /motifs/{motif_id}/ask`):** Menjawab pertanyaan seputar makna, filosofi, ciri visual, dan penggunaan adat secara terarah (*grounded*) berdasarkan data referensi di `backend/data/motifs.json`, lengkap dengan *offline fallback* jika jaringan terputus.
- **Katalog Motif Digital (`GET /motifs`):** Menampilkan daftar **11 motif songket Minangkabau** (`pucuk-rebung`, `itik-pulang-patang`, `saik-kalamai`, `kaluak-paku`, `tampuk-manggis`, `batang-pinang`, `bungo-lado`, `bungo-padi`, `daun-bodi`, `daun-lado`, `ramo-ramo`).
- **Riwayat Scan & Koreksi Pengguna (`GET /history`, `POST /scan/{scan_id}/feedback`):** Menyimpan hasil pemindaian ke SQLite dan memungkinkan pengguna mengirim koreksi label (*human-in-the-loop*).

## Teknologi dan Tools
- **Frontend:** Next.js, React, Tailwind CSS
- **Backend:** Python 3.11+, FastAPI, Uvicorn, Pydantic, python-dotenv
- **Computer Vision / AI Tahap 1:** OpenCLIP (`ViT-B-32`, pretrained `laion2b_s34b_b79k`), PyTorch, NumPy, Pillow, OpenCV
- **Generative AI / RAG Tahap 2:** Google Gemini API (`google-genai`, model `gemini-3.5-flash-lite`) + pencocokan lokal (*offline fallback*)
- **Database:** SQLite (`backend/songketlens.db`, dibuat otomatis saat server dijalankan)
- **Evaluasi & Pengolahan Data:** Skrip Python (`cluster_images.py`, `enhance_images.py`, `augment_minority.py`, `evaluate.py`)

## Struktur Repositori
```text
SongketLens/
├── README.md
├── frontend/                  # Aplikasi web Next.js + Tailwind CSS
│   └── public/motifs/         # Gambar thumbnail katalog motif
└── backend/                   # API FastAPI + pipeline AI
    ├── main.py                # Endpoint utama & middleware CORS
    ├── classifier.py          # Klasifikasi motif (mode MOCK / OpenCLIP)
    ├── rag.py                 # Tanya jawab budaya (Gemini RAG / fallback lokal)
    ├── db.py                  # Penyimpanan SQLite (riwayat & feedback)
    ├── evaluate.py            # Pengujian akurasi held_out_test & not_songket
    ├── requirements.txt
    ├── .env.example
    └── data/
        ├── motifs.json        # Basis pengetahuan 11 motif Minangkabau
        ├── sources.csv        # Atribusi dataset, model, dan referensi budaya
        ├── reference/         # Foto referensi per motif (<motif-id>/)
        ├── held_out_test/     # Foto uji terpisah (tidak dipakai di reference)
        └── not_songket/       # Foto negatif untuk uji penolakan non-songket
```

## Implementasi Kecerdasan Buatan (AI)
SongketLens menggunakan alur AI dua tahap agar hasil identifikasi dan narasi budaya tetap akurat serta minim halusinasi:

1. **Tahap 1 — Pengenalan Visual (OpenCLIP `ViT-B-32`):**
   - Gambar yang diunggah diproses terlebih dahulu (koreksi orientasi EXIF, konversi RGB, *resize* maks. `1024 px`, dan normalisasi pencahayaan `autocontrast`).
   - Model mengekstrak *embedding* visual gambar dan menghitung *cosine similarity* terhadap rata-rata *embedding* foto referensi tiap motif di `backend/data/reference/<motif-id>/`.
   - Skor **raw cosine similarity** dibandingkan terhadap `MIN_SIMILARITY` untuk menolak gambar bukan songket (`not_songket`), sedangkan probabilitas *softmax* (`temperature=0.05`) dibandingkan terhadap `LOW_CONFIDENCE` untuk menandai prediksi yang kurang meyakinkan (`low_confidence`).
   - Untuk kelas minoritas (motif dengan jumlah foto asli terbatas), digunakan augmentasi geometris dan pencahayaan (`augment_minority.py`) guna meningkatkan ketahanan terhadap sudut foto dan pantulan benang emas.
2. **Tahap 2 — Literasi Budaya Berbasis RAG (`rag.py`):**
   - Pertanyaan pengguna dikirim ke **Google Gemini API** bersama konteks terverifikasi dari `motifs.json` dengan instruksi ketat agar tidak mengarang fakta di luar data referensi.
   - Jika `GEMINI_API_KEY` tidak diisi atau koneksi gagal, sistem otomatis beralih ke *local fallback* berbasis pencocokan kata kunci terhadap `motifs.json`.

## Instalasi dan Konfigurasi

### 1. Clone Repositori
```bash
git clone [https://github.com/SwitchZer/SongketLens.git](https://github.com/SwitchZer/SongketLens.git)
cd SongketLens
```

### 2. Setup Backend (FastAPI)
```bash
cd backend
python -m venv .venv
```

Aktifkan *virtual environment*:
- **Windows (PowerShell):** `.\.venv\Scripts\Activate.ps1`
- **Linux/macOS:** `source .venv/bin/activate`

Install dependensi:
```bash
pip install -r requirements.txt
```

Salin `.env.example` menjadi `.env` dan sesuaikan variabel lingkungannya:
```env
USE_CLIP=1
MIN_SIMILARITY=0.24
LOW_CONFIDENCE=0.35
CORS_ORIGINS=*
GEMINI_API_KEY=your_gemini_api_key_here
GEMINI_MODEL=gemini-3.5-flash-lite
```
- `USE_CLIP`: `1` untuk mengaktifkan model OpenCLIP asli, `0` untuk mode *mock*.
- `MIN_SIMILARITY`: Ambang *raw cosine similarity* minimum untuk menerima foto sebagai songket.
- `LOW_CONFIDENCE`: Ambang probabilitas *softmax* minimum sebelum status berubah menjadi `low_confidence`.
- `GEMINI_API_KEY`: Opsional—dapatkan gratis di [Google AI Studio](https://aistudio.google.com/apikey). Kosongkan jika ingin menjalankan *local fallback* offline.

### 3. Setup Frontend (Next.js)
```bash
cd ../frontend
npm install
```

Buat file `frontend/.env.local`:
```env
NEXT_PUBLIC_API_URL=/api
```
*(Pastikan `frontend/next.config.ts` / `.mjs` meneruskan `/api/:path*` ke `http://127.0.0.1:8000/:path*`, atau arahkan langsung ke `http://localhost:8000` untuk pengembangan lokal.)*

## Menjalankan Produk

**Terminal 1 — Backend:**
```bash
cd backend
# Pastikan .venv aktif
uvicorn main:app --reload
```
Dokumentasi API interaktif tersedia di `http://localhost:8000/docs`.

**Terminal 2 — Frontend:**
```bash
cd frontend
# Mode pengembangan:
npm run dev

# Atau mode produksi (disarankan saat demo / tunnel cloudflared):
npm run build
npm run start
```
Buka `http://localhost:3000` di browser.

## Ringkasan Endpoint API
| Method & Path | Fungsi |
| :--- | :--- |
| `GET /health` | Cek status server, jumlah motif, mode AI, dan ambang batas |
| `GET /motifs` | Ambil seluruh daftar motif dari `motifs.json` |
| `GET /motifs/{motif_id}` | Ambil detail lengkap satu motif |
| `POST /scan` | Unggah gambar (`multipart/form-data`, field `file`) untuk identifikasi AI |
| `POST /motifs/{motif_id}/ask` | Tanya jawab budaya berbasis RAG (`{"question": "..."}`) |
| `GET /history` | Ambil riwayat pemindaian terbaru dari SQLite |
| `POST /scan/{scan_id}/feedback` | Simpan koreksi motif dari pengguna |

## Evaluasi Model
Untuk mengukur akurasi Top-1/Top-3 pada `data/held_out_test/` dan tingkat penolakan pada `data/not_songket/`:
```powershell
cd backend
$env:USE_CLIP="1"
python evaluate.py
```

## Sumber dan Atribusi Pihak Ketiga
Daftar lengkap dataset gambar, model AI, dan referensi budaya dicatat di [`backend/data/sources.csv`](backend/data/sources.csv). Beberapa deskripsi budaya dan entri lisensi masih ditandai `draft_verify` / perlu verifikasi akhir sebelum rilis penuh.

## Lisensi & Tim
Hak kekayaan intelektual karya tetap menjadi milik tim pengembang SongketLens (Tekinfo Hackathon 2026, Politeknik Negeri Padang).
