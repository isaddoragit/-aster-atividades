# Diário da Consultoria

Sistema web para a equipe da consultoria registrar as atividades do dia, acompanhar o que está em aberto e montar o resumo da semana para a supervisora.

Feito com **HTML, CSS e JavaScript puro**, sem instalar nada. Os dados ficam no **Supabase** (banco de dados e login) e o site será publicado pelo **GitHub Pages**. Tudo no plano **gratuito**.

---

## Em que etapa estamos

| Etapa | O que é | Situação |
|---|---|---|
| 1. Interface | As telas: Registrar, Painel e Semana | ✅ Pronta |
| 2. Funcionalidades | Salvar, editar, filtrar, resumo semanal, exportar CSV | ✅ Pronta |
| 3. Banco de dados | Registros no Supabase, com login por e-mail e senha; a equipe toda vê | ✅ Pronta |
| 4. Papéis | Colaboradora edita só o seu; supervisora vê tudo, orienta e resolve apoios | 🛠️ Código pronto; falta rodar o `supabase/02-papeis.sql` ([passo a passo](supabase/PASSO-A-PASSO.md#etapa-4-papéis)) |
| 5. Publicação | No ar pelo GitHub Pages: https://isaddoragit.github.io/-aster-atividades/ | ✅ Pronta |

> **Dois modos:** enquanto o arquivo `js/config.js` estiver vazio, o sistema funciona no **modo local** (salva só no navegador, sem login, bom para testar). Quando ele tiver o endereço e a chave do Supabase, o sistema pede login e salva no banco.

### Quanto custa
Nada. **Supabase Free**: 500 MB de banco (anos de registros para 3 pessoas), sem cartão. Se ninguém usar o sistema por 7 dias seguidos, o projeto "dorme"; é só abrir o painel do Supabase e clicar em **Restore**, sem perder nada. **GitHub Pages**: gratuito para repositórios públicos. Só o código fica público; os registros ficam no Supabase, protegidos por login.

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
  exemplos.js         → os registros de exemplo (só no modo local)
  config.js           → endereço e chave pública do Supabase
  armazenamento.js    → modo local: salva no navegador
  armazenamento-supabase.js → modo banco: salva no Supabase, com login
  app.js              → o funcionamento das telas (entrar e as três abas)
supabase/
  01-tabelas.sql      → cria as tabelas e as regras de segurança no banco
  02-papeis.sql       → papéis de colaboradora e supervisora (etapa 4)
  PASSO-A-PASSO.md    → como configurar o Supabase pelo celular
```

Pense assim:
- **HTML** é o esqueleto: diz *o que existe* na página.
- **CSS** é a roupa: diz *como aparece*.
- **JavaScript** é o movimento: diz *o que acontece* quando alguém clica, digita ou salva.

Os arquivos de JavaScript são carregados **nesta ordem** (no fim do `index.html`), porque cada um usa o que veio antes:
a biblioteca do Supabase → `utilidades.js` → `exemplos.js` → `config.js` → `armazenamento.js` → `armazenamento-supabase.js` → `app.js`.

### Por que o `armazenamento.js` é separado
Toda leitura e gravação de dados passa pelo objeto `Armazenamento`, com as mesmas funções nos dois modos (`carregar`, `adicionar`, `atualizar`, `remover`, `salvarSemana`, `salvarEmpresas`, `renomearEmpresa`, além de `entrar` e `sair`). O `app.js` não sabe se está falando com o navegador ou com o Supabase. É como trocar a gaveta onde se guardam os papéis sem mudar o jeito de preenchê-los. Quem escolhe a gaveta é a última linha do `armazenamento-supabase.js`: se o `config.js` estiver preenchido, usa o banco.

### Segurança, em uma frase
A chave que vai no `config.js` é pública de propósito; quem protege os dados é o **login** mais as **regras de segurança (RLS)** do `supabase/01-tabelas.sql`: sem entrar com e-mail e senha, o banco não mostra nem grava nada. Nunca coloque no site a chave **secret/service_role** nem a senha do banco.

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

## Quem pode fazer o quê

| | Colaboradora | Supervisora |
|---|---|---|
| Ver os registros de toda a equipe | ✅ | ✅ |
| Registrar as próprias atividades | ✅ | ✅ |
| Editar e excluir | só os próprios | só os próprios |
| Registrar orientação num pedido de apoio | – | ✅ (de qualquer pessoa) |
| Marcar apoio como resolvido | nos próprios | ✅ (de qualquer pessoa) |
| Prioridades da semana | escreve as suas, lê as das colegas | lê as de todas |

No **Painel** e na **Semana** tem o menu **Pessoa**: "Toda a equipe" ou uma pessoa só. A colaboradora abre vendo o que é dela; a supervisora abre vendo a equipe toda. Quem garante essas regras é o banco (`supabase/02-papeis.sql`); a tela só esconde os botões que não funcionariam.

**Mudar o papel de alguém ou o nome que aparece:** no Supabase, **Table Editor → perfis**, na linha da pessoa: `papel` = `colaboradora` ou `supervisora`; `nome` = como ela aparece no sistema.

## Próximos passos

- Rodar o `supabase/02-papeis.sql` e marcar a supervisora ([passo a passo](supabase/PASSO-A-PASSO.md#etapa-4-papéis)).
- Ideias para depois: lembrete para registrar no fim do dia, exportar o resumo da semana em PDF, gráfico de horas por empresa.
