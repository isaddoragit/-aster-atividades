/* =====================================================================
   exemplos.js — registros de exemplo
   ---------------------------------------------------------------------
   Na primeira vez que o sistema abre (sem nenhum dado salvo), ele mostra
   estes registros para você ver tudo funcionando. Eles aparecem com a
   etiqueta "exemplo" e somem quando você clica em "Remover exemplos".
   ===================================================================== */
function registrosDeExemplo(){
  const t = today(), m = monday(t), D = n => addDays(m, n), now = Date.now();
  const base = [
    {data:D(-3), projeto:"Escritório Contábil Andrade", setor:"Departamento Pessoal", tipo:"Entrevista", atividade:"Entrevista com a coordenadora do DP sobre admissões", resultado:"Etapas da admissão listadas; 3 gargalos", status:"concluida", proximo:"", tempo:120},
    {data:D(0), projeto:"Escritório Contábil Andrade", setor:"Departamento Pessoal", tipo:"Fluxograma", atividade:"Desenho do fluxograma de admissão (AS IS)", resultado:"Primeira versão do fluxo", status:"andamento", proximo:"Validar fluxo com a coordenadora do DP", prazo:D(4), tempo:240, demanda:"ex-adm"},
    {data:D(0), projeto:"Grupo Vale Verde", setor:"Financeiro", tipo:"Análise de documentos", atividade:"Análise das planilhas de contas a pagar", resultado:"Retrabalho na conciliação identificado", status:"aguardando", aguardandoDe:"Marcos (financeiro): extratos de outubro", proximo:"Cobrar extratos e concluir análise", tempo:120},
    {data:D(1), projeto:"Grupo Vale Verde", setor:"Diretoria", tipo:"Política / procedimento", atividade:"Redação da política de aprovação de pagamentos", resultado:"", status:"andamento", proximo:"Definir alçadas de aprovação", impedimento:"Não há limites de valor definidos pela diretoria", apoio:true, apoioMotivo:"Sugerir alçadas ou levar a questão ao cliente?", tempo:180},
    {data:D(1), projeto:"Escritório Contábil Andrade", setor:"Fiscal", tipo:"Reunião de alinhamento", atividade:"Reunião de alinhamento com o sócio sobre o cronograma", resultado:"Cronograma do Fiscal aprovado", status:"concluida", tempo:60},
    {data:D(2), projeto:"Clínica Bem Estar", setor:"", tipo:"Relatório", atividade:"Relatório de diagnóstico inicial", resultado:"", status:"afazer", proximo:"Montar estrutura do relatório", prazo:D(6)},
  ];
  return base.map((r, i) => ({aguardandoDe:"", prazo:"", impedimento:"", apoio:false, apoioMotivo:"", orientacao:"", apoioResolvido:false, tempo:0, setor:"", ...r, id:"ex"+i, demanda:r.demanda || "ex"+i, criadoEm: now + i, exemplo:true}));
}
