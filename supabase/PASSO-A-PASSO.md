# Ligar o Diário ao Supabase (pelo iPhone)

Leva uns 10 minutos. Você só precisa estar logada no painel do Supabase, no projeto **Aster**.

> **Nunca** copie nem envie para ninguém a senha do banco nem a chave **secret** (ou **service_role**). Nada aqui precisa delas.

---

## Parte 1. Criar as tabelas (copiar e colar)

1. Abra este link no Safari: **[01-tabelas.sql (texto puro)](https://raw.githubusercontent.com/isaddoragit/-aster-atividades/main/supabase/01-tabelas.sql)**.
   Toque e segure no texto, escolha **Selecionar Tudo** e depois **Copiar**.
2. Volte ao painel do Supabase. Toque no menu **☰** (canto de cima, à direita) e escolha **SQL Editor**.
3. Se não abrir uma área em branco, toque em **+** ou **New query**.
4. Toque dentro da área de texto, segure e escolha **Colar**.
5. Toque em **Run** (rodar).
   - Se aparecer um aviso dizendo que a consulta tem operações "destrutivas" (destructive), pode confirmar em **Run this query**. O arquivo só apaga regras antigas dele mesmo para recriá-las; não apaga dados.
6. Deve aparecer **Success. No rows returned**. Pronto!
7. Para conferir: menu **☰** → **Table Editor**. Devem aparecer as tabelas **empresas**, **registros** e **semanas**. Em **empresas** estão as 6 empresas da Aster.

---

## Parte 2. Fechar a porta para estranhos

Só quem você cadastrar vai conseguir entrar.

1. Menu **☰** → **Authentication**.
2. Procure **Sign In / Providers** (às vezes aparece como **Providers** ou dentro de **Configuration**).
3. Desligue a opção **Allow new users to sign up** (permitir que novos usuários se cadastrem) e toque em **Save**.
4. Ainda em **Sign In / Providers**, confira se **Email** está ligado (é o padrão).

---

## Parte 3. Cadastrar quem vai usar

Faça isso para você e para cada colega.

1. Menu **☰** → **Authentication** → **Users**.
2. Toque em **Add user** → **Create new user**.
3. Preencha o **e-mail** e uma **senha** (mínimo 6 caracteres).
4. Deixe marcado **Auto Confirm User** (assim não precisa confirmar por e-mail).
5. Toque em **Create user**.

Depois, passe para cada colega o e-mail e a senha dela por um canal seu (WhatsApp, pessoalmente). Não precisa me mandar.

---

## Parte 4. Pegar o endereço e a chave pública

1. Toque na **engrenagem** (Project Settings). No celular, ela fica no menu **☰**, lá embaixo.
2. Em **Data API** (ou **API**), copie a **Project URL**. Ela parece com `https://abcdefghijkl.supabase.co`.
3. Em **API Keys**, copie a chave **Publishable key** (começa com `sb_publishable_`).
   Se só aparecer a aba **Legacy API keys**, copie a chave **anon public**.
4. Me mande esses **dois** valores no chat. Eles são públicos por natureza (vão dentro do site), então pode mandar sem medo. Eu coloco no `js/config.js`.

---

## Se algo der errado

- **"permission denied" ou nada aparece depois de entrar:** rode de novo a Parte 1 (pode rodar quantas vezes quiser).
- **"E-mail ou senha incorretos":** confira em Authentication → Users se o e-mail está lá. Para trocar a senha de alguém: toque no usuário → **Send password recovery** ou apague e crie de novo.
- **O projeto "dormiu" (paused):** acontece se ninguém usar por 7 dias. No painel, toque em **Restore project**. Nada se perde.

---

## Etapa 4: papéis

Depois do PR da etapa 4 aprovado:

1. Abra **[02-papeis.sql (texto puro)](https://raw.githubusercontent.com/isaddoragit/-aster-atividades/main/supabase/02-papeis.sql)**, selecione tudo e copie.
2. No Supabase: **☰ → SQL Editor → New query**, cole e toque em **Run**. Se aparecer o aviso de operação "destructive", confirme (não apaga dados). Deve aparecer **Success**.
3. Cadastre a supervisora, se ainda não cadastrou (Parte 3 acima).
4. **☰ → Table Editor → perfis**. Aparece uma linha por pessoa cadastrada.
   - Na linha da supervisora, toque na célula **papel** e troque para `supervisora`.
   - Se quiser, preencha **nome** de cada pessoa (ex.: "Isa"). É como o nome aparece no sistema; vazio, aparece o começo do e-mail.
   - Toque em **Save**.
5. Pronto. Quem estiver com o sistema aberto só precisa recarregar a página.

Colegas cadastradas depois entram automaticamente como **colaboradora**.
