# Diário da Consultoria

Sistema web para a equipe da consultoria registrar as atividades do dia, acompanhar o que está em aberto e montar o resumo da semana para a supervisora.

Feito com **HTML, CSS e JavaScript puro**, sem instalar nada. Nas próximas etapas ele vai ganhar banco de dados e login com o **Supabase**, e será publicado na internet pela **Vercel**.

---

## Em que etapa estamos

| Etapa | O que é | Situação |
|---|---|---|
| 1. Interface | As telas: Registrar, Painel e Semana | ✅ Pronta |
| 2. Funcionalidades | Salvar, editar, filtrar, resumo semanal, exportar CSV | ✅ Pronta (salvando só no navegador) |
| 3. Banco de dados | Guardar os registros no Supabase, para todas verem | ⏳ Próxima |
| 4. Login e permissões | Cada colaboradora vê e edita os seus; a supervisora vê todos | ⏳ |
| 5. Publicação | Colocar no ar com um link, pela Vercel | ⏳ |

> **Importante nesta fase:** os registros ficam guardados **só no navegador de quem usa** (no `localStorage`). Serve para testar. Se você limpar os dados do navegador ou trocar de computador, eles não vão junto. Isso muda na etapa 3.

---

## Como abrir no seu computador

1. Baixe o projeto: no GitHub, clique no botão verde **Code** e depois em **Download ZIP**. Descompacte a pasta.
2. Dê dois cliques no arquivo **`index.html`**. Ele abre no navegador.

Pronto, não precisa instalar nada.

**Dica (opcional):** se usar o editor **VS Code**, instale a extensão **Live Server**, clique com o botão direito no `index.html` e escolha **Open with Live Server**. Assim a página recarrega sozinha toda vez que você salvar um arquivo.

---

## O que o sistema faz

**Aba Registrar**
- Formulário de uma atividade: data, empresa, tipo, o que foi feito, resultado, status, próximo passo e prazo.
- **Links do Jira e do Lucid** (opcionais): cole o link da tarefa no Jira ou do fluxo no Lucid. O diário não guarda arquivos; ele aponta para onde o arquivo está. No Painel o link vira um botão que abre direto.
- Campos extras: pedir apoio da supervisora, dificuldade, setor e tempo dedicado.
- Data e empresa continuam preenchidas para o próximo registro (agiliza quando você registra várias coisas do mesmo cliente).
- Ao lado: o que você já registrou hoje, as demandas em aberto (para **continuar** uma delas) e a lista de **Empresas**.

### Como cuidar da lista de empresas (sem mexer no código)
O sistema já começa com as empresas atuais da Aster: **ALM, CONECT, DOMINUS, IN9VE, NETONDA e TRÂMITES** (ficam em `EMPRESAS_INICIAIS`, no `js/utilidades.js`). Depois disso, a lista é cuidada pela própria tela:

- **Entrou uma empresa nova:** no campo **Empresa**, escolha a última opção, **+ Nova empresa…**, digite o nome e clique em **Adicionar** (ou aperte Enter). Ela já fica escolhida e passa a aparecer na lista para todo registro.
- **Nome errado ou mudou:** no cartão **Empresas**, clique em **Renomear**. O nome muda na lista e também nos registros antigos dessa empresa.
- **Contrato encerrado:** clique em **Remover** (e depois em **Confirmar**). Ela sai da lista de escolha, mas os registros antigos continuam no histórico com o nome dela.

**Aba Painel**
- Números do dia e da semana (clique num número para filtrar a lista).
- Filtros por período, projeto, setor, status e busca por palavra.
- Lista agrupada por data ou por projeto. Clique num registro para ver detalhes, editar ou excluir.
- **Precisa de atenção:** pedidos de apoio, esperas de 5 dias ou mais e prazos vencidos.
- **Pendências:** os próximos passos de tudo que ainda não foi concluído.
- **Exportar CSV:** baixa uma planilha com todos os registros (abre no Excel).

**Aba Semana**
- Resumo da semana organizado: principais atividades, entregas, em andamento, aguardando, pendências, dificuldades e o que alinhar com a supervisora.
- Campo de prioridades da próxima semana (vem sugerido, você edita).
- Botão **Copiar resumo** para colar no e-mail ou WhatsApp.

### O que é uma "demanda"
Um assunto que dura vários dias (ex.: "Fluxograma de admissão do cliente X"). Cada registro novo sobre o mesmo assunto, feito pelo botão **Atualizar** / **Continuar**, fica ligado aos anteriores. A demanda está em aberto enquanto o registro mais recente não for **Concluída**.

---

## Como os arquivos estão organizados

```
index.html            → a estrutura da página (textos, botões, campos)
css/
  estilo.css          → a aparência (cores, tamanhos, layout no celular)
img/
  aster-flor.svg      → o logo da Aster (flores de pontos)
js/
  utilidades.js       → ferramentas pequenas: datas, listas fixas
  exemplos.js         → os registros de exemplo da primeira vez
  armazenamento.js    → ONDE os dados são salvos (hoje: navegador)
  app.js              → o funcionamento das três abas
```

Pense assim:
- **HTML** é o esqueleto: diz *o que existe* na página.
- **CSS** é a roupa: diz *como aparece*.
- **JavaScript** é o movimento: diz *o que acontece* quando alguém clica, digita ou salva.

Os arquivos de JavaScript são carregados **nesta ordem** (no fim do `index.html`), porque cada um usa o que veio antes:
`utilidades.js` → `exemplos.js` → `armazenamento.js` → `app.js`.

### Por que o `armazenamento.js` é separado
Toda leitura e gravação de dados passa por ele, com cinco funções: `carregar`, `adicionar`, `atualizar`, `remover` e `salvarSemana`. Na etapa 3 a gente troca **só o miolo dessas funções** para falar com o Supabase, e o resto do sistema continua igual. É como trocar a gaveta onde se guardam os papéis sem mudar o jeito de preenchê-los.

---

## Mudanças fáceis para treinar

Abra o arquivo, mude, salve e recarregue a página (F5).

- **Trocar os tipos de atividade:** em `js/utilidades.js`, edite a lista `TIPOS`.
- **Trocar as opções de tempo:** em `js/utilidades.js`, edite `TEMPOS` (minutos e texto do botão).
- **Mudar a cor principal:** em `css/estilo.css`, no começo, mude `--accent:#C8195E;` (o magenta da Aster) para outra cor. As cores das flores do logo estão logo abaixo (`--aster-magenta`, `--aster-laranja`, `--aster-dourado`).
- **Trocar o logo:** o desenho das flores está no `index.html` (dentro de `<svg>`) e também em `img/aster-flor.svg` (ícone da aba do navegador).
- **Mudar o título:** em `index.html`, procure "Diário da Consultoria".
- **Começar do zero (apagar tudo deste navegador):** abra o navegador em modo anônimo, ou clique em **Remover exemplos** e apague os seus registros.

---

## Próximos passos

**Etapa 3: Supabase.** Você vai criar uma conta gratuita em [supabase.com](https://supabase.com) (eu te guio clique a clique, você nunca precisa me passar senha). Lá criamos a tabela `registros` e eu reescrevo o `js/armazenamento.js` para usar o banco.

**Etapa 4: login.** Cada pessoa entra com o próprio e-mail. Colaboradoras registram e veem o que é delas; a supervisora vê tudo e registra orientações.

**Etapa 5: Vercel.** Ligamos este repositório à Vercel e o sistema ganha um endereço na internet. Cada mudança aprovada aqui no GitHub vai ao ar sozinha.
