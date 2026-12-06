# Lithangs — Wedding Venue Booking, Price Negotiation & Payment App (MVC Architecture)

Aplikasi website pemesanan *wedding venue* dengan fitur negosiasi harga dua arah, persetujuan (*approval*) harga final, autentikasi **JWT** (`customer` & `vendor`), profil rekening vendor, serta **Menu Pembayaran** yang terintegrasi langsung dengan **Mock Payment Gateway**.

## Integrasi Mock Payment Gateway

Ketika pengajuan booking telah berstatus **`APPROVED`**, pengguna dapat mengakses **Menu Pembayaran** dengan data terisi otomatis:
1. **No. Rekening Tujuan** — diambil otomatis dari **Profil Vendor** pemilik venue (`PUT /api/auth/profile`).
2. **Nominal Pembayaran** — diambil otomatis dari **Nominal Approved** (`final_price`).
3. **Deskripsi Pembayaran** — keterangan pembayaran yang dikirim bersama transaksi.
4. **Tombol Kirim** — memanggil `POST /api/bookings/{id}/pay` pada backend Lithangs yang meneruskan transaksi ke `POST http://localhost:8020/api/v1/payments` pada **Mock Payment Gateway**.

---

## Struktur Backend (MVC)

```text
backend/
├── main.py                      # Entrypoint alternatif (uvicorn main:app --reload)
├── requirements.txt
├── .env
└── app/
    ├── main.py                  # Inisialisasi FastAPI, CORS, migrasi skema, lifespan, & router
    ├── core/
    │   ├── config.py            # Konfigurasi DATABASE_URL, JWT, & PAYMENT_GATEWAY_URL
    │   ├── database.py          # Engine PostgreSQL, SessionLocal, & ensure_schema_columns
    │   ├── invoice_pdf.py       # Generator PDF Invoice & Kwitansi resmi (ReportLab)
    │   ├── payment_gateway.py   # HTTP Client ke Mock Payment Gateway (/api/v1/payments)
    │   ├── security.py          # Hashing bcrypt, JWT encode/decode, & dependency auth/role
    │   └── seeder.py            # Seed akun demo (beserta rekening vendor) & sample venue
    ├── models/                  # [M] Model SQLAlchemy (User, Venue, Booking, NegotiationMessage)
    ├── views/                   # [V] Skema Pydantic request & response JSON
    ├── controllers/             # [C] Logika bisnis auth, profil vendor, venue, negosiasi, & pembayaran
    └── routes/                  # Routing HTTP (/api/auth, /api/venues, /api/bookings)
```

---

## Menjalankan Layanan

1. **Mock Payment Gateway** (pastikan sudah berjalan):
   - Backend API: `http://localhost:8020`
   - Dashboard React: `http://localhost:5030`

2. **Backend Lithangs (`port 8000`)**:
   ```bash
   cd backend
   source venv/bin/activate
   uvicorn app.main:app --reload --port 8000
   ```
   Swagger UI: `http://127.0.0.1:8000/docs`

3. **Frontend Lithangs (`port 5173`)**:
   ```bash
   cd frontend
   npm install
   npm run dev
   ```
   Buka `http://localhost:5173`.

---

## Akun Demo (Password: `password123`)

| Role | Email | Rekening Vendor | Keterangan |
| :--- | :--- | :--- | :--- |
| Calon Pengantin (`customer`) | `customer@lithangs.id` | - | Mengajukan booking, negosiasi, & membayar pengajuan `APPROVED` |
| Pemilik Venue (`vendor`) | `vendor@lithangs.id` | `BCA • 1234567890` | Pemilik *Grand Ballroom Nusantara* & *Taman Glasshouse Kemang* |
| Pemilik Venue (`vendor`) | `bali@lithangs.id` | `BNI • 1122334455` | Pemilik *Villa Cliffside Uluwatu* |
