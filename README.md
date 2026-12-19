# SongketLens: Identifikasi Motif Songket Berbasis AI

Aplikasi web berbasis kecerdasan buatan (AI) untuk **Tekinfo Hackathon 2026** (Kategori *Non-Game Development*, HMJ Tekinfo Politeknik Negeri Padang). SongketLens mengidentifikasi motif songket Minangkabau dari foto, menjelaskan apa yang benar-benar terlihat di foto secara jujur, menjawab pertanyaan seputar asal daerah dan filosofi budaya secara terverifikasi, serta mencatat riwayat pemindaian sebagai arsip digital pelestarian budaya.

## Fitur Utama
- **Identifikasi & Verifikasi Visual Dua Tahap (`POST /scan`):** Menggabungkan **OpenCLIP (`ViT-B-32`)** untuk pencarian kandidat motif dan **Gemini Vision** untuk memverifikasi apakah foto benar-benar songket, menulis deskripsi visual alami (termasuk saat bukan songket seperti foto orang atau benda), serta menyusun skor kepercayaan gabungan.
- **Tanya Jawab Budaya Berbasis RAG (`POST /motifs/{motif_id}/ask`):** Menjawab pertanyaan seputar makna, filosofi, ciri visual, dan penggunaan adat secara terarah (*grounded*) berdasarkan `backend/data/motifs.json`, lengkap dengan *offline fallback* jika jaringan terputus.
- **Katalog Motif Digital (`GET /motifs`):** Menyajikan **11 motif songket Minangkabau** (`pucuk-rebung`, `itik-pulang-patang`, `saik-kalamai`, `kaluak-paku`, `tampuk-manggis`, `batang-pinang`, `bungo-lado`, `bungo-padi`, `daun-bodi`, `daun-lado`, `ramo-ramo`).
- **Riwayat Scan & Koreksi Pengguna (`GET /history`, `POST /scan/{scan_id}/feedback`):** Menyimpan hasil pemindaian ke SQLite dan menerima koreksi label dari pengguna (*human-in-the-loop*).

## Teknologi dan Tools
- **Frontend:** Next.js, React, Tailwind CSS
- **Backend:** Python 3.11+, FastAPI, Uvicorn, Pydantic, `python-dotenv`
- **Computer Vision / AI Tahap 1:** OpenCLIP (`ViT-B-32`, pretrained `laion2b_s34b_b79k`), PyTorch, NumPy, Pillow, OpenCV
- **Multimodal Verification & RAG Tahap 2:** Google Gemini API (`google-genai`, model `gemini-3.5-flash-lite`) + *local fallback* offline
- **Database:** SQLite (`backend/songketlens.db`, dibuat otomatis dan diabaikan oleh Git)
- **Pengolahan Data & Evaluasi:** `cluster_images.py`, `enhance_images.py`, `augment_minority.py`, `evaluate.py`

## Struktur Repositori
```text
SongketLens/
├── README.md
├── frontend/                  # Aplikasi web Next.js + Tailwind CSS
│   └── public/motifs/         # Thumbnail katalog motif
└── backend/                   # API FastAPI + pipeline AI
    ├── main.py                # Endpoint API & middleware CORS
    ├── classifier.py          # Tahap 1: OpenCLIP / mode MOCK
    ├── rag.py                 # Tahap 2: Gemini Vision verifier + RAG Q&A
    ├── db.py                  # Penyimpanan SQLite (riwayat & feedback)
    ├── evaluate.py            # Evaluasi held_out_test & not_songket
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
SongketLens menggunakan pipeline AI dua tahap agar identifikasi motif lebih transparan, jujur saat gagal, dan minim halusinasi budaya:

1. **Tahap 1 — Pencarian Visual (OpenCLIP `ViT-B-32`):**
   - Gambar yang diunggah dinormalisasi (koreksi orientasi EXIF, konversi RGB, *resize* maks. `1024 px`, `autocontrast`).
   - Model mengekstrak *embedding* visual dan menghitung *cosine similarity* terhadap rata-rata *embedding* foto referensi di `backend/data/reference/<motif-id>/`.
   - Menghasilkan `top3` kandidat, probabilitas *softmax* (`clip_confidence`), serta `raw_similarity` untuk saringan awal non-songket (`MIN_SIMILARITY`).
   - Kelas minoritas dapat diperluas dengan augmentasi geometris dan pencahayaan (`augment_minority.py`).
2. **Tahap 2 — Verifikasi Multimodal, Score Fusion & RAG (`rag.py`):**
   - **Verifikasi Visual Independen:** Foto dan `top3` kandidat CLIP dikirim ke **Gemini Vision** untuk menilai `is_songket`, menulis deskripsi bebas (`visual_explanation`) tentang apa yang benar-benar terlihat di foto (misalnya *"Foto ini terlihat seperti potret seseorang di dalam ruangan, bukan kain songket."*), memilih kandidat terbaik, dan memberi `vision_confidence`.
   - **Penggabungan Skor (*Score Fusion*):**
     - Jika `is_songket = true`, skor akhir adalah `0.4 × clip_confidence + 0.6 × vision_confidence`.
     - Jika `is_songket = false`, status diubah menjadi `not_songket`, `motif` dikembalikan `null`, dan skor akhir diturunkan secara signifikan.
   - **Tanya Jawab Budaya (RAG):** Pertanyaan lanjutan dijawab oleh Gemini **hanya** berdasarkan data terverifikasi di `motifs.json`.
   - **Offline Fallback:** Jika `GEMINI_API_KEY` kosong atau jaringan gagal, sistem otomatis kembali ke skor CLIP murni dan pencocokan kata kunci lokal tanpa menyebabkan aplikasi berhenti.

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

Install semua dependensi (termasuk `google-genai`, `torch`, dan `open-clip-torch`):
```bash
pip install -r requirements.txt
```

Salin `.env.example` menjadi `.env` di folder `backend/`:
```env
USE_CLIP=1
MIN_SIMILARITY=0.24
LOW_CONFIDENCE=0.35
CORS_ORIGINS=*
GEMINI_API_KEY=your_gemini_api_key_here
GEMINI_MODEL=gemini-3.5-flash-lite
```
- `USE_CLIP`: `1` untuk OpenCLIP asli, `0` untuk mode *mock*.
- `MIN_SIMILARITY`: Ambang *raw cosine similarity* minimum untuk saringan awal songket.
- `LOW_CONFIDENCE`: Ambang skor akhir minimum sebelum status menjadi `low_confidence`.
- `GEMINI_API_KEY`: Opsional—buat gratis di [Google AI Studio](https://aistudio.google.com/apikey). Kosongkan untuk mode offline fallback.

*(Pastikan `load_dotenv()` di `backend/main.py` dipanggil **sebelum** `import classifier` dan `import rag`.)*

### 3. Setup Frontend (Next.js)
```bash
cd ../frontend
npm install
```

Buat `frontend/.env.local`:
```env
NEXT_PUBLIC_API_URL=/api
```
Tambahkan *rewrite* `/api/:path*` → `http://127.0.0.1:8000/:path*` di `frontend/next.config.ts` (atau `.mjs`) agar akses dari HP melalui satu tunnel `cloudflared` berjalan tanpa kendala CORS maupun *mixed content*.

## Menjalankan Produk

**Terminal 1 — Backend:**
```bash
cd backend
# Pastikan .venv aktif
uvicorn main:app --reload
```
Dokumentasi interaktif API tersedia di `http://localhost:8000/docs`.

**Terminal 2 — Frontend:**
```bash
cd frontend
# Pengembangan:
npm run dev

# Demo / tunnel cloudflared (disarankan):
npm run build
npm run start
```
Akses di `http://localhost:3000`. Jika menggunakan `cloudflared` untuk uji kamera di HP, jalankan:
```bash
cloudflared tunnel --url [http://127.0.0.1:3000](http://127.0.0.1:3000)
```

## Ringkasan Endpoint API
| Method & Path | Fungsi |
| :--- | :--- |
| `GET /health` | Cek status server, jumlah motif, mode AI, dan ambang batas |
| `GET /motifs` | Ambil daftar 11 motif dari `motifs.json` |
| `GET /motifs/{motif_id}` | Ambil detail lengkap satu motif |
| `POST /scan` | Unggah gambar (`multipart/form-data`, field `file`) untuk identifikasi + verifikasi visual |
| `POST /motifs/{motif_id}/ask` | Tanya jawab budaya berbasis RAG (`{"question": "..."}`) |
| `GET /history` | Ambil riwayat pemindaian terbaru dari SQLite |
| `POST /scan/{scan_id}/feedback` | Simpan koreksi motif dari pengguna |

Contoh field respons `POST /scan`: `scan_id`, `status` (`matched` / `low_confidence` / `not_songket`), `motif`, `confidence` (skor gabungan), `clip_confidence`, `raw_similarity`, `low_confidence`, `top3`, `visual_explanation`, `vision_mode`, `mode`.

## Evaluasi Model
Untuk mengukur akurasi Top-1/Top-3 pada `data/held_out_test/` dan tingkat penolakan `data/not_songket/`:
```powershell
cd backend
$env:USE_CLIP="1"
python evaluate.py
```

## Sumber dan Atribusi Pihak Ketiga
Daftar lengkap dataset gambar, model AI, dan referensi budaya dicatat di [`backend/data/sources.csv`](backend/data/sources.csv). Beberapa entri budaya dan lisensi masih ditandai perlu verifikasi akhir sebelum rilis penuh.

## Lisensi & Tim
Hak kekayaan intelektual karya tetap menjadi milik tim pengembang SongketLens (Tekinfo Hackathon 2026, Politeknik Negeri Padang).
