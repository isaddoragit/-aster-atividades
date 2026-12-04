/* =====================================================================
   armazenamento-supabase.js — os dados no banco (Supabase)
   ---------------------------------------------------------------------
   Mesmas funções do modo local (veja armazenamento.js), mas agora cada
   uma conversa com o banco pela internet. Por isso a equipe toda vê os
   mesmos registros, em qualquer celular ou computador.

   Como funciona uma conversa com o banco (exemplo):
     const { data, error } = await banco.from("registros").select("*");
   lê-se: "do banco, na tabela registros, selecione tudo". Volta `data`
   (os dados) ou `error` (o que deu errado).

   Os nomes das colunas no banco usam_sublinhado (aguardando_de) e no
   JavaScript usamJuntoComMaiúscula (aguardandoDe). As funções
   paraBanco() e doBanco() fazem essa tradução.
   ===================================================================== */

// Tradução: nome no JavaScript → nome da coluna no banco.
const COLUNAS = {
  id: "id", demanda: "demanda", data: "data", projeto: "projeto", setor: "setor", tipo: "tipo",
  atividade: "atividade", resultado: "resultado", status: "status", aguardandoDe: "aguardando_de",
  proximo: "proximo", prazo: "prazo", impedimento: "impedimento", apoio: "apoio",
  apoioMotivo: "apoio_motivo", apoioResolvido: "apoio_resolvido", orientacao: "orientacao",
  tempo: "tempo", jira: "jira", lucid: "lucid",
};

// Registro do JavaScript → linha do banco (só os campos conhecidos).
function paraBanco(r){
  const linha = {};
  for (const [js, col] of Object.entries(COLUNAS)) {
    if (r[js] === undefined) continue;
    // Datas vazias viram "sem data" (null), que é o que o banco entende.
    linha[col] = (js === "prazo" && !r[js]) ? null : r[js];
  }
  return linha;
}

// Linha do banco → registro do JavaScript.
function doBanco(l){
  const r = {};
  for (const [js, col] of Object.entries(COLUNAS)) r[js] = l[col];
  r.prazo = l.prazo || "";
  r.tempo = l.tempo || 0;
  r.criadoEm = Date.parse(l.criado_em) || 0;   // para ordenar
  r.autorEmail = l.autor_email || "";
  r.autorId = l.autor_id || "";
  return r;
}

// Gera um id no formato que o banco usa (uuid).
const novoUuid = () => (crypto.randomUUID ? crypto.randomUUID()
  : "10000000-1000-4000-8000-100000000000".replace(/[018]/g, c => (c ^ crypto.getRandomValues(new Uint8Array(1))[0] & 15 >> c / 4).toString(16)));

// Mensagem de erro em português simples.
function erroBanco(error){
  const m = (error && error.message) || "";
  if (/Invalid login credentials/i.test(m)) return "E-mail ou senha incorretos.";
  if (/Email not confirmed/i.test(m)) return "Esse e-mail ainda não foi confirmado.";
  if (/Failed to fetch|NetworkError|Load failed/i.test(m)) return "Sem conexão com o banco. Verifique a internet.";
  if (/duplicate key/i.test(m)) return "Já existe uma empresa com esse nome.";
  if (/Só quem registrou/i.test(m)) return "Só quem registrou pode alterar este registro.";
  if (/PGRST116|no\) rows|0 rows/i.test(m)) return "Você não tem permissão para alterar este registro.";
  if (/row-level security|violates row/i.test(m)) return "Você não tem permissão para isso.";
  if (/JWT|session/i.test(m)) return "Sua sessão expirou. Entre de novo.";
  return "Não foi possível salvar no banco: " + m;
}
// Se a resposta veio com erro, avisa e interrompe.
function conferir({ data, error }){
  if (error) { const e = new Error(erroBanco(error)); e.original = error; throw e; }
  return data;
}

const ArmazenamentoSupabase = {
  remoto: true,
  usuario: null,                    // { id, email, papel } de quem está logada
  // recs: registros · empresas: lista · pessoas: perfis da equipe
  // semanas: { idDaPessoa: { "2026-11-30": { prioridades } } } · weeks: as minhas
  dados: { recs: [], weeks: {}, semanas: {}, empresas: [], pessoas: [] },
  banco: null,

  // Cria a conexão (uma vez só).
  conectar(){
    if (!window.supabase) throw new Error("Não foi possível carregar a conexão com o banco. Verifique a internet e recarregue a página.");
    if (!this.banco) this.banco = window.supabase.createClient(SUPABASE_URL, SUPABASE_CHAVE);
    return this.banco;
  },

  // ---------- login ----------
  // O Supabase lembra quem entrou (fica salvo no navegador), então
  // ninguém precisa digitar a senha toda vez.
  async sessaoAtual(){
    const { data } = await this.conectar().auth.getSession();
    const u = data && data.session && data.session.user;
    this.usuario = u ? { id: u.id, email: u.email } : null;
    return !!u;
  },
  async entrar(email, senha){
    const { data, error } = await this.conectar().auth.signInWithPassword({ email, password: senha });
    if (error) throw new Error(erroBanco(error));
    this.usuario = { id: data.user.id, email: data.user.email };
  },
  async sair(){
    await this.conectar().auth.signOut();
    this.usuario = null;
    this.dados = { recs: [], weeks: {}, semanas: {}, empresas: [], pessoas: [] };
  },

  // ---------- dados ----------
  async carregar(){
    const b = this.conectar();
    // As três leituras ao mesmo tempo, para ficar mais rápido.
    const [regs, emps, sems, pers] = await Promise.all([
      b.from("registros").select("*").order("data", { ascending: false }),
      b.from("empresas").select("nome").eq("ativa", true).order("nome"),
      b.from("semanas").select("autor_id, semana, prioridades"),
      b.from("perfis").select("id, email, nome, papel"),
    ]);
    // Prioridades separadas por pessoa.
    const semanas = {};
    conferir(sems).forEach(s => { (semanas[s.autor_id] = semanas[s.autor_id] || {})[s.semana] = { prioridades: s.prioridades }; });
    // Perfis: se o 02-papeis.sql ainda não foi rodado, segue sem papéis.
    const pessoas = pers.error ? [] : pers.data;
    const meu = pessoas.find(p => p.id === this.usuario.id);
    this.usuario.papel = meu ? meu.papel : "colaboradora";
    this.dados = {
      recs: conferir(regs).map(doBanco),
      empresas: conferir(emps).map(e => e.nome).sort((a, c) => a.localeCompare(c, "pt")),
      semanas, weeks: semanas[this.usuario.id] || {}, pessoas,
    };
    return this.dados;
  },

  async adicionar(registro){
    const id = novoUuid();
    // Registro novo que não continua nenhuma demanda abre a própria.
    const linha = paraBanco({ ...registro, id, demanda: registro.demanda || id });
    const nova = conferir(await this.conectar().from("registros").insert(linha).select().single());
    this.dados.recs.push(doBanco(nova));
  },

  async atualizar(id, mudancas){
    const nova = conferir(await this.conectar().from("registros").update(paraBanco(mudancas)).eq("id", id).select().single());
    this.dados.recs = this.dados.recs.map(r => r.id === id ? doBanco(nova) : r);
  },

  async remover(id){
    conferir(await this.conectar().from("registros").delete().eq("id", id));
    this.dados.recs = this.dados.recs.filter(r => r.id !== id);
  },

  async salvarSemana(segundaFeira, dados){
    // "upsert" = cria se não existe, atualiza se já existe.
    conferir(await this.conectar().from("semanas")
      .upsert({ semana: segundaFeira, prioridades: dados.prioridades || "" }, { onConflict: "autor_id,semana" }));
    this.dados.weeks[segundaFeira] = dados;
    this.dados.semanas[this.usuario.id] = this.dados.weeks;
  },

  // Recebe a lista nova inteira e descobre o que mudou:
  // quem entrou é incluída (ou reativada); quem saiu fica inativa.
  async salvarEmpresas(lista){
    const b = this.conectar();
    const novas = lista.filter(e => !this.dados.empresas.includes(e));
    const saiu = this.dados.empresas.filter(e => !lista.includes(e));
    if (novas.length) conferir(await b.from("empresas").upsert(novas.map(nome => ({ nome, ativa: true })), { onConflict: "nome" }));
    if (saiu.length) conferir(await b.from("empresas").update({ ativa: false }).in("nome", saiu));
    this.dados.empresas = [...lista].sort((a, c) => a.localeCompare(c, "pt"));
  },

  // No banco, renomear a empresa já renomeia os registros dela
  // (regra "on update cascade" no 01-tabelas.sql).
  async renomearEmpresa(antigo, novo){
    conferir(await this.conectar().from("empresas").update({ nome: novo }).eq("nome", antigo));
    this.dados.empresas = this.dados.empresas.map(e => e === antigo ? novo : e).sort((a, c) => a.localeCompare(c, "pt"));
    this.dados.recs = this.dados.recs.map(r => r.projeto === antigo ? { ...r, projeto: novo } : r);
  },
};

/* Qual modo usar: se o config.js tem os dois valores, usa o banco.
   Senão, modo local. */
const Armazenamento = (SUPABASE_URL && SUPABASE_CHAVE)
  ? ArmazenamentoSupabase
  : ArmazenamentoLocal;
