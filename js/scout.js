/*
 * Vou de Vôlei Brasil · Torneios
 * Ficha de scout para imprimir e marcar à mão, por jogo.
 *   - Ficha do jogo: uma página (A4 deitada) por equipe, com os atletas nas linhas e os fundamentos
 *     do esporte nas colunas, cada célula com espaço para os riscos e uma caixinha para o total.
 *   - Fichas individuais: uma ficha por atleta (duas por folha A4, com linha de recorte),
 *     com os fundamentos nas linhas e os sets (ou tempos) nas colunas.
 * O que o app já sabe (evento, jogo, fase, equipes, atletas, data, horário, quadra) vem preenchido;
 * o resto fica em branco para preencher à mão. Nunca leva documento, nascimento, contato nem valores.
 * Usa as ferramentas de PDF de js/report.js (TournamentReport).
 *
 * Direitos: © Antero Consultoria e Registro de Marcas. Todos os direitos reservados.
 */
(function (root) {
  'use strict';

  const R = root.TournamentReport || (typeof require === 'function' ? require('./report.js') : null);
  const E = root.TournamentEngine || (typeof require === 'function' ? require('./engine.js') : null);
  const Rules = root.SportsRules || (typeof require === 'function' ? require('./sports.js') : null);

  const EXTRA_COLUMNS = 1; // colunas em branco para um fundamento escrito à mão
  const MIN_ROWS = 6;

  // ------------------------------------------------------------------ dados (sem tela)

  function periodsOf(t, sport) {
    if (sport.scoring === 'sets') {
      const n = Math.max(1, Math.min(7, E.setRules(t).bestOf || 3));
      return Array.from({ length: n }, (_, i) => 'Set ' + (i + 1));
    }
    if (sport.id === 'basquete') return ['1º quarto', '2º quarto', '3º quarto', '4º quarto'];
    return ['1º tempo', '2º tempo'];
  }

  function sideLabel(t, m, side) {
    const src = side === 'home' ? m.homeSrc : m.awaySrc;
    if (!src) return '';
    if (src.t === 'group') {
      const g = (t.groups || []).find((x) => x.id === src.g);
      return src.pos + 'º do ' + (g ? g.name : '');
    }
    if (src.t === 'win' || src.t === 'lose') {
      const n = (t.matches || []).findIndex((x) => x.id === src.m) + 1;
      return (src.t === 'win' ? 'Vencedor' : 'Perdedor') + ' do jogo ' + n;
    }
    return '';
  }

  // Só nome e número da camisa: o resto do cadastro do atleta nunca vai para a ficha.
  function rosterOf(team) {
    return ((team && team.players) || []).map((p) => ({ number: p.number ? String(p.number) : '', name: p.name || '' }))
      .sort((a, b) => (Number(a.number) || 999) - (Number(b.number) || 999) || a.name.localeCompare(b.name, 'pt-BR'));
  }

  function gameOf(t, m, sport) {
    const number = (t.matches || []).indexOf(m) + 1;
    const g = m.groupId ? (t.groups || []).find((x) => x.id === m.groupId) : null;
    const phase = [g ? g.name : '', m.roundName || ''].filter(Boolean).join(' · ');
    const team = (side) => {
      const id = m[side];
      const tm = id ? (t.teams || []).find((x) => x.id === id) : null;
      return { name: tm ? tm.name : '', hint: tm ? '' : sideLabel(t, m, side), players: rosterOf(tm) };
    };
    const home = team('home');
    const away = team('away');
    const singleDay = !t.endDate || t.endDate === t.startDate;
    return {
      id: m.id,
      number,
      phase,
      date: R.fmtDate(m.date || (singleDay ? t.startDate : '')),
      time: m.time || '',
      court: m.court || '',
      sides: [
        Object.assign({}, home, { opponent: away.name || away.hint }),
        Object.assign({}, away, { opponent: home.name || home.hint })
      ]
    };
  }

  // Jogos que dá para imprimir: todos menos as folgas. Na ordem da tabela.
  function printableMatches(t) {
    return (t.matches || []).filter((m) => m.status !== 'bye' && !m.byeWinner);
  }

  /*
   * matchIds: lista de jogos (vazia = todos os jogos que ainda não acabaram).
   * kind: 'jogo' (ficha das duas equipes) ou 'atleta' (fichas individuais).
   */
  function build(t, matchIds, kind) {
    const sport = Rules.forTournament(t);
    const all = printableMatches(t);
    const chosen = matchIds && matchIds.length ? all.filter((m) => matchIds.indexOf(m.id) >= 0) : all.filter((m) => m.status !== 'encerrado');
    const stats = sport.playerStats.map((s) => ({ short: s.short, label: s.label }));
    const roster = sport.roster || { max: 12 };
    const games = chosen.map((m) => gameOf(t, m, sport));
    const one = games.length === 1 ? '-jogo-' + games[0].number : '';
    const what = kind === 'atleta' ? 'fichas-individuais' : 'ficha-de-scout';
    return {
      kind: kind === 'atleta' ? 'atleta' : 'jogo',
      title: t.name || 'Evento',
      sportName: sport.name + (sport.formation ? ' · ' + sport.formation.label : ''),
      teamLabel: sport.teamLabel || 'Equipe',
      fileName: what + '-' + R.slug(t.name) + one + '.pdf',
      stats,
      totalLabel: stats.length && sport.playerStats.some((s) => s.countsAsPoint) ? 'Pontos' : '',
      periods: periodsOf(t, sport),
      rows: Math.max(MIN_ROWS, Math.min(16, Number(roster.max) || 12)),
      games
    };
  }

  // ------------------------------------------------------------------ desenho

  const C = () => R.COLOR;
  const set = (doc, fn, color) => doc[fn].apply(doc, color);

  function header(doc, W, label, model, game, images) {
    const col = C();
    set(doc, 'setFillColor', col.navy);
    doc.rect(0, 0, W, 22, 'F');
    set(doc, 'setFillColor', col.sun);
    doc.rect(0, 22, W, 1.2, 'F');
    let x = 10;
    const img = images.event || images.app;
    if (img) {
      set(doc, 'setFillColor', col.white);
      doc.roundedRect(x, 3, 16, 16, 2, 2, 'F');
      try { doc.addImage(img.data, img.format, x + 1, 4, 14, 14); } catch (e) { /* imagem inválida: segue sem ela */ }
      x += 20;
    }
    set(doc, 'setTextColor', col.sun);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.text(R.pdfText(label + ' · JOGO ' + game.number + (game.phase ? ' · ' + game.phase.toUpperCase() : '')), x, 9);
    set(doc, 'setTextColor', col.white);
    doc.setFontSize(13);
    doc.text(doc.splitTextToSize(R.pdfText(model.title), W - x - 62)[0], x, 16.5);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.text(R.pdfText(model.sportName), W - 10, 9, { align: 'right' });
    doc.text(R.pdfText(R.APP_NAME), W - 10, 16.5, { align: 'right' });
  }

  // Campo "rótulo: valor" com linha para escrever quando o valor não existe.
  function field(doc, x, y, w, label, value) {
    const col = C();
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    set(doc, 'setTextColor', col.muted);
    doc.text(R.pdfText(label), x, y);
    const lx = x + doc.getTextWidth(R.pdfText(label)) + 1.5;
    if (value) {
      set(doc, 'setTextColor', col.ink);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.5);
      doc.text(doc.splitTextToSize(R.pdfText(value), x + w - lx)[0], lx, y);
    } else {
      set(doc, 'setDrawColor', col.muted);
      doc.setLineWidth(0.2);
      doc.line(lx, y + 0.8, x + w - 2, y + 0.8);
    }
  }

  // Caixas do placar por set/tempo: "Set 1 [ ] x [ ]".
  function scoreBoxes(doc, x, y, periods, maxW) {
    const col = C();
    const each = Math.min(30, maxW / periods.length);
    periods.forEach((p, i) => {
      const px = x + i * each;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7);
      set(doc, 'setTextColor', col.muted);
      doc.text(R.pdfText(p), px + (each - 2) / 2, y, { align: 'center' });
      set(doc, 'setDrawColor', col.navy);
      doc.setLineWidth(0.3);
      const bw = (each - 8) / 2;
      doc.rect(px, y + 1.5, bw, 7);
      doc.rect(px + bw + 4, y + 1.5, bw, 7);
      set(doc, 'setTextColor', col.ink);
      doc.text('x', px + bw + 2, y + 6.2, { align: 'center' });
    });
  }

  function signatures(doc, x, y, w, labels) {
    const col = C();
    const each = w / labels.length;
    labels.forEach((l, i) => {
      const sx = x + i * each;
      set(doc, 'setDrawColor', col.ink);
      doc.setLineWidth(0.25);
      doc.line(sx + 4, y, sx + each - 4, y);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      set(doc, 'setTextColor', col.muted);
      doc.text(R.pdfText(l), sx + each / 2, y + 3.8, { align: 'center' });
    });
  }

  function footer(doc, W, H, model) {
    const col = C();
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.8);
    set(doc, 'setTextColor', col.muted);
    doc.text(R.pdfText(model.title + ' · ficha de scout gerada em ' + model.generatedAt + ' pelo app ' + R.APP_NAME), 10, H - 7);
    doc.text(R.pdfText(R.RIGHTS), 10, H - 3.8);
  }

  // Célula de fundamento: espaço livre para os riscos e uma caixinha de total no canto.
  function tallyCell(doc, x, y, w, h) {
    const col = C();
    set(doc, 'setDrawColor', col.line);
    doc.setLineWidth(0.2);
    const bw = Math.min(7, w * 0.32);
    const bh = Math.min(4.6, h - 1.4);
    doc.rect(x + w - bw - 0.8, y + h - bh - 0.7, bw, bh);
  }

  // Ficha do jogo: uma página A4 deitada por equipe.
  function drawTeamPage(doc, model, game, side, images) {
    const col = C();
    const W = doc.internal.pageSize.getWidth();
    const H = doc.internal.pageSize.getHeight();
    header(doc, W, 'FICHA DE SCOUT', model, game, images);
    const L = 10;
    const inner = W - 2 * L;
    let y = 30;
    field(doc, L, y, inner * 0.42, model.teamLabel + ':', side.name || side.hint);
    field(doc, L + inner * 0.42, y, inner * 0.32, 'Adversário:', side.opponent);
    field(doc, L + inner * 0.74, y, inner * 0.26, 'Data:', game.date);
    y += 7;
    field(doc, L, y, inner * 0.2, 'Horário:', game.time);
    field(doc, L + inner * 0.2, y, inner * 0.22, 'Quadra/local:', game.court);
    field(doc, L + inner * 0.42, y, inner * 0.32, 'Árbitro:', '');
    field(doc, L + inner * 0.74, y, inner * 0.26, 'Anotador:', '');
    y += 5;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    set(doc, 'setTextColor', col.navy);
    doc.text('PLACAR', L, y + 6.5);
    scoreBoxes(doc, L + 16, y + 1, model.periods, Math.min(inner * 0.62, model.periods.length * 30));
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.2);
    set(doc, 'setTextColor', col.muted);
    doc.text(doc.splitTextToSize('Marque um risco ( | ) a cada ação do atleta. No fim do jogo, some e escreva o total na caixinha do canto.', inner * 0.34), W - L, y + 4, { align: 'right' });
    y += 13;

    // Tabela: Nº | Atleta | Jogou | fundamentos... | (Pontos) | fundamento escrito à mão
    const statCols = model.stats.map((s) => ({ head: s.short, sub: s.label }));
    if (model.totalLabel) statCols.push({ head: 'PTS', sub: 'Total de pontos', total: true });
    for (let i = 0; i < EXTRA_COLUMNS; i++) statCols.push({ head: '', sub: '(escreva o fundamento)', blank: true });
    const fixed = [{ w: 11, head: 'Nº' }, { w: 58, head: 'Atleta' }, { w: 11, head: 'Jogou' }];
    const fixedW = fixed.reduce((a, c) => a + c.w, 0);
    const cw = (inner - fixedW) / statCols.length;
    const headH = 11;
    const bottomReserve = 34;
    const rows = Math.max(model.rows, side.players.length + 2);
    const rh = Math.max(6.2, Math.min(14, (H - y - headH - bottomReserve) / (rows + 1)));

    set(doc, 'setFillColor', col.navy);
    doc.rect(L, y, inner, headH, 'F');
    set(doc, 'setTextColor', col.white);
    let x = L;
    fixed.forEach((c) => {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.text(c.head, x + c.w / 2, y + 6.8, { align: 'center' });
      x += c.w;
    });
    statCols.forEach((c) => {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      if (c.head) doc.text(R.pdfText(c.head), x + cw / 2, y + 4.6, { align: 'center' });
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(5.8);
      doc.text(doc.splitTextToSize(R.pdfText(c.sub), cw - 2).slice(0, 2), x + cw / 2, y + (c.head ? 7.6 : 4.8), { align: 'center' });
      x += cw;
    });
    y += headH;

    for (let r = 0; r < rows; r++) {
      const p = side.players[r];
      if (r % 2 === 1) { set(doc, 'setFillColor', col.navyLight); doc.rect(L, y, inner, rh, 'F'); }
      set(doc, 'setDrawColor', col.line);
      doc.setLineWidth(0.2);
      doc.rect(L, y, inner, rh);
      x = L;
      fixed.forEach((c, i) => {
        if (i) doc.line(x, y, x, y + rh);
        x += c.w;
      });
      set(doc, 'setTextColor', col.ink);
      if (p) {
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(9.5);
        if (p.number) doc.text(R.pdfText(p.number), L + fixed[0].w / 2, y + rh / 2 + 1.3, { align: 'center' });
        doc.setFontSize(9);
        doc.text(doc.splitTextToSize(R.pdfText(p.name), fixed[1].w - 3)[0], L + fixed[0].w + 2, y + rh / 2 + 1.3);
      }
      // quadradinho "Jogou"
      set(doc, 'setDrawColor', col.muted);
      doc.rect(L + fixed[0].w + fixed[1].w + fixed[2].w / 2 - 2, y + rh / 2 - 2, 4, 4);
      statCols.forEach((c) => {
        set(doc, 'setDrawColor', col.line);
        doc.line(x, y, x, y + rh);
        if (!c.total) tallyCell(doc, x, y, cw, rh);
        x += cw;
      });
      y += rh;
    }
    // linha de totais da equipe
    set(doc, 'setFillColor', col.sunLight);
    doc.rect(L, y, inner, rh, 'F');
    set(doc, 'setDrawColor', col.line);
    doc.rect(L, y, inner, rh);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    set(doc, 'setTextColor', col.navy);
    doc.text('TOTAL DA ' + R.pdfText(model.teamLabel.toUpperCase()), L + 2, y + rh / 2 + 1.3);
    x = L + fixedW;
    statCols.forEach(() => { doc.line(x, y, x, y + rh); x += cw; });
    y += rh + 5;

    field(doc, L, y, inner * 0.5, 'Destaque do jogo:', '');
    field(doc, L + inner * 0.5, y, inner * 0.5, 'Observações:', '');
    signatures(doc, L, H - 16, inner, ['Anotador', 'Árbitro', 'Capitão / técnico']);
    footer(doc, W, H, model);
  }

  // Ficha individual: metade de uma folha A4 em pé (top = 0 ou a metade de baixo).
  function drawAthleteCard(doc, model, game, side, player, top, images) {
    const col = C();
    const W = doc.internal.pageSize.getWidth();
    const L = 10;
    const inner = W - 2 * L;
    doc.saveGraphicsState && doc.saveGraphicsState();
    // cabeçalho compacto
    set(doc, 'setFillColor', col.navy);
    doc.rect(0, top, W, 15, 'F');
    set(doc, 'setFillColor', col.sun);
    doc.rect(0, top + 15, W, 0.9, 'F');
    let x = L;
    const img = images.event || images.app;
    if (img) {
      set(doc, 'setFillColor', col.white);
      doc.roundedRect(x, top + 2, 11, 11, 1.5, 1.5, 'F');
      try { doc.addImage(img.data, img.format, x + 0.7, top + 2.7, 9.6, 9.6); } catch (e) { /* segue sem a imagem */ }
      x += 14;
    }
    set(doc, 'setTextColor', col.sun);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.text(R.pdfText('SCOUT INDIVIDUAL · JOGO ' + game.number + (game.phase ? ' · ' + game.phase.toUpperCase() : '')), x, top + 6.2);
    set(doc, 'setTextColor', col.white);
    doc.setFontSize(10.5);
    doc.text(doc.splitTextToSize(R.pdfText(model.title), W - x - 12)[0], x, top + 11.8);

    let y = top + 23;
    field(doc, L, y, inner * 0.62, 'Atleta:', player ? player.name : '');
    field(doc, L + inner * 0.62, y, inner * 0.18, 'Nº:', player ? player.number : '');
    field(doc, L + inner * 0.8, y, inner * 0.2, 'Data:', game.date);
    y += 7;
    field(doc, L, y, inner * 0.42, model.teamLabel + ':', side.name || side.hint);
    field(doc, L + inner * 0.42, y, inner * 0.38, 'Adversário:', side.opponent);
    field(doc, L + inner * 0.8, y, inner * 0.2, 'Horário:', game.time);
    y += 7;
    field(doc, L, y, inner * 0.42, 'Quadra/local:', game.court);
    field(doc, L + inner * 0.42, y, inner * 0.58, 'Anotador:', '');
    y += 4;

    // tabela: fundamentos nas linhas, sets/tempos nas colunas, total no fim
    const lines = model.stats.map((s) => s.label);
    lines.push('');
    const firstW = 52;
    const cols = model.periods.concat(['Total']);
    const cw = (inner - firstW) / cols.length;
    const headH = 7;
    const rh = Math.max(7.5, Math.min(11, 74 / (lines.length + (model.totalLabel ? 1 : 0))));
    set(doc, 'setFillColor', col.navy);
    doc.rect(L, y, inner, headH, 'F');
    set(doc, 'setTextColor', col.white);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.text('Fundamento', L + 2, y + 4.7);
    cols.forEach((c, i) => doc.text(R.pdfText(c), L + firstW + i * cw + cw / 2, y + 4.7, { align: 'center' }));
    y += headH;
    const allLines = model.totalLabel ? lines.concat([model.totalLabel + ' (soma)']) : lines;
    allLines.forEach((label, r) => {
      const isTotal = model.totalLabel && r === allLines.length - 1;
      if (isTotal) { set(doc, 'setFillColor', col.sunLight); doc.rect(L, y, inner, rh, 'F'); }
      else if (r % 2 === 1) { set(doc, 'setFillColor', col.navyLight); doc.rect(L, y, inner, rh, 'F'); }
      set(doc, 'setDrawColor', col.line);
      doc.setLineWidth(0.2);
      doc.rect(L, y, inner, rh);
      set(doc, 'setTextColor', col.ink);
      doc.setFont('helvetica', isTotal ? 'bold' : 'normal');
      doc.setFontSize(8.5);
      if (label) doc.text(doc.splitTextToSize(R.pdfText(label), firstW - 3)[0], L + 2, y + rh / 2 + 1.3);
      else {
        set(doc, 'setDrawColor', col.muted);
        doc.line(L + 2, y + rh / 2 + 1.5, L + firstW - 4, y + rh / 2 + 1.5);
      }
      cols.forEach((c, i) => {
        set(doc, 'setDrawColor', col.line);
        doc.line(L + firstW + i * cw, y, L + firstW + i * cw, y + rh);
      });
      y += rh;
    });
    y += 6;
    field(doc, L, y, inner, 'Observações:', '');
    doc.restoreGraphicsState && doc.restoreGraphicsState();
  }

  function cutLine(doc, W, y) {
    const col = C();
    set(doc, 'setDrawColor', col.muted);
    doc.setLineWidth(0.25);
    if (doc.setLineDashPattern) doc.setLineDashPattern([2, 1.6], 0);
    doc.line(4, y, W - 4, y);
    if (doc.setLineDashPattern) doc.setLineDashPattern([], 0);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.5);
    set(doc, 'setTextColor', col.muted);
    doc.text('recorte aqui', W / 2, y - 1, { align: 'center' });
  }

  async function createPdf(t, matchIds, kind, options) {
    const o = options || {};
    const lib = await R.ensureLibs();
    const model = build(t, matchIds, kind);
    if (!model.games.length) throw new Error('Nenhum jogo para imprimir. Faça o sorteio primeiro.');
    model.generatedAt = fmtNow(o.now);
    const images = o.images || {
      app: await R.imageData(R.LOGO, 240),
      event: t.logo && t.logo.url && typeof Media !== 'undefined' ? await R.imageData(Media.imageSrc(t.logo.url, 240), 240) : null
    };
    const athlete = model.kind === 'atleta';
    const doc = new lib.jsPDF({ unit: 'mm', format: 'a4', orientation: athlete ? 'portrait' : 'landscape', compress: o.compress !== false });
    doc.setProperties({ title: R.pdfText(model.title) + ' – ficha de scout', subject: 'Ficha de scout para marcar à mão', author: 'Antero Consultoria e Registro de Marcas', creator: R.APP_NAME, keywords: 'scout, ficha, estatísticas' });
    let first = true;
    if (!athlete) {
      model.games.forEach((g) => g.sides.forEach((side) => {
        if (!first) doc.addPage('a4', 'landscape');
        first = false;
        drawTeamPage(doc, model, g, side, images);
      }));
    } else {
      const cards = [];
      model.games.forEach((g) => g.sides.forEach((side) => {
        const list = side.players.length ? side.players : [null, null];
        list.forEach((p) => cards.push({ g, side, p }));
      }));
      const W = doc.internal.pageSize.getWidth();
      const H = doc.internal.pageSize.getHeight();
      for (let i = 0; i < cards.length; i += 2) {
        if (i) doc.addPage('a4', 'portrait');
        drawAthleteCard(doc, model, cards[i].g, cards[i].side, cards[i].p, 0, images);
        if (cards[i + 1]) {
          cutLine(doc, W, H / 2);
          drawAthleteCard(doc, model, cards[i + 1].g, cards[i + 1].side, cards[i + 1].p, H / 2 + 3, images);
        }
        footer(doc, W, H, model);
      }
      model.cards = cards.length;
    }
    return { doc, model };
  }

  function fmtNow(now) {
    const d = now instanceof Date ? now : new Date();
    return R.fmtStamp ? R.fmtStamp(d.toISOString()) : d.toLocaleString('pt-BR');
  }

  const api = { build, createPdf, printableMatches, periodsOf };
  root.TournamentScout = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
