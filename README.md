# Lança — guia de instalação do zero

O Lança é um app de celular para registrar gastos direto na planilha de finanças. Ele tem duas partes:

| Parte | O que é | Onde fica |
|---|---|---|
| **Servidor** | Um Google Apps Script que lê e escreve na planilha | script.google.com, na conta Google dona da planilha |
| **App** | A tela que cada pessoa instala no celular | GitHub Pages: https://buenodroide.github.io/lanca/ |

Os arquivos do app **já estão neste repositório**. Siga os passos na ordem. São uns 15 minutos, uma vez só.

---

## Passo 1 — Criar o servidor (Apps Script)

Faça isto num computador, logado na **mesma conta Google dona da planilha**.

1. Abra **https://script.google.com** e clique em **Novo projeto**.
2. Clique em **Projeto sem título**, no alto, e renomeie para **Lança API**.
3. No editor aparece o arquivo `Código.gs` com algumas linhas. **Apague tudo** o que estiver nele.
4. Neste repositório, abra o arquivo **`backend/Code.gs`**, clique no botão **Copy raw file** (ícone de copiar) e cole no `Código.gs`.
5. Salve com **Ctrl+S**, ou pelo ícone de disquete.
6. No menu da esquerda, clique na **engrenagem (Configurações do projeto)**. Em *Fuso horário*, escolha **(GMT-03:00) Horário de Brasília – São Paulo**.

## Passo 2 — Preparar a planilha (rodar o setup)

1. Volte ao editor (ícone **< >**, no menu da esquerda).
2. Na barra de cima, ao lado do botão **Executar**, há uma lista de funções. Escolha **setup**.
3. Clique em **Executar**.
4. O Google pede autorização. Siga assim:
   - **Revisar permissões** → escolha sua conta.
   - Se aparecer “**O Google não verificou este app**”, clique em **Avançado** → **Acessar Lança API (não seguro)**. O app é seu, por isso o aviso.
   - Clique em **Permitir**.
5. Embaixo abre o **Registro de execução**. Devem aparecer estas mensagens:
   - `Usuário "admin" criado com a senha "lanca2026"`
   - `Separador decimal das fórmulas: ","` (ou `"."`)
   - `Aba ativa agora: Dez` (ou o mês atual)
   - `Pronto. Agora implante como App da Web.`
6. Na planilha passam a existir duas abas novas: **`_Lanca_Usuarios`** e **`_Lanca_Historico`**. Não apague nem renomeie essas abas.

## Passo 3 — Publicar o servidor (implantar)

1. No editor, clique em **Implantar** (azul, no canto superior direito) → **Nova implantação**.
2. Clique na **engrenagem** ao lado de “Selecionar tipo” → **App da Web**.
3. Preencha:
   - **Descrição:** `Lança v1`
   - **Executar como:** **Eu** (seu e-mail)
   - **Quem pode acessar:** **Qualquer pessoa**
4. Clique em **Implantar**. Se pedir autorização de novo, repita o item 4 do Passo 2.
5. Copie o **URL do app da Web**. Ele começa com `https://script.google.com/macros/s/` e termina em **`/exec`**. Guarde esse link.

> **Por que “Qualquer pessoa”?** Assim o app consegue falar com o servidor sem pedir login do Google. A proteção é o login do próprio Lança: senha guardada com criptografia, sessão assinada e bloqueio por 10 minutos após 8 senhas erradas.

## Passo 4 — Ligar o site (GitHub Pages)

1. Abra **https://github.com/Buenodroide/lanca** → **Settings** (aba no alto) → **Pages** (menu da esquerda).
2. Em **Build and deployment → Source**, deixe **Deploy from a branch**.
3. Em **Branch**, escolha **main** e **/ (root)** → **Save**.
4. Espere 1 a 2 minutos e recarregue a página. Deve aparecer: *Your site is live at* **https://buenodroide.github.io/lanca/**.

## Passo 5 — Informar o link do servidor ao app

Escolha **uma** das opções:

- **A) Gravar no repositório (recomendado).** Assim ninguém precisa digitar o link.
  1. No repositório, abra **`config.js`** → ícone de **lápis (Edit)**.
  2. Cole o link entre as aspas:
     ```js
     window.LANCA_API_URL = 'https://script.google.com/macros/s/SEU-CODIGO/exec';
     ```
  3. Clique em **Commit changes** → **Commit changes**.

- **B) Digitar no celular.** Se o `config.js` ficar vazio, o app pede o link na primeira abertura, em cada aparelho.

## Passo 6 — Instalar no celular

Abra **https://buenodroide.github.io/lanca/** no celular e toque em **Instalar o app**:

- **Android (Chrome):** abre a janela de instalação. Confirme em **Instalar**.
- **iPhone:** abra o link no **Safari**. O botão mostra o caminho: **Compartilhar** (quadrado com seta) → **Adicionar à Tela de Início** → **Adicionar**.

O ícone da lança aparece na tela inicial. Pelo ícone, o app abre em tela cheia e funciona sem internet.

## Passo 7 — Primeiro acesso

1. Entre com o usuário **admin** e a senha **lanca2026**.
2. Vá em **Config. → Alterar minha senha** e troque a senha.
3. Em **Config.**, escolha suas **5 categorias favoritas** e a **ordem das “Outras”**: planilha, alfabética ou mais recentes.
4. Em **Admin**, crie os outros usuários, por exemplo `marcelo` e `tata`, com uma senha inicial. Cada um pode trocar a própria senha depois.
5. **Teste:** lance **R$ 0,01** numa categoria e confira na planilha se a fórmula da célula terminou com `+0,01`. Se estiver certo, apague esse `+0,01` da fórmula.

---

## Como o app age na planilha

| Ação | O que acontece |
|---|---|
| **Gasto à vista** | Acrescenta `+valor` ao fim da fórmula da coluna **S** (Cartão de crédito), **U** (Pixb) ou **W** (Pixbt), na linha da categoria |
| **Compra parcelada** | Grava o valor total em **F16**, as parcelas em **G16**, a categoria em **H16** e a descrição em **J16** |
| **Parcelada com F16 ocupada** | Bloqueia com a mensagem “Uma compra parcelada ainda está sendo computada” |
| **Histórico** | Cada lançamento vira uma linha em `_Lanca_Historico`. O app mostra os últimos 40 dias, com filtro por forma de pagamento |

- **Aba usada:** a do mês seguinte, se já existir; senão, a do mês atual. Só contam abas com nome de 3 letras (Jan, Fev…). Abas como “Jan 2026” são ignoradas.
- **Reserva:** uma categoria só tem reserva quando o texto da coluna **B** é igual ao da **F** na mesma linha. Maiúsculas e espaços extras não contam.
- **Sem internet:** o lançamento fica numa fila no aparelho. Quando a conexão volta, o primeiro é enviado na hora e os demais a cada 3 minutos, sem pedir confirmação de novo. A fila aparece na aba **Histórico** e só anda com o app aberto.
- **Sem duplicidade:** cada lançamento tem um código único. Se a internet cair no meio e o app reenviar, a planilha registra uma vez só.
- **Permanecer conectado:** marcando a opção no login, a sessão dura 60 dias. Sem marcar, dura 12 horas ou até fechar o app.

## Manutenção

- **Mudou o `backend/Code.gs`?** Cole o código novo no Apps Script e vá em **Implantar → Gerenciar implantações → lápis → Versão: Nova versão → Implantar**. O link `/exec` continua o mesmo.
- **Mudou o `index.html`?** Aumente a versão em `sw.js` (`lanca-v1` → `lanca-v2`). Assim os celulares recebem a tela nova na próxima abertura com internet.
- **Esqueceu a senha do admin?** Outro administrador pode redefinir em **Admin**. Se não houver outro, apague a linha do `admin` na aba `_Lanca_Usuarios` e rode o **setup** de novo. Sem nenhum administrador, o setup recria o `admin` com a senha `lanca2026`.

## Problemas comuns

| Sintoma | Solução |
|---|---|
| “Rode a função setup()” | Faça o Passo 2 |
| O login fica girando ou dá “Sem conexão com o servidor” | Confira se o link termina em `/exec` e se a implantação está com acesso **Qualquer pessoa** |
| A página do GitHub dá erro 404 | Faça o Passo 4 e espere 2 minutos |
| Não aparece “Instalar” no iPhone | Abra o link no **Safari**, não em outro navegador |
| O microfone não funciona no iPhone | Abre um campo de texto: toque no microfone do teclado e fale o valor, por exemplo “quarenta e cinco e noventa” |

## Arquivos

| Arquivo | Para que serve |
|---|---|
| `index.html` | O app inteiro: telas, fila offline e botão Instalar o app |
| `config.js` | Link do servidor (`/exec`) |
| `manifest.webmanifest` | Nome, cores e ícones para instalação |
| `sw.js` | Guarda o app no aparelho para abrir sem internet |
| `icons/` | Ícones |
| `backend/Code.gs` | Código do servidor. O site não usa: é só para colar no Apps Script |
