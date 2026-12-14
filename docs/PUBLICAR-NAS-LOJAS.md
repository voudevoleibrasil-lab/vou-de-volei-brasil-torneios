# Passo a passo: publicar o app na Google Play e na App Store

© Antero Consultoria e Registro de Marcas. Todos os direitos reservados.

O app já é um PWA (funciona no navegador e pode ser instalado na tela inicial). Este guia mostra como transformar o mesmo app em:

- **Android (Google Play):** um app que abre o site dentro do Chrome, sem barra de endereço (Trusted Web Activity). Toda atualização feita no site aparece no app na hora, sem enviar versão nova para a loja.
- **iPhone (App Store):** um app com os arquivos dentro do pacote (Capacitor). Para mudanças no app do iPhone, é preciso gerar e enviar uma versão nova.

Os valores de taxas e regras abaixo foram conferidos na preparação deste pacote. Confirme nas páginas das lojas no dia de publicar, porque elas mudam.

---

## 0. O que só você pode fazer

Estas etapas são pessoais: pedem seus dados, aceite de termos, pagamento ou assinatura digital. Ninguém pode fazer por você.

| Etapa | Google Play | App Store |
|---|---|---|
| Criar a conta de desenvolvedor e aceitar os termos | Play Console | Apple Developer Program |
| Pagar a taxa | US$ 25, uma vez só | US$ 99 por ano |
| Verificar identidade | Documento e, para empresa, dados da empresa | Pessoa física com seu Apple ID; empresa precisa do número D-U-N-S (gratuito, leva alguns dias) |
| Guardar a chave de assinatura do app | Arquivo `.keystore` e senhas | Certificados no Xcode ou na conta Apple |
| Preencher declarações (segurança dos dados, classificação etária, conteúdo) | Play Console | App Store Connect |
| Enviar para análise e publicar | Play Console | App Store Connect |

Dica: se o app vai ser da empresa, crie as contas no nome da empresa desde o início. Transferir depois dá trabalho.

---

## 1. Antes de tudo (vale para as duas lojas)

1. **Site publicado com o modo online ligado.** Siga o README (seções 2 e 3). As lojas não aceitam app que só funciona em modo local de teste.
2. **Endereço próprio (domínio) recomendado.** O Android exige um arquivo de verificação em `https://SEU-DOMINIO/.well-known/assetlinks.json`, na raiz do endereço. Num repositório comum do GitHub Pages (`usuario.github.io/torneios`) a raiz não é sua. Escolha uma destas opções:
   - Ligar um domínio próprio ao GitHub Pages (ex.: `torneios.voudevoleibrasil.com.br`), em *Settings › Pages › Custom domain*; ou
   - Publicar o app num repositório chamado exatamente `SEU-USUARIO.github.io`, que responde na raiz.
   Nos dois casos, crie na raiz do repositório um arquivo vazio chamado `.nojekyll`. Sem ele, o GitHub esconde a pasta `.well-known`.
3. **Política de privacidade no ar:** `https://SEU-DOMINIO/#/privacidade` (já existe no app).
4. **Exclusão de conta dentro do app:** já existe (Meus torneios › Excluir minha conta). A Apple e o Google exigem isso.
5. **Imagens para as lojas:** já estão em `lojas/imagens/`:
   - `icone-google-play-512.png` (ícone da Google Play)
   - `icone-app-store-1024.png` (ícone da App Store)
   - `destaque-google-play-1024x500.png` (imagem de destaque da Google Play)
   - `splash-2732.png` (tela de abertura do iPhone)
   - As capturas de tela você tira no próprio celular, com um torneio de exemplo bonito na tela (mínimo de 2 na Google Play; na App Store, as do iPhone de 6,9" ou 6,7").
6. **Textos da loja:** prontos em `lojas/textos-da-loja.md` (descrições, palavras-chave, respostas de privacidade).
7. **Conta de teste para os revisores:** crie no app uma conta de organizador só para isso, com um torneio de exemplo. Não use a conta da administração.

---

## 2. Google Play (Android)

### Caminho A: PWABuilder (mais simples, sem instalar nada)

1. Abra **pwabuilder.com** no computador, cole o endereço do seu app e clique em *Start*.
2. Clique em *Package for stores* e escolha **Android**.
3. Preencha:
   - **Package ID:** `br.com.voudevoleibrasil.torneios`
   - **App name:** Vou de Vôlei Brasil – Torneios
   - **Launcher name:** Torneios VVB
   - **Theme color / Navigation color:** `#063b74`
   - **Background color:** `#FBFDFC`
   - **Signing key:** *Create new*. Preencha seu nome e o da organização.
4. Clique em *Download*. O arquivo baixado traz:
   - o `.aab` (é ele que vai para a Google Play);
   - a chave de assinatura (`.keystore`) e um texto com as senhas: **guarde os dois em lugar seguro e com cópia** (pendrive e nuvem pessoal). Sem eles, você não consegue publicar atualizações do app;
   - um `assetlinks.json`.

### Caminho B: Bubblewrap (linha de comando, para quem já usa Node e Java)

O arquivo `lojas/android/twa-manifest.json` já vem preenchido. Troque `SEU-DOMINIO.com.br` pelo seu endereço e rode, numa pasta nova:

```
npm install -g @bubblewrap/cli
bubblewrap init --manifest https://SEU-DOMINIO.com.br/manifest.webmanifest
bubblewrap build
```

Use as mesmas respostas do arquivo `twa-manifest.json` quando o Bubblewrap perguntar. Ele gera o `.aab` e a chave de assinatura (guarde como no caminho A).

### Publicar na Play Console

1. Crie a conta em **play.google.com/console** (US$ 25), verifique a identidade e aceite os termos.
2. *Criar app*: nome, idioma Português (Brasil), tipo **App**, **Gratuito**.
3. Em *Configuração do app*, preencha:
   - Política de privacidade: `https://SEU-DOMINIO/#/privacidade`
   - Acesso ao app: informe a conta de teste (e-mail e senha)
   - Anúncios: **Não**
   - Classificação do conteúdo: responda o questionário (esportes, sem conteúdo impróprio)
   - Público-alvo: maiores de 18 (o app é para organizadores)
   - Segurança dos dados: use a tabela de `lojas/textos-da-loja.md`
   - Exclusão de conta: informe que existe dentro do app e o endereço da política de privacidade
4. *Página da loja principal*: textos de `textos-da-loja.md` e imagens de `lojas/imagens/`.
5. Ative a **Assinatura de apps do Google Play** (Play App Signing), que é o padrão.
6. **Teste fechado obrigatório para conta pessoal nova:** antes de liberar para todos, o Google exige um teste fechado com **pelo menos 12 testadores** que mantenham o app instalado por **14 dias seguidos**. Atletas e organizadores conhecidos servem. Contas de empresa normalmente não têm essa exigência.
   - *Testes › Teste fechado › Criar faixa*, envie o `.aab`, cadastre os e-mails dos testadores e mande o link de convite.
7. Depois dos 14 dias, peça acesso à produção, envie o `.aab` na faixa *Produção* e mande para análise.

### Ligar o app ao site (assetlinks) para sumir a barra de endereço

Sem este passo, o app abre com uma barra de endereço no topo.

1. Na Play Console: *Testar e lançar › Configuração › Integridade do app › Assinatura de apps*. Copie a **impressão digital SHA-256** do *certificado da chave de assinatura do app*.
2. Abra `lojas/android/assetlinks.json` e cole no lugar de `COLE_AQUI_A_IMPRESSAO_DIGITAL_SHA256_DO_PLAY_CONSOLE`. Se o PWABuilder já gerou um `assetlinks.json` com outra impressão digital (a da chave de envio), deixe as duas na lista, separadas por vírgula.
3. Publique o arquivo no site em `.well-known/assetlinks.json` (pasta `.well-known` na raiz) e confira abrindo `https://SEU-DOMINIO/.well-known/assetlinks.json` no navegador.

### Atualizações no Android

Mudou o site, mudou o app: não precisa enviar nada para a loja. Só gere um `.aab` novo (aumentando `appVersionCode`) se mudar o nome, o ícone, as cores ou o endereço.

---

## 3. App Store (iPhone)

### O que precisa

- **Um Mac com o Xcode** (gratuito na Mac App Store). Sem Mac, há duas saídas:
  - alugar um Mac na nuvem por hora (ex.: MacinCloud); ou
  - usar um serviço que compila na nuvem (ex.: Codemagic ou Ionic Appflow), ligado ao repositório do GitHub.
- **Node.js** instalado no Mac (nodejs.org).
- Conta no **Apple Developer Program** (US$ 99 por ano).

### Gerar o projeto do iPhone (Capacitor)

A pasta `lojas/ios` já tem a configuração (`package.json`, `capacitor.config.json` e o script `copiar-web.js`). No Mac, abra o Terminal dentro de `lojas/ios` e rode:

```
npm install
npm run preparar-ios
npm run abrir-xcode
```

- `preparar-ios` copia o app para a pasta `www` e cria o projeto do iPhone (só na primeira vez).
- Nas próximas versões, use `npm run atualizar-ios` e depois `npm run abrir-xcode`.

### No Xcode

1. Selecione o projeto **App** › aba *Signing & Capabilities* › em *Team*, escolha sua conta de desenvolvedor. O Xcode cria os certificados sozinho.
2. Confira o *Bundle Identifier*: `br.com.voudevoleibrasil.torneios`.
3. Ícone: em *App › Assets › AppIcon*, arraste `lojas/imagens/icone-app-store-1024.png`.
4. Tela de abertura: em *App › Assets › Splash*, troque a imagem por `lojas/imagens/splash-2732.png`.
5. Em *General*, defina *Version* `1.0.0` e *Build* `1`, e deixe só a orientação *Portrait*.
6. Teste num iPhone de verdade (ligado por cabo) ou no simulador: faça login, crie um torneio e lance um resultado.
7. Menu *Product › Archive*. Quando terminar, clique em *Distribute App › App Store Connect › Upload*.

### Publicar na App Store Connect

1. Em **appstoreconnect.apple.com**, *Apps › + › Novo app*: plataforma iOS, nome, idioma Português (Brasil), o Bundle ID acima e um SKU (ex.: `torneios-vvb`).
2. Preencha com `lojas/textos-da-loja.md`: subtítulo, descrição, palavras-chave, categoria Esportes, URL de suporte e URL da política de privacidade.
3. *Privacidade do app*: responda conforme a tabela de segurança dos dados (nenhum rastreamento).
4. *Informações para análise*: e-mail e senha da conta de teste, e uma nota curta, por exemplo: "App para organizar torneios esportivos. Entre com a conta de teste para ver um torneio de exemplo, a tabela e os resultados."
5. Escolha o build enviado pelo Xcode, envie as capturas de tela e clique em *Enviar para análise*.
6. Antes da loja, você pode distribuir para testadores pelo **TestFlight**, na mesma tela.

### Atualizações no iPhone

Toda mudança no app pede: copiar os arquivos (`npm run atualizar-ios`), aumentar o *Build* no Xcode, arquivar e enviar de novo para análise. Mudanças só no servidor (Apps Script e planilha) não precisam de versão nova.

---

## 4. Regras das lojas que afetam este app

- **Pagamentos (Apple 3.1.1 e política de pagamentos do Google Play):** as lojas podem exigir o sistema de pagamento delas para serviços digitais usados dentro do app. Por isso, **dentro dos apps das lojas o Pix da taxa da plataforma e o botão de WhatsApp de cobrança ficam escondidos** (feito pelo `js/platform.js`). O organizador paga a taxa pelo site, no navegador. A inscrição das equipes num evento presencial é um serviço do mundo real, que as regras das lojas permitem cobrar fora do sistema delas; mesmo assim, a decisão final é sempre da análise de cada loja.
- **Apple 4.2 (app que é só um site):** a Apple recusa apps que apenas abrem uma página. Por isso o app do iPhone leva os arquivos dentro do pacote, funciona instalado e usa a tela inteira. Se mesmo assim houver recusa por esse motivo, responda à Apple descrevendo os recursos (sorteio, tabela, chave e resultados no próprio aparelho) e peça nova análise.
- **Exclusão de conta (Apple 5.1.1 e Google):** pronta dentro do app.
- **Conta de teste:** sem ela, a análise é recusada.

---

## 5. Lista final antes de enviar

- [ ] Site publicado com `apiUrl` preenchido e servidor implantado (README, seção 3)
- [ ] Endereço próprio, `.nojekyll` e `.well-known/assetlinks.json` publicados (Android)
- [ ] Política de privacidade abrindo em `https://SEU-DOMINIO/#/privacidade`
- [ ] Conta de teste criada, com um torneio de exemplo
- [ ] Chave de assinatura do Android guardada com cópia
- [ ] Capturas de tela tiradas
- [ ] Textos de `lojas/textos-da-loja.md` revisados com o seu domínio

## Arquivos deste pacote para as lojas

| Arquivo | Para quê |
|---|---|
| `lojas/android/twa-manifest.json` | Configuração do app Android (Bubblewrap) |
| `lojas/android/assetlinks.json` | Modelo do arquivo que liga o app ao site |
| `lojas/ios/package.json` | Comandos e dependências do app do iPhone |
| `lojas/ios/capacitor.config.json` | Nome, identificador e cores do app do iPhone |
| `lojas/ios/copiar-web.js` | Copia o app para dentro do projeto do iPhone |
| `lojas/imagens/` | Ícones, imagem de destaque e tela de abertura |
| `lojas/textos-da-loja.md` | Textos e respostas de privacidade |
