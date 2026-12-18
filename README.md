# Vou de Vôlei Brasil – Plataforma de Torneios

App (PWA para celular + site responsivo) para organizar torneios de futebol, futsal, vôlei de quadra, vôlei de areia, futevôlei, beach tennis, tênis, basquete e carimba: inscrições (também pelo app, opção escondida que a administração liga, com Pix da plataforma e repasse ao organizador), sorteio automático de grupos e chaves, jogos com marcação ao vivo (placar ponto a ponto e estatísticas de cada atleta com um toque), classificação, chaveamento, estatísticas por atleta, craque da partida, destaques, fotos e vídeos, árbitros, mural de eventos, ranking de equipes e cobrança por evento.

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

## 7. Categorias, cadastro dos atletas e mural

- Na criação do torneio, escolha o **naipe** (Masculino, Feminino ou Misto) e a **categoria de idade** (Sub-10, Sub-13, Sub-15, Sub-17, Sub-19, Sub-21, Adulto, Master 40+, 45+, 50+ e 55+), em todos os esportes. Para várias categorias no mesmo evento, crie um torneio para cada uma. O ranking filtra por naipe e por idade.
- Em cada atleta da equipe há campos para o **documento** (CPF ou RG) e a **data de nascimento**. A idade conta como a que o atleta completa no ano do torneio. Quem estiver fora da categoria ganha o aviso "fora da idade" (o app avisa, não bloqueia).
- A **foto do atleta** é enviada pelo organizador na página do atleta (Atletas › nome › Cadastro do atleta).
- Documento, nascimento e foto ficam só no cadastro privado do organizador (aba **Atletas** da planilha): só ele e a administração veem. Nunca aparecem nas páginas públicas. Para menores, guarde a autorização do responsável.
- **Mural da plataforma:** em **Administração › Mural** você põe fotos (várias de uma vez) e vídeos (link do YouTube ou do Drive) com legenda. Eles aparecem no Mural e no carrossel da página inicial. Pessoas da equipe da administração precisam da permissão **Mural** marcada.
- Esta versão mudou o `Code.gs`: cole o arquivo novo no Apps Script e faça **Implantar › Gerenciar implantações › editar › Nova versão** (o link /exec continua o mesmo).

## 8. Marcação ao vivo dos jogos

- Na aba **Jogos**, toque no jogo e em **Marcar ao vivo**. Na tela ao vivo, toque em **Começar a marcar**.
- **Placar:** o botão **+1** de cada lado soma um ponto (gol, ponto ou game, conforme o esporte). No basquete há **+1, +2 e +3**. O **−1 corrigir** tira um ponto.
- **Atletas:** toque no atleta e na estatística (ataque, bloqueio, ace, gol, cesta, rebote...). Quando a estatística vale ponto, o placar anda sozinho: não precisa tocar no +1. No vôlei, o **erro** de um atleta já dá o ponto ao adversário.
- **Sets:** quando o set chega ao fim pela regra do torneio (25 com 2 de vantagem, tie-break de 15, games no tênis...), aparece o aviso com o botão para começar o próximo set. **Fechar set** encerra o set antes, se preciso.
- **Desfazer** volta o último lance (placar e estatística juntos), um de cada vez. O histórico mostra os últimos lances com o horário.
- Tudo é salvo a cada toque. A tela fica acesa enquanto a marcação está aberta (nos aparelhos que permitem). Sem internet, o placar fica no aparelho e vai para o servidor no próximo toque.
- A página pública mostra **Ao vivo agora** e o placar do jogo, que atualiza sozinho a cada 15 segundos.
- **Encerrar jogo** abre a confirmação já preenchida: desmarque quem não entrou em quadra, escolha o destaque da partida e toque em **Salvar resultado**. Só então o jogo entra na tabela, na classificação e nos destaques. **Zerar jogo** apaga o que foi marcado ao vivo.
- Esta parte mudou só os arquivos do site (não mudou o `Code.gs`).

## 9. Relatório final em PDF

- No torneio, toque em **Relatório em PDF** (no alto da página do torneio ou no card do campeão, na aba Resumo). O arquivo sai pronto para baixar, abrir ou compartilhar no celular.
- O relatório traz: capa com as logos, campeão, vice e 3º lugar, classificação final, melhores jogadores e prêmios individuais, destaques das equipes, tabelas de classificação, todos os jogos com placar e destaque da partida, estatísticas de cada atleta, equipes com os atletas e a arbitragem. Todas as páginas levam o aviso de direitos da Antero Consultoria e Registro de Marcas.
- O relatório é só de quem criou o evento e da administração (ADM). O organizador pode gerar a qualquer momento: antes do fim, ele sai marcado como **parcial**, com o número de jogos encerrados. A página pública não tem o botão.
- O relatório nunca mostra documento nem data de nascimento dos atletas (LGPD).
- O gerador de PDF fica em `js/vendor/` (jsPDF e jsPDF-AutoTable, bibliotecas de código aberto com licença MIT, que mantêm os avisos de licença dos seus autores) e só é carregado quando alguém toca no botão.
- Esta parte mudou só os arquivos do site (não mudou o `Code.gs`).

## 10. Histórico público, certificados e acesso da ADM

- **Eventos e competições** (menu Eventos esportivos): primeiro a pessoa escolhe **Próximos** (em andamento ou que vão começar: data, local, modalidade e equipes) ou **Passados** (histórico dos que já acabaram, separados por modalidade). Dá para filtrar por esporte e trocar entre as duas listas no alto da página. O endereço guarda a escolha (`#/torneios?ver=proximos` ou `?ver=passados`). Do torneio encerrado, o público vê só o principal: campeão, vice, 3º lugar, os melhores atletas e os destaques das equipes. Quando o torneio acaba, a página pública dele fica só com o **Resultado**, as fotos e, se o organizador liberar, a aba **Meu certificado**. Tudo o mais (jogos, estatísticas completas, relatório em PDF) fica com quem criou o evento e com a ADM.
- **Comissão técnica**: na janela de cada equipe, o organizador cadastra técnico, auxiliar, preparador físico e outros, com nome e função. A comissão aparece só para o organizador e para a ADM, entra no relatório em PDF e nos certificados.
- **Tipo de evento**: no cadastro (parte 2), o organizador escolhe Campeonato, Torneio, Liga, Copa, Circuito, Festival ou Outro (escrevendo qual). O tipo aparece no alto do evento, na lista pública, no arquivo do evento, no relatório e nos certificados; não muda as regras (o formato de disputa é outro campo).
- **Editar evento**: aba **✏️ Editar evento** (segunda aba) e botão no alto, enquanto o evento não terminou. Depois do último jogo o evento fica encerrado e a edição é bloqueada.
- **Lista pública**: o cadastro tem **Mostrar na lista pública de eventos** (marcado nos eventos novos). Se o evento não aparece em Próximos/Passados, o Resumo do organizador mostra o motivo (privado ou aguardando pagamento) e o botão para resolver.
- **Horário de início**: no cadastro (parte 2), ao lado da data de início, o campo **Horário de início** (HH:MM). Ele aparece no alto do evento ("19/12/2026 às 08:00" ou "19/12/2026 a 20/12/2026, início às 08:00"), nos cartões da Home e da lista pública, no arquivo do evento e no relatório. O arquivo do evento avisa quando falta o horário. O servidor manda o horário na lista pública (`Code.gs`).
- **Abas do evento com rolagem lateral**: a fileira de abas da página do evento passa para o lado. No celular e no tablet, arrasta-se com o dedo; no computador há setas **‹ ›** nas pontas e a roda do mouse também anda para o lado. As bordas esmaecidas mostram que há mais abas, e a aba aberta é centralizada ao abrir (`UI.tabScroller`, em `js/ui/helpers.js`).
- **Arbitragem obrigatória**: o evento só é salvo depois de responder **Vai ter arbitragem?** (Sim ou Não). Os nomes dos árbitros podem ser cadastrados depois. Com **Não**, o arquivo do evento e o relatório dizem **Sem arbitragem**.
- **Taxa de arbitragem**: no cadastro do evento (parte 5, Inscrições e arbitragem), com **Sim**, o organizador informa o valor por jogo, quem paga (dividida entre as equipes do jogo, paga pela organização ou já incluída na inscrição) e uma observação. O público **não** vê o valor: ele aparece para o organizador e a ADM (cartão da organização, aba **Árbitros** com o total previsto e relatório em PDF) e chega às equipes pelo **arquivo do evento**. O servidor também tira a taxa dos dados públicos (`Pricing.gs`). Os árbitros em si são cadastrados na aba Árbitros, depois de criar o torneio.
- **Arquivo do evento** (botão no alto da página do torneio, para o organizador e a ADM): cartaz em PDF, uma página, para mandar às equipes. A imagem do evento é a principal da página: o **banner** ocupa o alto inteiro (até 10 cm), com a logo num selo ao lado do nome; sem banner, a **logo** assume esse lugar, grande, no centro. Na tela, a janela do arquivo também mostra essa imagem grande. Traz ainda nome, modalidade, data, local (com link do mapa), inscrição, quem paga a arbitragem ou se já está inclusa, formato, informações e instruções, contatos da organização, link da página do torneio e o aviso **Leve documento oficial com foto para confirmar a titularidade no evento**. Assim que o torneio é criado, o app oferece gerar o arquivo. No celular, o botão **Enviar** manda o PDF anexado pelo WhatsApp ou e-mail.
- **Eventos na página inicial**: logo abaixo do topo da Home, dois carrosséis que passam sozinhos: **Próximos eventos** (do mais perto para o mais longe) e **Eventos realizados** (do mais recente, com campeão e vice). Cada cartão mostra a capa ou a logo, o tipo, o esporte, a categoria, as datas, o local e o valor da inscrição. Com inscrição pelo app aberta, aparece **Fazer inscrição** (com as vagas e o prazo); sem ela, se o responsável deixou os contatos públicos, aparece **Quero participar**, que abre o WhatsApp dele com a mensagem pronta. O ritmo é o mesmo do site do escritório (`js/carousel.js`): um cartão a cada 3 segundos, deslize suave de 0,9 s, volta ao início no fim, para com o mouse em cima e volta a andar 6 segundos depois de um toque ou de uma seta. No computador aparecem 3 cartões por vez, no tablet 2 e no celular 1 (com a ponta do próximo, para arrastar com o dedo). Com só 1 ou 2 eventos, cada cartão fica com metade da largura no computador (no celular, a largura toda), sem setas e sem girar, porque tudo já cabe na tela. A capa tem sempre o formato 16:9, cortada a partir do alto do banner, e o texto dos cartões fica alinhado à esquerda. Só entram os eventos da lista pública e liberados. As fotos do Mural usam o mesmo carrossel.
- **Sorteio para o Instagram** (`js/drawshow.js`): na aba **Jogos**, o botão **🎬 Sorteio para o Instagram** abre uma tela em pé, no formato do Story (9:16), com a logo do evento. Ligue a gravação de tela (ou a transmissão) e toque em **▶ Começar sorteio**: o sorteio acontece nessa hora; os nomes passam numa roleta, ela "pensa" uns 2 segundos e cada equipe é revelada sozinha, em destaque, com o grupo e o confronto (na liga e no mata-mata, a equipe da casa e depois o adversário). Entre uma equipe e outra a tela fica em **PRÓXIMO TIME...** até você tocar em **🎲 Sortear próximo time** (no computador, espaço ou →); **⏩ Automático** segue sozinho e **Mostrar tudo** revela o resto. No fim aparece a tela **Sorteio finalizado!**, com as chaves e os times que vão se confrontar (todos os jogos de cada grupo, ou os jogos da 1ª rodada). No fim, **📲 Mandar imagem (Instagram)** gera uma imagem 1080×1920 com as chaves e os confrontos e abre o menu de compartilhar do celular (escolha Instagram › Story ou Feed); onde não há esse menu, a imagem é baixada. Depois do sorteio, **🎬 Mostrar no Instagram** repete a apresentação sem mudar nada.
- **Tabela de jogos em PDF** (`TournamentReport.createSchedulePdf`): depois do sorteio, a aba **Jogos** mostra o quadro **📄 Tabela de jogos** com a data e a hora da última mudança e o botão **📤 Compartilhar tabela (PDF)**. Ele gera um PDF com os grupos, todos os jogos (placar, horário e quadra) e a classificação, e abre o menu de compartilhar do celular (WhatsApp, e-mail); onde não há esse menu, o PDF é baixado. Também há **Enviar o link no WhatsApp**, com o link da página pública, que está sempre com a tabela mais nova. O mesmo botão aparece na página pública do evento, para as equipes baixarem. O PDF traz, no topo e no rodapé de cada página, **Tabela atualizada em DD/MM/AAAA às HHhMM**. Essa hora muda só quando muda a tabela (sorteio, placar, horário, quadra ou equipe incluída), e não quando se mexe em fotos ou textos (`TournamentEngine.tableSignature`, gravada por `Store.save`). O PDF não tem atletas, documentos, contatos nem o valor da arbitragem.
- **Fichas de scout para imprimir** (`js/scout.js`, `TournamentScout`): na aba **Jogos** (botão **🖨️ Fichas de scout**) e dentro de cada jogo (**🖨️ Ficha de scout deste jogo**), só para o organizador. Escolha um jogo ou todos os jogos a jogar e o tipo: **Ficha do jogo** (A4 deitada, uma página por equipe, com os atletas nas linhas e os fundamentos do esporte nas colunas, cada célula com espaço para os riscos e uma caixinha para o total, mais o placar por set ou tempo e as assinaturas) ou **Fichas individuais** (uma por atleta, duas por folha A4 com linha de recorte, com os fundamentos por set ou tempo). Evento, jogo, fase, equipes, nome e número dos atletas, data, horário e quadra saem preenchidos; árbitro, anotador, placar, observações e uma linha de fundamento livre ficam em branco. Nada de documento, nascimento ou contato.
- **Incluir equipe depois do sorteio**: cadastre a equipe nova na aba **Equipes** e toque em **➕ Incluir equipe no sorteio** na aba **Jogos**. Nos grupos, ela entra no grupo com menos equipes e só os jogos desse grupo e o mata-mata são refeitos (os outros grupos ficam como estão, com data e quadra); na liga, as rodadas são montadas de novo; no mata-mata, ela ocupa uma vaga de folga sorteada. Só vale antes de qualquer jogo começar; depois disso, apenas **Refazer sorteio** (que apaga placares e estatísticas). Nomes, logos e atletas continuam editáveis a qualquer momento.
- **Mural**: as fotos passam sozinhas e cada uma mostra o evento, a modalidade, a categoria, a data, o local, a legenda e a posição (3/12). Na ADM, a legenda das fotos do mural da plataforma é obrigatória.
- **Função dos árbitros**: o campo Função sugere árbitro principal, segundo árbitro, assistente (bandeira), juiz de linha, mesário, apontador, cronometrista e delegado.
- **Certificados** (aba Certificados do evento): certificado de participação em PDF para atletas, comissão técnica e arbitragem, e **certificado de destaque** dos melhores atletas: depois do último jogo, cada prêmio do relatório (craque, melhor desempenho geral, artilheiro, maior pontuador...) vira um certificado com o número da estatística do atleta, com empates incluídos. Gera um, uma equipe inteira ou todos num PDF só (uma página para cada pessoa). Depois que o torneio acaba, o certificado mostra a colocação da equipe (1º, 2º ou 3º) e os prêmios individuais do atleta. Nos ajustes, o organizador escolhe o nome e a função de quem assina, a carga horária (opcional) e se os atletas podem gerar o próprio certificado na página pública. A **logo do evento** é a marca d'água grande e clara no centro da página e abre o certificado no topo; o site aparece só numa marca pequena no rodapé (logo do app e endereço). Sem logo do evento, o certificado sai sem a marca d'água grande, então vale enviar a logo no cadastro do torneio.
- **Enviar na hora**: no celular, o botão **Enviar** abre o menu do aparelho com o PDF anexado (WhatsApp, e-mail...). No computador, baixe o PDF e anexe na conversa ou no e-mail; os botões abrem o WhatsApp e o e-mail com a mensagem pronta.
- O certificado não leva documento, data de nascimento nem foto (LGPD).
- **Acesso da ADM**: na ADM, em Torneios e pagamentos, o botão **Abrir** mostra qualquer torneio completo (equipes, comissão técnica, jogos, estatísticas), com o relatório em PDF e os certificados. A ADM vê e gera, mas não edita o torneio do organizador. Precisa da permissão Eventos.
- Esta parte mudou o `Code.gs` (resultado na lista pública e acesso da ADM) e o `Pricing.gs` (a comissão técnica e a taxa de arbitragem não vão para a página pública). Cole os dois no Apps Script e publique uma nova versão.

- **Botões flutuantes de contato**: no canto da tela ficam os botões do WhatsApp (85) 99659-8793 e do Instagram @anteroconsultoria. Os contatos estão em `js/contact.js` (campo `DEFAULTS`). Para trocar sem mexer nesse arquivo, ponha `contactWhatsapp` e `contactInstagram` no `js/config.js`. No placar ao vivo os botões somem para não atrapalhar.

## 11. Arquivos e limites

- Modo local: fotos, logos e regulamentos até 1,2 MB cada, guardados no aparelho. Para vídeos, cole o link do YouTube ou do Google Drive.
- Modo online: arquivos até 10 MB no Google Drive (comprovantes até 5 MB).

## 12. Pastas do projeto

| Pasta / arquivo | O que é |
|---|---|
| `index.html` | página única do app |
| `js/sports.js` | regras de cada esporte (pontuação, sets, estatísticas, prêmios) |
| `js/engine.js` | sorteio, tabela de jogos, classificação, chave, destaques, ranking |
| `js/live.js` | regras da marcação ao vivo (pontos, sets, estatísticas que valem ponto, desfazer) |
| `js/report.js` | relatório final do torneio em PDF |
| `js/certificate.js` | certificados de participação e de destaque em PDF |
| `js/flyer.js` | arquivo do evento (cartaz em PDF para as equipes) |
| `js/contact.js` | botões flutuantes de WhatsApp e Instagram |
| `js/vendor/` | gerador de PDF (jsPDF e jsPDF-AutoTable, licença MIT dos autores) |
| `js/pricing.js` | cálculo de preços (idêntico a `apps-script/Pricing.gs`; se mudar um, copie para o outro) |
| `js/store.js`, `js/api.js` | dados locais ou online |
| `js/media.js` | fotos, vídeos, PDF e Pix (QR Code) |
| `js/ui/*` | telas (site, torneio, marcação ao vivo, fotos e árbitros, inscrições, certificados) |
| `js/config.js` | nome do app, URL do servidor, WhatsApp de cobrança |
| `js/platform.js` | descobre se o app está no navegador ou nos apps das lojas (lá, esconde o pagamento da taxa) |
| `js/app.js` | rotas e ligação dos botões e formulários |
| `css/app.css` | visual |
| `apps-script/` | servidor (Google Apps Script) |
| `assets/` | logo e ícones do app |
| `manifest.webmanifest`, `sw.js` | instalação como app no celular |
| `lojas/` | arquivos para a Google Play e a App Store (configurações, imagens e textos) |
| `docs/` | conceito, arquitetura do código e passo a passo das lojas |
