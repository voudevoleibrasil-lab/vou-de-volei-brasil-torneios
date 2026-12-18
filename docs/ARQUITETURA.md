# Arquitetura do app

© Antero Consultoria e Registro de Marcas. Todos os direitos reservados.

Este documento é o mapa do código, para quem for manter ou evoluir o app.

## Visão geral

- **Front-end:** PWA estático (HTML, CSS e JavaScript puro, sem etapa de compilação). Roda no navegador, instalado na tela inicial ou dentro dos apps das lojas (veja `docs/PUBLICAR-NAS-LOJAS.md`).
- **Servidor:** Google Apps Script + Google Planilhas (`apps-script/`). Recebe tudo por `doPost`, guarda nas abas da planilha e confere permissões, preços e pagamentos do lado do servidor. O app nunca é a fonte da verdade quando o servidor está ligado.
- **Dois modos:** com `apiUrl` vazio em `js/config.js`, o app funciona em modo local (dados no aparelho, tudo liberado, sem administração). Com o endereço `/exec` do Apps Script, entra no modo online.

## Ordem de carregamento (index.html)

Cada arquivo expõe um único módulo global. A ordem importa, porque cada módulo usa os anteriores.

| Arquivo | Módulo | Papel |
|---|---|---|
| `js/config.js` | `APP_CONFIG` | Nome do app, endereço do servidor e contatos. Único arquivo que muda por instalação. |
| `js/platform.js` | `Platform` | Descobre se o app está no navegador ou dentro de um app das lojas. Dentro das lojas, os pagamentos ficam escondidos. |
| `js/contact.js` | `SiteContact` | Botões flutuantes de WhatsApp e Instagram. Contatos em `DEFAULTS`, com prioridade para `contactWhatsapp`/`contactInstagram` do `APP_CONFIG`. Some no placar ao vivo e na impressão. |
| `js/tailwind.config.js` | (config) | Cores e fontes do visual. |
| `js/sports.js` | `SportsRules` | Regras de cada esporte: placar, pontos, desempates, estatísticas e prêmios. Só configuração. |
| `js/engine.js` | `TournamentEngine` | Sorteio, tabela, resultados, classificação, mata-mata, destaques o resultado do histórico público (`publicSummary`) a taxa de arbitragem (`refereeFee`), o tipo do evento (`EVENT_TYPES`, `eventType`, `eventPhrase`) e a escolha de arbitragem (`refereeChoice`). Não toca na tela; roda também no Node para testes. |
| `js/report.js` | `TournamentReport` | Relatório final em PDF: monta os dados do relatório (sem documento nem data de nascimento) e desenha o PDF. Carrega `js/vendor/` (jsPDF e jsPDF-AutoTable, licença MIT) só quando alguém pede o relatório. |
| `js/certificate.js` | `TournamentCertificate` | Certificados em PDF: participação (atletas, comissão técnica, arbitragem) e destaque dos melhores atletas (`bestAthletes`, a partir de `TournamentEngine.awards`): monta o texto de cada um (`model`, sem tela) e desenha as páginas com o mesmo jsPDF do relatório. A logo do evento é a marca d'água grande (transparência com `GState`); a plataforma fica numa marca pequena no rodapé. Sem documento, nascimento ou foto. |
| `js/flyer.js` | `TournamentFlyer` | Arquivo do evento: cartaz em PDF (A4 em pé) para as equipes, com data, local, inscrição, quem paga a arbitragem e o aviso do documento com foto. `model` sem tela; `createPdf` usa as ferramentas de PDF de `report.js` (`fitImage`, `withOpacity`, `siteAddress`). |
| `js/pricing.js` | `PricingEngine` | Preço de cada evento, teste grátis, taxa de inscrição online, repasse, CPF/CNPJ e Pix da plataforma. **Cópia idêntica** em `apps-script/Pricing.gs`. |
| `js/api.js` | `Api`, `ApiError` | Chamadas ao Apps Script, com tempo limite e mensagens de erro em português. |
| `js/media.js` | `Media` | Fotos, PDFs e vídeos (redução de tamanho), Pix copia e cola (BR Code) e QR Code. |
| `js/store.js` | `Store` | Dados: localStorage no modo local; no modo online, cópia no aparelho mais envio ao servidor. Também sessão, permissões (`can`) e chamadas da administração. |
| `js/ui/helpers.js` | `UI` | Texto seguro (`esc`), dinheiro, datas, avisos, janelas de confirmação, formulários e a fileira de abas com rolagem lateral (`tabScroller`). |
| `js/ui/views-site.js` | `SiteViews` | Início (com o carrossel de próximos eventos e eventos realizados), preços, entrar e cadastro (com CPF/CNPJ), painel do organizador, ranking, ficha do atleta, administração e privacidade. |
| `js/ui/views-tournament.js` | `TournamentViews` | Criar e gerenciar torneio (equipes e comissão técnica, sorteio, jogos, tabela, chave, atletas, destaques, cobrança). Três visões do mesmo torneio: organizador (`#/t/`), ADM (`#/adm/t/`, vê tudo e não edita) e público (`#/p/`, só o resultado depois que acaba). |
| `js/carousel.js` | `Carousel` | Carrossel único (eventos da página inicial e fotos do mural): rolagem nativa com encaixe, um cartão a cada 3 s, deslize suave de 0,9 s, pausa com o mouse em cima e 6 s depois de um toque. |
| `js/drawshow.js` | `DrawShow` | Sorteio para o Instagram: tela cheia em pé (9:16) que revela as equipes uma a uma, gera a imagem 1080×1920 do resultado (canvas) e a manda pelo menu de compartilhar do aparelho. A regra de incluir equipe depois do sorteio fica em `TournamentEngine.addTeamsToDraw`. |
| `js/report.js` (tabela) | `TournamentReport.buildSchedule` / `createSchedulePdf` | Tabela de jogos em PDF para compartilhar: grupos, jogos e classificação, com a hora da última mudança da tabela (`tableUpdatedAt`, marcada por `Store.save` quando muda `TournamentEngine.tableSignature`). Sem atletas, documentos, contatos nem valores. |
| `js/scout.js` | `TournamentScout` | Fichas de scout para imprimir e marcar à mão: `build` (dados sem tela: jogos, lados, atletas só com nome e número, fundamentos de `SportsRules`, sets ou tempos) e `createPdf` (ficha do jogo A4 deitada, uma página por equipe; fichas individuais duas por folha). Usa as ferramentas de PDF de `report.js`. |
| `js/ui/views-media.js` | `MediaViews` | Fotos e vídeos do evento, árbitros, mural e carrossel. |
| `js/ui/views-registration.js` | `RegViews` | Inscrição das equipes pelo app (recurso escondido que a administração liga). |
| `js/ui/views-certificates.js` | `CertViews` | Aba Certificados (organizador e ADM) e aba Meu certificado (página pública). |
| `js/app.js` | (inicialização) | Rotas (`#/...`) e os três mapas de eventos da página inteira. |
| `sw.js` | service worker | Guarda os arquivos do app para abrir rápido. Ao mudar arquivos, suba o número em `CACHE_NAME`. |

## Como a tela conversa com o código

`js/app.js` tem três mapas, ligados uma única vez ao documento inteiro:

- `actions`: botões com `data-action="nome"` (e `data-arg` opcional).
- `forms`: formulários com `data-form="nome"`.
- `changes`: campos com `data-change="nome"`, disparados ao mudar o valor.

Para criar um botão novo, escreva o HTML com `data-action` na tela e acrescente a função no mapa `actions`. Não use `onclick` no HTML.

## Regras que valem para todo o código

1. Todo texto que vem do usuário passa por `UI.esc` antes de ir para o HTML.
2. Toda permissão da administração é conferida no servidor (`requireAdmin(token, permissão)` em `Code.gs`). O app só esconde o que a pessoa não pode usar.
3. Preço e pagamento são recalculados no servidor com o mesmo `Pricing.gs`. Depois de mudar `js/pricing.js`, copie o arquivo inteiro para `apps-script/Pricing.gs`.
4. Senhas nunca ficam no código nem na planilha: só o hash com sal. CPF/CNPJ de conta excluída vira um código (hash).
5. Cada arquivo começa com o aviso de direitos da Antero Consultoria e Registro de Marcas, que também aparece no rodapé do app. Arquivos novos seguem o mesmo padrão.
6. Módulos usam `'use strict'` e expõem só o que outras partes precisam (o `return { ... }` no fim de cada módulo é a lista pública).

## Servidor (apps-script/Code.gs)

O arquivo é dividido em seções marcadas com `// ---- nome`:

- **entrada:** `doGet`/`doPost`, roteamento das ações e tratamento de erro.
- **planilha:** leitura e escrita das abas, com trava (`LockService`) para gravações simultâneas.
- **contas:** cadastro, login, sessão (`CacheService`), CPF/CNPJ, uso grátis por documento, exclusão de conta e equipe da administração com permissões (`organizadores`, `eventos`, `precos`, `repasses`, `equipe`).
- **preços e cobrança**, **torneios**, **administração**, **arquivos (Google Drive)**, **inscrições pelo app** e **repasses**.

## Testes

Os testes automatizados ficam fora do pacote (no ambiente de desenvolvimento). Eles rodam o app inteiro num navegador simulado (jsdom), nos modos local e online, e o `Code.gs` com uma planilha simulada. Cobrem: motor do torneio em todos os esportes, cobrança e teste grátis, CPF/CNPJ repetido, permissões da equipe da administração, inscrição pelo app, repasses, Pix da plataforma e exclusão de conta.
