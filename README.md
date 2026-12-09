# Lança – app instalável

Lançamento rápido de gastos na planilha de finanças. Esta pasta é a **versão instalável** (GitHub Pages) do app. Ela conversa com o Apps Script "Lança API", que lê e escreve na planilha.

## Arquivos
| Arquivo | Para que serve |
|---|---|
| `index.html` | O app: lançamento, compra parcelada, histórico, configurações, admin e botão **Instalar o app** |
| `config.js` | Link do servidor (Apps Script), o que termina em `/exec` |
| `manifest.webmanifest` | Nome, cores e ícones para instalar no celular |
| `sw.js` | Guarda a tela no aparelho para abrir sem internet e permitir a instalação |
| `icons/` | Ícones do app |
| `backend/Code.gs` | Código do Apps Script. **Não é usado pelo site**: cole no projeto "Lança API" em script.google.com |

## Link do servidor
Em `config.js` fica `window.LANCA_API_URL = '...'`: é o link da implantação do Apps Script, o que termina em `/exec`. Se estiver vazio, o app pede o link na primeira abertura. Ao publicar uma **Nova versão** na mesma implantação, o link não muda.

## Backend (uma vez)
1. Em script.google.com, crie o projeto **Lança API**, cole `backend/Code.gs` e ajuste o fuso para São Paulo.
2. Execute a função **setup**. Ela cria as abas `_Lanca_Usuarios` e `_Lanca_Historico` e o usuário **admin** com a senha **lanca2026**.
3. Vá em **Implantar → Nova implantação → App da Web**, com *Executar como: Eu* e *Quem pode acessar: Qualquer pessoa*. Copie o link `/exec` para `config.js`.

## Instalar no celular
- **Android (Chrome):** abra o endereço do app › **Instalar o app** (ou menu ⋮ › Instalar app).
- **iPhone (Safari):** abra o endereço › **Instalar o app** mostra o passo a passo: Compartilhar › **Adicionar à Tela de Início**.

## Atualizar a tela
Ao trocar o `index.html`, aumente a versão em `sw.js` (`lanca-v1` → `lanca-v2`). Assim os celulares recebem a tela nova.

## Como o app age na planilha
- **Gasto à vista:** acrescenta `+valor` à fórmula da coluna S (Cartão de crédito), U (Pixb) ou W (Pixbt), na linha da categoria.
- **Compra parcelada:** grava o valor em F16, as parcelas em G16, a categoria em H16 e a descrição em J16. Se F16 já estiver preenchida, o app bloqueia com a mensagem “Uma compra parcelada ainda está sendo computada”.
- **Aba usada:** a do mês seguinte, se existir; senão, a do mês atual. Só contam nomes de 3 letras; abas como “Jan 2026” são ignoradas.
- **Reserva:** só existe quando o texto da coluna B é igual ao da F na mesma linha.
- **Sem internet:** os lançamentos entram numa fila guardada no aparelho. Quando a conexão volta, o primeiro é enviado na hora e os demais a cada 3 minutos, sem nova confirmação. A fila só anda com o app aberto.
