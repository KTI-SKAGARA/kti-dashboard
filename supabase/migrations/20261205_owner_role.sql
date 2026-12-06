-- Peran owner: pengurus inti dengan akses penuh (kelola user, hapus data,
-- ubah struktur angkatan). Admin tetap untuk input & edit harian.
--
-- Constraint lama biasanya hanya mengizinkan ('admin','viewer'). Blok DO di
-- bawah mencari constraint CHECK apa pun di public.profiles yang menyebut
-- "role", lalu memasang ulang dengan tiga peran. Aman dijalankan berulang.

DO $$
DECLARE
  c record;
BEGIN
  FOR c IN
    SELECT conname
    FROM pg_constraint
    WHERE conrelid = 'public.profiles'::regclass
      AND contype = 'c'
      AND pg_get_constraintdef(oid) ILIKE '%role%'
  LOOP
    EXECUTE format('ALTER TABLE public.profiles DROP CONSTRAINT %I', c.conname);
  END LOOP;
END $$;

ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_role_check
  CHECK (role IN ('owner', 'admin', 'viewer'));
