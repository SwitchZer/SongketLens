# SongketLens: Identifikasi Motif Songket Berbasis AI

Aplikasi web berbasis kecerdasan buatan (AI) untuk **Tekinfo Hackathon 2026** (Kategori *Non-Game Development*, HMJ Tekinfo Politeknik Negeri Padang). SongketLens mengidentifikasi motif songket Minangkabau dari foto, menjelaskan apa yang terlihat, menjawab pertanyaan budaya dengan data yang terverifikasi, serta menyimpan riwayat pemindaian sebagai arsip digital pelestarian Budaya.

## Fitur Utama
- **Identifikasi & Verifikasi Visual Dua Tahap (`POST /scan`):** Menggabungkan **OpenCLIP (`ViT-B-32`)** untuk pencarian kandidat motif dan **Gemini Vision** untuk memverifikasi apakah foto benar-benar songket, menulis deskripsi visual (termasuk saat bukan songket seperti foto orang atau benda lainya), serta membuat prediksi skor untuk hasil yang ditampilkan.
- **Kompresi Gambar Sisi Klien (`shrinkImage`):** Memperkecil ukuran foto kamera ponsel (maks. `1280 px`, JPEG `0.85`) di browser sebelum diunggah agar lebih cepat dan ringan.
- **Tanya Jawab Budaya Berbasis RAG (`POST /motifs/{motif_id}/ask`):** Menjawab pertanyaan seputar makna, filosofi, ciri visual, dan penggunaan secara terarah (*grounded*) berdasarkan `backend/data/motifs.json`, lengkap dengan *offline fallback* jika jaringan terputus.
- **Katalog & Detail Motif (`/catalog`, `/motif/[id]`):** Menyajikan **11 motif songket Minangkabau** (`pucuk-rebung`, `itik-pulang-patang`, `saik-kalamai`, `kaluak-paku`, `tampuk-manggis`, `batang-pinang`, `bungo-lado`, `bungo-padi`, `daun-bodi`, `daun-lado`, `ramo-ramo`).
- **Riwayat Scan & Koreksi Pengguna (`GET /history`, `POST /scan/{scan_id}/feedback`):** Menyimpan hasil pemindaian ke SQLite dan menerima koreksi label (*human-in-the-loop*).

## Teknologi dan Tools
- **Frontend:** Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 3, Framer Motion, Lucide React
- **Backend:** Python 3.11+, FastAPI, Uvicorn, Pydantic, `python-dotenv`
- **Computer Vision / AI Tahap 1:** OpenCLIP (`ViT-B-32`, pretrained `laion2b_s34b_b79k`), PyTorch, NumPy, Pillow, OpenCV
- **Multimodal Verification & RAG Tahap 2:** Google Gemini API (`google-genai`, model `gemini-3.5-flash-lite`) + *local fallback* offline
- **Database:** SQLite (`backend/songketlens.db`, dibuat otomatis saat server dijalankan)
- **Pengolahan Data & Evaluasi:** `cluster_images.py`, `enhance_images.py`, `augment_minority.py`, `evaluate.py`

## Struktur Repositori
```text
SongketLens/
├── README.md
├── frontend/                  # Aplikasi web Next.js 16 + Tailwind CSS
│   ├── app/
│   │   ├── page.tsx           # Halaman utama (landing)
│   │   ├── scan/page.tsx      # Halaman pemindaian foto / kamera
│   │   ├── catalog/page.tsx   # Katalog digital 11 motif
│   │   └── motif/[id]/page.tsx# Detail motif & tanya jawab budaya
│   ├── components/            # ResultCard, MotifCard, ConfidenceBar, dll.
│   ├── lib/api.ts             # Wrapper API + shrinkImage + mapping gambar
│   ├── public/                # Aset gambar 11 motif & logo
│   ├── next.config.mjs        # Proxy rewrite /api/* -> FastAPI
│   ├── .env.example           # BACKEND_URL=[http://127.0.0.1:8000](http://127.0.0.1:8000)
│   └── package.json
└── backend/                   # API FastAPI + pipeline AI
    ├── main.py                # Endpoint API & middleware CORS
    ├── classifier.py          # Tahap 1: OpenCLIP / mode MOCK
    ├── rag.py                 # Tahap 2: Gemini Vision verifier + RAG Q&A
    ├── db.py                  # SQLite (riwayat & feedback)
    ├── evaluate.py            # Evaluasi held_out_test & not_songket
    ├── requirements.txt
    ├── .env.example
    └── data/
        ├── motifs.json        # Basis pengetahuan 11 motif Minangkabau
        ├── sources.csv        # Atribusi dataset, model, dan referensi budaya
        ├── reference/         # Foto referensi per motif (<motif-id>/)
        ├── held_out_test/     # Foto uji terpisah (tidak dipakai di reference)
        └── not_songket/       # Foto negatif untuk uji negative non-songket
```

## Implementasi Kecerdasan Buatan (AI)
SongketLens menggunakan pipeline AI dua tahap agar hasil identifikasi lebih akurat, jelas, dan minim halusinasi:

1. **Tahap 1 — Pencarian Visual (OpenCLIP `ViT-B-32`):**
   - Gambar dinormalisasi (koreksi orientasi EXIF, konversi RGB, *resize* maks. `1024 px`, `autocontrast`).
   - Model mengekstrak *embedding* visual dan menghitung *cosine similarity* terhadap rata-rata *embedding* foto referensi di `backend/data/reference/<motif-id>/`.
   - Menghasilkan kandidat `top3`, probabilitas *softmax* (`clip_confidence`), dan `raw_similarity` untuk saringan awal non-songket (`MIN_SIMILARITY`).
   - Kelas minoritas dapat diperluas dengan augmentasi geometris dan pencahayaan (`augment_minority.py`).
2. **Tahap 2 — Verifikasi Multimodal, Score Fusion & RAG (`rag.py`):**
   - **Verifikasi Visual Independen:** Foto dan `top3` kandidat CLIP dikirim ke **Gemini Vision** untuk menilai `is_songket`, menulis deskripsi bebas (`visual_explanation`) tentang apa yang benar-benar terlihat di foto, memilih kandidat terbaik, dan memberi `vision_confidence`.
   - **Penggabungan Skor (*Score Fusion*):**
     - Jika `is_songket = true`, skor akhir adalah `0.4 × clip_confidence + 0.6 × vision_confidence`.
     - Jika `is_songket = false`, status menjadi `not_songket`, `motif` dikembalikan `null`, dan skor akhir diturunkan secara signifikan.
   - **Tanya Jawab Budaya (RAG):** Pertanyaan lanjutan dijawab oleh Gemini **hanya** berdasarkan data terverifikasi di `motifs.json`.
   - **Offline Fallback:** Jika `GEMINI_API_KEY` kosong atau koneksi gagal, sistem otomatis kembali ke skor CLIP murni dan pencocokan kata kunci tanpa membuat aplikasi berhenti.

## Instalasi dan Konfigurasi

### 1. Clone Repositori
<pre><code>
git clone <a href="https://github.com/SwitchZer/SongketLens.git">https://github.com/SwitchZer/SongketLens.git</a>
cd SongketLens
</code></pre>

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
- `MIN_SIMILARITY`: treshold *raw cosine similarity* minimum untuk filter awal songket.
- `LOW_CONFIDENCE`: treshold skor akhir minimum sebelum status menjadi `low_confidence`.
- `GEMINI_API_KEY`: Opsional—dapatkan gratis di [Google AI Studio](https://aistudio.google.com/apikey). Kosongkan untuk mode *local fallback* offline.

### 3. Setup Frontend (Next.js)
```bash
cd ../frontend
npm install
```

Salin `frontend/.env.example` menjadi `frontend/.env.local`:
<pre><code>
BACKEND_URL=<a href="http://127.0.0.1:8000">http://127.0.0.1:8000</a>
</code></pre>
Browser mengakses API melalui `/api/*` yang diteruskan secara otomatis oleh `frontend/next.config.mjs` ke `BACKEND_URL`, sehingga tidak menimbulkan masalah CORS atau *mixed content* saat dibuka lewat HTTPS tunnel (`cloudflared`).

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

# Mode produksi (disarankan saat demo / tunnel cloudflared):
npm run build
npm run start
```
Akses aplikasi di `http://localhost:3000`. Untuk uji kamera dari HP melalui `cloudflared`:
<pre><code>
cloudflared tunnel --url <a href="http://127.0.0.1:3000">http://127.0.0.1:3000</a>
</code></pre>

## Ringkasan Endpoint API
| Method & Path | Fungsi |
| :--- | :--- |
| `GET /health` | Cek status server, jumlah motif, mode AI, dan ambang batas |
| `GET /motifs` | Ambil daftar 11 motif dari `motifs.json` |
| `GET /motifs/{motif_id}` | Ambil detail lengkap satu motif |
| `POST /scan` | Unggah gambar (`multipart/form-data`, field `file`) untuk identifikasi + verifikasi visual |
| `POST /motifs/{motif_id}/ask` | Tanya jawab songket berbasis RAG (`{"question": "..."}`) |
| `GET /history` | Ambil riwayat pemindaian terbaru dari SQLite |
| `POST /scan/{scan_id}/feedback` | Simpan koreksi motif dari pengguna |

## Evaluasi Model
Untuk mengukur akurasi Top-1/Top-3 pada `data/held_out_test/` dan tingkat penolakan `data/not_songket/`:
```powershell
cd backend
$env:USE_CLIP="1"
python evaluate.py
```

## Sumber dan Atribusi Pihak Ketiga
Daftar lengkap dataset gambar, model AI, dan referensi budaya dicatat di [`backend/data/sources.csv`](backend/data/sources.csv).

## Lisensi & Tim
Hak kekayaan intelektual karya tetap menjadi milik tim pengembang SongketLens (Tekinfo Hackathon 2026, Politeknik Negeri Padang).
