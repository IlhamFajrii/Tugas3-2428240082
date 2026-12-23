# Tugas 3 – API Polis Asuransi (backend untuk `[NIM]-frontend`)

Express + JWT + MongoDB (driver resmi `mongodb`). Butuh MongoDB Server jalan di `127.0.0.1:27017`.
Buka MongoDB Compass, connect ke `mongodb://127.0.0.1:27017`, database `tugas3` (koleksi `users`, `pelanggan`, `asuransiPolis`, dan `jenisAsuransi`). Field `customer` di `asuransiPolis` berisi ObjectId pelanggan, lalu digabung dengan `$lookup` saat dibaca.

```bash
npm install
cp .env.example .env   # isi JWT_SECRET
npm run dev            # http://localhost:3000
npm test
```

Halaman `/` menampilkan daftar semua endpoint (`routes/docsRoutes.js`).

Akun admin awal: `admin@mail.com` / `admin123` (ubah lewat `.env`).

| Method | Endpoint | Akses | Body |
|---|---|---|---|
| POST | `/api/auth/register` | publik | `{ nama, email, password }` |
| POST | `/api/auth/login` | publik | `{ email, password }` → `{ token, user }` |
| GET | `/api/auth/me` | login | – |
| GET | `/api/jenis` | publik | daftar jenis asuransi |
| POST | `/api/jenis` | login | `{ nama }` (3-30 huruf); 409 bila sudah ada |
| GET | `/api/pelanggan` | publik | tiap pelanggan berisi `jumlahPolis` |
| POST | `/api/pelanggan` | login | `{ nama, email, nomorTelepon, alamat }` |
| PUT | `/api/pelanggan/:id` | login | sama dengan POST |
| DELETE | `/api/pelanggan/:id` | **admin** | 409 bila masih dipakai polis |
| GET | `/api/polis?q=&jenis=&page=&limit=&sort=` | publik | lihat *Query daftar polis* |
| GET | `/api/polis/:id` | publik | – |
| POST | `/api/polis` | login | `{ nomorPolis, customer: "<id pelanggan>", jenis, premiBulanan, tanggalMulai }` |
| PUT | `/api/polis/:id` | login | sama dengan POST |
| DELETE | `/api/polis/:id` | **admin** | – |

`jenis`: salah satu `nama` dari `/api/jenis` (bawaan `kesehatan`, `jiwa`, `kendaraan`, `properti`, `perjalanan`). Respons polis berisi `customer: { id, nama, email, nomorTelepon, alamat }`. `premiBulanan` bilangan bulat rupiah > 0, `tanggalMulai` format `YYYY-MM-DD`.

### Query daftar polis

| Param | Keterangan |
|---|---|
| `q` | cari di nomor polis, nama pelanggan, atau jenis |
| `jenis` | filter persis: `kesehatan`, `jiwa`, … |
| `page`, `limit` | pagination; `limit` bawaan 10, maks 50 |
| `sort` | `nomorPolis`, `jenis`, `premiBulanan`, `tanggalMulai`, `createdAt`; awali `-` untuk turun (bawaan `-createdAt`) |

Respons: `{ data, page, limit, total, totalPages }`. `sort` lain → 400.

## Struktur

```
app.js         middleware global + pemasangan route
routes/        docsRoutes, authRoutes, jenisRoutes, pelangganRoutes, polisRoutes
controllers/   logika tiap endpoint
middlewares/   auth (JWT, adminOnly), security, logger, errorHandler
utils/         helper validasi
db.js          koneksi MongoDB, index, seed
```

## Postman

`Tugas3.postman_collection.json` mengarah ke production (`https://tugas3-api.vercel.app/api`). Untuk lokal, ganti variable `baseUrl`. Jalankan lewat Collection Runner dari atas ke bawah.

Token dikirim lewat header `Authorization: Bearer <token>`.
Error validasi: `400 { message, errors: { "customer": "..." } }`; 401 tanpa token/salah token; 403 bukan admin; 409 duplikat.
