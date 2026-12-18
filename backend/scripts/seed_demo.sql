-- Akun demo yang tampil di halaman login (frontend/src/data/auth.ts seedAccounts).
-- Kata sandi semua akun: jejak123 (hash bcrypt cost 10 asli, tanpa bypass di kode).
-- Prasyarat: JEJAK.sql dan seed_villages.sql sudah dijalankan.
-- Idempoten: INSERT ... ON CONFLICT DO NOTHING / WHERE NOT EXISTS; tidak pernah menimpa sandi.
-- Satu-satunya UPDATE adalah koreksi alamat lama (lihat di bawah), bukan perubahan data akun.
-- Bila email sudah ada dengan data lain, baris itu dibiarkan apa adanya (sandinya tidak ditimpa).
-- Jalankan: psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f backend/scripts/seed_demo.sql

BEGIN;

-- Koreksi alamat lama: sempat tersimpan sebagai budi.santoso@warga.id, sementara
-- daftar akun demo di frontend memakai domain @jejak.id. Tanpa ini login demo
-- Budi Santoso selalu 401 di deployment yang sudah pernah ter-seed.
UPDATE users SET email = 'budi.santoso@jejak.id'
WHERE email = 'budi.santoso@warga.id'
  AND NOT EXISTS (SELECT 1 FROM users WHERE email = 'budi.santoso@jejak.id');

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM villages WHERE nama = 'Desa Sukamaju') THEN
    RAISE EXCEPTION 'Desa Sukamaju belum ada: jalankan seed_villages.sql dulu';
  END IF;
END $$;

-- Wilayah kedua untuk akun inspektorat ("Punya 2 wilayah"). Wilayah pertama = wilayah Desa Sukamaju.
INSERT INTO regions (nama, jenis, provinsi)
SELECT 'Kabupaten Purbalingga', 'kabupaten', 'Jawa Tengah'
WHERE NOT EXISTS (SELECT 1 FROM regions WHERE nama = 'Kabupaten Purbalingga');

INSERT INTO users (nama, email, password_hash, status) VALUES
  ('Tester JEJAK Multi-Peran', 'tester@jejak.id',  '$2a$10$q8VuXPGVm.ThDdMVexuyguvPGKWVU3F..XrxEvN0eKV4EBC1ROdY6', 'aktif'),
  ('Hendra Wijaya',      'kades@jejak.id',        '$2a$10$q8VuXPGVm.ThDdMVexuyguvPGKWVU3F..XrxEvN0eKV4EBC1ROdY6', 'aktif'),
  ('Rina Kartika',       'penyedia@jejak.id',     '$2a$10$q8VuXPGVm.ThDdMVexuyguvPGKWVU3F..XrxEvN0eKV4EBC1ROdY6', 'aktif'),
  ('Asep Saepudin',      'bpd@jejak.id',          '$2a$10$q8VuXPGVm.ThDdMVexuyguvPGKWVU3F..XrxEvN0eKV4EBC1ROdY6', 'aktif'),
  ('Dewi Lestari',       'inspektorat@jejak.id',  '$2a$10$q8VuXPGVm.ThDdMVexuyguvPGKWVU3F..XrxEvN0eKV4EBC1ROdY6', 'aktif'),
  ('Siti Rahma',         'warga@jejak.id',        '$2a$10$q8VuXPGVm.ThDdMVexuyguvPGKWVU3F..XrxEvN0eKV4EBC1ROdY6', 'aktif'),
  ('Budi Santoso Warga', 'budi.santoso@jejak.id',   '$2a$10$q8VuXPGVm.ThDdMVexuyguvPGKWVU3F..XrxEvN0eKV4EBC1ROdY6', 'aktif'),
  -- Pihak kedua untuk jenis kontrak selain pengadaan (hibah, BUMDes, sewa); sandi demo yang sama.
  ('Ujang Sumarna',      'hibah@jejak.id',        '$2a$10$q8VuXPGVm.ThDdMVexuyguvPGKWVU3F..XrxEvN0eKV4EBC1ROdY6', 'aktif'),
  ('Yayan Hidayat',      'bumdes@jejak.id',       '$2a$10$q8VuXPGVm.ThDdMVexuyguvPGKWVU3F..XrxEvN0eKV4EBC1ROdY6', 'aktif'),
  ('Ani Suryani',        'penyewa@jejak.id',      '$2a$10$q8VuXPGVm.ThDdMVexuyguvPGKWVU3F..XrxEvN0eKV4EBC1ROdY6', 'aktif'),
  ('Dedi Kurniawan',     'umkm@jejak.id',         '$2a$10$q8VuXPGVm.ThDdMVexuyguvPGKWVU3F..XrxEvN0eKV4EBC1ROdY6', 'aktif')
ON CONFLICT (email) DO NOTHING;

-- Peran berbasis desa (kades, bpd, warga) di Desa Sukamaju.
INSERT INTO user_roles (user_id, role, village_id)
SELECT u.id, x.role::user_roles_role_enum, v.id
FROM (VALUES ('tester@jejak.id', 'kades'), ('tester@jejak.id', 'bpd'), ('tester@jejak.id', 'warga'),
             ('kades@jejak.id', 'kades'), ('bpd@jejak.id', 'bpd'),
             ('warga@jejak.id', 'warga'), ('budi.santoso@jejak.id', 'warga')) AS x(email, role)
JOIN users u ON u.email = x.email
JOIN LATERAL (SELECT id FROM villages WHERE nama = 'Desa Sukamaju' ORDER BY id LIMIT 1) v ON TRUE
WHERE NOT EXISTS (SELECT 1 FROM user_roles ur WHERE ur.user_id = u.id AND ur.role::text = x.role);

-- Penyedia: peran tanpa desa + profil usaha yang terhubung ke akunnya. Nama & NPWP tiap akun dibedakan
-- supaya pilihan pihak kedua di wizard tidak tampil kembar.
INSERT INTO user_roles (user_id, role)
SELECT u.id, 'penyedia' FROM users u
WHERE u.email IN ('penyedia@jejak.id', 'tester@jejak.id', 'hibah@jejak.id', 'bumdes@jejak.id', 'penyewa@jejak.id', 'umkm@jejak.id')
  AND NOT EXISTS (SELECT 1 FROM user_roles ur WHERE ur.user_id = u.id AND ur.role = 'penyedia');

INSERT INTO counterparties (user_id, nama, jenis, npwp, alamat)
SELECT u.id, x.nama, 'penyedia', x.npwp, x.alamat
FROM users u
JOIN (VALUES ('penyedia@jejak.id', 'CV Maju Bersama', '01.234.567.8-405.000', 'Jl. Raya Sukamaju No. 12, Banyumas'),
             ('tester@jejak.id',   'CV Uji Coba JEJAK', '09.876.543.2-405.000', 'Jl. Pengujian No. 1, Banyumas'))
  AS x(email, nama, npwp, alamat) ON x.email = u.email
WHERE NOT EXISTS (SELECT 1 FROM counterparties k WHERE k.user_id = u.id);

-- Pihak kedua per jenis kontrak: wizard menyaring Hibah → penerima_hibah, BUMDes → bumdes, Sewa → penyewa/umkm.
INSERT INTO counterparties (user_id, nama, jenis, npwp, alamat)
SELECT u.id, x.nama, x.jenis::counterparties_jenis_enum, x.npwp, x.alamat
FROM users u
JOIN (VALUES ('hibah@jejak.id',   'Kelompok Tani Sukamaju Makmur', 'penerima_hibah', NULL,                   'Kp. Babakan RT 02/RW 03, Sukamaju, Cibeber'),
             ('bumdes@jejak.id',  'BUMDes Sukamaju Sejahtera',     'bumdes',         '02.345.678.9-406.000', 'Jl. Raya Sukamaju No. 3, Cibeber'),
             ('penyewa@jejak.id', 'Warung Bu Ani',                 'penyewa',        NULL,                   'Kios Pasar Desa No. 4, Sukamaju, Cibeber'),
             ('umkm@jejak.id',    'UD Sumber Rejeki',              'umkm',           '03.456.789.0-406.000', 'Jl. Pasar Sukamaju No. 9, Cibeber'))
  AS x(email, nama, jenis, npwp, alamat) ON x.email = u.email
WHERE NOT EXISTS (SELECT 1 FROM counterparties k WHERE k.user_id = u.id);

-- DB lama: profil tester dulu ikut bernama CV Maju Bersama dengan NPWP yang sama.
UPDATE counterparties k
SET nama = 'CV Uji Coba JEJAK', npwp = '09.876.543.2-405.000', alamat = 'Jl. Pengujian No. 1, Banyumas'
FROM users u
WHERE k.user_id = u.id AND u.email = 'tester@jejak.id' AND k.nama = 'CV Maju Bersama';

-- Tester juga diberi akses inspektorat di dua wilayah dan admin daerah.
INSERT INTO user_roles (user_id, role, region_id)
SELECT u.id, x.role::user_roles_role_enum, r.id
FROM users u
CROSS JOIN (VALUES ('inspektorat', 'Kabupaten Banyumas'), ('inspektorat', 'Kabupaten Purbalingga'),
                   ('admin_daerah', 'Kabupaten Banyumas')) AS x(role, region_name)
JOIN regions r ON r.nama = x.region_name
WHERE u.email = 'tester@jejak.id'
  AND NOT EXISTS (
    SELECT 1 FROM user_roles ur
    WHERE ur.user_id = u.id AND ur.role::text = x.role AND ur.region_id = r.id
  );

-- Inspektorat: dua wilayah lewat user_roles.region_id (wilayah Desa Sukamaju + Kabupaten Purbalingga).
INSERT INTO user_roles (user_id, role, region_id)
SELECT u.id, 'inspektorat', r.id
FROM users u
JOIN regions r ON r.id IN (
  (SELECT region_id FROM villages WHERE nama = 'Desa Sukamaju' ORDER BY id LIMIT 1),
  (SELECT id FROM regions WHERE nama = 'Kabupaten Purbalingga' ORDER BY id LIMIT 1))
WHERE u.email = 'inspektorat@jejak.id'
  AND NOT EXISTS (SELECT 1 FROM user_roles ur WHERE ur.user_id = u.id AND ur.role = 'inspektorat' AND ur.region_id = r.id);

-- Profil warga (desa domisili + no HP).
INSERT INTO warga_profiles (user_id, village_id, no_hp)
SELECT u.id, (SELECT id FROM villages WHERE nama = 'Desa Sukamaju' ORDER BY id LIMIT 1), x.no_hp
FROM (VALUES ('warga@jejak.id', '081255500142'), ('budi.santoso@jejak.id', '081255500199')) AS x(email, no_hp)
JOIN users u ON u.email = x.email
ON CONFLICT (user_id) DO NOTHING;

COMMIT;
