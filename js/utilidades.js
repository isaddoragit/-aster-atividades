/* =====================================================================
   utilidades.js — ferramentas pequenas usadas no sistema todo
   ---------------------------------------------------------------------
   Aqui ficam:
   - atalhos ($ para achar um elemento na página, esc para proteger texto);
   - as LISTAS FIXAS do sistema (tipos de atividade, status, tempos);
   - funções de DATA (hoje, segunda-feira da semana, formatar 03/12...).

   Datas são guardadas como texto no formato "AAAA-MM-DD"
   (ex.: "2026-12-03"). Esse formato tem uma vantagem: comparar
   textos já compara as datas ("2026-12-01" < "2026-12-03").
   ===================================================================== */

/* $("#id") devolve o elemento da página com aquele id. */
const $ = s => document.querySelector(s);

/* esc() troca caracteres especiais (<, >, &, aspas) por códigos seguros.
   Use SEMPRE que for colocar na página um texto digitado por alguém:
   assim ninguém consegue "injetar" código no site. */
const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));

/* ---------- listas fixas (pode editar à vontade) ---------- */
// Empresas que já vêm cadastradas na primeira vez que o sistema abre.
// Depois disso, a lista é cuidada pela própria tela (cartão "Empresas"),
// então mudar aqui só afeta quem ainda não abriu o sistema.
const EMPRESAS_INICIAIS = ["IN9VE","DOMINUS","TRÂMITES","NETONDA","ALM","CONECT"];
// Tipos de atividade que aparecem como botões no formulário.
const TIPOS = ["Entrevista","Mapeamento de processo","Fluxograma","Política / procedimento","Análise de documentos","Reunião de alinhamento","Acompanhamento","Relatório","Outro"];
// Opções de tempo dedicado: [minutos, texto do botão].
const TEMPOS = [[30,"30 min"],[60,"1 h"],[120,"2 h"],[240,"Meio dia"],[480,"Dia todo"]];
// Status possíveis: código guardado → texto mostrado.
const STATUS = {concluida:"Concluída",andamento:"Em andamento",aguardando:"Aguardando retorno",afazer:"A fazer"};
const MESES = ["jan","fev","mar","abr","mai","jun","jul","ago","set","out","nov","dez"];
const DIAS = ["dom","seg","ter","qua","qui","sex","sáb"];

/* ---------- datas ---------- */
// Converte um objeto Date em "AAAA-MM-DD".
const iso = d => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
// O caminho inverso: "AAAA-MM-DD" → Date.
const parse = s => { const [y,m,d] = s.split("-").map(Number); return new Date(y, m-1, d); };
// Data de hoje.
const today = () => iso(new Date());
// Soma (ou subtrai, com n negativo) dias a uma data.
const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate()+n); return iso(d); };
// Segunda-feira da semana da data informada (a semana vai de seg a dom).
const monday = s => { const d = parse(s); const w = (d.getDay()+6)%7; d.setDate(d.getDate()-w); return iso(d); };
// "qui, 3 dez"
const fmt = s => { const d = parse(s); return `${DIAS[d.getDay()]}, ${d.getDate()} ${MESES[d.getMonth()]}`; };
// "03/12"
const fmtShort = s => { const d = parse(s); return `${String(d.getDate()).padStart(2,"0")}/${String(d.getMonth()+1).padStart(2,"0")}`; };
// Quantos dias entre duas datas.
const daysBetween = (a, b) => Math.round((parse(b) - parse(a)) / 864e5);
// Minutos → "1,5 h" ou "30 min".
const hrs = m => m >= 60 ? (Math.round(m/6)/10).toString().replace(".",",") + " h" : m + " min";
