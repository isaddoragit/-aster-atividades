/* =====================================================================
   app.js — o "cérebro" do Diário da Consultoria
   ---------------------------------------------------------------------
   Este arquivo faz a página funcionar. Ele está dividido em partes,
   cada uma com um título assim: /* ---------- nome ---------- *\/

   1. estado        → as variáveis que guardam a situação atual da tela
   2. derivações    → contas feitas a partir dos registros
                      (demandas em aberto, o que precisa de atenção...)
   3. roteamento    → qual aba mostrar (Registrar, Painel ou Semana)
   4. formulário    → aba Registrar: preencher, salvar, editar
      empresas      → lista de empresas editável (+ Nova empresa, renomear, remover)
      links         → links do Jira e do Lucid em cada registro
   5. painel        → aba Painel: números, filtros, lista, pendências
   6. exportar      → baixar planilha CSV
   7. semana        → aba Semana: resumo pronto para copiar
   8. início        → o que acontece quando a página abre

   Ideia central: a página é sempre "redesenhada" a partir da lista
   `recs` (os registros). Mudou um dado? Salva e chama render().

   O que é uma DEMANDA: um assunto que se acompanha em vários dias.
   Cada registro tem o campo `demanda`. Registros com o mesmo valor
   contam a história do mesmo assunto. A demanda está "em aberto"
   enquanto o registro mais recente dela não for "Concluída".
   ===================================================================== */

/* ---------- estado ---------- */
let todos = [];         // TODOS os registros que a pessoa logada pode ver
let recs = [];          // os registros da tela atual (ex.: só os meus, ou de uma pessoa)
let filtroPessoa = null; // "" = equipe toda; ou o id de uma pessoa (etapa 4)
let weeks = {};         // prioridades escritas para cada semana
let empresas = [];      // lista de empresas (editável na aba Registrar)
let canWrite = true;    // pode registrar? (todas podem; o que cada uma EDITA depende do papel)
let carregado = false;  // já leu os dados salvos?
let editingId = null;   // id do registro sendo editado (ou null)
let contDemanda = null; // demanda que está sendo continuada (ou null)
let fStatus = "concluida", fTipo = "", fTempo = 0; // escolhas do formulário
let group = "data";     // painel agrupado por "data" ou "projeto"
let wk = monday(today()); // semana mostrada na aba Semana (sua segunda-feira)
let openRec = null;     // registro aberto (com detalhes) no painel

/* Ponte entre a tela e o armazenamento (local ou Supabase).
   Depois de salvar, copia os dados atualizados e redesenha a tela.
   Se der erro (ex.: sem internet), mostra o aviso e interrompe, para a
   tela não fingir que salvou. */
function sincronizar(){ todos = Armazenamento.dados.recs; empresas = Armazenamento.dados.empresas; render(); }

/* ---------- papéis (etapa 4) ---------- */
/* Colaboradora: vê tudo, edita e apaga só o que registrou.
   Supervisora: vê tudo, registra orientação e resolve pedidos de apoio.
   No modo local não há pessoas: tudo liberado. (Quem garante de verdade
   é o banco, com as regras do supabase/02-papeis.sql. Aqui a tela só
   esconde os botões que não funcionariam.) */
const eu = () => Armazenamento.usuario || {};
const minha = r => !Armazenamento.remoto || r.autorId === eu().id;
const souSup = () => !Armazenamento.remoto || eu().papel === "supervisora";
const pessoas = () => (Armazenamento.dados.pessoas || []);
// Nome para mostrar: o "nome" do perfil, ou o começo do e-mail.
function nomePessoa(id, email){
  const p = pessoas().find(x => x.id === id);
  const n = (p && p.nome) || (p && p.email) || email || "";
  return n.includes("@") ? n.split("@")[0] : n;
}
// Quais registros entram em cada tela.
function registrosDaTela(v){
  if (!Armazenamento.remoto) return todos;
  if (v === "registrar") return todos.filter(minha);          // "Hoje" e "Continuar" são só meus
  return filtroPessoa ? todos.filter(r => r.autorId === filtroPessoa) : todos;
}
// Menu "Pessoa" (Painel e Semana).
function preencherPessoas(){
  const mostrar = Armazenamento.remoto && pessoas().length > 0;
  ["#q-pessoa", "#wk-pessoa"].forEach(sel => {
    const el = $(sel); el.hidden = !mostrar; if (!mostrar) return;
    const lista = [...pessoas()].sort((a, b) => (a.id === eu().id ? -1 : b.id === eu().id ? 1 : nomePessoa(a.id).localeCompare(nomePessoa(b.id), "pt")));
    el.innerHTML = `<option value="">Toda a equipe</option>` + lista.map(p =>
      `<option value="${esc(p.id)}">${p.id === eu().id ? "Eu (" + esc(nomePessoa(p.id)) + ")" : esc(nomePessoa(p.id))}${p.papel === "supervisora" ? " · supervisora" : ""}</option>`).join("");
    el.value = filtroPessoa || "";
  });
}
function trocarPessoa(id){ filtroPessoa = id; openRec = null; render(); }
async function tentar(acao, redesenhar = true){
  try { await acao(); if (redesenhar) sincronizar(); }
  catch (e) { toast(e.message || "Não foi possível salvar."); throw e; }
}
const store = {
  add:    r       => tentar(() => Armazenamento.adicionar(r)),
  update: (id, p) => tentar(() => Armazenamento.atualizar(id, p)),
  remove: id      => tentar(() => Armazenamento.remover(id)),
  setWeek: (k, v) => tentar(() => Armazenamento.salvarSemana(k, v), false).catch(() => {}), // não redesenha para não atrapalhar a digitação
  setEmpresas: l  => tentar(() => Armazenamento.salvarEmpresas(l)),
  renameEmpresa: (de, para) => tentar(() => Armazenamento.renomearEmpresa(de, para)),
};

/* ---------- derivações ---------- */
const sortKey = r => r.data + "|" + String(r.criadoEm || 0).padStart(15,"0");
const byNewest = (a, b) => sortKey(b).localeCompare(sortKey(a));
// Empresas para os filtros: as da lista + as que aparecem em registros antigos.
const projects = () => [...new Set(empresas.concat(todos.map(r => r.projeto)).filter(Boolean))].sort((a,b)=>a.localeCompare(b,"pt"));
const setores = () => [...new Set(todos.map(r => r.setor).filter(Boolean))].sort((a,b)=>a.localeCompare(b,"pt"));
function recentProjects(){
  const seen = []; [...recs].sort(byNewest).forEach(r => { if (r.projeto && !seen.includes(r.projeto)) seen.push(r.projeto); });
  return seen.filter(p => empresas.includes(p)).slice(0, 5);
}
/* Uma "demanda" é a sequência de registros sobre o mesmo assunto. Fica aberta enquanto o último registro não for "concluída". */
function demandas(){
  const m = new Map();
  recs.forEach(r => { const k = r.demanda || r.id; (m.get(k) || m.set(k, []).get(k)).push(r); });
  return [...m.entries()].map(([k, list]) => {
    list.sort(byNewest);
    const first = list[list.length-1];
    return {id:k, last:list[0], first, list, since: (list.find(x => x.status !== list[0].status) ? list[list.findIndex(x => x.status !== list[0].status)-1] : first).data};
  });
}
const openDemandas = () => demandas().filter(d => d.last.status !== "concluida")
  .sort((a,b) => (a.last.prazo || "9999").localeCompare(b.last.prazo || "9999") || sortKey(b.last).localeCompare(sortKey(a.last)));
function attention(){
  const t = today(), out = [];
  recs.filter(r => r.apoio && !r.apoioResolvido).sort(byNewest).forEach(r => out.push({kind:"apoio", r}));
  openDemandas().forEach(d => {
    const r = d.last;
    if (r.status === "aguardando" && daysBetween(d.since, t) >= 5) out.push({kind:"espera", r, dias: daysBetween(d.since, t)});
    else if (r.prazo && r.prazo < t) out.push({kind:"atraso", r, dias: daysBetween(r.prazo, t)});
  });
  return out;
}

/* ---------- roteamento ---------- */
// Com banco e sem ninguém logado, a única tela é a de entrar.
const precisaEntrar = () => Armazenamento.remoto && !Armazenamento.usuario;
function view(){ if (precisaEntrar()) return "login"; const v = location.hash.slice(1); if (v === "registrar" && !canWrite) return "painel"; return ["registrar","painel","semana"].includes(v) ? v : (canWrite ? "registrar" : "painel"); }
window.addEventListener("hashchange", () => { render(); window.scrollTo(0,0); });

/* ---------- render geral ---------- */
function render(){
  const v = view();
  if (filtroPessoa === null && Armazenamento.usuario) filtroPessoa = souSup() ? "" : eu().id; // padrão: supervisora vê a equipe; colaboradora, o que é dela
  recs = registrosDaTela(v);
  if (Armazenamento.remoto) { const sem = Armazenamento.dados.semanas || {}; weeks = sem[filtroPessoa] || {}; }
  else weeks = Armazenamento.dados.weeks || {};
  preencherPessoas();
  document.querySelectorAll("nav.tabs a").forEach(a => a.setAttribute("aria-current", a.dataset.v === v ? "page" : "false"));
  document.querySelector('nav.tabs a[data-v="registrar"]').hidden = !canWrite;
  ["login","registrar","painel","semana"].forEach(k => $("#v-"+k).hidden = k !== v);
  $("nav.tabs").hidden = v === "login";
  $("#quem").hidden = !Armazenamento.usuario;
  if (Armazenamento.usuario) $("#quem-email").innerHTML = esc(nomePessoa(eu().id, eu().email)) + (souSup() ? ` <span class="papel">supervisora</span>` : "");
  renderBanner();
  if (v === "login") return;
  if (v === "registrar") renderForm();
  if (v === "painel") renderPainel();
  if (v === "semana") renderWeek();
}

let bannerOverride = null;
function banner(msg){ bannerOverride = msg; renderBanner(); }
function renderBanner(){
  const el = $("#banner"); const parts = [];
  if (bannerOverride) parts.push(`<div class="banner"><span class="sp">${esc(bannerOverride)}</span></div>`);
  // Aviso quando o sistema está no modo local (sem banco).
  if (!Armazenamento.remoto) parts.push(`<div class="banner"><span class="sp"><b>Modo local.</b> Os registros ficam salvos só neste navegador. Para a equipe toda ver, o sistema precisa estar ligado ao banco (js/config.js).</span></div>`);
  const ex = recs.filter(r => r.exemplo).length;
  if (ex && canWrite && carregado) parts.push(`<div class="banner"><span class="sp">Há <b>${ex} registros de exemplo</b> (marcados como “exemplo”) para você ver a ferramenta funcionando.</span><button class="btn sm" id="rm-ex">Remover exemplos</button></div>`);
  el.innerHTML = parts.join("");
  const b = $("#rm-ex"); if (b) b.onclick = confirmBtn(b, "Confirmar remoção", async () => { for (const r of recs.filter(r => r.exemplo)) await store.remove(r.id); toast("Exemplos removidos"); });
}

/* Confirmação em dois cliques: o primeiro clique troca o texto do botão
   para "Confirmar...", o segundo executa. Evita apagar algo sem querer. */
function confirmBtn(btn, label, fn){
  let armed = false, orig = btn.textContent, t;
  return () => {
    if (!armed) { armed = true; btn.textContent = label; btn.classList.add("danger"); t = setTimeout(() => { armed = false; btn.textContent = orig; btn.classList.remove("danger"); }, 3500); return; }
    clearTimeout(t); fn();
  };
}

/* ---------- formulário ---------- */
let formInit = false;
function renderForm(){
  if (!formInit) setupForm();
  preencherEmpresas();
  renderEmpresas();
  $("#dl-setor").innerHTML = setores().map(p => `<option value="${esc(p)}">`).join("");
  const cur = $("#f-projeto").value;
  $("#proj-recent").innerHTML = recentProjects().map(p => `<button type="button" class="chip mini" aria-pressed="${p===cur}" data-p="${esc(p)}">${esc(p)}</button>`).join("");
  const t = today();
  const todays = recs.filter(r => r.data === t).sort(byNewest);
  $("#aside-today").innerHTML = todays.length ? todays.map(r => `<li><span class="sym ${r.status}"></span><span class="t">${esc(r.atividade)}<span class="p">${esc(r.projeto)}</span></span></li>`).join("")
    : `<li style="color:var(--faint)">Nenhum registro hoje ainda.</li>`;
  const open = openDemandas().slice(0, 6);
  $("#aside-open").innerHTML = open.length ? open.map(d => `<li><span class="sym ${d.last.status}"></span><span class="t"><a href="#registrar" data-cont="${esc(d.id)}" style="color:var(--ink)">${esc(d.last.proximo || d.last.atividade)}</a><span class="p">${esc(d.last.projeto)}</span></span></li>`).join("")
    : `<li style="color:var(--faint)">Sem demandas em aberto.</li>`;
}

function setupForm(){
  formInit = true;
  $("#f-data").value = today();
  $("#f-tipo").innerHTML = TIPOS.map(t => `<button type="button" class="chip" data-t="${esc(t)}" aria-pressed="false">${esc(t)}</button>`).join("");
  $("#f-tempo").innerHTML = TEMPOS.map(([m,l]) => `<button type="button" class="chip mini" data-m="${m}" aria-pressed="false">${l}</button>`).join("");
  $("#f-tipo").onclick = e => { const b = e.target.closest("[data-t]"); if (!b) return; fTipo = fTipo === b.dataset.t ? "" : b.dataset.t; syncChips(); };
  $("#f-tempo").onclick = e => { const b = e.target.closest("[data-m]"); if (!b) return; fTempo = fTempo === +b.dataset.m ? 0 : +b.dataset.m; syncChips(); };
  $("#f-status").onclick = e => { const b = e.target.closest("[data-s]"); if (!b) return; fStatus = b.dataset.s; syncChips(); };
  $("#proj-recent").onclick = e => { const b = e.target.closest("[data-p]"); if (!b) return; escolherEmpresa(b.dataset.p); prefillSetor(); renderForm(); $("#f-atividade").focus(); };
  $("#f-projeto").addEventListener("change", () => {
    if ($("#f-projeto").value === NOVA) { escolherEmpresa(empresaAnterior); abrirNovaEmpresa(); return; }
    empresaAnterior = $("#f-projeto").value; prefillSetor(); renderForm();
  });
  $("#btn-nova").onclick = adicionarEmpresa;
  $("#btn-nova-x").onclick = () => { $("#w-nova").hidden = true; };
  // Enter no campo da nova empresa adiciona (em vez de salvar o registro).
  $("#f-nova").addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); adicionarEmpresa(); } });
  $("#aside-emp").onclick = cliqueEmpresas;
  $("#f-apoio").onchange = () => { $("#w-apoio").hidden = !$("#f-apoio").checked; };
  $("#aside-open").onclick = e => { const a = e.target.closest("[data-cont]"); if (!a) return; e.preventDefault(); startContinue(a.dataset.cont); };
  $("#btn-cancel").onclick = () => { resetForm(true); renderForm(); };
  $("#form").onsubmit = onSave;
  syncChips();
}
function prefillSetor(){
  if ($("#f-setor").value) return;
  const last = [...recs].sort(byNewest).find(r => r.projeto === $("#f-projeto").value && r.setor);
  if (last) $("#f-setor").value = last.setor;
}
function syncChips(){
  document.querySelectorAll("#f-tipo [data-t]").forEach(b => b.setAttribute("aria-pressed", b.dataset.t === fTipo));
  document.querySelectorAll("#f-tempo [data-m]").forEach(b => b.setAttribute("aria-pressed", +b.dataset.m === fTempo));
  document.querySelectorAll("#f-status [data-s]").forEach(b => b.setAttribute("aria-pressed", b.dataset.s === fStatus));
  $("#w-aguardando").hidden = fStatus !== "aguardando";
}

function startContinue(demId){
  const d = demandas().find(x => x.id === demId); if (!d) return;
  resetForm(true);
  contDemanda = demId;
  const r = d.last;
  escolherEmpresa(r.projeto); $("#f-setor").value = r.setor || "";
  fTipo = r.tipo || ""; fStatus = r.status === "afazer" ? "andamento" : r.status;
  $("#f-aguardando").value = r.status === "aguardando" ? (r.aguardandoDe || "") : "";
  if (r.proximo) $("#f-atividade").placeholder = "Ex.: " + r.proximo;
  $("#cont").hidden = false;
  $("#cont").innerHTML = `<span>Continuando: <b>${esc(r.proximo || r.atividade)}</b></span><button type="button" class="btn ghost sm" id="cont-x">Registrar como nova</button>`;
  $("#cont-x").onclick = () => { contDemanda = null; $("#cont").hidden = true; };
  $("#form-title").textContent = "Atualizar demanda";
  syncChips();
  if (location.hash !== "#registrar") location.hash = "registrar"; else renderForm();
  setTimeout(() => $("#f-atividade").focus(), 30);
}

function startEdit(id){
  const r = recs.find(x => x.id === id); if (!r) return;
  resetForm(true);
  editingId = id;
  $("#f-data").value = r.data; escolherEmpresa(r.projeto); $("#f-setor").value = r.setor || "";
  $("#f-jira").value = r.jira || ""; $("#f-lucid").value = r.lucid || "";
  $("#f-atividade").value = r.atividade || ""; $("#f-resultado").value = r.resultado || "";
  $("#f-aguardando").value = r.aguardandoDe || ""; $("#f-proximo").value = r.proximo || ""; $("#f-prazo").value = r.prazo || "";
  $("#f-impedimento").value = r.impedimento || ""; $("#f-apoio").checked = !!r.apoio; $("#f-apoiomotivo").value = r.apoioMotivo || "";
  $("#w-apoio").hidden = !r.apoio;
  fTipo = r.tipo || ""; fStatus = r.status; fTempo = r.tempo || 0;
  $("#form-title").textContent = "Editar registro";
  $("#btn-save").textContent = "Salvar alterações";
  $("#btn-cancel").hidden = false;
  syncChips();
  if (location.hash !== "#registrar") location.hash = "registrar"; else renderForm();
}

function resetForm(full){
  const keepData = $("#f-data").value || today(), keepProj = $("#f-projeto").value, keepSetor = $("#f-setor").value;
  $("#form").reset();
  $("#f-data").value = full ? today() : keepData;
  escolherEmpresa(full ? "" : keepProj);
  if (!full) $("#f-setor").value = keepSetor;
  $("#w-nova").hidden = true;
  $("#f-atividade").placeholder = "Ex.: Entrevista com a gerente do Departamento Pessoal sobre o fechamento da folha";
  fTipo = ""; fTempo = 0; fStatus = "concluida"; editingId = null; contDemanda = null;
  $("#w-apoio").hidden = true; $("#cont").hidden = true;
  $("#form-title").textContent = "O que você fez?";
  $("#btn-save").textContent = "Salvar registro"; $("#btn-cancel").hidden = true;
  syncChips();
}

async function onSave(e){
  e.preventDefault();
  const v = id => $(id).value.trim();
  const miss = [];
  if (!v("#f-projeto")) miss.push("#f-projeto");
  if (!v("#f-atividade")) miss.push("#f-atividade");
  if (miss.length) { toast("Escolha a empresa e conte o que foi feito."); $(miss[0]).focus(); return; }
  const rec = {
    data: v("#f-data") || today(), projeto: v("#f-projeto"), setor: v("#f-setor"), tipo: fTipo,
    atividade: v("#f-atividade"), resultado: v("#f-resultado"), status: fStatus,
    aguardandoDe: fStatus === "aguardando" ? v("#f-aguardando") : "",
    proximo: v("#f-proximo"), prazo: v("#f-prazo"), impedimento: v("#f-impedimento"),
    apoio: $("#f-apoio").checked, apoioMotivo: $("#f-apoio").checked ? v("#f-apoiomotivo") : "",
    tempo: fTempo,
    jira: normalizarLink(v("#f-jira")), lucid: normalizarLink(v("#f-lucid")),
  };
  const btn = $("#btn-save"); btn.disabled = true;
  try {
    if (editingId) { await store.update(editingId, rec); toast("Registro atualizado"); resetForm(true); location.hash = "painel"; }
    else {
      rec.criadoEm = Date.now(); rec.apoioResolvido = false; rec.orientacao = ""; rec.exemplo = false;
      if (contDemanda) rec.demanda = contDemanda;
      await store.add(rec);
      toast("Registro salvo"); resetForm(false); renderForm(); $("#f-atividade").focus();
    }
  } catch {} finally { btn.disabled = false; }
}

/* ---------- empresas ---------- */
/* A lista de empresas fica salva junto com os registros. No formulário ela
   vira um menu de escolha; a última opção, "+ Nova empresa…", abre um campo
   para cadastrar. No cartão "Empresas" dá para renomear ou tirar da lista. */
const NOVA = "__nova__";     // valor especial da opção "+ Nova empresa…"
let empresaAnterior = "";    // para voltar a ela se cancelar a nova
let empresaEditando = null;  // nome da empresa sendo renomeada (ou null)

// Monta as opções do menu, mantendo a empresa que estava escolhida.
function preencherEmpresas(valor){
  const sel = $("#f-projeto"), atual = valor !== undefined ? valor : sel.value;
  const lista = [...empresas];
  // Registro antigo de uma empresa que saiu da lista: mostra mesmo assim.
  if (atual && atual !== NOVA && !lista.includes(atual)) lista.push(atual);
  sel.innerHTML = `<option value="">Escolha a empresa…</option>`
    + lista.map(e => `<option value="${esc(e)}">${esc(e)}</option>`).join("")
    + `<option value="${NOVA}">+ Nova empresa…</option>`;
  sel.value = lista.includes(atual) ? atual : "";
}
function escolherEmpresa(nome){ preencherEmpresas(nome || ""); empresaAnterior = nome || ""; }

function abrirNovaEmpresa(){
  $("#w-nova").hidden = false; $("#f-nova").value = ""; $("#f-nova").focus();
}
async function adicionarEmpresa(){
  const nome = $("#f-nova").value.trim().replace(/\s+/g, " ");
  if (!nome) { $("#f-nova").focus(); return; }
  // Se já existe (mesmo com letras maiúsculas/minúsculas diferentes), só escolhe.
  const existe = empresas.find(e => e.toLowerCase() === nome.toLowerCase());
  if (!existe) await store.setEmpresas([...empresas, nome].sort((a,b) => a.localeCompare(b, "pt")));
  escolherEmpresa(existe || nome);
  $("#w-nova").hidden = true;
  toast(existe ? "Essa empresa já estava na lista" : "Empresa adicionada");
  prefillSetor(); renderForm(); $("#f-atividade").focus();
}

// Cartão "Empresas": lista com Renomear e Remover.
function renderEmpresas(){
  const el = $("#aside-emp");
  if (!empresas.length) { el.innerHTML = `<li style="color:var(--faint)">Nenhuma empresa ainda. Use "+ Nova empresa…" no formulário.</li>`; return; }
  el.innerHTML = empresas.map(e => {
    const n = todos.filter(r => r.projeto === e).length;
    if (e === empresaEditando) return `<li>
      <input type="text" id="emp-novo-nome" value="${esc(e)}" maxlength="80" aria-label="Novo nome">
      <button type="button" class="btn primary" data-emp-salvar="${esc(e)}">Salvar</button>
      <button type="button" class="btn ghost" data-emp-cancelar>Cancelar</button></li>`;
    return `<li><span class="nm">${esc(e)} <span class="n">· ${n} ${n === 1 ? "registro" : "registros"}</span></span>
      <button type="button" class="btn ghost" data-emp-ren="${esc(e)}">Renomear</button>
      <button type="button" class="btn ghost" data-emp-del="${esc(e)}">Remover</button></li>`;
  }).join("");
  const inp = $("#emp-novo-nome");
  if (inp) inp.onkeydown = ev => { if (ev.key === "Enter") { ev.preventDefault(); el.querySelector("[data-emp-salvar]").click(); } if (ev.key === "Escape") { empresaEditando = null; renderEmpresas(); } };
}
async function cliqueEmpresas(e){
  const ren = e.target.closest("[data-emp-ren]");
  if (ren) { empresaEditando = ren.dataset.empRen; renderEmpresas(); $("#emp-novo-nome").select(); return; }
  if (e.target.closest("[data-emp-cancelar]")) { empresaEditando = null; renderEmpresas(); return; }
  const sv = e.target.closest("[data-emp-salvar]");
  if (sv) {
    const de = sv.dataset.empSalvar, para = $("#emp-novo-nome").value.trim().replace(/\s+/g, " ");
    if (!para) return;
    if (para !== de && empresas.some(x => x.toLowerCase() === para.toLowerCase())) { toast("Já existe uma empresa com esse nome."); return; }
    empresaEditando = null;
    const estavaEscolhida = $("#f-projeto").value === de;
    // Renomeia na lista e também nos registros antigos dessa empresa.
    await store.renameEmpresa(de, para);
    if (estavaEscolhida) escolherEmpresa(para);
    toast("Empresa renomeada"); return;
  }
  const del = e.target.closest("[data-emp-del]");
  if (del) {
    // Confirmação em dois cliques, como nos outros botões de apagar.
    if (!del.dataset.armed) {
      del.dataset.armed = "1"; del.textContent = "Confirmar"; del.classList.add("danger");
      setTimeout(() => { if (del.isConnected) { delete del.dataset.armed; del.textContent = "Remover"; del.classList.remove("danger"); } }, 3500);
      return;
    }
    // Sai só da lista. Os registros antigos continuam com o nome da empresa.
    await store.setEmpresas(empresas.filter(x => x !== del.dataset.empDel));
    toast("Empresa removida da lista. Os registros antigos continuam.");
  }
}

/* ---------- links do Jira e do Lucid ---------- */
// Se a pessoa colar sem "https://", a gente completa. Só aceitamos http(s).
function normalizarLink(v){
  if (!v) return "";
  return /^https?:\/\//i.test(v) ? v : "https://" + v;
}
// Botõezinhos de link mostrados no painel.
function linksHtml(r){
  const l = [];
  if (r.jira) l.push(`<a class="lk" href="${esc(r.jira)}" target="_blank" rel="noopener">Jira ↗</a>`);
  if (r.lucid) l.push(`<a class="lk" href="${esc(r.lucid)}" target="_blank" rel="noopener">Lucid ↗</a>`);
  return l.length ? `<div class="links">${l.join("")}</div>` : "";
}

/* ---------- painel ---------- */
let painelInit = false;
function renderPainel(){
  if (!painelInit) setupPainel();
  const t = today(), w0 = monday(t), w1 = addDays(w0, 6);
  const inWeek = recs.filter(r => r.data >= w0 && r.data <= w1);
  const open = openDemandas();
  const att = attention();
  const k = [
    {n: recs.filter(r => r.data === t).length, l:"Hoje", f:{periodo:"hoje",status:""}},
    {n: inWeek.length, l:"Na semana", f:{periodo:"semana",status:""}},
    {n: inWeek.filter(r => r.status === "concluida").length, l:"Concluídas", s:"concluida", f:{periodo:"semana",status:"concluida"}},
    {n: open.filter(d => d.last.status === "andamento").length, l:"Em andamento", s:"andamento", f:{periodo:"tudo",status:"andamento"}},
    {n: open.filter(d => d.last.status === "aguardando").length, l:"Aguardando", s:"aguardando", f:{periodo:"tudo",status:"aguardando"}},
    {n: recs.filter(r => r.apoio && !r.apoioResolvido).length, l:"Apoio pedido", f:{periodo:"tudo",status:"apoio"}, alert:true},
  ];
  $("#kpis").innerHTML = k.map((x,i) => `<button class="kpi ${x.alert && x.n ? "alert" : ""}" data-i="${i}"><span class="n">${x.n}</span><span class="l">${x.s ? `<span class="sym ${x.s}"></span>` : ""}${x.l}</span></button>`).join("");
  $("#kpis").onclick = e => { const b = e.target.closest("[data-i]"); if (!b) return; const f = k[+b.dataset.i].f; $("#q-periodo").value = f.periodo; $("#q-status").value = f.status; renderList(); $("#list").scrollIntoView({behavior:"smooth", block:"start"}); };

  // filtros com opções atuais
  fillSelect("#q-projeto", projects(), "Todas as empresas");
  fillSelect("#q-setor", setores(), "Todos os setores");

  // atenção
  $("#attn-c").textContent = att.length ? att.length + (att.length === 1 ? " item" : " itens") : "";
  $("#attn").innerHTML = att.length ? att.map(a => {
    const r = a.r;
    if (a.kind === "apoio") return `<div class="item">
      <div class="h"><span class="pill help">Apoio da supervisora</span><span class="proj">${esc(r.projeto)}</span><span class="mono">${fmtShort(r.data)}</span>${autoraHtml(r)}</div>
      <div class="a">${esc(r.apoioMotivo || r.atividade)}</div>
      ${r.apoioMotivo ? `<div class="s">Sobre: ${esc(r.atividade)}</div>` : ""}
      ${r.orientacao ? `<div class="s"><b>Orientação:</b> ${esc(r.orientacao)}</div>` : ""}
      ${souSup() || minha(r) ? `<div class="acts">
        ${souSup() ? `<button class="btn sm" data-orient="${esc(r.id)}">${r.orientacao ? "Editar orientação" : "Registrar orientação"}</button>` : ""}
        <button class="btn sm" data-resolve="${esc(r.id)}">Marcar como resolvido</button></div>
        <div data-orientbox="${esc(r.id)}" hidden style="display:flex;flex-direction:column;gap:6px;margin-top:4px">
          <textarea rows="2" placeholder="Orientação combinada com a supervisora">${esc(r.orientacao || "")}</textarea>
          <div><button class="btn sm primary" data-orientsave="${esc(r.id)}">Salvar orientação</button></div>
        </div>` : ""}
    </div>`;
    const lbl = a.kind === "espera" ? `<span class="pill aguardando"><span class="sym aguardando"></span>Aguardando há ${a.dias} dias</span>` : `<span class="pill help">Prazo vencido há ${a.dias} ${a.dias===1?"dia":"dias"}</span>`;
    return `<div class="item"><div class="h">${lbl}<span class="proj">${esc(r.projeto)}</span>${autoraHtml(r)}</div>
      <div class="a">${esc(r.proximo || r.atividade)}</div>
      ${r.aguardandoDe ? `<div class="s">Retorno de: <b>${esc(r.aguardandoDe)}</b></div>` : ""}
      ${minha(r) ? `<div class="acts"><button class="btn sm" data-cont="${esc(r.demanda || r.id)}">Atualizar</button></div>` : ""}</div>`;
  }).join("") : `<div class="empty">Nada travado. Nenhum pedido de apoio, espera longa ou prazo vencido.</div>`;

  // pendências
  $("#pend-c").textContent = open.length ? open.length + " em aberto" : "";
  $("#pend").innerHTML = open.length ? open.slice(0, 12).map(d => {
    const r = d.last, late = r.prazo && r.prazo < t;
    return `<div class="item">
      <div class="h"><span class="pill ${r.status}"><span class="sym ${r.status}"></span>${STATUS[r.status]}</span><span class="proj">${esc(r.projeto)}</span>${r.prazo ? `<span class="mono ${late ? "late" : ""}">até ${fmtShort(r.prazo)}</span>` : ""}${r.exemplo ? `<span class="pill ex">exemplo</span>` : ""}${autoraHtml(r)}</div>
      <div class="a">${esc(r.proximo || r.atividade)}</div>
      ${r.proximo ? `<div class="s">Último registro: ${esc(r.atividade)}</div>` : ""}
      ${r.status === "aguardando" && r.aguardandoDe ? `<div class="s">Retorno de: <b>${esc(r.aguardandoDe)}</b></div>` : ""}
      ${minha(r) ? `<div class="acts"><button class="btn sm" data-cont="${esc(d.id)}">Atualizar</button></div>` : ""}
    </div>`;
  }).join("") + (open.length > 12 ? `<div class="empty">+ ${open.length - 12} pendências. Use os filtros ao lado para ver todas.</div>` : "")
    : `<div class="empty">Sem pendências. Os próximos passos que você registrar aparecem aqui.</div>`;

  renderList();
}
function fillSelect(sel, opts, all){
  const el = $(sel), cur = el.value;
  el.innerHTML = `<option value="">${all}</option>` + opts.map(o => `<option value="${esc(o)}">${esc(o)}</option>`).join("");
  el.value = opts.includes(cur) ? cur : "";
}
function setupPainel(){
  painelInit = true;
  ["#q-periodo","#q-projeto","#q-setor","#q-status"].forEach(s => $(s).onchange = renderList);
  $("#q-pessoa").onchange = () => trocarPessoa($("#q-pessoa").value);
  $("#q-busca").oninput = renderList;
  document.querySelectorAll(".viewsw [data-g]").forEach(b => b.onclick = () => { group = b.dataset.g; document.querySelectorAll(".viewsw [data-g]").forEach(x => x.setAttribute("aria-pressed", x === b)); renderList(); });
  $("#v-painel").addEventListener("click", async e => {
    if (e.target.closest("a.lk")) return; // clicou num link do Jira/Lucid: deixa abrir
    const c = e.target.closest("[data-cont]"); if (c) { startContinue(c.dataset.cont); return; }
    const o = e.target.closest("[data-orient]"); if (o) { const box = document.querySelector(`[data-orientbox="${CSS.escape(o.dataset.orient)}"]`); box.hidden = !box.hidden; if (!box.hidden) box.querySelector("textarea").focus(); return; }
    const os = e.target.closest("[data-orientsave]"); if (os) { const id = os.dataset.orientsave; const txt = document.querySelector(`[data-orientbox="${CSS.escape(id)}"] textarea`).value.trim(); await store.update(id, {orientacao: txt}); toast("Orientação salva"); return; }
    const rs = e.target.closest("[data-resolve]"); if (rs) { await store.update(rs.dataset.resolve, {apoioResolvido: true}); toast("Marcado como resolvido"); return; }
    const ed = e.target.closest("[data-edit]"); if (ed) { e.stopPropagation(); startEdit(ed.dataset.edit); return; }
    if (e.target.closest(".detail")) return;
    const r = e.target.closest(".rec[data-id]"); if (r) { openRec = openRec === r.dataset.id ? null : r.dataset.id; renderList(); }
  });
}
function filtered(){
  const t = today(), p = $("#q-periodo").value, pr = $("#q-projeto").value, se = $("#q-setor").value, st = $("#q-status").value, q = $("#q-busca").value.trim().toLowerCase();
  let from = "0000";
  if (p === "hoje") from = t; if (p === "semana") from = monday(t); if (p === "mes") from = t.slice(0,8) + "01";
  return recs.filter(r => r.data >= from
    && (!pr || r.projeto === pr) && (!se || r.setor === se)
    && (!st || (st === "apoio" ? r.apoio && !r.apoioResolvido : r.status === st))
    && (!q || [r.atividade, r.resultado, r.proximo, r.projeto, r.setor, r.impedimento, r.tipo].join(" ").toLowerCase().includes(q))
  ).sort(byNewest);
}
function renderList(){
  const list = filtered();
  if (!list.length) { $("#list").innerHTML = `<div class="empty">${recs.length ? "Nenhum registro com esses filtros." : "Ainda não há registros. Comece pela aba Registrar."}</div>`; return; }
  const groups = new Map();
  list.forEach(r => { const k = group === "data" ? r.data : (r.projeto || "Sem projeto"); (groups.get(k) || groups.set(k, []).get(k)).push(r); });
  let keys = [...groups.keys()];
  if (group === "projeto") keys.sort((a,b) => a.localeCompare(b, "pt"));
  $("#list").innerHTML = keys.map(k => {
    const items = groups.get(k), mins = items.reduce((s,r) => s + (r.tempo||0), 0);
    const head = group === "data" ? (k === today() ? "Hoje · " + fmt(k) : fmt(k)) : k;
    return `<div class="grp-h"><span>${esc(head)}</span><span class="x">${items.length} ${items.length===1?"registro":"registros"}${mins ? " · " + hrs(mins) : ""}</span></div>` + items.map(recRow).join("");
  }).join("");
}
function recRow(r){
  const meta = group === "data" ? `<span class="proj">${esc(r.projeto)}</span>` : `<span class="mono">${fmtShort(r.data)}</span>`;
  const open = openRec === r.id;
  return `<div class="rec" data-id="${esc(r.id)}" tabindex="0" aria-expanded="${open}">
    <div class="meta">${meta}${autoraHtml(r)}${r.setor ? `<span>· ${esc(r.setor)}</span>` : ""}${r.tipo ? `<span>· ${esc(r.tipo)}</span>` : ""}</div>
    <div class="a">${esc(r.atividade)}</div>
    ${r.resultado ? `<div class="r"><b>Entrega:</b> ${esc(r.resultado)}</div>` : ""}
    ${linksHtml(r)}
    <div class="side"><span class="pill ${r.status}"><span class="sym ${r.status}"></span>${STATUS[r.status]}</span>${r.apoio && !r.apoioResolvido ? `<span class="pill help">Apoio</span>` : ""}${r.exemplo ? `<span class="pill ex">exemplo</span>` : ""}</div>
    ${open ? `<dl class="detail">
      <dt>Data</dt><dd>${fmt(r.data)}</dd>
      ${r.autorEmail ? `<dt>Registrado por</dt><dd>${esc(nomePessoa(r.autorId, r.autorEmail))}</dd>` : ""}
      ${r.aguardandoDe ? `<dt>Aguardando</dt><dd>${esc(r.aguardandoDe)}</dd>` : ""}
      ${r.proximo ? `<dt>Próximo passo</dt><dd>${esc(r.proximo)}${r.prazo ? ` · até ${fmtShort(r.prazo)}` : ""}</dd>` : ""}
      ${r.impedimento ? `<dt>Dificuldade</dt><dd>${esc(r.impedimento)}</dd>` : ""}
      ${r.apoio ? `<dt>Apoio</dt><dd>${esc(r.apoioMotivo || "Sim")}${r.apoioResolvido ? " · resolvido" : ""}</dd>` : ""}
      ${r.orientacao ? `<dt>Orientação</dt><dd>${esc(r.orientacao)}</dd>` : ""}
      ${r.tempo ? `<dt>Tempo</dt><dd>${hrs(r.tempo)}</dd>` : ""}
      ${minha(r) ? `<div class="acts"><button class="btn sm" data-edit="${esc(r.id)}">Editar</button>${r.status !== "concluida" ? `<button class="btn sm" data-cont="${esc(r.demanda || r.id)}">Atualizar demanda</button>` : ""}<button class="btn sm" data-del="${esc(r.id)}">Excluir</button></div>` : ""}
    </dl>` : ""}
  </div>`;
}
document.addEventListener("click", e => {
  const d = e.target.closest("[data-del]"); if (!d || d.dataset.armed) return;
  e.stopPropagation();
  d.dataset.armed = "1"; const handler = confirmBtn(d, "Confirmar exclusão", async () => { await store.remove(d.dataset.del); openRec = null; toast("Registro excluído"); });
  handler(); d.onclick = ev => { ev.stopPropagation(); handler(); };
}, true);
document.addEventListener("keydown", e => { if ((e.key === "Enter" || e.key === " ") && e.target.matches(".rec[data-id]")) { e.preventDefault(); e.target.click(); } });

/* ---------- exportar ---------- */
/* Gera um arquivo .csv (abre no Excel/Google Planilhas) com todos os
   registros e faz o navegador baixar. Separador ";" para o Excel em
   português abrir com as colunas certas. */
function exportCsv(){
  const cols = ["data","projeto","setor","tipo","atividade","resultado","status","aguardandoDe","proximo","prazo","impedimento","apoio","apoioMotivo","orientacao","apoioResolvido","tempo","jira","lucid"].concat(Armazenamento.remoto ? ["autorEmail"] : []);
  const q = v => `"${String(v ?? "").replace(/"/g,'""')}"`;
  const rows = [cols.join(";")].concat([...recs].sort(byNewest).reverse().map(r => cols.map(c => q(c === "status" ? STATUS[r[c]] : typeof r[c] === "boolean" ? (r[c] ? "sim" : "não") : r[c])).join(";")));
  const arquivo = new Blob(["\ufeff" + rows.join("\n")], {type:"text/csv;charset=utf-8"});
  const link = document.createElement("a");
  link.href = URL.createObjectURL(arquivo);
  link.download = `registros-${today()}.csv`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

/* ---------- semana ---------- */
const prioVisivel = () => !Armazenamento.remoto || filtroPessoa !== "";
const prioEditavel = () => !Armazenamento.remoto || filtroPessoa === eu().id;
// De quem é o resumo (vazio no modo local).
const quemResumo = () => !Armazenamento.remoto ? "" : (filtroPessoa ? nomePessoa(filtroPessoa) : "Equipe");
// Nome de quem registrou, mostrado quando a tela tem registros de várias pessoas.
const autoraHtml = r => (Armazenamento.remoto && !filtroPessoa && r.autorId) ? `<span class="autora">· ${esc(nomePessoa(r.autorId, r.autorEmail))}</span>` : "";
let weekInit = false, prioTimer;
function setupWeek(){
  weekInit = true;
  $("#wk-prev").onclick = () => { wk = addDays(wk, -7); renderWeek(); };
  $("#wk-next").onclick = () => { wk = addDays(wk, 7); renderWeek(); };
  $("#wk-now").onclick = () => { wk = monday(today()); renderWeek(); };
  $("#wk-pessoa").onchange = () => trocarPessoa($("#wk-pessoa").value);
  $("#wk-prio").oninput = () => {
    $("#wk-out").value = weekText();
    clearTimeout(prioTimer); const k = wk, val = $("#wk-prio").value;
    if (!prioEditavel()) return;
    prioTimer = setTimeout(() => store && store.setWeek(k, {prioridades: val}), 700);
  };
  $("#wk-copy").onclick = async () => {
    const txt = weekText();
    try { await navigator.clipboard.writeText(txt); toast("Resumo copiado"); }
    catch { const o = $("#wk-out"); o.focus(); o.select(); toast("Selecionei o texto. Use Ctrl+C para copiar."); }
  };
}
function weekData(){
  const w0 = wk, w1 = addDays(wk, 6);
  const list = recs.filter(r => r.data >= w0 && r.data <= w1).sort((a,b) => sortKey(a).localeCompare(sortKey(b)));
  const end = w1 < today() ? w1 : today();
  // situação das demandas no fim da semana
  const dems = demandas().map(d => { const upto = d.list.filter(r => r.data <= w1); return upto.length ? {...d, last: upto[0]} : null; }).filter(Boolean);
  const touched = new Set(list.map(r => r.demanda || r.id));
  const open = dems.filter(d => d.last.status !== "concluida");
  const byProj = new Map();
  list.forEach(r => { const p = byProj.get(r.projeto) || {n:0, min:0, tipos:new Set(), itens:[]}; p.n++; p.min += r.tempo||0; if (r.tipo) p.tipos.add(r.tipo); p.itens.push(r); byProj.set(r.projeto, p); });
  return {
    w0, w1, end, list, byProj,
    entregas: list.filter(r => r.status === "concluida"),
    andamento: open.filter(d => d.last.status === "andamento"),
    aguardando: open.filter(d => d.last.status === "aguardando"),
    pendencias: open.filter(d => d.last.proximo && d.last.status !== "aguardando"),
    dificuldades: list.filter(r => r.impedimento),
    apoio: list.filter(r => r.apoio).concat(recs.filter(r => r.apoio && !r.apoioResolvido && r.data < w0)),
    touched, open,
  };
}
function defaultPrio(d){
  return d.open.filter(x => x.last.proximo).sort((a,b) => (a.last.prazo||"9999").localeCompare(b.last.prazo||"9999")).slice(0,5)
    .map(x => `${x.last.projeto}: ${x.last.proximo}${x.last.prazo ? " (até " + fmtShort(x.last.prazo) + ")" : ""}`).join("\n");
}
function renderWeek(){
  if (!weekInit) setupWeek();
  const d = weekData();
  const a = parse(d.w0), b = parse(d.w1);
  $("#wk-title").textContent = `${a.getDate()} ${MESES[a.getMonth()]} – ${b.getDate()} ${MESES[b.getMonth()]} ${b.getFullYear()}`;
  const mins = d.list.reduce((s,r) => s + (r.tempo||0), 0);
  $("#wk-stats").innerHTML = [[d.list.length,"registros"],[d.entregas.length,"concluídas"],[d.open.length,"em aberto"]].map(([n,l]) => `<div class="stat"><div class="n">${n}</div><div class="l">${l}</div></div>`).join("");
  // Prioridades: cada uma escreve as suas; as de outra pessoa aparecem só para leitura;
  // no resumo da equipe toda, o campo some.
  $("#wk-prio").closest("label").hidden = !prioVisivel();
  $("#wk-prio").readOnly = !prioEditavel();
  if (document.activeElement !== $("#wk-prio")) $("#wk-prio").value = (weeks[d.w0] && weeks[d.w0].prioridades != null) ? weeks[d.w0].prioridades : (prioEditavel() ? defaultPrio(d) : "");
  const li = arr => arr.length ? `<ul>${arr.join("")}</ul>` : `<p class="none">Nada nesta semana.</p>`;
  const sec = (title, body, sym) => `<section><h3>${sym ? `<span class="sym ${sym}"></span>` : ""}${title}</h3>${body}</section>`;
  const projs = [...d.byProj.entries()].sort((x,y) => y[1].n - x[1].n);
  $("#sum").innerHTML = [
    `<div><h2 style="font-size:20px">Resumo semanal${quemResumo() ? " · " + esc(quemResumo()) : ""}</h2><div class="meta">${d.list.length} atividades em ${d.byProj.size} ${d.byProj.size===1?"projeto":"projetos"}${mins ? " · " + hrs(mins) + " registradas" : ""}</div></div>`,
    sec("Principais atividades", li(projs.map(([p,x]) => `<li><b>${esc(p)}</b>: ${esc(x.itens.slice(-3).map(r => r.atividade).join("; "))}${x.n > 3 ? ` <span class="meta">(+${x.n-3})</span>` : ""}${x.min ? ` <span class="meta">· ${hrs(x.min)}</span>` : ""}</li>`))),
    sec("Entregas concluídas", li(d.entregas.map(r => `<li><b>${esc(r.projeto)}</b>: ${esc(r.resultado || r.atividade)}</li>`)), "concluida"),
    sec("Em andamento", li(d.andamento.map(x => `<li><b>${esc(x.last.projeto)}</b>: ${esc(x.last.atividade)}${x.last.proximo ? ` <span class="meta">→ ${esc(x.last.proximo)}</span>` : ""}</li>`)), "andamento"),
    sec("Aguardando retorno", li(d.aguardando.map(x => `<li><b>${esc(x.last.projeto)}</b>: ${esc(x.last.proximo || x.last.atividade)}${x.last.aguardandoDe ? ` <span class="meta">· de ${esc(x.last.aguardandoDe)}</span>` : ""}</li>`)), "aguardando"),
    sec("Pendências", li(d.pendencias.map(x => `<li><b>${esc(x.last.projeto)}</b>: ${esc(x.last.proximo)}${x.last.prazo ? ` <span class="meta">· até ${fmtShort(x.last.prazo)}</span>` : ""}</li>`)), "afazer"),
    sec("Dificuldades", li(d.dificuldades.map(r => `<li><b>${esc(r.projeto)}</b>: ${esc(r.impedimento)}</li>`))),
    sec("Alinhar com a supervisora", li(d.apoio.map(r => `<li><b>${esc(r.projeto)}</b>: ${esc(r.apoioMotivo || r.atividade)}${r.apoioResolvido ? ` <span class="meta">· resolvido${r.orientacao ? ": " + esc(r.orientacao) : ""}</span>` : ""}</li>`))),
  ].join("");
  $("#wk-out").value = weekText();
}
function weekText(){
  const d = weekData(), L = [];
  const bl = (title, arr) => { L.push("", title.toUpperCase()); if (!arr.length) L.push("• Nada nesta semana."); else arr.forEach(x => L.push("• " + x)); };
  L.push(`RESUMO SEMANAL${quemResumo() ? " · " + quemResumo().toUpperCase() : ""} · ${fmtShort(d.w0)} a ${fmtShort(d.w1)}/${d.w1.slice(0,4)}`);
  const mins = d.list.reduce((s,r) => s + (r.tempo||0), 0);
  L.push(`${d.list.length} atividades · ${d.entregas.length} concluídas · ${d.open.length} em aberto${mins ? " · " + hrs(mins) : ""}`);
  bl("Principais atividades", [...d.byProj.entries()].sort((x,y) => y[1].n - x[1].n).map(([p,x]) => `${p}: ${x.itens.slice(-3).map(r => r.atividade).join("; ")}${x.min ? " (" + hrs(x.min) + ")" : ""}`));
  bl("Entregas concluídas", d.entregas.map(r => `${r.projeto}: ${r.resultado || r.atividade}`));
  bl("Em andamento", d.andamento.map(x => `${x.last.projeto}: ${x.last.atividade}${x.last.proximo ? " → " + x.last.proximo : ""}`));
  bl("Aguardando retorno", d.aguardando.map(x => `${x.last.projeto}: ${x.last.proximo || x.last.atividade}${x.last.aguardandoDe ? " (de " + x.last.aguardandoDe + ")" : ""}`));
  bl("Pendências", d.pendencias.map(x => `${x.last.projeto}: ${x.last.proximo}${x.last.prazo ? " (até " + fmtShort(x.last.prazo) + ")" : ""}`));
  bl("Dificuldades", d.dificuldades.map(r => `${r.projeto}: ${r.impedimento}`));
  bl("Alinhar com a supervisora", d.apoio.map(r => `${r.projeto}: ${r.apoioMotivo || r.atividade}${r.apoioResolvido ? " (resolvido)" : ""}`));
  if (prioVisivel()) {
    const pr = $("#wk-prio").value.split("\n").map(s => s.replace(/^[•\-\*]\s*/, "").trim()).filter(Boolean);
    bl("Prioridades da próxima semana", pr);
  }
  return L.join("\n");
}

/* ---------- toast ---------- */
let tt;
function toast(m){ const t = $("#toast"); t.textContent = m; t.hidden = false; clearTimeout(tt); tt = setTimeout(() => t.hidden = true, 2400); }


/* ---------- início ---------- */
/* ---------- login ---------- */
function setupLogin(){
  $("#form-login").onsubmit = async e => {
    e.preventDefault();
    const email = $("#l-email").value.trim(), senha = $("#l-senha").value;
    if (!email || !senha) { mostrarErroLogin("Preencha o e-mail e a senha."); return; }
    const btn = $("#l-btn"); btn.disabled = true; btn.textContent = "Entrando…";
    try {
      await Armazenamento.entrar(email, senha);
      $("#l-senha").value = ""; $("#l-erro").hidden = true;
      await carregarDados();
    } catch (err) { mostrarErroLogin(err.message); }
    finally { btn.disabled = false; btn.textContent = "Entrar"; }
  };
  $("#btn-sair").onclick = async () => {
    await Armazenamento.sair();
    todos = []; recs = []; weeks = {}; empresas = []; carregado = false; filtroPessoa = null;
    render();
  };
}
function mostrarErroLogin(msg){ $("#l-erro").textContent = msg; $("#l-erro").hidden = false; }

// Lê tudo do armazenamento e desenha a tela.
async function carregarDados(){
  try { await Armazenamento.carregar(); carregado = true; sincronizar(); }
  catch (err) { banner(err.message); render(); }
}

/* ---------- início ---------- */
async function init(){
  $("#btn-csv").onclick = exportCsv;
  setupLogin();
  try {
    // Já tem alguém logado neste navegador? Então nem pede a senha.
    if (await Armazenamento.sessaoAtual()) await carregarDados();
    else render();
  } catch (err) { render(); mostrarErroLogin(err.message); }
  // Ao voltar para a aba do sistema, busca o que as colegas registraram.
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible" && Armazenamento.remoto && Armazenamento.usuario && !editingId) carregarDados();
  });
}
init();
