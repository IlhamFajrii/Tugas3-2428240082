# Tugas 3 – API Polis Asuransi (backend untuk `[NIM]-frontend`)

Express + JWT + MongoDB (driver resmi `mongodb`). Butuh MongoDB Server jalan di `127.0.0.1:27017`.
Buka MongoDB Compass, connect ke `mongodb://127.0.0.1:27017`, database `tugas3` (koleksi `users`, `pelanggan`, dan `asuransiPolis`). Field `customer` di `asuransiPolis` berisi ObjectId pelanggan, lalu digabung dengan `$lookup` saat dibaca.

```bash
npm install
cp .env.example .env   # isi JWT_SECRET
npm run dev            # http://localhost:3000
npm test
```

Akun admin awal: `admin@mail.com` / `admin123` (ubah lewat `.env`).

| Method | Endpoint | Akses | Body |
|---|---|---|---|
| POST | `/api/auth/register` | publik | `{ nama, email, password }` |
| POST | `/api/auth/login` | publik | `{ email, password }` → `{ token, user }` |
| GET | `/api/auth/me` | login | – |
| GET | `/api/pelanggan` | publik | – |
| POST | `/api/pelanggan` | login | `{ nama, email, nomorTelepon, alamat }` |
| GET | `/api/polis?q=` | publik | cari nomor polis, nama pelanggan, atau jenis |
| GET | `/api/polis/:id` | publik | – |
| POST | `/api/polis` | login | `{ nomorPolis, customer: "<id pelanggan>", jenis, premiBulanan, tanggalMulai }` |
| PUT | `/api/polis/:id` | login | sama dengan POST |
| DELETE | `/api/polis/:id` | **admin** | – |

`jenis`: `kesehatan`, `jiwa`, `kendaraan`, `properti`, `perjalanan`. Respons polis berisi `customer: { id, nama, email, nomorTelepon, alamat }`. `premiBulanan` bilangan bulat rupiah > 0, `tanggalMulai` format `YYYY-MM-DD`.

Token dikirim lewat header `Authorization: Bearer <token>`.
Error validasi: `400 { message, errors: { "customer": "..." } }`; 401 tanpa token/salah token; 403 bukan admin; 409 duplikat.
