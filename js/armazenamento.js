/* =====================================================================
   armazenamento.js — onde os registros são guardados
   ---------------------------------------------------------------------
   POR ENQUANTO (etapas 1 e 2): os dados ficam no "localStorage", uma
   gavetinha que cada navegador tem. Funciona sem internet e sem conta,
   mas tem dois limites importantes:
     • cada pessoa/navegador vê só os próprios registros;
     • se limpar os dados do navegador, os registros somem.

   NA ETAPA 3 (Supabase): vamos reescrever SÓ ESTE ARQUIVO para salvar
   num banco de dados na internet. O resto do sistema não muda, porque
   ele só conversa com o objeto `Armazenamento` abaixo através destas
   funções:

     carregar()               → lê tudo o que está salvo
     adicionar(registro)      → salva um registro novo
     atualizar(id, mudanças)  → altera um registro existente
     remover(id)              → apaga um registro
     salvarSemana(seg, dados) → guarda as prioridades de uma semana
     salvarEmpresas(lista)    → guarda a lista de empresas
     renomearEmpresa(de, para)→ troca o nome da empresa na lista E nos
                                registros antigos dela

   Todas são "async" (assíncronas): devolvem uma promessa de que o
   trabalho vai terminar. Hoje terminam na hora; com o Supabase vão
   esperar a resposta da internet. Por isso o resto do código já usa
   `await` antes delas.
   ===================================================================== */

// Nome da "gaveta" no localStorage. Se mudar, começa tudo do zero.
const CHAVE_LOCAL = "diario-consultoria-v1";

// Cria um identificador único para cada registro (ex.: "lq3k9z1a8f2c").
const novoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

const Armazenamento = {
  // Guardamos os dados aqui enquanto o site está aberto.
  dados: { recs: [], weeks: {}, empresas: [] },

  // Lê do navegador. Se não houver nada salvo, começa com os exemplos.
  async carregar() {
    let salvo = null;
    try { salvo = JSON.parse(localStorage.getItem(CHAVE_LOCAL)); } catch { salvo = null; }
    if (salvo) {
      this.dados = { recs: salvo.recs || [], weeks: salvo.weeks || {}, empresas: salvo.empresas, versaoEmpresas: salvo.versaoEmpresas };
    } else {
      this.dados = { recs: registrosDeExemplo(), weeks: {} };
    }
    // Primeira vez (ou dados de uma versão de teste anterior): começa com as
    // empresas da Aster (EMPRESAS_INICIAIS, em utilidades.js) e troca os
    // registros de exemplo antigos pelos atuais. Registros reais nunca são apagados.
    if (!this.dados.versaoEmpresas) {
      const tinhaExemplos = !salvo || this.dados.recs.some(r => r.exemplo);
      const reais = this.dados.recs.filter(r => !r.exemplo);
      this.dados.recs = tinhaExemplos ? reais.concat(registrosDeExemplo()) : reais;
      const usadas = reais.map(r => r.projeto).filter(Boolean);
      this.dados.empresas = [...new Set(EMPRESAS_INICIAIS.concat(usadas))].sort((a, b) => a.localeCompare(b, "pt"));
      this.dados.versaoEmpresas = 1;
    }
    this._gravar();
    return this.dados;
  },

  async adicionar(registro) {
    const id = novoId();
    // "demanda" liga registros do mesmo assunto. Um registro novo, que não
    // continua nenhuma demanda, abre uma demanda própria (com o próprio id).
    this.dados.recs.push({ ...registro, id, demanda: registro.demanda || id });
    this._gravar();
  },

  async atualizar(id, mudancas) {
    this.dados.recs = this.dados.recs.map(r => r.id === id ? { ...r, ...mudancas } : r);
    this._gravar();
  },

  async remover(id) {
    this.dados.recs = this.dados.recs.filter(r => r.id !== id);
    this._gravar();
  },

  async salvarSemana(segundaFeira, dados) {
    this.dados.weeks[segundaFeira] = dados;
    this._gravar();
  },

  async salvarEmpresas(lista) {
    this.dados.empresas = [...lista];
    this._gravar();
  },

  async renomearEmpresa(antigo, novo) {
    this.dados.empresas = this.dados.empresas.map(e => e === antigo ? novo : e).sort((a, b) => a.localeCompare(b, "pt"));
    this.dados.recs = this.dados.recs.map(r => r.projeto === antigo ? { ...r, projeto: novo } : r);
    this._gravar();
  },

  // Função interna: escreve tudo no localStorage como texto (JSON).
  _gravar() {
    try { localStorage.setItem(CHAVE_LOCAL, JSON.stringify(this.dados)); }
    catch { toast("Não foi possível salvar neste navegador."); }
  },
};
