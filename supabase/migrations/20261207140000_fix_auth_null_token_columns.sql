-- ============================================================
-- Fix login "Database error querying schema" (500 unexpected_failure)
-- Akun admin dibuat via INSERT SQL langsung ke auth.users sehingga
-- kolom token berisi NULL. GoTrue melakukan scan kolom tsb sebagai
-- string saat signInWithPassword → scan error sebelum password dicek.
-- Referensi: https://supabase.com/docs/guides/troubleshooting/auth-error-500-database-error-querying-schema
-- ============================================================

update auth.users
set confirmation_token      = coalesce(confirmation_token, ''),
    recovery_token          = coalesce(recovery_token, ''),
    email_change            = coalesce(email_change, ''),
    email_change_token_new  = coalesce(email_change_token_new, ''),
    email_change_token_current = coalesce(email_change_token_current, ''),
    phone_change            = coalesce(phone_change, ''),
    phone_change_token      = coalesce(phone_change_token, ''),
    reauthentication_token  = coalesce(reauthentication_token, '')
where confirmation_token is null
   or recovery_token is null
   or email_change is null
   or email_change_token_new is null
   or email_change_token_current is null
   or phone_change is null
   or phone_change_token is null
   or reauthentication_token is null;
