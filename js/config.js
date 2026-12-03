/* =====================================================================
   config.js — o endereço do banco de dados (Supabase)
   ---------------------------------------------------------------------
   Copie os dois valores do painel do Supabase:
     Project Settings (engrenagem) → API Keys / Data API

   • SUPABASE_URL: a "Project URL", algo como
       https://abcdefghijkl.supabase.co
   • SUPABASE_CHAVE: a chave "publishable" (começa com sb_publishable_)
       ou, nos projetos antigos, a chave "anon public".

   Pode ficar público? SIM. Essas duas informações foram feitas para ir
   no site. Quem protege os dados é o login + as regras de segurança
   (RLS) do arquivo supabase/01-tabelas.sql.

   NUNCA coloque aqui: a chave "secret" / "service_role" nem a senha do
   banco. Essas dão acesso total e não podem aparecer no site.

   Se os dois valores ficarem vazios (""), o sistema funciona no MODO
   LOCAL: salva só neste navegador, sem login.
   ===================================================================== */

const SUPABASE_URL = "https://ibudegqnhgxyggpbufoc.supabase.co";
const SUPABASE_CHAVE = "sb_publishable_wlwXEfnHBsowX94GqEaZfQ_JOQXTuld";
