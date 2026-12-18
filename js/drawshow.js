/*
 * Direitos: © Antero Consultoria e Registro de Marcas. Todos os direitos reservados.
 *
 * Sorteio para o Instagram: tela cheia, em pé (formato do Story, 9:16), que revela o sorteio
 * uma equipe de cada vez, com roleta (os nomes passam rápido e ela "pensa" uns 2 segundos),
 * com a logo e o nome do evento; no fim, a tela "Sorteio finalizado" mostra as chaves e os confrontos. Feita para gravar a tela do
 * celular e postar no Story ou no Reels, e para mandar a imagem do resultado pelo menu de
 * compartilhar do Android (o Instagram aparece na lista).
 *
 * Dois usos:
 *   DrawShow.open(t, { onStart })  sorteio novo: o sorteio só acontece quando a pessoa toca em
 *                                  "Começar" (dá tempo de ligar a gravação de tela antes);
 *   DrawShow.open(t)               repete a revelação de um sorteio já feito, sem mudar nada.
 *
 * Partes puras (fáceis de testar): plan(t) diz o que é revelado e em que ordem;
 * layout(plan, w, h, maxRow) calcula onde cada bloco fica na imagem.
 * A imagem é desenhada num <canvas> de 1080 x 1920 px; as fotos entram como data URL
 * (TournamentReport.imageData), então o canvas nunca fica "sujo" e pode ser exportado.
 */
const DrawShow = (() => {
  'use strict';

  const DESTAQUE = 1700;     // quanto tempo a equipe sorteada fica em destaque, sozinha, no meio da tela
  const PASSO = 2400;        // no modo automático: milissegundos entre uma equipe e a próxima (destaque + "Próximo time...")
  const PAUSA_BLOCO = 900;   // pausa extra ao começar um grupo novo
  const ESPERA_INICIO = 1200; // depois de "Começar", antes da primeira equipe
  const ROLETA_RAPIDA = 1300;   // roleta: os nomes passam bem rápido
  const ROLETA_PENSANDO = 2000; // roleta: "pensando", cada vez mais devagar, até parar na equipe sorteada
  const GIRO = 70;              // milissegundos de cada nome na parte rápida
  const LARGURA = 1080;
  const ALTURA = 1920;
  const COR = Object.freeze({ navy: '#063b74', navyEscuro: '#021a35', verde: '#1fae58', verdeClaro: '#3cc774', sol: '#facc15', branco: '#ffffff', tinta: '#2f3a4a' });
  const RIGHTS = '© Antero Consultoria e Registro de Marcas';

  const esc = (s) => (typeof UI !== 'undefined' ? UI.esc(s) : String(s == null ? '' : s));
  const teamOf = (t, id) => (t.teams || []).find((x) => x.id === id) || null;
  const initials = (tm) => String((tm && (tm.shortName || tm.name)) || '?').slice(0, 3).toUpperCase();

  // ------------------------------------------------------------------ o que é revelado

  /*
   * Grupos: cada grupo é um bloco e cada equipe é um item.
   * Sem grupos (todos contra todos ou mata-mata): um bloco com os jogos da primeira rodada.
   */
  function plan(t) {
    const groups = t.groups || [];
    if (groups.length) {
      return {
        kind: 'groups',
        blocks: groups.map((g) => ({ title: g.name, items: (g.teamIds || []).map((id) => ({ team: id })) }))
      };
    }
    const matches = t.matches || [];
    if (!matches.length) return { kind: 'empty', blocks: [] };
    const first = Math.min.apply(null, matches.map((m) => m.round));
    const list = matches.filter((m) => m.round === first && !m.thirdPlace);
    const title = (list[0] && list[0].stage === 'mata' && list[0].roundName) || (first === 1 ? '1ª rodada' : 'Rodada ' + first);
    return {
      kind: 'matches',
      blocks: [{
        title,
        items: list.map((m) => (m.status === 'bye' ? { bye: m.byeWinner } : { home: m.home, away: m.away }))
      }]
    };
  }

  const countItems = (p) => p.blocks.reduce((n, b) => n + b.items.length, 0);

  /*
   * Posição dos blocos na imagem: 2 colunas quando há 2 grupos ou mais, 1 coluna nos jogos.
   * A altura de cada linha encolhe para tudo caber, entre 46 e 96 px.
   */
  function layout(p, w, h, maxRow = 96) {
    const cols = p.kind === 'groups' && p.blocks.length > 1 ? 2 : 1;
    const gap = 28;
    const head = 70;
    const pad = 22;
    const colW = Math.floor((w - gap * (cols - 1)) / cols);
    const columns = Array.from({ length: cols }, () => []);
    p.blocks.forEach((b, i) => columns[cols === 1 ? 0 : i % cols].push(b));
    const rowsPerCol = columns.map((c) => c.reduce((n, b) => n + b.items.length, 0));
    const headsPerCol = columns.map((c) => c.length);
    let row = maxRow;
    columns.forEach((c, i) => {
      const free = h - headsPerCol[i] * (head + pad * 2) - (c.length - 1) * gap;
      if (rowsPerCol[i]) row = Math.min(row, Math.floor(free / rowsPerCol[i]));
    });
    row = Math.max(46, row);
    const boxes = [];
    columns.forEach((c, ci) => {
      let y = 0;
      c.forEach((b) => {
        const bh = head + pad * 2 + b.items.length * row;
        boxes.push({ block: b, x: ci * (colW + gap), y, w: colW, h: bh });
        y += bh + gap;
      });
    });
    const height = boxes.reduce((m, b) => Math.max(m, b.y + b.h), 0);
    return { cols, row, head, pad, boxes, height };
  }

  /*
   * Posição das chaves com os confrontos na imagem final: 1 coluna quando cabe com folga
   * (linhas de pelo menos 56 px), senão 2 colunas. A linha fica entre 44 e 84 px.
   */
  function finalLayout(blocks, w, h) {
    const gap = 26;
    const head = 60;
    const pad = 20;
    const fit = (cols) => {
      const colW = Math.floor((w - gap * (cols - 1)) / cols);
      const columns = Array.from({ length: cols }, () => []);
      blocks.forEach((b, i) => columns[i % cols].push(b));
      let row = 84;
      columns.forEach((c) => {
        const lines = c.reduce((n, b) => n + b.games.length, 0);
        const free = h - c.length * (head + pad * 2) - Math.max(0, c.length - 1) * gap;
        if (lines) row = Math.min(row, Math.floor(free / lines));
      });
      row = Math.max(44, row);
      const boxes = [];
      columns.forEach((c, ci) => {
        let y = 0;
        c.forEach((b) => {
          const bh = head + pad * 2 + b.games.length * row;
          boxes.push({ block: b, x: ci * (colW + gap), y, w: colW, h: bh });
          y += bh + gap;
        });
      });
      return { cols, row, head, pad, boxes, height: boxes.reduce((m, b) => Math.max(m, b.y + b.h), 0) };
    };
    const one = fit(1);
    return one.row >= 56 || blocks.length < 2 ? one : fit(2);
  }

  // ------------------------------------------------------------------ tela

  let state = null;

  function teamHtml(t, id) {
    const tm = teamOf(t, id);
    if (!tm) return '<span class="ds-nome-eq ds-vazio">A definir</span>';
    const logo = tm.logo && tm.logo.url && typeof Media !== 'undefined' ? Media.img(tm.logo.url, '', 'ds-dot-img', 96) : '';
    return `<span class="ds-dot" style="${logo ? '' : 'background:' + esc(tm.color || COR.navy)}">${logo || esc(initials(tm))}</span><span class="ds-nome-eq">${esc(tm.name)}</span>`;
  }

  function itemHtml(t, it) {
    if (it.team) return teamHtml(t, it.team);
    if (it.bye) return `${teamHtml(t, it.bye)}<span class="ds-x">folga</span>`;
    const lado = (side, id) => `<span class="ds-lado" data-ds-lado="${side}"><span class="ds-oculto" aria-hidden="true">? ? ?</span><span class="ds-real">${teamHtml(t, id)}</span></span>`;
    return `<span class="ds-jogo">${lado('home', it.home)}<span class="ds-x">x</span>${lado('away', it.away)}</span>`;
  }

  function listHtml(t, p) {
    if (!p) return '';
    const n = countItems(p);
    const size = n > 24 ? 'ds-mini' : n > 14 ? 'ds-menor' : '';
    const cols = p.kind === 'groups' && p.blocks.length > 1 ? 'ds-2col' : '';
    let k = 0;
    return `<div class="ds-lista ${cols} ${size}">${p.blocks.map((b) => `
      <section class="ds-bloco">
        <h3>${esc(b.title)}</h3>
        <ol>${b.items.map((it) => (it.home || it.away
          ? `<li class="ds-item ds-item-jogo" data-ds-item="${k++}"><span class="ds-real ds-sempre">${itemHtml(t, it)}</span></li>`
          : `<li class="ds-item" data-ds-item="${k++}"><span class="ds-oculto" aria-hidden="true">? ? ?</span><span class="ds-real">${itemHtml(t, it)}</span></li>`)).join('')}</ol>
      </section>`).join('')}</div>`;
  }

  function subtitle(t) {
    const sport = typeof UI !== 'undefined' ? UI.sportOf(t).name : '';
    const date = typeof TournamentEngine !== 'undefined' && TournamentEngine.dateRange ? TournamentEngine.dateRange(t, (d) => (typeof UI !== 'undefined' ? UI.date(d) : d)) : '';
    return [sport, t.category, date].filter(Boolean).join(' · ');
  }

  function render() {
    const { t, p, phase } = state;
    const cover = (t.logo && t.logo.url) || '';
    const logo = cover && typeof Media !== 'undefined' ? Media.img(cover, '', 'ds-logo-img', 400) : '<img src="assets/img/logo-square.jpg" alt="" class="ds-logo-img" />';
    state.root.innerHTML = `
      <div class="ds-palco" data-ds-palco>
        <header class="ds-topo">
          <span class="ds-logo">${logo}</span>
          <p class="ds-tag">Sorteio oficial</p>
          <h2 class="ds-titulo">${esc(t.name)}</h2>
          <p class="ds-info">${esc(subtitle(t))}</p>
        </header>
        <div class="ds-foco" data-ds-foco aria-live="assertive"></div>
        <div class="ds-meio">${p ? listHtml(t, p) : `<div class="ds-espera"><span class="ds-dado" aria-hidden="true">🎲</span><p>As equipes vão aparecer aqui, uma de cada vez.</p></div>`}</div>
        <p class="ds-status" data-ds-status aria-live="polite">${phase === 'pronto' ? 'Ligue a gravação de tela e toque em Começar.' : ''}</p>
        <footer class="ds-rodape">${esc((typeof APP_CONFIG !== 'undefined' && APP_CONFIG.appName) || 'Vou de Vôlei Brasil')} · ${esc(RIGHTS)}</footer>
      </div>
      <div class="ds-controles" data-ds-controles>${controls(phase)}</div>`;
    if (p) for (let k = 0; k < state.shown; k++) markStep(state.steps[k], false);
    if (state.root.isConnected) setControls(phase);
  }

  function controls(phase) {
    if (phase === 'pronto') {
      return `<button type="button" class="ds-btn ds-btn-principal" data-ds="start">▶ Começar sorteio</button>
        <button type="button" class="ds-btn" data-ds="close">Fechar</button>`;
    }
    if (phase === 'revelando') {
      // Quem conduz o sorteio toca em "Sortear próximo time" a cada equipe; "Automático" segue sozinho.
      const auto = state && state.auto;
      return `<button type="button" class="ds-btn ds-btn-principal" data-ds="next" ${state && state.busy ? 'disabled' : ''}>🎲 Sortear próximo time</button>
        <button type="button" class="ds-btn" data-ds="auto" aria-pressed="${auto ? 'true' : 'false'}">${auto ? '⏸ Parar automático' : '⏩ Automático'}</button>
        <button type="button" class="ds-btn ds-btn-discreto" data-ds="skip" aria-label="Mostrar todas as equipes agora">Mostrar tudo</button>`;
    }
    return `<button type="button" class="ds-btn ds-btn-principal" data-ds="share">📲 Mandar imagem (Instagram)</button>
      <button type="button" class="ds-btn" data-ds="download">Baixar imagem</button>
      <button type="button" class="ds-btn" data-ds="replay">Repetir</button>
      <button type="button" class="ds-btn" data-ds="close">Fechar</button>`;
  }

  function setControls(phase) {
    state.phase = phase;
    const box = state.root.querySelector('[data-ds-controles]');
    if (!box) return;
    box.innerHTML = controls(phase);
    // O palco encolhe para os botões ficarem embaixo dele, sem cobrir o rodapé.
    state.root.style.setProperty('--ds-ctrl', box.offsetHeight + 'px');
  }

  function setStatus(text) {
    const el = state.root.querySelector('[data-ds-status]');
    if (el) el.textContent = text;
  }

  /*
   * Passos do sorteio: UMA equipe por passo.
   * Grupos: cada equipe entra no seu grupo e o destaque mostra quem ela vai enfrentar ali.
   * Jogos (liga ou mata-mata): primeiro sai a equipe da casa ("x ?"), depois o adversário, fechando o confronto.
   */
  function buildSteps(p) {
    const steps = [];
    if (p.kind === 'groups') {
      const start = [];
      let k = 0;
      p.blocks.forEach((b) => { start.push(k); k += b.items.length; });
      const deepest = Math.max.apply(null, p.blocks.map((b) => b.items.length));
      for (let pos = 0; pos < deepest; pos++) {
        p.blocks.forEach((b, bi) => {
          const it = b.items[pos];
          if (!it) return;
          steps.push({ kind: 'team', team: it.team, i: start[bi] + pos, block: b, n: pos + 1, firstOfBlock: pos > 0 && bi === 0 });
        });
      }
      return steps;
    }
    let i = 0;
    p.blocks.forEach((b) => {
      b.items.forEach((it, n) => {
        const base = { i, block: b, n: n + 1, firstOfBlock: n === 0 };
        if (it.team) steps.push(Object.assign({ kind: 'team', team: it.team }, base));
        else if (it.bye) steps.push(Object.assign({ kind: 'bye', team: it.bye }, base));
        else {
          steps.push(Object.assign({ kind: 'home', team: it.home, other: it.away }, base));
          steps.push(Object.assign({ kind: 'away', team: it.away, other: it.home }, base, { firstOfBlock: false }));
        }
        i += 1;
      });
    });
    return steps;
  }

  function clearNew() {
    state.root.querySelectorAll('.ds-novo').forEach((x) => x.classList.remove('ds-novo'));
  }

  function markStep(st, fresh) {
    if (!st) return;
    const li = state.root.querySelector(`[data-ds-item="${st.i}"]`);
    if (!li) return;
    clearNew();
    if (st.kind === 'home' || st.kind === 'away') {
      const lado = li.querySelector(`[data-ds-lado="${st.kind}"]`);
      if (lado) lado.classList.add('ds-on');
      if (st.kind === 'away') li.classList.add('ds-on');
    } else li.classList.add('ds-on');
    if (fresh) li.classList.add('ds-novo');
  }

  // Adversários já sorteados no mesmo grupo (antes desta equipe).
  function rivalsSoFar(st) {
    const ids = st.block.items.slice(0, st.n - 1).map((it) => it.team).filter(Boolean);
    return ids.map((id) => (teamOf(state.t, id) || {}).name).filter(Boolean);
  }

  function bigTeam(id) {
    const tm = teamOf(state.t, id);
    if (!tm) return '<div class="ds-foco-eq"><span class="ds-foco-nome">A definir</span></div>';
    const logo = tm.logo && tm.logo.url && typeof Media !== 'undefined' ? Media.img(tm.logo.url, '', 'ds-dot-img', 240) : '';
    return `<div class="ds-foco-eq"><span class="ds-dot ds-foco-dot" style="${logo ? '' : 'background:' + esc(tm.color || COR.navy)}">${logo || esc(initials(tm))}</span><span class="ds-foco-nome">${esc(tm.name)}</span></div>`;
  }

  const labelOf = (st) => (st.kind === 'team' ? `${st.block.title} · ${st.n}ª equipe` : `${st.block.title} · jogo ${st.n}`);
  const isGame = (st) => st.kind === 'home' || st.kind === 'away';
  const MISTERIO = '<div class="ds-foco-x">x</div><div class="ds-foco-eq ds-foco-misterio"><span class="ds-foco-nome">? ? ?</span></div>';

  function showFoco(html) {
    const el = state.root.querySelector('[data-ds-foco]');
    if (!el) return null;
    el.innerHTML = html;
    el.classList.remove('ds-foco-on');
    void el.offsetWidth; // reinicia a animação de entrada
    el.classList.add('ds-foco-on');
    return el;
  }

  function spotlight(st) {
    let corpo = '';
    let rodape = '';
    if (st.kind === 'team') {
      const rivals = rivalsSoFar(st);
      corpo = bigTeam(st.team);
      rodape = rivals.length ? `Vai enfrentar: ${rivals.join(', ')}` : `Abre o ${st.block.title}`;
    } else if (st.kind === 'bye') {
      corpo = bigTeam(st.team);
      rodape = 'Passa direto para a próxima fase (folga)';
    } else if (st.kind === 'home') {
      corpo = bigTeam(st.team) + MISTERIO;
      rodape = 'Quem será o adversário?';
    } else {
      corpo = `${bigTeam(st.other)}<div class="ds-foco-x">x</div>${bigTeam(st.team)}`;
      rodape = 'Confronto definido!';
    }
    showFoco(`<div class="ds-foco-cartao ds-revela ${isGame(st) ? 'ds-foco-jogo' : ''}">
      <p class="ds-foco-etiqueta">${esc(labelOf(st))}</p>${corpo}<p class="ds-foco-rodape">${esc(rodape)}</p></div>`);
  }

  // ------------------------------------------------------------------ roleta

  /*
   * Tempo de cada nome na roleta: bem rápido no começo e, nos ~2 segundos finais ("pensando"),
   * cada vez mais devagar, até parar. Função pura (fácil de testar).
   */
  function rouletteTicks(fast = ROLETA_RAPIDA, slow = ROLETA_PENSANDO) {
    const ticks = [];
    for (let s = 0; s < fast; s += GIRO) ticks.push(GIRO);
    let d = 110;
    let s = 0;
    while (s + d <= slow) { ticks.push(Math.round(d)); s += d; d *= 1.32; }
    if (slow - s > 0) ticks.push(Math.round(slow - s));
    return ticks;
  }

  // Equipes que ainda podem sair (desta em diante); se sobrar só uma, a roleta gira com todas.
  function roulettePool(from) {
    const ids = [];
    state.steps.slice(from).forEach((s) => { if (s.team && ids.indexOf(s.team) < 0) ids.push(s.team); });
    return ids.length > 1 ? ids : (state.t.teams || []).map((x) => x.id);
  }

  function spinTeam(id) {
    const tm = teamOf(state.t, id);
    if (!tm) return '';
    return `<div class="ds-foco-eq"><span class="ds-dot ds-foco-dot" style="background:${esc(tm.color || COR.navy)}">${esc(initials(tm))}</span><span class="ds-foco-nome">${esc(tm.name)}</span></div>`;
  }

  /*
   * Roleta: os nomes das equipes passam bem rápido, depois a roleta "pensa" uns 2 segundos,
   * cada vez mais devagar, e só então a equipe sorteada aparece (done).
   */
  function spin(st, done) {
    const pool = roulettePool(state.shown - 1);
    const antes = st.kind === 'away' ? `${bigTeam(st.other)}<div class="ds-foco-x">x</div>` : '';
    const depois = st.kind === 'home' ? MISTERIO : '';
    const el = showFoco(`<div class="ds-foco-cartao ds-roleta ${isGame(st) ? 'ds-foco-jogo' : ''}">
      <p class="ds-foco-etiqueta">${esc(labelOf(st))}</p>${antes}<div class="ds-roleta-janela" data-ds-roleta></div>${depois}
      <p class="ds-foco-rodape" data-ds-roleta-msg>Sorteando...</p></div>`);
    if (!el) { done(); return; }
    const card = el.firstElementChild;
    const win = el.querySelector('[data-ds-roleta]');
    const msg = el.querySelector('[data-ds-roleta-msg]');
    const ticks = rouletteTicks();
    const fastCount = Math.ceil(ROLETA_RAPIDA / GIRO);
    let last = null;
    const tick = (n) => {
      if (!state) return;
      if (n >= ticks.length) { done(); return; }
      let id = pool[Math.floor(Math.random() * pool.length)];
      if (pool.length > 1) while (id === last) id = pool[Math.floor(Math.random() * pool.length)];
      last = id;
      win.innerHTML = spinTeam(id);
      if (n === fastCount) {
        card.classList.add('ds-pensando');
        msg.innerHTML = 'Pensando<span class="ds-pontos" aria-hidden="true"><i>.</i><i>.</i><i>.</i></span>';
      }
      schedule(() => tick(n + 1), ticks[n]);
    };
    tick(0);
  }

  // ------------------------------------------------------------------ tela final: chaves e confrontos

  /*
   * Os confrontos de cada chave. Grupos: todos os jogos do grupo (cada par uma vez, na ordem das rodadas).
   * Liga ou mata-mata: os jogos da primeira rodada (e quem folga).
   */
  function confrontos(t, p) {
    if (p.kind === 'groups') {
      return (t.groups || []).map((g) => {
        const seen = {};
        const games = (t.matches || [])
          .filter((m) => m.stage === 'grupo' && m.groupId === g.id)
          .sort((a, b) => a.round - b.round)
          .filter((m) => {
            const key = [m.home, m.away].sort().join('|');
            if (seen[key]) return false;
            seen[key] = true;
            return true;
          })
          .map((m) => ({ home: m.home, away: m.away }));
        return { title: g.name, games };
      });
    }
    return p.blocks.map((b) => ({ title: b.title, games: b.items.map((it) => (it.bye ? { bye: it.bye } : { home: it.home, away: it.away })) }));
  }

  function finalHtml(t, p) {
    const blocks = confrontos(t, p);
    const lines = blocks.reduce((n, b) => n + b.games.length + 1.5, 0);
    const size = lines > 24 ? 'ds-mini' : lines > 12 ? 'ds-menor' : '';
    const cols = blocks.length > 1 && lines > 28 ? 'ds-2col' : '';
    const nome = (id) => { const tm = teamOf(t, id); return tm ? esc(tm.name) : 'A definir'; };
    const linha = (gm) => (gm.bye
      ? `<li class="ds-conf"><span class="ds-conf-a">${nome(gm.bye)}</span><span class="ds-conf-x ds-conf-folga">folga</span><span class="ds-conf-b"></span></li>`
      : `<li class="ds-conf"><span class="ds-conf-a">${nome(gm.home)}</span><span class="ds-conf-x">x</span><span class="ds-conf-b">${nome(gm.away)}</span></li>`);
    return `<div class="ds-final ${size}" data-ds-final>
      <h3 class="ds-final-titulo">Sorteio finalizado!</h3>
      <p class="ds-final-sub">Estas são as chaves e os times que vão se confrontar</p>
      <div class="ds-final-chaves ${cols}">${blocks.map((b) => `
        <section class="ds-chave"><h4>${esc(b.title)}</h4><ul>${b.games.map(linha).join('')}</ul></section>`).join('')}</div>
    </div>`;
  }

  function hideSpotlight() {
    const el = state && state.root.querySelector('[data-ds-foco]');
    if (el) { el.classList.remove('ds-foco-on'); el.innerHTML = ''; }
  }

  function schedule(fn, ms) {
    const id = setTimeout(fn, ms);
    state.timers.push(id);
  }

  function clearTimers() {
    if (!state) return;
    state.timers.forEach(clearTimeout);
    state.timers = [];
  }

  function setBusy(busy) {
    state.busy = busy;
    const b = state.root.querySelector('[data-ds="next"]');
    if (b) b.disabled = busy;
  }

  /*
   * Um passo: a equipe sorteada aparece sozinha, grande, com o seu confronto. Depois ela vai para o
   * seu lugar nos grupos, que ficam à vista com a mensagem "Próximo time...". O passo seguinte só
   * começa quando alguém toca em "Sortear próximo time" (ou sozinho, no modo Automático).
   */
  function revealNext() {
    if (!state || state.busy) return;
    if (state.shown >= state.steps.length) { finish(); return; }
    const st = state.steps[state.shown];
    state.shown += 1;
    setBusy(true);
    setWaiting(false);
    setStatus(labelOf(st));
    spin(st, () => {
      spotlight(st);
      schedule(() => {
        hideSpotlight();
        markStep(st, true);
        setBusy(false);
        if (state.shown >= state.steps.length) { schedule(finish, 900); return; }
        setWaiting(true);
        const next = state.steps[state.shown];
        if (state.auto) schedule(revealNext, PASSO - DESTAQUE + (next && next.firstOfBlock ? PAUSA_BLOCO : 0));
      }, DESTAQUE);
    });
  }

  // Mensagem entre uma equipe e a próxima.
  function setWaiting(on) {
    const el = state.root.querySelector('[data-ds-status]');
    if (!el) return;
    el.classList.toggle('ds-proximo', on);
    if (on) el.innerHTML = '<span class="ds-proximo-txt">Próximo time</span><span class="ds-pontos" aria-hidden="true"><i>.</i><i>.</i><i>.</i></span>';
  }

  function toggleAuto() {
    state.auto = !state.auto;
    setControls('revelando');
    if (state.auto && !state.busy) revealNext();
  }

  function finish() {
    clearTimers();
    hideSpotlight();
    state.busy = false;
    setWaiting(false);
    state.steps.forEach((st) => markStep(st, false));
    clearNew();
    state.shown = state.steps.length;
    // Tela final: as chaves com os times que vão se confrontar.
    const palco = state.root.querySelector('[data-ds-palco]');
    if (palco) palco.classList.add('ds-fim');
    state.root.querySelector('.ds-meio').innerHTML = finalHtml(state.t, state.p);
    setStatus('Boa sorte a todas as equipes!');
    setControls('fim');
  }

  function startReveal() {
    state.shown = 0;
    state.busy = false;
    state.steps = buildSteps(state.p);
    hideSpotlight();
    const palco = state.root.querySelector('[data-ds-palco]');
    if (palco) palco.classList.remove('ds-fim');
    state.root.querySelector('.ds-meio').innerHTML = listHtml(state.t, state.p);
    setControls('revelando');
    setStatus('Sorteando...');
    schedule(revealNext, ESPERA_INICIO);
  }

  function start() {
    if (state.onStart) {
      try {
        const t = state.onStart();
        if (t) state.t = t;
      } catch (err) {
        if (typeof UI !== 'undefined') UI.toast(err.message || 'Não foi possível fazer o sorteio.', 'error');
        close();
        return;
      }
      state.onStart = null; // o sorteio acontece uma vez só; "Repetir" só mostra de novo
      state.drawn = true;
    }
    state.p = plan(state.t);
    if (!countItems(state.p)) { if (typeof UI !== 'undefined') UI.toast('Ainda não há sorteio para mostrar.', 'error'); close(); return; }
    enterFullscreen();
    startReveal();
  }

  function replay() {
    clearTimers();
    startReveal();
  }

  // ------------------------------------------------------------------ imagem do resultado

  async function loadImage(src) {
    if (!src) return null;
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = src;
    });
  }

  async function dataOf(url, max) {
    const R = typeof TournamentReport !== 'undefined' ? TournamentReport : null;
    if (!R || !url) return null;
    try {
      const d = await R.imageData(url, max);
      return d ? d.data : null;
    } catch (err) { return null; }
  }

  function roundRect(g, x, y, w, h, r) {
    g.beginPath();
    g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r);
    g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r);
    g.arcTo(x, y, x + w, y, r);
    g.closePath();
  }

  function fitText(g, text, maxW) {
    let s = String(text || '');
    if (g.measureText(s).width <= maxW) return s;
    while (s.length > 1 && g.measureText(s + '…').width > maxW) s = s.slice(0, -1);
    return s.trimEnd() + '…';
  }

  function wrap(g, text, maxW, maxLines) {
    const words = String(text || '').split(/\s+/);
    const lines = [];
    let line = '';
    words.forEach((w) => {
      const tryLine = line ? line + ' ' + w : w;
      if (g.measureText(tryLine).width <= maxW || !line) line = tryLine;
      else { lines.push(line); line = w; }
    });
    if (line) lines.push(line);
    if (lines.length > maxLines) {
      const kept = lines.slice(0, maxLines);
      kept[maxLines - 1] = fitText(g, lines.slice(maxLines - 1).join(' '), maxW);
      return kept;
    }
    return lines;
  }


  async function buildImage(t, p) {
    const canvas = document.createElement('canvas');
    canvas.width = LARGURA;
    canvas.height = ALTURA;
    const g = canvas.getContext('2d');
    if (document.fonts && document.fonts.ready) { try { await document.fonts.ready; } catch (err) { /* segue com a fonte do sistema */ } }

    // Fundo da marca
    const bg = g.createLinearGradient(0, 0, 0, ALTURA);
    bg.addColorStop(0, COR.navyEscuro);
    bg.addColorStop(0.55, COR.navy);
    bg.addColorStop(1, '#0a4d94');
    g.fillStyle = bg;
    g.fillRect(0, 0, LARGURA, ALTURA);
    g.fillStyle = COR.verde;
    g.fillRect(0, 0, LARGURA, 14);

    // Logo do evento (ou da plataforma) num cartão branco
    const logoSrc = (t.logo && t.logo.url && typeof Media !== 'undefined') ? await dataOf(Media.imageSrc(t.logo.url, 600), 600) : null;
    const logo = await loadImage(logoSrc || (await dataOf('assets/img/logo-square.jpg', 400)));
    const L = 250;
    const lx = (LARGURA - L) / 2;
    const ly = 70;
    g.fillStyle = COR.branco;
    roundRect(g, lx, ly, L, L, 40);
    g.fill();
    if (logo) {
      const s = Math.min((L - 30) / logo.width, (L - 30) / logo.height);
      const w = logo.width * s;
      const h = logo.height * s;
      g.drawImage(logo, lx + (L - w) / 2, ly + (L - h) / 2, w, h);
    }

    // Títulos
    g.textAlign = 'center';
    g.textBaseline = 'alphabetic';
    g.fillStyle = COR.verdeClaro;
    g.font = '800 34px Outfit, "DM Sans", sans-serif';
    g.fillText('SORTEIO OFICIAL', LARGURA / 2, ly + L + 70);
    g.fillStyle = COR.branco;
    g.font = '800 64px Outfit, "DM Sans", sans-serif';
    const lines = wrap(g, t.name, LARGURA - 140, 2);
    let y = ly + L + 150;
    lines.forEach((ln) => { g.fillText(ln, LARGURA / 2, y); y += 74; });
    g.fillStyle = 'rgba(255,255,255,.78)';
    g.font = '500 32px "DM Sans", sans-serif';
    g.fillText(fitText(g, subtitle(t), LARGURA - 140), LARGURA / 2, y);
    y += 50;

    // Chamada da tela final
    g.fillStyle = COR.sol;
    g.font = '800 44px Outfit, "DM Sans", sans-serif';
    g.fillText('Sorteio finalizado!', LARGURA / 2, y + 30);
    g.fillStyle = COR.branco;
    g.font = '600 30px "DM Sans", sans-serif';
    g.fillText(fitText(g, 'Estas são as chaves e os times que vão se confrontar', LARGURA - 140), LARGURA / 2, y + 78);
    y += 110;

    // Chaves com os confrontos
    const top = y + 10;
    const bottom = ALTURA - 150;
    const margin = 70;
    const F = finalLayout(confrontos(t, p), LARGURA - margin * 2, bottom - top);
    const offset = Math.max(0, Math.floor((bottom - top - F.height) / 2));
    const nome = (id) => (teamOf(t, id) || { name: 'A definir' }).name;
    F.boxes.forEach((bx) => {
      const x = margin + bx.x;
      const by = top + offset + bx.y;
      g.fillStyle = COR.branco;
      roundRect(g, x, by, bx.w, bx.h, 30);
      g.fill();
      g.fillStyle = COR.verde;
      g.font = '800 34px Outfit, "DM Sans", sans-serif';
      g.textAlign = 'left';
      g.textBaseline = 'middle';
      g.fillText(String(bx.block.title || '').toUpperCase(), x + 30, by + F.pad + F.head / 2);
      const mid = x + bx.w / 2;
      // Letra do tamanho que cabe o nome mais comprido da chave (entre 24 e 38 px), sem cortar.
      let size = Math.round(Math.min(38, F.row * 0.5));
      const longest = (sz) => {
        g.font = `700 ${sz}px Outfit, "DM Sans", sans-serif`;
        return bx.block.games.reduce((m, gm) => Math.max(m, g.measureText(nome(gm.bye || gm.home)).width, gm.away ? g.measureText(nome(gm.away)).width : 0), 0);
      };
      while (size > 24 && longest(size) > bx.w / 2 - 30 - size) size -= 1;
      const half = bx.w / 2 - 30 - size;
      bx.block.games.forEach((gm, n) => {
        const cy = by + F.pad + F.head + F.row * n + F.row / 2;
        if (n % 2 === 0) {
          g.fillStyle = '#eef4fb';
          roundRect(g, x + 16, cy - F.row / 2 + 3, bx.w - 32, F.row - 6, 14);
          g.fill();
        }
        g.font = `700 ${size}px Outfit, "DM Sans", sans-serif`;
        g.fillStyle = COR.navy;
        g.textAlign = 'right';
        g.fillText(fitText(g, nome(gm.bye || gm.home), half), mid - size, cy + 1);
        g.textAlign = 'left';
        if (!gm.bye) g.fillText(fitText(g, nome(gm.away), half), mid + size, cy + 1);
        g.textAlign = 'center';
        g.fillStyle = gm.bye ? '#7b8798' : '#d4a106';
        g.font = `800 ${Math.round(size * (gm.bye ? 0.7 : 0.9))}px Outfit, sans-serif`;
        g.fillText(gm.bye ? 'folga' : 'x', mid, cy + 1);
      });
    });

    // Rodapé
    g.textAlign = 'center';
    g.textBaseline = 'alphabetic';
    g.fillStyle = COR.branco;
    g.font = '700 32px Outfit, "DM Sans", sans-serif';
    g.fillText((typeof APP_CONFIG !== 'undefined' && APP_CONFIG.appName) || 'Vou de Vôlei Brasil', LARGURA / 2, ALTURA - 90);
    g.fillStyle = 'rgba(255,255,255,.6)';
    g.font = '400 22px "DM Sans", sans-serif';
    g.fillText(RIGHTS + '. Todos os direitos reservados.', LARGURA / 2, ALTURA - 50);

    return new Promise((resolve) => canvas.toBlob((b) => resolve(b), 'image/png'));
  }

  function fileName(t) {
    const slug = String(t.name || 'evento').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);
    return 'sorteio-' + (slug || 'evento') + '.png';
  }

  async function imageFile() {
    if (state.file) return state.file;
    const blob = await buildImage(state.t, state.p);
    if (!blob) throw new Error('Não foi possível gerar a imagem.');
    state.file = typeof File === 'function' ? new File([blob], fileName(state.t), { type: 'image/png' }) : blob;
    return state.file;
  }

  async function shareImage() {
    try {
      setStatus('Preparando a imagem...');
      const file = await imageFile();
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: 'Sorteio: ' + (state.t.name || '') });
        setStatus('Escolha Instagram e depois Story ou Feed.');
      } else {
        download(file);
        setStatus('Este aparelho não abre o menu de compartilhar. A imagem foi baixada: poste pelo Instagram.');
      }
    } catch (err) {
      if (err && err.name === 'AbortError') { setStatus('Sorteio concluído.'); return; }
      setStatus('Não foi possível compartilhar. Toque em Baixar imagem.');
    }
  }

  function download(file) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(file);
    a.download = file.name || 'sorteio.png';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }

  async function downloadImage() {
    try {
      setStatus('Preparando a imagem...');
      download(await imageFile());
      setStatus('Imagem salva. No Instagram, toque em + e escolha a imagem.');
    } catch (err) { setStatus('Não foi possível gerar a imagem.'); }
  }

  // ------------------------------------------------------------------ tela cheia e tela acesa

  function enterFullscreen() {
    const el = document.documentElement;
    try { if (el.requestFullscreen && !document.fullscreenElement) el.requestFullscreen().catch(() => {}); } catch (err) { /* nem todo aparelho deixa */ }
    try {
      if (navigator.wakeLock && navigator.wakeLock.request) navigator.wakeLock.request('screen').then((l) => { if (state) state.wake = l; }).catch(() => {});
    } catch (err) { /* tela acesa é só um conforto */ }
  }

  function leaveFullscreen() {
    try { if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(() => {}); } catch (err) { /* ok */ }
    try { if (state && state.wake) state.wake.release(); } catch (err) { /* ok */ }
  }

  // ------------------------------------------------------------------ abrir e fechar

  function onClick(e) {
    const b = e.target.closest('[data-ds]');
    if (!b || !state) return;
    e.preventDefault();
    const what = b.getAttribute('data-ds');
    if (what === 'start') start();
    else if (what === 'skip') finish();
    else if (what === 'next') revealNext();
    else if (what === 'auto') toggleAuto();
    else if (what === 'replay') replay();
    else if (what === 'share') shareImage();
    else if (what === 'download') downloadImage();
    else if (what === 'close') close();
  }

  function onKey(e) {
    if (e.key === 'Escape') { close(); return; }
    if (state && state.phase === 'revelando' && (e.key === ' ' || e.key === 'ArrowRight') && !(e.target.closest && e.target.closest('button'))) { e.preventDefault(); revealNext(); }
  }

  function open(t, options) {
    close();
    const o = options || {};
    const root = document.createElement('div');
    root.className = 'ds';
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-modal', 'true');
    root.setAttribute('aria-label', 'Sorteio para o Instagram');
    state = { t, root, onStart: o.onStart || null, onClose: o.onClose || null, p: o.onStart ? null : plan(t), phase: 'pronto', shown: 0, timers: [], file: null, drawn: false, auto: !!o.auto, busy: false };
    document.body.appendChild(root);
    state.prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    render();
    root.addEventListener('click', onClick);
    document.addEventListener('keydown', onKey);
    window.addEventListener('hashchange', close);
    const first = root.querySelector('[data-ds="start"]');
    if (first) first.focus();
    return root;
  }

  function close() {
    if (!state) return;
    const s = state;
    clearTimers();
    leaveFullscreen();
    s.root.removeEventListener('click', onClick);
    document.removeEventListener('keydown', onKey);
    window.removeEventListener('hashchange', close);
    s.root.remove();
    document.body.style.overflow = s.prevOverflow || '';
    state = null;
    if (s.onClose) s.onClose(s.drawn);
  }

  return Object.freeze({ open, close, plan, buildSteps, layout, finalLayout, confrontos, rouletteTicks, buildImage, fileName, DESTAQUE, PASSO, PAUSA_BLOCO, ROLETA_RAPIDA, ROLETA_PENSANDO, LARGURA, ALTURA, isOpen: () => !!state, _state: () => state });
})();
