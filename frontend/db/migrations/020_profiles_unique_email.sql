-- 020_profiles_unique_email.sql
-- Impede criação de perfis duplicados pelo mesmo e-mail normalizado no login Clerk/legado.

CREATE UNIQUE INDEX IF NOT EXISTS idx_profiles_email_unique
  ON public.profiles (LOWER(TRIM(email)))
  WHERE email IS NOT NULL AND TRIM(email) <> '';
