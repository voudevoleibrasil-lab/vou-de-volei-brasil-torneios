/*
 * Direitos: © Antero Consultoria e Registro de Marcas. Todos os direitos reservados.
 *
 * Relatório do torneio em PDF: campeão e pódio, classificação final, prêmios individuais,
 * destaques das equipes, tabela, todos os jogos, estatísticas dos atletas, elencos e arbitragem.
 *
 * Duas camadas:
 *   build(t)       monta os dados do relatório (função pura, sem tela; fácil de testar);
 *   createPdf(t)   desenha o PDF com jsPDF + AutoTable (js/vendor, licença MIT, carregados só quando pedidos).
 *
 * Privacidade (LGPD): documento, data de nascimento e foto dos atletas nunca entram no relatório,
 * porque o PDF pode ser compartilhado com qualquer pessoa.
 */
(function (root) {
  'use strict';

  const E = root.TournamentEngine;
  const Rules = root.SportsRules;

  const VENDOR = ['js/vendor/jspdf.umd.min.js', 'js/vendor/jspdf.plugin.autotable.min.js'];
  // Mesma versão (?v=) com que o index.html carregou este arquivo, para o celular não usar cópia velha.
  const ASSET_VERSION = (() => {
    const src = typeof document !== 'undefined' && document.currentScript ? document.currentScript.src : '';
    const m = String(src).match(/[?&]v=([\w.-]+)/);
    return m ? m[1] : '';
  })();
  const RIGHTS = 'Direitos: © Antero Consultoria e Registro de Marcas. Todos os direitos reservados.';
  const APP_NAME = 'Vou de Vôlei Brasil · Torneios';

  // Cores do app (js/tailwind.config.js), em RGB.
  const COLOR = {
    navy: [6, 59, 116], navyLight: [238, 244, 251], brand: [22, 149, 74], brandLight: [236, 253, 243],
    sun: [250, 204, 21], sunLight: [254, 249, 195], ink: [47, 58, 74], muted: [123, 135, 152], line: [215, 229, 245], white: [255, 255, 255]
  };

  const PAGE = { margin: 14, top: 18, bottom: 22 };

  // ------------------------------------------------------------------ utilidades de texto

  const fmtNum = (v, d) => Number(v || 0).toLocaleString('pt-BR', { maximumFractionDigits: d == null ? 1 : d });

  function fmtDate(iso) {
    if (!iso) return '';
    const [y, m, d] = String(iso).slice(0, 10).split('-');
    return d && m && y ? d + '/' + m + '/' + y : String(iso);
  }

  function fmtDateTime(date) {
    const p = (n) => String(n).padStart(2, '0');
    return p(date.getDate()) + '/' + p(date.getMonth() + 1) + '/' + date.getFullYear() + ' às ' + p(date.getHours()) + 'h' + p(date.getMinutes());
  }

  function slug(v) {
    return String(v || 'torneio').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
      .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'torneio';
  }

  /*
   * As fontes padrão do PDF usam a tabela WinAnsi: acentos do português passam; emojis e símbolos raros não.
   * Tudo o que vai para o PDF passa por aqui para não sair caractere quebrado.
   */
  const WIN_ANSI_EXTRA = '€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ';
  function pdfText(v) {
    // Quebra de linha (\n) fica: separa as duas equipes numa mesma célula da tabela.
    const s = String(v == null ? '' : v).normalize('NFC').replace(/[−‐‑]/g, '-').replace(/[^\S\n]+/g, ' ');
    let out = '';
    for (const ch of s) {
      const code = ch.codePointAt(0);
      if (code === 10 || (code >= 32 && code < 127) || (code >= 160 && code <= 255) || WIN_ANSI_EXTRA.indexOf(ch) >= 0) out += ch;
    }
    return out.replace(/ {2,}/g, ' ').replace(/ *\n */g, '\n').trim();
  }

  // ------------------------------------------------------------------ dados do relatório (sem tela)

  function teamName(t, id) {
    const tm = (t.teams || []).find((x) => x.id === id);
    return tm ? tm.name : '';
  }

  function sourceLabel(t, src) {
    if (!src) return 'A definir';
    if (src.t === 'group') {
      const g = (t.groups || []).find((x) => x.id === src.g);
      return src.pos + 'º do ' + (g ? g.name : src.g);
    }
    if (src.t === 'win' || src.t === 'lose') {
      const m = (t.matches || []).find((x) => x.id === src.m);
      return (src.t === 'win' ? 'Vencedor' : 'Perdedor') + (m ? ' do jogo ' + matchNumber(t, m) : '');
    }
    return 'A definir';
  }

  function matchNumber(t, m) {
    return (t.matches || []).indexOf(m) + 1;
  }

  function playerName(t, pid) {
    const p = E.allPlayers(t).find((x) => x.id === pid);
    return p ? p.name : '';
  }

  // Placar de um jogo encerrado: principal ("3 x 1") e detalhe (sets ou pênaltis).
  function scoreOf(t, m, sport) {
    const r = E.matchResult(t, m);
    if (!r) return null;
    if (m.wo) return { main: 'W.O.', detail: 'Vitória de ' + teamName(t, r.winnerId) + ' por W.O.' };
    if (sport.scoring === 'goals') {
      const pen = m.score && m.score.penalties;
      return { main: r.homeScore + ' x ' + r.awayScore, detail: r.byPenalties && pen ? 'Pênaltis ' + pen[0] + ' x ' + pen[1] : '' };
    }
    const sets = ((m.score && m.score.sets) || []).filter((s) => s && (s[0] !== '' || s[1] !== ''));
    return { main: r.homeSets + ' x ' + r.awaySets, detail: sets.map((s) => s[0] + '-' + s[1]).join('  ') };
  }

  function statusLabel(m) {
    if (m.status === 'encerrado') return 'Encerrado';
    if (m.status === 'aovivo') return 'Ao vivo';
    return 'A jogar';
  }

  function standingsTable(t, sport, rows) {
    const sets = sport.scoring === 'sets';
    const unit = sets ? E.setRules(t).unit : 'gols';
    const avg = (v) => (v >= Number.MAX_SAFE_INTEGER ? 'MAX' : fmtNum(v, 3));
    const head = sets
      ? ['#', sport.teamLabel, 'P', 'J', 'V', 'D', 'Sets', 'Av. sets', unit.charAt(0).toUpperCase() + unit.slice(1), 'Av. ' + unit]
      : ['#', sport.teamLabel, 'P', 'J', 'V', 'E', 'D', 'GP', 'GC', 'SG'];
    const body = rows.map((r) => sets
      ? [r.pos, teamName(t, r.teamId), r.pontos, r.jogos, r.vitorias, r.derrotas, r.setsPro + '-' + r.setsContra, avg(r.setAverage), r.pro + '-' + r.contra, avg(r.pointAverage)]
      : [r.pos, teamName(t, r.teamId), r.pontos, r.jogos, r.vitorias, r.empates, r.derrotas, r.pro, r.contra, (r.saldo > 0 ? '+' : '') + r.saldo]);
    return { head, body };
  }

  // Jogos agrupados como na aba Jogos: rodadas da fase de grupos/liga e depois cada fase do mata-mata.
  function matchSections(t, sport) {
    const rounds = {};
    (t.matches || []).forEach((m) => {
      if (m.status === 'bye') return;
      // Primeiro as rodadas (grupos ou pontos corridos), depois as fases do mata-mata, com o 3º lugar antes da final.
      const key = m.stage === 'mata' ? 'b' + String(m.round).padStart(3, '0') + (m.thirdPlace ? 'a' : 'b') : 'a' + String(m.round).padStart(3, '0');
      (rounds[key] = rounds[key] || { title: m.stage === 'mata' ? m.roundName : 'Rodada ' + m.round, list: [] }).list.push(m);
    });
    const mvpLabel = Rules.mvpLabel(sport);
    return Object.keys(rounds).sort().map((k) => ({
      title: rounds[k].title,
      head: ['Jogo', 'Partida', 'Placar', 'Detalhe', 'Data e local', mvpLabel],
      body: rounds[k].list.map((m) => {
        const group = m.groupId ? (t.groups || []).find((g) => g.id === m.groupId) : null;
        const sc = m.status === 'encerrado' ? scoreOf(t, m, sport) : null;
        const home = m.home ? teamName(t, m.home) : sourceLabel(t, m.homeSrc);
        const away = m.away ? teamName(t, m.away) : sourceLabel(t, m.awaySrc);
        const when = [m.date ? fmtDate(m.date) : '', m.time, m.court].filter(Boolean).join(' · ');
        return [
          String(matchNumber(t, m)) + (group ? '\n' + group.name : ''),
          home + '\n' + away,
          sc ? sc.main : statusLabel(m),
          sc ? sc.detail : '',
          when || '-',
          m.mvp ? playerName(t, m.mvp) : ''
        ];
      })
    }));
  }

  function athletesTable(t, sport) {
    const stats = Rules.displayStats(sport);
    const totals = Object.values(E.playerTotals(t))
      .sort((a, b) => b.index - a.index || b.mvps - a.mvps || String(a.player.name).localeCompare(String(b.player.name), 'pt-BR'));
    return {
      head: ['Atleta', sport.teamLabel, 'J', 'Craque'].concat(stats.map((s) => s.short), ['Índice']),
      body: totals.map((e) => [e.player.name + (e.player.number ? ' (' + e.player.number + ')' : ''), e.player.teamName, e.jogos, e.mvps]
        .concat(stats.map((s) => fmtNum(e.stats[s.key] || 0)), [fmtNum(e.index)])),
      legend: ['J: jogos', 'Craque: vezes eleito ' + Rules.mvpLabel(sport).toLowerCase()].concat(stats.map((s) => s.short + ': ' + s.label), ['Índice: soma do desempenho em todos os jogos'])
    };
  }

  // "R$ 80,00 por jogo, dividida entre as duas equipes de cada jogo · total R$ 1.200,00 (15 jogos)"
  function refereeFeeLine(rf) {
    if (!rf) return '';
    const brl = (v) => Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
    return brl(rf.perMatch) + ' por jogo, ' + rf.payerLabel.charAt(0).toLowerCase() + rf.payerLabel.slice(1)
      + (rf.games ? ' · total ' + brl(rf.total) + ' (' + rf.games + ' jogo' + (rf.games > 1 ? 's' : '') + ')' : '');
  }

  /*
   * Monta tudo o que o relatório mostra. Não lê tela nem rede.
   * now: data de geração (para testes); sem ela, usa a hora atual.
   */
  function build(t, now) {
    const sport = Rules.forTournament(t);
    const cat = Rules.categoryOf(t);
    const games = (t.matches || []).filter((m) => m.status !== 'bye' && m.home && m.away);
    const done = games.filter((m) => m.status === 'encerrado').length;
    const finished = E.isFinished(t);
    const places = E.placements(t);
    const placeOf = (n) => { const p = places.find((x) => x.place === n); return p ? teamName(t, p.teamId) : ''; };
    const r = t.responsible || {};
    const dates = E.dateRange(t, fmtDate);

    const meta = [
      ['Tipo de evento', (E.eventType(t) || {}).label || ''],
      ['Esporte', sport.name + (sport.formation ? ' · ' + sport.formation.label : '')],
      ['Formato', (Rules.FORMATS[t.format] || {}).name || ''],
      ['Categoria', Rules.categoryLabel(cat.gender, cat.ageGroup)],
      ['Data', dates],
      ['Local', t.location || ''],
      ['Organização', r.name || ''],
      ['Participantes', (t.teams || []).length + ' ' + sport.teamLabel.toLowerCase() + ((t.teams || []).length === 1 ? '' : 's') + ' · ' + E.allPlayers(t).length + ' atletas'],
      ['Arbitragem', E.refereeChoice(t) === 'nao' ? 'Sem arbitragem' : refereeFeeLine(E.refereeFee(t)) || (E.refereeChoice(t) === 'sim' ? 'Com arbitragem' : '')]
    ].filter((x) => x[1]);

    let standings = [];
    if ((t.matches || []).length && t.format === 'liga') standings = [Object.assign({ title: 'Tabela de pontos corridos' }, standingsTable(t, sport, E.leagueStandings(t)))];
    else if ((t.matches || []).length && t.format === 'grupos') standings = E.groupStandings(t).map(({ group, rows }) => Object.assign({ title: group.name }, standingsTable(t, sport, rows)));

    const awards = E.awards(t).filter((a) => a.winners.length).map((a) => ({
      label: a.label,
      rows: a.winners.map((w, i) => [i + 1 + 'º', w.entry.player.name, w.entry.player.teamName, fmtNum(w.value) + ' ' + a.unit])
    }));

    return {
      fileName: 'relatorio-' + slug(t.name) + '.pdf',
      title: t.name || 'Torneio',
      generatedAt: fmtDateTime(now || new Date()),
      meta,
      progress: { done, total: games.length, finished },
      podium: places.length ? { champion: placeOf(1), vice: placeOf(2), third: placeOf(3) } : null,
      placements: places.map((p) => [p.place + 'º', teamName(t, p.teamId)]),
      awards,
      teamHighlights: E.teamHighlights(t).map((h) => [h.label, teamName(t, h.teamId), h.value]),
      standings,
      matches: matchSections(t, sport),
      athletes: athletesTable(t, sport),
      teams: (t.teams || []).map((tm) => ({
        name: tm.name,
        players: (tm.players || []).map((p) => [p.number || '', p.name || '', p.position || '']),
        staff: (tm.staff || []).filter((p) => p.name).map((p) => [p.name, p.role || ''])
      })),
      referees: (t.referees || []).map((x) => [x.name || '', x.role || ''])
    };
  }

  // ------------------------------------------------------------------ bibliotecas e imagens

  function libs() {
    const ns = root.jspdf;
    return ns && ns.jsPDF ? ns : null;
  }

  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const el = document.createElement('script');
      el.src = src;
      el.async = false;
      el.onload = resolve;
      el.onerror = () => reject(new Error('Não deu para carregar o gerador de PDF. Confira a internet e tente de novo.'));
      document.head.appendChild(el);
    });
  }

  let loading = null;
  async function ensureLibs() {
    if (libs() && libs().jsPDF.API.autoTable) return libs();
    if (!loading) {
      loading = VENDOR.reduce((chain, src) => chain.then(() => loadScript(src + (ASSET_VERSION ? '?v=' + ASSET_VERSION : ''))), Promise.resolve())
        .catch((err) => { loading = null; throw err; });
    }
    await loading;
    if (!libs()) throw new Error('O gerador de PDF não abriu neste aparelho.');
    return libs();
  }

  // Lê uma imagem (logo do app ou do evento) e devolve { data, format } pronta para o PDF, ou null.
  async function imageData(url, maxSide) {
    if (!url || typeof fetch !== 'function' || typeof FileReader === 'undefined') return null;
    try {
      const ctrl = typeof AbortController === 'function' ? new AbortController() : null;
      const timer = ctrl ? setTimeout(() => ctrl.abort(), 6000) : null;
      const res = await fetch(url, ctrl ? { signal: ctrl.signal } : undefined);
      if (timer) clearTimeout(timer);
      if (!res.ok) return null;
      let blob = await res.blob();
      if (!/^image\/(png|jpe?g|webp)/.test(blob.type)) return null;
      // Imagem grande ou em WebP: redesenha menor, em JPEG, para o PDF ficar leve.
      if ((blob.size > 250 * 1024 || /webp/.test(blob.type)) && typeof createImageBitmap === 'function') {
        const bmp = await createImageBitmap(blob);
        const scale = Math.min(1, (maxSide || 400) / Math.max(bmp.width, bmp.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(bmp.width * scale);
        canvas.height = Math.round(bmp.height * scale);
        const g = canvas.getContext('2d');
        g.fillStyle = '#fff';
        g.fillRect(0, 0, canvas.width, canvas.height);
        g.drawImage(bmp, 0, 0, canvas.width, canvas.height);
        return { data: canvas.toDataURL('image/jpeg', 0.85), format: 'JPEG' };
      }
      const data = await new Promise((resolve, reject) => {
        const fr = new FileReader();
        fr.onload = () => resolve(fr.result);
        fr.onerror = reject;
        fr.readAsDataURL(blob);
      });
      return { data, format: /png/.test(blob.type) ? 'PNG' : 'JPEG' };
    } catch (e) {
      return null; // sem a imagem, o relatório sai do mesmo jeito
    }
  }

  // Endereço do site sem https:// e sem index.html, para a marca pequena da plataforma nos PDFs.
  const SITE_FALLBACK = 'voudevoleibrasil-lab.github.io/vou-de-volei-brasil-torneios';
  function siteAddress(href) {
    const here = typeof location !== 'undefined' && /^https?:/.test(location.protocol) ? location.origin + location.pathname : '';
    const clean = String(href || here).replace(/^https?:\/\//, '').replace(/index\.html$/, '').replace(/\/+$/, '');
    return clean || SITE_FALLBACK;
  }

  // Desenha a imagem dentro de uma caixa quadrada sem deformar (logos nem sempre são quadradas).
  function fitImage(doc, img, x, y, box) {
    if (!img) return false;
    try {
      let w = box;
      let h = box;
      try {
        const p = doc.getImageProperties(img.data);
        if (p && p.width && p.height) {
          const k = Math.min(box / p.width, box / p.height);
          w = p.width * k;
          h = p.height * k;
        }
      } catch (e) { /* sem medidas: usa a caixa inteira */ }
      doc.addImage(img.data, img.format, x + (box - w) / 2, y + (box - h) / 2, w, h);
      return true;
    } catch (e) {
      return false; // imagem inválida: o PDF segue sem ela
    }
  }

  // Desenha com transparência (marca d'água). Sem suporte no aparelho, desenha normal.
  function withOpacity(doc, value, draw) {
    let set = false;
    try { if (doc.GState && doc.setGState) { doc.setGState(new doc.GState({ opacity: value })); set = true; } } catch (e) { /* sem transparência */ }
    try { draw(); } finally { if (set) { try { doc.setGState(new doc.GState({ opacity: 1 })); } catch (e) { /* nada */ } } }
  }

  // ------------------------------------------------------------------ desenho do PDF

  function createWriter(doc) {
    const width = doc.internal.pageSize.getWidth();
    const height = doc.internal.pageSize.getHeight();
    const inner = width - PAGE.margin * 2;
    const w = { doc, width, height, inner, y: PAGE.top };

    w.ensure = (space) => {
      if (w.y + space > height - PAGE.bottom) { doc.addPage(); w.y = PAGE.top; }
    };

    w.text = (value, x, y, opts) => doc.text(pdfText(value), x, y, opts);

    w.section = (title, subtitle, keepSpace) => {
      w.ensure(Math.min(26 + (keepSpace || 0), height - PAGE.top - PAGE.bottom));
      w.y += 4;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(13);
      doc.setTextColor.apply(doc, COLOR.navy);
      w.text(title, PAGE.margin, w.y);
      doc.setDrawColor.apply(doc, COLOR.brand);
      doc.setLineWidth(0.8);
      doc.line(PAGE.margin, w.y + 2, PAGE.margin + 18, w.y + 2);
      w.y += 7;
      if (subtitle) {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8.5);
        doc.setTextColor.apply(doc, COLOR.muted);
        const lines = doc.splitTextToSize(pdfText(subtitle), w.inner);
        doc.text(lines, PAGE.margin, w.y);
        w.y += lines.length * 3.8 + 1;
      }
    };

    // Altura aproximada de uma tabela, para não cortar tabelas pequenas entre duas páginas.
    w.estimate = (body, rowHeight) => 9 + body.reduce((sum, row) => {
      const lines = Math.max.apply(null, row.map((c) => String(c == null ? '' : c).split('\n').length));
      return sum + 2.4 + lines * (rowHeight || 4);
    }, 0);

    w.subTitle = (title, keepSpace) => {
      const usable = height - PAGE.top - PAGE.bottom;
      w.ensure(Math.min((keepSpace || 12) + 6, usable));
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.setTextColor.apply(doc, COLOR.ink);
      w.text(title, PAGE.margin, w.y + 1);
      w.y += 4;
    };

    w.table = (head, body, options) => {
      const o = Object.assign({}, options);
      if (o.keep) {
        const need = w.estimate(body, o.rowHeight);
        if (need < height - PAGE.top - PAGE.bottom) w.ensure(need);
      }
      delete o.keep;
      delete o.rowHeight;
      doc.autoTable(Object.assign({
        startY: w.y,
        head: [head.map(pdfText)],
        body: body.map((row) => row.map(pdfText)),
        theme: 'grid',
        margin: { left: PAGE.margin, right: PAGE.margin, top: PAGE.top, bottom: PAGE.bottom },
        styles: { font: 'helvetica', fontSize: 8.5, cellPadding: 1.6, textColor: COLOR.ink, lineColor: COLOR.line, lineWidth: 0.15, valign: 'middle', overflow: 'linebreak' },
        headStyles: { fillColor: COLOR.navy, textColor: COLOR.white, fontStyle: 'bold', halign: 'center' },
        alternateRowStyles: { fillColor: COLOR.navyLight },
        rowPageBreak: 'avoid'
      }, o));
      w.y = doc.lastAutoTable.finalY + 6;
    };

    return w;
  }

  // Cabeçalho da primeira página: faixa azul com a logo, o nome do evento e os dados principais.
  function drawCover(w, model, images) {
    const { doc } = w;
    doc.setFillColor.apply(doc, COLOR.navy);
    doc.rect(0, 0, w.width, 42, 'F');
    doc.setFillColor.apply(doc, COLOR.sun);
    doc.rect(0, 42, w.width, 1.6, 'F');

    let x = PAGE.margin;
    [images.app, images.event].filter(Boolean).forEach((img) => {
      doc.setFillColor.apply(doc, COLOR.white);
      doc.roundedRect(x, 8, 26, 26, 3, 3, 'F');
      try { doc.addImage(img.data, img.format, x + 1.5, 9.5, 23, 23); } catch (e) { /* imagem inválida: segue sem ela */ }
      x += 30;
    });

    doc.setTextColor.apply(doc, COLOR.sun);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    w.text('RELATÓRIO ' + (model.progress.finished ? 'FINAL' : 'PARCIAL') + ' DO TORNEIO', x + 2, 14);
    doc.setTextColor.apply(doc, COLOR.white);
    doc.setFontSize(17);
    const titleLines = doc.splitTextToSize(pdfText(model.title), w.width - x - PAGE.margin - 2).slice(0, 2);
    doc.text(titleLines, x + 2, 22);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    w.text(APP_NAME, x + 2, 22 + titleLines.length * 7);

    // Ficha do evento em duas colunas.
    w.y = 52;
    doc.setFontSize(9);
    const col = w.inner / 2;
    model.meta.forEach((item, i) => {
      const cx = PAGE.margin + (i % 2) * col;
      const cy = w.y + Math.floor(i / 2) * 6;
      doc.setFont('helvetica', 'bold');
      doc.setTextColor.apply(doc, COLOR.muted);
      w.text(item[0] + ':', cx, cy);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor.apply(doc, COLOR.ink);
      doc.text(doc.splitTextToSize(pdfText(item[1]), col - 28)[0] || '', cx + 25, cy);
    });
    w.y += Math.ceil(model.meta.length / 2) * 6 + 2;
  }

  // Quadro do campeão (ou aviso de relatório parcial).
  function drawResult(w, model) {
    const { doc } = w;
    const p = model.progress;
    if (!p.finished) {
      const msg = p.total
        ? `Relatório parcial: ${p.done} de ${p.total} jogos encerrados. Campeão, classificação e prêmios ainda podem mudar. Jogos ao vivo só entram nas contas depois de encerrados.`
        : 'Relatório parcial: a tabela de jogos ainda não foi gerada.';
      const lines = doc.splitTextToSize(pdfText(msg), w.inner - 8);
      w.ensure(lines.length * 4.4 + 8);
      doc.setFillColor.apply(doc, COLOR.sunLight);
      doc.roundedRect(PAGE.margin, w.y, w.inner, lines.length * 4.4 + 6, 2, 2, 'F');
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.setTextColor.apply(doc, COLOR.ink);
      doc.text(lines, PAGE.margin + 4, w.y + 5.5);
      w.y += lines.length * 4.4 + 10;
    }
    if (!model.podium || !model.podium.champion) return;
    w.ensure(36);
    const top = w.y;
    doc.setFillColor.apply(doc, COLOR.sunLight);
    doc.setDrawColor.apply(doc, COLOR.sun);
    doc.setLineWidth(0.6);
    doc.roundedRect(PAGE.margin, top, w.inner, 30, 3, 3, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor.apply(doc, COLOR.brand);
    w.text('CAMPEÃO', PAGE.margin + 6, top + 8);
    doc.setFontSize(18);
    doc.setTextColor.apply(doc, COLOR.navy);
    doc.text(doc.splitTextToSize(pdfText(model.podium.champion), w.inner * 0.55)[0], PAGE.margin + 6, top + 17);
    doc.setFontSize(9);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor.apply(doc, COLOR.ink);
    const others = [['Vice-campeão', model.podium.vice], ['3º lugar', model.podium.third]].filter((x) => x[1]);
    others.forEach((o, i) => {
      const y = top + 10 + i * 8;
      const x = PAGE.margin + w.inner * 0.62;
      doc.setFont('helvetica', 'bold');
      w.text(o[0], x, y);
      doc.setFont('helvetica', 'normal');
      doc.text(doc.splitTextToSize(pdfText(o[1]), w.inner * 0.36)[0], x, y + 4);
    });
    w.y = top + 38;
  }

  // Rodapé de todas as páginas: data de geração, número da página e o aviso de direitos.
  function drawFooters(w, model) {
    const { doc } = w;
    const total = doc.internal.getNumberOfPages();
    for (let i = 1; i <= total; i++) {
      doc.setPage(i);
      const y = w.height - 12;
      doc.setDrawColor.apply(doc, COLOR.line);
      doc.setLineWidth(0.3);
      doc.line(PAGE.margin, y - 4, w.width - PAGE.margin, y - 4);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
      doc.setTextColor.apply(doc, COLOR.muted);
      w.text(pdfText(model.title) + ' · ' + (model.footerNote || 'gerado em ' + model.generatedAt + ' pelo app ' + APP_NAME), PAGE.margin, y);
      w.text('Página ' + i + ' de ' + total, w.width - PAGE.margin, y, { align: 'right' });
      w.text(RIGHTS, PAGE.margin, y + 4);
    }
  }

  /*
   * Desenha o relatório. Devolve o documento jsPDF (doc.output('blob') para baixar).
   * options.images: { app, event } já lidas (os testes passam null para não usar a rede).
   */
  async function createPdf(t, options) {
    const o = options || {};
    const lib = await ensureLibs();
    const model = build(t, o.now);
    const images = o.images || {
      app: await imageData(api.LOGO, 300),
      event: t.logo && t.logo.url && typeof Media !== 'undefined' ? await imageData(Media.imageSrc(t.logo.url, 300), 300) : null
    };
    const doc = new lib.jsPDF({ unit: 'mm', format: 'a4', compress: o.compress !== false });
    doc.setProperties({ title: pdfText(model.title) + ' – relatório', subject: 'Relatório do evento', author: 'Antero Consultoria e Registro de Marcas', creator: APP_NAME, keywords: 'evento, classificação, estatísticas' });
    const w = createWriter(doc);

    drawCover(w, model, images);
    drawResult(w, model);

    if (model.placements.length) {
      w.section('Classificação final', '', Math.min(w.estimate(model.placements), 60));
      w.table(['Posição', 'Participante'], model.placements, { columnStyles: { 0: { halign: 'center', cellWidth: 24, fontStyle: 'bold' } } });
    }

    if (model.awards.length) {
      w.section('Melhores jogadores e prêmios individuais', 'Os três primeiros de cada prêmio, pelas estatísticas lançadas nos jogos encerrados.');
      model.awards.forEach((a) => {
        w.subTitle(a.label, w.estimate(a.rows));
        w.table(['', 'Atleta', 'Equipe', 'Marca'], a.rows, { keep: true, columnStyles: { 0: { halign: 'center', cellWidth: 12, fontStyle: 'bold' } }, headStyles: { fillColor: COLOR.brand, textColor: COLOR.white, fontStyle: 'bold' } });
      });
    }

    if (model.teamHighlights.length) {
      w.section('Destaques das equipes', '', w.estimate(model.teamHighlights));
      w.table(['Destaque', 'Equipe', 'Marca'], model.teamHighlights, { keep: true });
    }

    if (model.standings.length) {
      w.section(model.standings.length > 1 ? 'Classificação dos grupos' : 'Tabela de classificação', 'P: pontos · J: jogos · V: vitórias · E: empates · D: derrotas.', w.estimate(model.standings[0].body) + 6);
      model.standings.forEach((s) => {
        if (model.standings.length > 1) w.subTitle(s.title, w.estimate(s.body));
        w.table(s.head, s.body, { keep: true, styles: { fontSize: 8, halign: 'center', cellPadding: 1.4, textColor: COLOR.ink, lineColor: COLOR.line, lineWidth: 0.15 }, columnStyles: { 1: { halign: 'left', cellWidth: 48 } } });
      });
    }

    if (model.matches.length) {
      w.section('Jogos e resultados', '', w.estimate(model.matches[0].body.slice(0, 3)) + 6);
      model.matches.forEach((s) => {
        w.subTitle(s.title, w.estimate(s.body.slice(0, 4), 4.6));
        w.table(s.head, s.body, { styles: { fontSize: 8, cellPadding: 1.4, textColor: COLOR.ink, lineColor: COLOR.line, lineWidth: 0.15, valign: 'middle' },
          columnStyles: { 0: { halign: 'center', cellWidth: 16 }, 1: { cellWidth: 48 }, 2: { halign: 'center', cellWidth: 18, fontStyle: 'bold' } } });
      });
    }

    if (model.athletes.body.length) {
      w.section('Estatísticas dos atletas', 'Soma de todos os jogos encerrados, do maior índice de desempenho para o menor. ' + model.athletes.legend.join(' · ') + '.');
      w.table(model.athletes.head, model.athletes.body, { styles: { fontSize: 7, halign: 'center', cellPadding: 1.1, textColor: COLOR.ink, lineColor: COLOR.line, lineWidth: 0.15 }, columnStyles: { 0: { halign: 'left', cellWidth: 36 }, 1: { halign: 'left', cellWidth: 28 } } });
    }

    if (model.teams.length) {
      w.section('Equipes e atletas', '', w.estimate(model.teams[0].players) + 6);
      model.teams.forEach((tm) => {
        w.subTitle(tm.name, w.estimate(tm.players));
        if (tm.players.length) w.table(['Nº', 'Atleta', 'Posição'], tm.players, { keep: true, styles: { fontSize: 8, cellPadding: 1.3, textColor: COLOR.ink, lineColor: COLOR.line, lineWidth: 0.15 }, columnStyles: { 0: { halign: 'center', cellWidth: 14 } } });
        else {
          w.doc.setFont('helvetica', 'normal');
          w.doc.setFontSize(8.5);
          w.doc.setTextColor.apply(w.doc, COLOR.muted);
          w.text('Sem atletas cadastrados.', PAGE.margin, w.y + 2);
          w.y += 7;
        }
        if (tm.staff.length) w.table(['Comissão técnica', 'Função'], tm.staff, { keep: true, styles: { fontSize: 8, cellPadding: 1.3, textColor: COLOR.ink, lineColor: COLOR.line, lineWidth: 0.15 }, headStyles: { fillColor: COLOR.brandLight, textColor: COLOR.navy, fontStyle: 'bold' } });
      });
    }

    if (model.referees.length) {
      w.section('Arbitragem');
      w.table(['Nome', 'Função'], model.referees);
    }

    drawFooters(w, model);
    return { doc, model };
  }

  // ------------------------------------------------------------------ tabela de jogos (para compartilhar)

  // "18/12/2026 às 19h45", no horário do aparelho.
  function fmtStamp(iso) {
    const d = iso ? new Date(iso) : null;
    return d && !isNaN(d.getTime()) ? fmtDateTime(d) : '';
  }

  /*
   * Dados da tabela de jogos: grupos, jogos de cada rodada (placar, data, hora e quadra) e a classificação.
   * Só o que já é público na página do evento: sem atletas, documentos, fotos, contatos nem valores.
   */
  function buildSchedule(t, now) {
    const full = build(t, now);
    const updatedAt = fmtStamp(E.tableUpdatedAt(t));
    return {
      fileName: 'tabela-de-jogos-' + slug(t.name) + '.pdf',
      title: full.title,
      generatedAt: full.generatedAt,
      updatedAt,
      footerNote: 'tabela atualizada em ' + (updatedAt || full.generatedAt),
      meta: full.meta.filter((x) => ['Esporte', 'Formato', 'Categoria', 'Data', 'Local'].indexOf(x[0]) >= 0),
      progress: full.progress,
      groups: (t.groups || []).map((g) => [g.name, (g.teamIds || []).map((id) => teamName(t, id)).join('\n')]),
      matches: full.matches.map((s) => ({ title: s.title, head: s.head.slice(0, 5), body: s.body.map((row) => row.slice(0, 5)) })),
      standings: full.progress.done ? full.standings : []
    };
  }

  function drawScheduleCover(w, model, images) {
    const { doc } = w;
    doc.setFillColor.apply(doc, COLOR.navy);
    doc.rect(0, 0, w.width, 38, 'F');
    doc.setFillColor.apply(doc, COLOR.sun);
    doc.rect(0, 38, w.width, 1.6, 'F');
    let x = PAGE.margin;
    [images.event || images.app].filter(Boolean).forEach((img) => {
      doc.setFillColor.apply(doc, COLOR.white);
      doc.roundedRect(x, 7, 24, 24, 3, 3, 'F');
      try { doc.addImage(img.data, img.format, x + 1.5, 8.5, 21, 21); } catch (e) { /* imagem inválida: segue sem ela */ }
      x += 28;
    });
    doc.setTextColor.apply(doc, COLOR.sun);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    w.text('TABELA DE JOGOS', x + 2, 13);
    doc.setTextColor.apply(doc, COLOR.white);
    doc.setFontSize(16);
    const titleLines = doc.splitTextToSize(pdfText(model.title), w.width - x - PAGE.margin - 2).slice(0, 2);
    doc.text(titleLines, x + 2, 21);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    w.text(APP_NAME, x + 2, 21 + titleLines.length * 6.5);

    // Aviso da atualização, bem visível.
    w.y = 45;
    doc.setFillColor.apply(doc, COLOR.sunLight);
    doc.setDrawColor.apply(doc, COLOR.sun);
    doc.setLineWidth(0.4);
    doc.roundedRect(PAGE.margin, w.y, w.inner, 13, 2, 2, 'FD');
    doc.setTextColor.apply(doc, COLOR.navy);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    w.text('Tabela atualizada em ' + (model.updatedAt || model.generatedAt), PAGE.margin + 4, w.y + 5.4);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor.apply(doc, COLOR.ink);
    w.text('Placares, horários e quadras podem mudar. Confira sempre a versão mais nova na página do evento.', PAGE.margin + 4, w.y + 10);
    w.y += 20;

    doc.setFontSize(9);
    const col = w.inner / 2;
    model.meta.forEach((item, i) => {
      const cx = PAGE.margin + (i % 2) * col;
      const cy = w.y + Math.floor(i / 2) * 6;
      doc.setFont('helvetica', 'bold');
      doc.setTextColor.apply(doc, COLOR.muted);
      w.text(item[0] + ':', cx, cy);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor.apply(doc, COLOR.ink);
      doc.text(doc.splitTextToSize(pdfText(item[1]), col - 28)[0] || '', cx + 25, cy);
    });
    w.y += Math.ceil(model.meta.length / 2) * 6 + 2;
  }

  /*
   * PDF da tabela de jogos, para compartilhar com as equipes depois do sorteio.
   * Sai sempre com a data e a hora da última atualização da tabela.
   */
  async function createSchedulePdf(t, options) {
    const o = options || {};
    const lib = await ensureLibs();
    const model = buildSchedule(t, o.now);
    const images = o.images || {
      app: await imageData(api.LOGO, 300),
      event: t.logo && t.logo.url && typeof Media !== 'undefined' ? await imageData(Media.imageSrc(t.logo.url, 300), 300) : null
    };
    const doc = new lib.jsPDF({ unit: 'mm', format: 'a4', compress: o.compress !== false });
    doc.setProperties({ title: pdfText(model.title) + ' – tabela de jogos', subject: 'Tabela de jogos', author: 'Antero Consultoria e Registro de Marcas', creator: APP_NAME, keywords: 'tabela, jogos, sorteio' });
    const w = createWriter(doc);
    drawScheduleCover(w, model, images);

    if (model.groups.length) {
      w.section('Grupos', '', w.estimate(model.groups));
      w.table(['Grupo', 'Equipes'], model.groups, { keep: true, columnStyles: { 0: { halign: 'center', cellWidth: 30, fontStyle: 'bold' } } });
    }
    if (model.matches.length) {
      w.section('Jogos', model.progress.total ? model.progress.done + ' de ' + model.progress.total + ' jogos encerrados.' : '', w.estimate(model.matches[0].body.slice(0, 3)) + 6);
      model.matches.forEach((s) => {
        w.subTitle(s.title, w.estimate(s.body.slice(0, 4), 4.6));
        w.table(s.head, s.body, { styles: { fontSize: 8.5, cellPadding: 1.5, textColor: COLOR.ink, lineColor: COLOR.line, lineWidth: 0.15, valign: 'middle' },
          columnStyles: { 0: { halign: 'center', cellWidth: 18 }, 1: { cellWidth: 62 }, 2: { halign: 'center', cellWidth: 20, fontStyle: 'bold' } } });
      });
    }
    if (model.standings.length) {
      w.section(model.standings.length > 1 ? 'Classificação dos grupos' : 'Classificação', 'P: pontos · J: jogos · V: vitórias · E: empates · D: derrotas.', w.estimate(model.standings[0].body) + 6);
      model.standings.forEach((s) => {
        if (model.standings.length > 1) w.subTitle(s.title, w.estimate(s.body));
        w.table(s.head, s.body, { keep: true, styles: { fontSize: 8, halign: 'center', cellPadding: 1.4, textColor: COLOR.ink, lineColor: COLOR.line, lineWidth: 0.15 }, columnStyles: { 1: { halign: 'left', cellWidth: 48 } } });
      });
    }
    drawFooters(w, model);
    return { doc, model };
  }

  // Também usados pelos certificados (js/certificate.js).
  const api = { build, createPdf, buildSchedule, createSchedulePdf, fmtStamp, ensureLibs, imageData, fitImage, withOpacity, siteAddress, pdfText, slug, fmtDate, COLOR, APP_NAME, RIGHTS, LOGO: 'assets/img/logo-square.jpg' };
  root.TournamentReport = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
