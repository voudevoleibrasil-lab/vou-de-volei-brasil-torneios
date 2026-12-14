# Vou de Vôlei Brasil – Plataforma de Torneios

App (PWA para celular + site responsivo) para organizar torneios de futebol, futsal, vôlei de quadra, vôlei de areia, futevôlei, beach tennis, tênis, basquete e carimba: inscrições (também pelo app, opção escondida que a administração liga, com Pix da plataforma e repasse ao organizador), sorteio automático de grupos e chaves, jogos, classificação, chaveamento, estatísticas por atleta, craque da partida, destaques, fotos e vídeos, árbitros, mural de eventos, ranking de equipes e cobrança por evento.

O conceito completo e a proposta de preços estão em `docs/CONCEITO.md`. O mapa do código está em `docs/ARQUITETURA.md`, e o passo a passo para publicar na Google Play e na App Store está em `docs/PUBLICAR-NAS-LOJAS.md`. O guia ilustrado, editável no Word, para deixar tudo pronto do zero está em `docs/GUIA-ILUSTRADO-PASSO-A-PASSO.docx`.

© Antero Consultoria e Registro de Marcas. Todos os direitos reservados. O aviso de direitos aparece no rodapé de todas as telas do app (`index.html`); mantenha-o ao fazer alterações.

## 1. Testar agora (sem servidor)

Com `apiUrl` vazio em `js/config.js`, o app funciona em **modo local**: tudo fica salvo no navegador do aparelho.

- Abra a pasta num servidor simples, por exemplo: `python3 -m http.server 8080` dentro da pasta e acesse `http://localhost:8080`.
- Ou suba os arquivos no GitHub Pages (passo 2) e abra o link.
- Abrir o `index.html` direto (file://) também funciona, mas sem o modo app instalável.

No modo local você testa como organizador, com tudo liberado. A área de **Administração** só existe com o servidor ligado e uma conta da administração logada. Use **Meus torneios › Baixar backup / Restaurar backup** para guardar ou recuperar os dados.

## 2. Publicar o site (GitHub Pages)

1. Crie um repositório novo no GitHub (ex.: `torneios`).
2. Envie **todo o conteúdo desta pasta** (não a pasta em si) para a raiz do repositório. O `index.html` precisa continuar com esse nome exato.
3. Em *Settings › Pages*, escolha a branch `main` e a pasta `/ (root)`.
4. O site fica em `https://SEU-USUARIO.github.io/torneios/`. No celular, abra o link e use "Adicionar à tela inicial" para instalar como app.

## 3. Ligar o modo online (vários organizadores + cobrança)

Mesma base do portal do Maracanaú Master: Google Planilhas + Apps Script.

1. Crie uma planilha nova no Google Drive (ex.: "Torneios – Banco de dados").
2. Menu *Extensões › Apps Script*. Apague o conteúdo padrão.
3. Cole `apps-script/Code.gs` no arquivo `Code.gs`. Crie um arquivo `Pricing.gs` e cole `apps-script/Pricing.gs`.
4. Em *Configurações do projeto*, marque "Mostrar appsscript.json" e substitua pelo conteúdo de `apps-script/appsscript.json`.
5. No topo do `Code.gs`, preencha `PLATFORM_ADMIN_EMAIL` com o e-mail que você vai usar para se cadastrar no app. Quem se cadastrar no app com esse e-mail vira o **administrador principal**. A senha é você quem cria na tela de cadastro: ela não fica no código nem aparece em lugar nenhum; a planilha guarda só uma versão cifrada (hash com sal).
6. No menu da esquerda, em *Serviços* (o "+"), adicione **Drive API** (deixe o nome `Drive`). Ela é usada para deixar fotos, logos e regulamentos visíveis por link, como no portal do time. O `appsscript.json` já pede esse serviço.
7. Escolha a função `setup` e clique em *Executar* (autorize na primeira vez). Ela cria as abas Organizadores, Torneios, Atletas, Config, Inscricoes e Repasses (se a planilha já existe, rode `setup` de novo depois de colar o código novo: ele acrescenta as colunas e abas que faltam). Se quiser conferir o Drive, execute também `testDriveSharing`.
8. *Implantar › Nova implantação › App da Web*: Executar como **Eu**, Quem pode acessar **Qualquer pessoa**. Copie a URL que termina em `/exec`.
9. Cole essa URL em `js/config.js`, no campo `apiUrl`, e suba o `config.js` de novo no GitHub.
10. Opcional: em `billingContactWhatsapp`, coloque seu WhatsApp só com números (ex.: `5585999999999`) para o botão "Pedir liberação pelo WhatsApp" na aba Cobrança.

Depois de qualquer mudança no `Code.gs`, crie uma **nova implantação** (ou edite a atual escolhendo "Nova versão") e confira se a URL no `config.js` é a mesma.

## 4. Contas, teste de 10 dias e administração

- No cadastro, o organizador informa o **CPF ou CNPJ do responsável pelos eventos** (os dígitos são conferidos). O uso grátis (teste e eventos pequenos grátis) é um só por CPF/CNPJ: uma conta nova com um documento já usado não tem nada grátis. Contas antigas sem documento precisam informá-lo no painel antes de salvar eventos, e depois só a administração pode trocar. O documento não aparece nas páginas públicas.
- No cadastro, o organizador também precisa marcar a autorização de divulgação de imagens e o tratamento de dados pela LGPD. O app guarda a data do aceite e a versão do texto (`TERMS_VERSION` no `Code.gs`).
- O texto da página **Privacidade e LGPD** (`#/privacidade`) é um rascunho para você revisar. Quando mudar o texto, mude também `TERMS_VERSION`.
- Toda conta nova tem 10 dias com tudo liberado, mas só em eventos com até 5 equipes ou 10 atletas. Assim ninguém consegue rodar um evento grande de graça criando contas novas com outro nome e e-mail, e o CPF/CNPJ impede um teste novo para a mesma pessoa ou empresa. Eventos maiores pagam a taxa normal desde o primeiro dia. Os limites ficam em **Administração › Tabela de preços**. Depois do teste, eventos com até 4 equipes ou 8 atletas continuam grátis só com o básico (tabela, sorteio, resultados, destaques). Fotos e vídeos, árbitros e inscrição pelo app ficam para os eventos pagos.
- **Equipe da administração:** o administrador principal pode dar acesso a outras pessoas. A pessoa cria a conta dela no app, com a senha dela; depois, em **Administração › Equipe da administração**, você informa o e-mail e marca as áreas: Organizadores, Torneios e liberações, Tabela de preços e lucro, Pagamentos e repasses, e Equipe da administração (esta só o principal pode dar). Cada pessoa vê só as áreas que recebeu, e o servidor confere a permissão em toda ação. **Tirar acesso** vale na hora; a conta continua como organizador.
- Na tela de cadastro, se o CPF/CNPJ já tem conta, o app avisa e mostra só o começo do e-mail cadastrado (ex.: t***@g***.com), com o botão para entrar. A pessoa pode criar outra conta com outro e-mail, mas essa conta não tem teste grátis nem eventos grátis.
- **Excluir conta:** o organizador pode excluir a própria conta em **Meus torneios › Excluir minha conta**, confirmando a senha. Apaga torneios, inscrições e atletas dele e deixa só um código cifrado do CPF/CNPJ, para o uso grátis não voltar com um cadastro novo. A conta da administração principal não pode ser excluída por aí. As lojas de apps exigem essa opção.
- Em **Administração › Organizadores** você vê todas as contas com o CPF/CNPJ (e um aviso quando o mesmo documento está em mais de uma conta), dá mais 10 dias de teste, encerra o teste ou suspende uma conta.

## 5. Como funciona a cobrança

- O preço é calculado sozinho e aparece na aba **Cobrança** de cada torneio: mínimo de R$ 100 por evento, com até 8 equipes (ou 16 atletas em duplas, trios e simples) incluídos, e um valor fixo por equipe ou atleta a mais, com desconto para eventos grandes.
- Se a inscrição pelo app estiver ligada e o organizador usar, soma-se 5% do valor das inscrições (mínimo de R$ 4 por vaga).
- O torneio só fica visível ao público depois de liberado: no teste (eventos até 5 equipes ou 10 atletas), em eventos grátis ou quando você marca o torneio como *Pago* ou *Isento* em **Administração**.
- Se entrarem mais equipes depois de pago, só a diferença volta a ficar pendente.
- Os preços podem ser mudados em **Administração › Tabela de preços**, sem mexer no código.
- **Pix da plataforma:** a chave `voudevoleibrasil@gmail.com` já vem cadastrada como padrão (`adminPixKey` em `js/pricing.js`) e pode ser trocada em **Administração › Tabela de preços**. Quando há valor a pagar, a aba Cobrança mostra o QR Code e o Pix copia e cola com o valor exato e o código do torneio. O nome do titular (Tiago Antero Batista) e a cidade (Fortaleza) já estão cadastrados (`adminPixName` e `adminPixCity`) e entram no QR Code; também podem ser trocados pelo painel.
- A conferência do Pix e a liberação continuam manuais: você vê o pagamento no banco e marca o torneio como *Pago* em **Administração**. A cobrança automática fica para quando você escolher um provedor de pagamento.
- Dentro dos apps da Google Play e da App Store, o Pix da taxa e o botão de cobrança pelo WhatsApp ficam escondidos, por causa das regras de pagamento das lojas (veja `docs/PUBLICAR-NAS-LOJAS.md`). O organizador paga pelo site.

## 6. Inscrição das equipes pelo app (escondida)

- A opção vem **desligada**. Enquanto estiver assim, os organizadores não veem nada sobre ela. Para ligar, vá em **Administração › Tabela de preços**, marque "Ligar a inscrição das equipes pelo app" e confira a chave Pix da plataforma, o nome do titular e a cidade.
- Ligada, o organizador ativa a opção na seção **Inscrições** do torneio, com o valor, o número de vagas, o prazo e a chave Pix dele **só para receber o repasse**.
- Na página pública aparece **Inscrever equipe**: a equipe paga no **Pix da plataforma** (QR Code e copia e cola), preenche nome, logo, responsável e atletas, marca a autorização de LGPD e imagem e envia o comprovante.
- O organizador vê as inscrições e aprova ou recusa as equipes. A conferência do pagamento é sua: em **Administração › Repasses das inscrições pelo app** você vê, por evento, o comprovante de cada equipe e confirma o pagamento.
- No mesmo quadro aparecem o total arrecadado, a taxa do evento que fica retida, o que já foi retido e repassado, e o **líquido a repassar**. Você faz o Pix ao organizador e clica em **Registrar repasse**: a taxa retida entra como paga no evento. Equipes recusadas que já pagaram aparecem como "a devolver".
- Em eventos isentos ou cobertos pelo teste grátis, só a taxa da inscrição pelo app é retida.
- O app não move dinheiro sozinho: os Pix (de entrada e de repasse) são feitos por você, fora do app. A aba **Repasses** da planilha guarda cada repasse registrado.
- No modo online, os dados ficam na aba **Inscricoes** da planilha e os comprovantes numa pasta privada do Drive. Ao excluir um torneio, as inscrições dele também são apagadas.

## 7. Arquivos e limites

- Modo local: fotos, logos e regulamentos até 1,2 MB cada, guardados no aparelho. Para vídeos, cole o link do YouTube ou do Google Drive.
- Modo online: arquivos até 10 MB no Google Drive (comprovantes até 5 MB).

## 8. Pastas do projeto

| Pasta / arquivo | O que é |
|---|---|
| `index.html` | página única do app |
| `js/sports.js` | regras de cada esporte (pontuação, sets, estatísticas, prêmios) |
| `js/engine.js` | sorteio, tabela de jogos, classificação, chave, destaques, ranking |
| `js/pricing.js` | cálculo de preços (idêntico a `apps-script/Pricing.gs`; se mudar um, copie para o outro) |
| `js/store.js`, `js/api.js` | dados locais ou online |
| `js/media.js` | fotos, vídeos, PDF e Pix (QR Code) |
| `js/ui/*` | telas (site, torneio, fotos e árbitros, inscrições) |
| `js/config.js` | nome do app, URL do servidor, WhatsApp de cobrança |
| `js/platform.js` | descobre se o app está no navegador ou nos apps das lojas (lá, esconde o pagamento da taxa) |
| `js/app.js` | rotas e ligação dos botões e formulários |
| `css/app.css` | visual |
| `apps-script/` | servidor (Google Apps Script) |
| `assets/` | logo e ícones do app |
| `manifest.webmanifest`, `sw.js` | instalação como app no celular |
| `lojas/` | arquivos para a Google Play e a App Store (configurações, imagens e textos) |
| `docs/` | conceito, arquitetura do código e passo a passo das lojas |
