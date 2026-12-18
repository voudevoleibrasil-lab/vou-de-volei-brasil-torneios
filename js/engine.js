/*
 * Direitos: © Antero Consultoria e Registro de Marcas. Todos os direitos reservados.
 *
 * Motor do torneio: sorteio de grupos, geração de tabela (todos contra todos e chaves),
 * resultado de cada jogo, classificação com desempates, avanço no mata-mata,
 * estatísticas de atletas, destaques e colocação final.
 * Não depende de tela: pode ser testado no Node.
 */
(function (root) {
  'use strict';

  const Rules = root.SportsRules || (typeof require !== 'undefined' ? require('./sports.js') : null);

  function uid(prefix) {
    return (prefix || 'id') + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }

  function shuffle(list, rng) {
    const random = rng || Math.random;
    const arr = list.slice();
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  function sportOf(t) {
    return Rules.forTournament(t);
  }

  // Regras de sets do torneio: o padrão do esporte, com o que o organizador ajustou.
  function setRules(t) {
    const base = sportOf(t).sets || {};
    const s = t.settings || {};
    return {
      bestOf: Number(s.bestOf || base.bestOf || 3),
      pointsPerSet: Number(s.pointsPerSet != null && s.pointsPerSet !== '' ? s.pointsPerSet : base.pointsPerSet || 0),
      tieBreakPoints: Number(s.tieBreakPoints != null && s.tieBreakPoints !== '' ? s.tieBreakPoints : base.tieBreakPoints || 0),
      minLead: Number(base.minLead || 1),
      unit: base.unit || 'pontos',
      superTieBreak: !!s.superTieBreak && (base.unit === 'games')
    };
  }

  /*
   * Pontos na tabela personalizados pelo organizador (vitória, empate, derrota).
   * Vazio = regra oficial do esporte. Derrota por W.O. nunca soma ponto.
   */
  function customPoints(t) {
    const s = (t && t.settings) || {};
    if (!s.customPoints) return null;
    const n = (v, d) => (v === '' || v == null || isNaN(Number(v)) ? d : Number(v));
    return { win: n(s.winPts, 3), draw: n(s.drawPts, 1), loss: n(s.lossPts, 0) };
  }

  // ---------------------------------------------------------------- sorteio de grupos

  const GROUP_LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

  /*
   * Cabeças de chave (quando marcados) vão um para cada grupo; os demais são sorteados
   * e distribuídos para os grupos ficarem do mesmo tamanho (diferença máxima de 1).
   */
  function drawGroups(teams, groupCount, useSeeds, rng) {
    const count = Math.max(1, Math.min(groupCount, teams.length));
    const groups = Array.from({ length: count }, (_, i) => ({ id: 'G' + GROUP_LETTERS[i], name: 'Grupo ' + GROUP_LETTERS[i], teamIds: [] }));
    const seeds = useSeeds ? shuffle(teams.filter((tm) => tm.seed), rng) : [];
    const others = shuffle(teams.filter((tm) => !seeds.includes(tm)), rng);
    const order = seeds.concat(others);
    // Distribuição em "serpentina" por potes: cada pote preenche os grupos em ordem sorteada.
    for (let i = 0; i < order.length; i += count) {
      const slice = order.slice(i, i + count);
      const groupOrder = shuffle(groups.map((g, idx) => idx), rng);
      // Grupos menores recebem primeiro, para manter o equilíbrio.
      groupOrder.sort((a, b) => groups[a].teamIds.length - groups[b].teamIds.length);
      slice.forEach((team, k) => groups[groupOrder[k]].teamIds.push(team.id));
    }
    return groups;
  }

  // ---------------------------------------------------------------- todos contra todos

  // Método do círculo: cada rodada tem todos os times jogando uma vez (folga quando ímpar).
  function roundRobin(teamIds, turns) {
    const ids = teamIds.slice();
    if (ids.length < 2) return [];
    if (ids.length % 2 === 1) ids.push(null);
    const n = ids.length;
    const rounds = [];
    let rotation = ids.slice();
    for (let r = 0; r < n - 1; r++) {
      const pairs = [];
      for (let i = 0; i < n / 2; i++) {
        const a = rotation[i];
        const b = rotation[n - 1 - i];
        if (a !== null && b !== null) pairs.push(r % 2 === 0 ? [a, b] : [b, a]);
      }
      rounds.push(pairs);
      rotation = [rotation[0]].concat([rotation[n - 1]], rotation.slice(1, n - 1));
    }
    if (Number(turns) === 2) {
      const back = rounds.map((pairs) => pairs.map(([a, b]) => [b, a]));
      return rounds.concat(back);
    }
    return rounds;
  }

  function newMatch(fields) {
    return Object.assign({
      id: uid('m'), stage: 'liga', groupId: null, round: 1, roundName: '', home: null, away: null,
      homeSrc: null, awaySrc: null, date: '', time: '', court: '', status: 'agendado',
      score: null, wo: null, stats: {}, mvp: null, next: null
    }, fields);
  }

  // ---------------------------------------------------------------- mata-mata

  // Ordem padrão de chaveamento: o cabeça 1 só encontra o 2 na final.
  function bracketOrder(size) {
    let order = [1];
    while (order.length < size) {
      const total = order.length * 2 + 1;
      order = order.reduce((acc, seed) => acc.concat([seed, total - seed]), []);
    }
    return order;
  }

  function roundNameFor(teamsInRound) {
    if (teamsInRound === 2) return 'Final';
    if (teamsInRound === 4) return 'Semifinal';
    if (teamsInRound === 8) return 'Quartas de final';
    if (teamsInRound === 16) return 'Oitavas de final';
    return 'Rodada de ' + teamsInRound;
  }

  /*
   * entrants: lista em ordem de força, cada item é uma "origem":
   *   { t: 'team', id } | { t: 'group', g, pos }
   * Devolve os jogos do mata-mata com as ligações de quem avança para onde.
   */
  function buildKnockout(entrants, options) {
    const opts = options || {};
    const startRound = opts.startRound || 1;
    const n = entrants.length;
    if (n < 2) return [];
    let size = 1;
    while (size < n) size *= 2;
    const order = bracketOrder(size);
    const slots = order.map((seed) => (seed <= n ? entrants[seed - 1] : { t: 'bye' }));
    const matches = [];
    let previous = [];
    for (let i = 0; i < size; i += 2) {
      previous.push(newMatch({ stage: 'mata', round: startRound, roundName: roundNameFor(size), homeSrc: slots[i], awaySrc: slots[i + 1], slot: i / 2 }));
    }
    matches.push.apply(matches, previous);
    let teamsInRound = size / 2;
    let round = startRound + 1;
    let semis = null;
    while (previous.length > 1) {
      const current = [];
      for (let i = 0; i < previous.length; i += 2) {
        const m = newMatch({ stage: 'mata', round, roundName: roundNameFor(teamsInRound), homeSrc: { t: 'win', m: previous[i].id }, awaySrc: { t: 'win', m: previous[i + 1].id }, slot: i / 2 });
        previous[i].next = m.id;
        previous[i + 1].next = m.id;
        current.push(m);
      }
      if (current.length === 1) semis = previous;
      matches.push.apply(matches, current);
      previous = current;
      teamsInRound /= 2;
      round++;
    }
    if (opts.thirdPlace && semis && semis.length === 2) {
      const finalMatch = previous[0];
      matches.push(newMatch({ stage: 'mata', round: finalMatch.round, roundName: 'Disputa de 3º lugar', homeSrc: { t: 'lose', m: semis[0].id }, awaySrc: { t: 'lose', m: semis[1].id }, slot: 1, thirdPlace: true }));
    }
    return matches;
  }

  // Classificados dos grupos em ordem de força: todos os 1º colocados, depois os 2º etc.
  // Com a ordem padrão da chave, 1º do A enfrenta o último 2º colocado e nunca alguém do próprio grupo de cara.
  function groupQualifiers(groups, perGroup) {
    const list = [];
    for (let pos = 1; pos <= perGroup; pos++) {
      groups.forEach((g) => { if (g.teamIds.length >= pos) list.push({ t: 'group', g: g.id, pos }); });
    }
    return list;
  }

  // Evita que dois times do mesmo grupo se enfrentem logo no primeiro jogo do mata-mata.
  function avoidSameGroupClashes(matches) {
    const first = matches.filter((m) => m.homeSrc && m.awaySrc && (m.homeSrc.t === 'group' || m.awaySrc.t === 'group'));
    const clash = (m) => m.homeSrc.t === 'group' && m.awaySrc.t === 'group' && m.homeSrc.g === m.awaySrc.g;
    for (let pass = 0; pass < 3; pass++) {
      first.forEach((m) => {
        if (!clash(m)) return;
        const other = first.find((o) => o !== m && o.awaySrc.t === 'group' && o.awaySrc.pos === m.awaySrc.pos
          && o.awaySrc.g !== m.homeSrc.g && (o.homeSrc.t !== 'group' || o.homeSrc.g !== m.awaySrc.g));
        if (other) { const tmp = m.awaySrc; m.awaySrc = other.awaySrc; other.awaySrc = tmp; }
      });
    }
  }

  // ---------------------------------------------------------------- geração da tabela

  function groupMatches(g, turns) {
    const out = [];
    roundRobin(g.teamIds, turns).forEach((pairs, r) => {
      pairs.forEach(([a, b]) => out.push(newMatch({ stage: 'grupo', groupId: g.id, round: r + 1, roundName: 'Rodada ' + (r + 1), home: a, away: b })));
    });
    return out;
  }

  // Mata-mata depois dos grupos: começa na rodada seguinte à última rodada de grupo.
  function groupKnockout(t) {
    const s = t.settings || {};
    const maxRound = (t.matches || []).filter((m) => m.stage === 'grupo').reduce((n, m) => Math.max(n, m.round), 0);
    const perGroup = Math.max(1, Math.min(Number(s.qualifiersPerGroup) || 2, Math.min.apply(null, t.groups.map((g) => g.teamIds.length))));
    const entrants = groupQualifiers(t.groups, perGroup);
    if (entrants.length < 2) return [];
    const ko = buildKnockout(entrants, { startRound: maxRound + 1, thirdPlace: !!s.thirdPlace });
    avoidSameGroupClashes(ko);
    return ko;
  }

  function generate(t, rng) {
    const teams = (t.teams || []).slice();
    const s = t.settings || (t.settings = {});
    t.groups = [];
    t.matches = [];
    if (teams.length < 2) throw new Error('Cadastre pelo menos 2 participantes para gerar a tabela.');

    if (t.format === 'liga') {
      const ids = shuffle(teams, rng).map((tm) => tm.id);
      roundRobin(ids, s.turns || 1).forEach((pairs, r) => {
        pairs.forEach(([a, b]) => t.matches.push(newMatch({ stage: 'liga', round: r + 1, roundName: 'Rodada ' + (r + 1), home: a, away: b })));
      });
    } else if (t.format === 'grupos') {
      const groupCount = Math.max(1, Number(s.groupCount) || 2);
      if (teams.length < groupCount * 2) throw new Error('Com ' + groupCount + ' grupos, são necessários pelo menos ' + groupCount * 2 + ' participantes.');
      t.groups = drawGroups(teams, groupCount, s.seeding === 'cabecas', rng);
      t.groups.forEach((g) => { t.matches.push.apply(t.matches, groupMatches(g, s.turns || 1)); });
      t.matches.push.apply(t.matches, groupKnockout(t));
    } else {
      const ordered = s.seeding === 'cabecas'
        ? shuffle(teams.filter((tm) => tm.seed), rng).concat(shuffle(teams.filter((tm) => !tm.seed), rng))
        : shuffle(teams, rng);
      t.matches = buildKnockout(ordered.map((tm) => ({ t: 'team', id: tm.id })), { startRound: 1, thirdPlace: !!s.thirdPlace });
    }
    t.drawnAt = new Date().toISOString();
    resolve(t);
    return t;
  }

  // ---------------------------------------------------------------- incluir equipe depois do sorteio

  // Equipes cadastradas que ainda não estão na tabela sorteada.
  function teamsOutsideDraw(t) {
    if (!(t.matches || []).length) return [];
    const inDraw = new Set();
    (t.groups || []).forEach((g) => g.teamIds.forEach((id) => inDraw.add(id)));
    (t.matches || []).forEach((m) => {
      [m.home, m.away, m.byeWinner].forEach((id) => { if (id) inDraw.add(id); });
      [m.homeSrc, m.awaySrc].forEach((src) => { if (src && src.t === 'team') inDraw.add(src.id); });
    });
    return (t.teams || []).filter((tm) => !inDraw.has(tm.id));
  }

  // Algum jogo já começou (ao vivo, encerrado, W.O. ou com placar lançado)?
  function drawStarted(t) {
    return (t.matches || []).some((m) => m.status === 'encerrado' || m.status === 'aovivo' || m.wo || m.score);
  }

  /*
   * Põe na tabela as equipes cadastradas depois do sorteio, sem refazer o resto.
   * - Grupos: cada equipe nova vai para o grupo com menos equipes (empate: sorteado). Só os jogos
   *   desse grupo e o mata-mata são refeitos; os outros grupos ficam como estão, com data e quadra.
   * - Liga: a tabela de rodadas é montada de novo, com a mesma ordem e a equipe nova no fim.
   * - Mata-mata: a equipe nova entra numa vaga de folga (BYE) sorteada. Sem vaga, use Refazer sorteio.
   * Só vale antes de qualquer jogo começar. Devolve [{ team, place }] para mostrar ao organizador.
   */
  function addTeamsToDraw(t, rng) {
    if (!(t.matches || []).length) throw new Error('Faça o sorteio primeiro.');
    if (drawStarted(t)) throw new Error('Algum jogo já começou. Para incluir equipe agora, use Refazer sorteio (apaga os placares).');
    const novas = teamsOutsideDraw(t);
    if (!novas.length) throw new Error('Todas as equipes cadastradas já estão no sorteio.');
    const s = t.settings || (t.settings = {});
    const added = [];

    if (t.format === 'grupos' && (t.groups || []).length) {
      const changed = new Set();
      shuffle(novas, rng).forEach((tm) => {
        const min = Math.min.apply(null, t.groups.map((g) => g.teamIds.length));
        const g = shuffle(t.groups.filter((x) => x.teamIds.length === min), rng)[0];
        g.teamIds.push(tm.id);
        changed.add(g.id);
        added.push({ team: tm, place: g.name });
      });
      const keep = t.matches.filter((m) => m.stage === 'grupo' && !changed.has(m.groupId));
      const fresh = [];
      t.groups.filter((g) => changed.has(g.id)).forEach((g) => fresh.push.apply(fresh, groupMatches(g, s.turns || 1)));
      const oldKo = t.matches.filter((m) => m.stage === 'mata');
      t.matches = keep.concat(fresh);
      const ko = groupKnockout(t);
      // Mantém data, horário e quadra já marcados no mata-mata, pela mesma fase e posição.
      ko.forEach((m) => {
        const o = oldKo.find((x) => x.roundName === m.roundName && x.slot === m.slot && !!x.thirdPlace === !!m.thirdPlace);
        if (o) { m.date = o.date; m.time = o.time; m.court = o.court; }
      });
      t.matches.push.apply(t.matches, ko);
    } else if (t.format === 'liga') {
      const order = [];
      t.matches.forEach((m) => [m.home, m.away].forEach((id) => { if (id && !order.includes(id)) order.push(id); }));
      shuffle(novas, rng).forEach((tm) => { order.push(tm.id); added.push({ team: tm, place: 'Liga' }); });
      t.matches = [];
      roundRobin(order, s.turns || 1).forEach((pairs, r) => {
        pairs.forEach(([a, b]) => t.matches.push(newMatch({ stage: 'liga', round: r + 1, roundName: 'Rodada ' + (r + 1), home: a, away: b })));
      });
    } else {
      const first = Math.min.apply(null, t.matches.filter((m) => m.stage === 'mata').map((m) => m.round));
      const vagas = shuffle(t.matches.filter((m) => m.stage === 'mata' && m.round === first && m.status === 'bye'
        && ((m.homeSrc && m.homeSrc.t === 'bye') !== (m.awaySrc && m.awaySrc.t === 'bye'))), rng);
      if (vagas.length < novas.length) {
        throw new Error(vagas.length
          ? 'A chave só tem ' + vagas.length + ' vaga(s) de folga. Para incluir mais equipes, use Refazer sorteio.'
          : 'A chave está completa, sem vaga de folga. Para incluir equipe, use Refazer sorteio.');
      }
      shuffle(novas, rng).forEach((tm, i) => {
        const m = vagas[i];
        const side = m.homeSrc.t === 'bye' ? 'homeSrc' : 'awaySrc';
        m[side] = { t: 'team', id: tm.id };
        m.status = 'agendado';
        m.byeWinner = null;
        added.push({ team: tm, place: m.roundName || 'Mata-mata' });
      });
    }
    t.drawUpdatedAt = new Date().toISOString();
    resolve(t);
    return added;
  }

  // ---------------------------------------------------------------- resultado de um jogo

  /*
   * Lê o placar de um jogo encerrado e devolve quem venceu, sets, pontos/gols de cada lado
   * e os pontos que cada um leva para a tabela.
   */
  function matchResult(t, m) {
    if (!m || m.status !== 'encerrado') return null;
    const sport = sportOf(t);
    const rules = setRules(t);
    const r = { winner: null, draw: false, wo: !!m.wo, homeSets: 0, awaySets: 0, homeScore: 0, awayScore: 0, setsPlayed: 0 };

    if (m.wo) {
      r.winner = m.wo === 'home' ? 'away' : 'home';
      if (sport.scoring === 'goals') {
        const wo = sport.woScore || { home: 3, away: 0 };
        r.homeScore = r.winner === 'home' ? wo.home : wo.away;
        r.awayScore = r.winner === 'home' ? wo.away : wo.home;
      } else {
        const setsToWin = Math.floor(rules.bestOf / 2) + 1;
        r.homeSets = r.winner === 'home' ? setsToWin : 0;
        r.awaySets = r.winner === 'home' ? 0 : setsToWin;
        r.setsPlayed = setsToWin;
        const pts = rules.pointsPerSet || 1;
        r.homeScore = r.homeSets * pts;
        r.awayScore = r.awaySets * pts;
      }
    } else if (sport.scoring === 'goals') {
      const sc = m.score || {};
      r.homeScore = Number(sc.home) || 0;
      r.awayScore = Number(sc.away) || 0;
      if (r.homeScore > r.awayScore) r.winner = 'home';
      else if (r.awayScore > r.homeScore) r.winner = 'away';
      else if (m.stage === 'mata' && sc.penalties && Number(sc.penalties[0]) !== Number(sc.penalties[1])) {
        r.winner = Number(sc.penalties[0]) > Number(sc.penalties[1]) ? 'home' : 'away';
        r.byPenalties = true;
      } else r.draw = true;
    } else {
      const sets = ((m.score && m.score.sets) || []).filter((st) => st && (st[0] !== '' || st[1] !== ''));
      sets.forEach((st) => {
        const h = Number(st[0]) || 0;
        const a = Number(st[1]) || 0;
        r.homeScore += h;
        r.awayScore += a;
        if (h > a) r.homeSets++;
        else if (a > h) r.awaySets++;
      });
      r.setsPlayed = sets.length;
      if (r.homeSets > r.awaySets) r.winner = 'home';
      else if (r.awaySets > r.homeSets) r.winner = 'away';
      else r.draw = true;
    }

    if (r.winner || r.draw) {
      const cp = customPoints(t);
      let pts;
      if (cp) {
        const lose = r.wo ? 0 : cp.loss;
        pts = r.draw ? { home: cp.draw, away: cp.draw } : r.winner === 'home' ? { home: cp.win, away: lose } : { home: lose, away: cp.win };
      } else pts = r.draw ? { home: 1, away: 1 } : sport.pointsFor(r, rules);
      r.homePoints = pts.home;
      r.awayPoints = pts.away;
    }
    r.winnerId = r.winner === 'home' ? m.home : r.winner === 'away' ? m.away : null;
    r.loserId = r.winner === 'home' ? m.away : r.winner === 'away' ? m.home : null;
    return r;
  }

  // Avisos (não bloqueiam) para placares de sets fora da regra, como 25 x 24.
  function validateSets(t, sets) {
    const rules = setRules(t);
    const warnings = [];
    const sport = sportOf(t);
    if (sport.scoring !== 'sets' || !rules.pointsPerSet) return warnings;
    let homeWins = 0;
    let awayWins = 0;
    const toWin = Math.floor(rules.bestOf / 2) + 1;
    sets.forEach((st, i) => {
      const h = Number(st[0]) || 0;
      const a = Number(st[1]) || 0;
      if (homeWins >= toWin || awayWins >= toWin) { warnings.push('O set ' + (i + 1) + ' foi lançado depois de o jogo já estar decidido.'); return; }
      const isTieBreak = i === rules.bestOf - 1 && rules.bestOf > 1;
      const target = isTieBreak && rules.tieBreakPoints ? rules.tieBreakPoints : rules.pointsPerSet;
      const hi = Math.max(h, a);
      const lo = Math.min(h, a);
      if (h === a) warnings.push('O set ' + (i + 1) + ' está empatado.');
      else if (rules.unit === 'games' && isTieBreak && rules.superTieBreak) {
        if (hi < 10) warnings.push('Set ' + (i + 1) + ' (super tie-break): o vencedor precisa chegar a 10 pontos.');
        else if (hi - lo < 2) warnings.push('Set ' + (i + 1) + ' (super tie-break): precisa de 2 pontos de vantagem.');
        else if (hi > 10 && hi - lo !== 2) warnings.push('Set ' + (i + 1) + ' (super tie-break): depois de 10, termina com exatamente 2 de vantagem.');
      } else if (rules.unit === 'games') {
        const t2 = rules.pointsPerSet;
        if (!(hi === t2 && lo <= t2 - 2) && !(hi === t2 + 1 && lo >= t2 - 1)) warnings.push('Set ' + (i + 1) + ': placar de games fora do comum (' + h + ' x ' + a + ').');
      } else if (hi < target) warnings.push('Set ' + (i + 1) + ': o vencedor precisa chegar a ' + target + ' ' + rules.unit + '.');
      else if (hi - lo < rules.minLead) warnings.push('Set ' + (i + 1) + ': precisa de ' + rules.minLead + ' ' + rules.unit + ' de vantagem.');
      else if (hi > target && hi - lo !== rules.minLead) warnings.push('Set ' + (i + 1) + ': depois de ' + target + ', o set termina com exatamente ' + rules.minLead + ' de vantagem.');
      if (h > a) homeWins++; else if (a > h) awayWins++;
    });
    if (sets.length && homeWins < toWin && awayWins < toWin) warnings.push('Ninguém venceu ' + toWin + ' set(s) ainda: o jogo parece incompleto.');
    return warnings;
  }

  // ---------------------------------------------------------------- classificação

  function emptyRow(teamId) {
    return { teamId, jogos: 0, vitorias: 0, empates: 0, derrotas: 0, pontos: 0, pro: 0, contra: 0, saldo: 0, setsPro: 0, setsContra: 0, wo: 0, form: [] };
  }

  function ratio(a, b) {
    if (b === 0) return a === 0 ? 0 : Number.MAX_SAFE_INTEGER;
    return a / b;
  }

  function standings(t, teamIds, matches) {
    const rows = {};
    teamIds.forEach((id) => { rows[id] = emptyRow(id); });
    const played = matches.filter((m) => m.status === 'encerrado' && rows[m.home] && rows[m.away]);
    played.forEach((m) => {
      const r = matchResult(t, m);
      if (!r) return;
      const h = rows[m.home];
      const a = rows[m.away];
      h.jogos++; a.jogos++;
      h.pro += r.homeScore; h.contra += r.awayScore;
      a.pro += r.awayScore; a.contra += r.homeScore;
      h.setsPro += r.homeSets; h.setsContra += r.awaySets;
      a.setsPro += r.awaySets; a.setsContra += r.homeSets;
      h.pontos += r.homePoints || 0; a.pontos += r.awayPoints || 0;
      if (r.draw) { h.empates++; a.empates++; h.form.push('E'); a.form.push('E'); }
      else if (r.winner === 'home') { h.vitorias++; a.derrotas++; h.form.push('V'); a.form.push('D'); if (r.wo) a.wo++; }
      else { a.vitorias++; h.derrotas++; a.form.push('V'); h.form.push('D'); if (r.wo) h.wo++; }
    });
    const list = Object.values(rows);
    list.forEach((row) => {
      row.saldo = row.pro - row.contra;
      row.setAverage = ratio(row.setsPro, row.setsContra);
      row.pointAverage = ratio(row.pro, row.contra);
      row.form = row.form.slice(-5);
    });
    const criteria = sportOf(t).tiebreakers;
    const headToHead = (x, y) => {
      const games = played.filter((m) => (m.home === x.teamId && m.away === y.teamId) || (m.home === y.teamId && m.away === x.teamId));
      let px = 0; let py = 0;
      games.forEach((m) => {
        const r = matchResult(t, m);
        if (r.winnerId === x.teamId) px++;
        else if (r.winnerId === y.teamId) py++;
      });
      return py - px;
    };
    list.sort((x, y) => {
      for (const c of criteria) {
        if (c === 'confronto') {
          const d = headToHead(x, y);
          if (d !== 0) return d;
          continue;
        }
        const d = (y[c] || 0) - (x[c] || 0);
        if (d !== 0) return d;
      }
      return 0;
    });
    list.forEach((row, i) => { row.pos = i + 1; });
    return list;
  }

  function groupStandings(t) {
    return (t.groups || []).map((g) => ({ group: g, rows: standings(t, g.teamIds, t.matches.filter((m) => m.groupId === g.id)) }));
  }

  function leagueStandings(t) {
    return standings(t, (t.teams || []).map((tm) => tm.id), (t.matches || []).filter((m) => m.stage === 'liga'));
  }

  function groupsComplete(t, groupId) {
    const games = (t.matches || []).filter((m) => m.stage === 'grupo' && (!groupId || m.groupId === groupId));
    return games.length > 0 && games.every((m) => m.status === 'encerrado');
  }

  // ---------------------------------------------------------------- avanço no mata-mata

  function sourceTeam(t, src, byId, groupTables) {
    if (!src) return { id: null };
    if (src.t === 'team') return { id: src.id };
    if (src.t === 'bye') return { bye: true };
    if (src.t === 'group') {
      if (!groupsComplete(t, src.g)) return { id: null };
      const table = groupTables[src.g];
      const row = table && table[src.pos - 1];
      return { id: row ? row.teamId : null };
    }
    const m = byId[src.m];
    if (!m) return { id: null };
    if (m.status === 'bye') return src.t === 'win' ? { id: m.byeWinner } : { bye: true };
    const r = matchResult(t, m);
    if (!r || !r.winner) return { id: null };
    return { id: src.t === 'win' ? r.winnerId : r.loserId };
  }

  // Atualiza quem joga cada jogo do mata-mata conforme os resultados. Pode ser chamado sempre.
  function resolve(t) {
    const matches = t.matches || [];
    const byId = {};
    matches.forEach((m) => { byId[m.id] = m; });
    const groupTables = {};
    groupStandings(t).forEach(({ group, rows }) => { groupTables[group.id] = rows; });
    const knockout = matches.filter((m) => m.stage === 'mata').sort((a, b) => a.round - b.round);
    knockout.forEach((m) => {
      const h = sourceTeam(t, m.homeSrc, byId, groupTables);
      const a = sourceTeam(t, m.awaySrc, byId, groupTables);
      const newHome = h.id || null;
      const newAway = a.id || null;
      if ((m.status === 'encerrado' || m.status === 'aovivo') && (m.home !== newHome || m.away !== newAway)) {
        // Um resultado anterior mudou e outro time passou a ocupar esta vaga: o placar antigo deixa de valer.
        m.status = 'agendado'; m.score = null; m.wo = null; m.stats = {}; m.mvp = null; delete m.live;
      }
      m.home = newHome;
      m.away = newAway;
      if (h.bye || a.bye) {
        if (h.bye && a.bye) { m.status = 'bye'; m.byeWinner = null; }
        else if (h.bye && newAway) { m.status = 'bye'; m.byeWinner = newAway; }
        else if (a.bye && newHome) { m.status = 'bye'; m.byeWinner = newHome; }
        else m.status = 'agendado';
      } else if (m.status === 'bye') {
        m.status = 'agendado';
        m.byeWinner = null;
      }
    });
    return t;
  }

  // ---------------------------------------------------------------- colocação final

  function finalMatch(t) {
    const ko = (t.matches || []).filter((m) => m.stage === 'mata' && !m.thirdPlace);
    if (!ko.length) return null;
    const maxRound = Math.max.apply(null, ko.map((m) => m.round));
    return ko.find((m) => m.round === maxRound) || null;
  }

  function isFinished(t) {
    const games = (t.matches || []).filter((m) => m.status !== 'bye');
    return games.length > 0 && games.every((m) => m.status === 'encerrado');
  }

  /*
   * Colocação de todos os participantes:
   * pontos corridos pela tabela; mata-mata pela fase em que cada um caiu;
   * grupos + mata-mata: mata-mata primeiro, depois quem caiu nos grupos (posição no grupo e campanha).
   */
  function placements(t) {
    const teams = t.teams || [];
    if (!teams.length || !(t.matches || []).length) return [];
    if (t.format === 'liga') {
      if (!isFinished(t)) return [];
      return leagueStandings(t).map((row) => ({ teamId: row.teamId, place: row.pos }));
    }
    const fm = finalMatch(t);
    const fr = fm && matchResult(t, fm);
    if (!fr || !fr.winner) return [];
    const result = [{ teamId: fr.winnerId, place: 1 }, { teamId: fr.loserId, place: 2 }];
    const placed = new Set([fr.winnerId, fr.loserId]);
    const third = (t.matches || []).find((m) => m.thirdPlace);
    const tr = third && matchResult(t, third);
    if (tr && tr.winner) {
      result.push({ teamId: tr.winnerId, place: 3 }, { teamId: tr.loserId, place: 4 });
      placed.add(tr.winnerId); placed.add(tr.loserId);
    }
    // Eliminados por fase, da fase mais avançada para a primeira.
    const ko = (t.matches || []).filter((m) => m.stage === 'mata' && !m.thirdPlace && m.status === 'encerrado').sort((a, b) => b.round - a.round);
    let nextPlace = result.length + 1;
    const rounds = Array.from(new Set(ko.map((m) => m.round)));
    rounds.forEach((round) => {
      const losers = ko.filter((m) => m.round === round).map((m) => matchResult(t, m).loserId).filter((id) => id && !placed.has(id));
      losers.forEach((id) => { result.push({ teamId: id, place: nextPlace }); placed.add(id); });
      nextPlace += losers.length;
    });
    if (t.format === 'grupos') {
      const rest = [];
      groupStandings(t).forEach(({ rows }) => rows.forEach((row) => { if (!placed.has(row.teamId)) rest.push(row); }));
      rest.sort((a, b) => a.pos - b.pos || b.pontos - a.pontos || b.saldo - a.saldo || b.pointAverage - a.pointAverage);
      rest.forEach((row) => { result.push({ teamId: row.teamId, place: nextPlace++ }); placed.add(row.teamId); });
    }
    teams.forEach((tm) => { if (!placed.has(tm.id)) result.push({ teamId: tm.id, place: nextPlace }); });
    return result;
  }

  // ---------------------------------------------------------------- atletas e destaques

  function allPlayers(t) {
    const list = [];
    (t.teams || []).forEach((tm) => (tm.players || []).forEach((p) => list.push(Object.assign({ teamId: tm.id, teamName: tm.name }, p))));
    return list;
  }

  function performanceIndex(sport, stats) {
    return sport.playerStats.reduce((sum, s) => sum + (Number(stats[s.key]) || 0) * (s.weight || 0), 0);
  }

  function withDerived(sport, stats) {
    const out = Object.assign({}, stats);
    const pointStats = sport.playerStats.filter((s) => s.countsAsPoint);
    if (pointStats.length) out.pontos = pointStats.reduce((sum, s) => sum + (Number(stats[s.key]) || 0) * (s.pointValue || 1), 0);
    return out;
  }

  // Soma das estatísticas de cada atleta no torneio, com a evolução jogo a jogo.
  function playerTotals(t) {
    const sport = sportOf(t);
    const players = allPlayers(t);
    const totals = {};
    players.forEach((p) => {
      totals[p.id] = { player: p, jogos: 0, mvps: 0, stats: {}, timeline: [] };
    });
    const ordered = (t.matches || []).filter((m) => m.status === 'encerrado').sort((a, b) => a.round - b.round);
    ordered.forEach((m) => {
      Object.keys(m.stats || {}).forEach((pid) => {
        const entry = totals[pid];
        if (!entry) return;
        const raw = m.stats[pid] || {};
        if (raw.jogou === false) return;
        const st = withDerived(sport, raw);
        entry.jogos++;
        Object.keys(st).forEach((k) => { if (k !== 'jogou') entry.stats[k] = (entry.stats[k] || 0) + (Number(st[k]) || 0); });
        entry.timeline.push({ matchId: m.id, round: m.round, roundName: m.roundName, index: Math.round(performanceIndex(sport, raw) * 10) / 10, stats: st, mvp: m.mvp === pid });
      });
      if (m.mvp && totals[m.mvp]) totals[m.mvp].mvps++;
    });
    Object.values(totals).forEach((e) => {
      e.index = Math.round(e.timeline.reduce((s, x) => s + x.index, 0) * 10) / 10;
      e.indexPerGame = e.jogos ? Math.round((e.index / e.jogos) * 10) / 10 : 0;
    });
    return totals;
  }

  function leaders(t, statKey, limit) {
    const totals = Object.values(playerTotals(t));
    return totals
      .map((e) => ({ entry: e, value: statKey === 'mvps' ? e.mvps : statKey === 'index' ? e.index : (e.stats[statKey] || 0) }))
      .filter((x) => x.value > 0)
      .sort((a, b) => b.value - a.value || a.entry.jogos - b.entry.jogos)
      .slice(0, limit || 10);
  }

  // Prêmios do campeonato conforme o esporte, mais os prêmios de equipe.
  function awards(t) {
    const sport = sportOf(t);
    const out = [];
    const mvp = leaders(t, 'mvps', 3);
    out.push({ id: 'mvp', label: sport.mvpAward || 'Craque do campeonato', icon: '⭐', unit: 'vez(es) ' + Rules.softLower(Rules.mvpLabel(sport)), winners: mvp });
    const best = leaders(t, 'index', 3);
    out.push({ id: 'indice', label: 'Melhor desempenho geral', icon: '📈', unit: 'pontos de desempenho', winners: best });
    sport.awards.forEach((a) => {
      out.push({ id: a.id, label: a.label, icon: a.icon, stat: a.stat, unit: (Rules.displayStats(sport).find((s) => s.key === a.stat) || {}).label || a.stat, winners: leaders(t, a.stat, 3) });
    });
    return out;
  }

  function teamHighlights(t) {
    const teams = t.teams || [];
    if (!teams.length) return [];
    const rows = standings(t, teams.map((tm) => tm.id), (t.matches || []).filter((m) => m.status === 'encerrado'));
    const played = rows.filter((r) => r.jogos > 0);
    if (!played.length) return [];
    const sport = sportOf(t);
    const unit = sport.scoring === 'goals' ? (sport.scoreUnit || 'gols') : setRules(t).unit;
    const top = (fn) => played.slice().sort(fn)[0];
    const list = [
      { label: 'Melhor ataque', icon: '🔥', row: top((a, b) => b.pro - a.pro), value: (r) => r.pro + ' ' + unit + ' marcados' },
      { label: 'Melhor defesa', icon: '🛡️', row: top((a, b) => a.contra / a.jogos - b.contra / b.jogos), value: (r) => r.contra + ' ' + unit + ' sofridos' },
      { label: 'Mais vitórias', icon: '🏅', row: top((a, b) => b.vitorias - a.vitorias || b.saldo - a.saldo), value: (r) => r.vitorias + ' vitória(s)' }
    ];
    if (sport.playerStats.some((s) => s.key === 'amarelos')) {
      const cards = {};
      (t.matches || []).forEach((m) => Object.keys(m.stats || {}).forEach((pid) => {
        const p = allPlayers(t).find((x) => x.id === pid);
        if (!p) return;
        const st = m.stats[pid] || {};
        cards[p.teamId] = (cards[p.teamId] || 0) + (Number(st.amarelos) || 0) + 3 * (Number(st.vermelhos) || 0);
      }));
      const fair = played.slice().sort((a, b) => (cards[a.teamId] || 0) - (cards[b.teamId] || 0) || b.jogos - a.jogos)[0];
      list.push({ label: 'Fair play (menos cartões)', icon: '🤝', row: fair, value: () => (cards[fair.teamId] || 0) + ' ponto(s) de cartão' });
    }
    return list.map((x) => ({ label: x.label, icon: x.icon, teamId: x.row.teamId, value: x.value(x.row) }));
  }

  // ---------------------------------------------------------------- tipo de evento e arbitragem

  /*
   * Tipo do evento esportivo, escolhido no cadastro. É só o nome que o organizador dá ao evento
   * (não muda as regras): o formato de disputa continua em t.format (a "liga" de pontos corridos
   * é outra coisa). article: artigo para montar frases como "do campeonato" ou "da liga".
   */
  const EVENT_TYPES = Object.freeze({
    campeonato: { label: 'Campeonato', article: 'o' },
    torneio: { label: 'Torneio', article: 'o' },
    liga: { label: 'Liga', article: 'a' },
    copa: { label: 'Copa', article: 'a' },
    circuito: { label: 'Circuito', article: 'o' },
    festival: { label: 'Festival', article: 'o' },
    outro: { label: 'Outro', article: 'o' }
  });

  // { id, label, article } do evento, ou null quando o tipo ainda não foi escolhido.
  function eventType(t) {
    const id = t && t.eventType;
    if (!id || !EVENT_TYPES[id]) return null;
    if (id === 'outro') {
      const other = String(t.eventTypeOther || '').trim().slice(0, 40);
      return { id, label: other || 'Evento esportivo', article: 'o', custom: true };
    }
    return Object.assign({ id }, EVENT_TYPES[id]);
  }

  // "do campeonato", "da liga"... Para tipo livre ou sem tipo: "do evento esportivo".
  function eventPhrase(t) {
    const et = eventType(t);
    if (!et || et.custom) return 'do evento esportivo';
    return (et.article === 'a' ? 'da ' : 'do ') + et.label.toLowerCase();
  }

  /*
   * O evento vai ter arbitragem? 'sim', 'nao' ou '' (ainda não informado, em eventos antigos).
   * Eventos antigos com taxa ou árbitros cadastrados contam como 'sim'.
   */
  /*
   * Horário de início do evento ("08:00"), ou '' se não foi informado ou está fora do formato.
   * dateRange(t, fmt): "19/12/2026 às 08:00" ou "19/12/2026 a 20/12/2026, início às 08:00".
   * fmt formata a data (cada tela usa o seu); devolve '' sem data de início.
   */
  function startTime(t) {
    const v = String((t && t.startTime) || '').trim();
    return /^([01]\d|2[0-3]):[0-5]\d$/.test(v) ? v : '';
  }

  function dateRange(t, fmt) {
    if (!t || !t.startDate) return '';
    const f = fmt || ((iso) => iso);
    const time = startTime(t);
    const multi = t.endDate && t.endDate !== t.startDate;
    if (!multi) return f(t.startDate) + (time ? ' às ' + time : '');
    return f(t.startDate) + ' a ' + f(t.endDate) + (time ? ', início às ' + time : '');
  }

  function refereeChoice(t) {
    if (!t) return '';
    if (t.hasReferees === true) return 'sim';
    if (t.hasReferees === false) return 'nao';
    return (t.refereeFee && Number(t.refereeFee.perMatch) > 0) || (t.referees || []).length ? 'sim' : '';
  }

  // ---------------------------------------------------------------- taxa de arbitragem

  /*
   * Taxa de arbitragem que o organizador informa no cadastro do torneio: valor por jogo e quem paga.
   * paidBy: 'equipes' (dividida entre as duas equipes de cada jogo), 'organizacao' (a organização
   * paga) ou 'inscricao' (já incluída no valor da inscrição). Jogos = partidas com duas equipes.
   */
  const REFEREE_FEE_PAYERS = Object.freeze({
    equipes: 'Dividida entre as duas equipes de cada jogo',
    organizacao: 'Paga pela organização do evento',
    inscricao: 'Já incluída no valor da inscrição'
  });

  function refereeFee(t) {
    if (t && t.hasReferees === false) return null;
    const cfg = (t && t.refereeFee) || {};
    const perMatch = Math.max(0, Math.round((Number(cfg.perMatch) || 0) * 100) / 100);
    if (!perMatch) return null;
    const paidBy = REFEREE_FEE_PAYERS[cfg.paidBy] ? cfg.paidBy : 'equipes';
    const games = ((t && t.matches) || []).filter((m) => m.status !== 'bye' && m.home && m.away).length;
    return {
      perMatch,
      paidBy,
      payerLabel: REFEREE_FEE_PAYERS[paidBy],
      perTeam: paidBy === 'equipes' ? Math.round((perMatch / 2) * 100) / 100 : 0,
      games,
      total: Math.round(perMatch * games * 100) / 100,
      note: String(cfg.note || '').slice(0, 200)
    };
  }

  // ---------------------------------------------------------------- histórico público

  /*
   * Resultado que fica no histórico público quando o torneio acaba: pódio (1º ao 3º), o primeiro
   * colocado de cada prêmio individual e os destaques das equipes. Só nomes e marcas; nada de
   * documento, nascimento, contato ou foto dos atletas. Devolve null enquanto o torneio não acabou.
   */
  function publicSummary(t) {
    if (!isFinished(t)) return null;
    const teamOf = (id) => (t.teams || []).find((tm) => tm.id === id) || {};
    const podium = placements(t).filter((p) => p.place <= 3).map((p) => {
      const tm = teamOf(p.teamId);
      return { place: p.place, teamId: p.teamId, name: tm.name || '', color: tm.color || '', logo: tm.logo && tm.logo.url ? tm.logo.url : '' };
    });
    if (!podium.length) return null;
    const best = awards(t).filter((a) => a.winners.length).map((a) => {
      const w = a.winners[0];
      return { id: a.id, label: a.label, icon: a.icon, unit: a.unit, player: w.entry.player.name || '', team: w.entry.player.teamName || '', value: Math.round(Number(w.value) * 10) / 10 };
    });
    const highlights = teamHighlights(t).map((h) => ({ label: h.label, icon: h.icon, team: teamOf(h.teamId).name || '', value: h.value }));
    return { podium, best, highlights };
  }

  // ---------------------------------------------------------------- ranking geral de equipes

  const PLACEMENT_POINTS = { 1: 100, 2: 75, 3: 60, 4: 50 };
  function placementPoints(place) {
    if (PLACEMENT_POINTS[place]) return PLACEMENT_POINTS[place];
    if (place <= 8) return 35;
    if (place <= 16) return 20;
    return 10;
  }

  /*
   * Ranking das melhores equipes somando vários torneios do mesmo esporte e categoria.
   * Pontos: colocação final (campeão 100, vice 75, 3º 60, 4º 50, até 8º 35, até 16º 20, participação 10)
   * mais 3 por vitória. As equipes são reconhecidas pelo nome.
   */
  function teamRanking(tournaments, sportId, category) {
    const table = {};
    tournaments.filter((t) => t.sport === sportId && (!category || t.category === category)).forEach((t) => {
      const places = placements(t);
      const rows = standings(t, (t.teams || []).map((tm) => tm.id), (t.matches || []).filter((m) => m.status === 'encerrado'));
      (t.teams || []).forEach((tm) => {
        const key = String(tm.name || '').trim().toLowerCase();
        if (!key) return;
        const row = rows.find((r) => r.teamId === tm.id) || emptyRow(tm.id);
        const pl = places.find((p) => p.teamId === tm.id);
        const entry = table[key] || (table[key] = { name: tm.name, color: tm.color, torneios: 0, titulos: 0, vices: 0, vitorias: 0, jogos: 0, pontos: 0, campanhas: [] });
        entry.torneios++;
        entry.vitorias += row.vitorias;
        entry.jogos += row.jogos;
        entry.pontos += row.vitorias * 3 + (pl ? placementPoints(pl.place) : 0);
        if (pl && pl.place === 1) entry.titulos++;
        if (pl && pl.place === 2) entry.vices++;
        entry.campanhas.push({ tournamentId: t.id, tournamentName: t.name, place: pl ? pl.place : null });
      });
    });
    return Object.values(table).sort((a, b) => b.pontos - a.pontos || b.titulos - a.titulos || b.vitorias - a.vitorias);
  }

  // Ficha do atleta somando todos os torneios em que aparece (pelo cadastro de atleta).
  function athleteProfile(tournaments, athleteId) {
    const bySport = {};
    tournaments.forEach((t) => {
      const sport = sportOf(t);
      const players = allPlayers(t).filter((p) => p.athleteId === athleteId);
      if (!players.length) return;
      const totals = playerTotals(t);
      const places = placements(t);
      players.forEach((p) => {
        const e = totals[p.id];
        const s = bySport[sport.id] || (bySport[sport.id] = { sport, jogos: 0, mvps: 0, stats: {}, timeline: [], torneios: [] });
        s.jogos += e.jogos;
        s.mvps += e.mvps;
        Object.keys(e.stats).forEach((k) => { s.stats[k] = (s.stats[k] || 0) + e.stats[k]; });
        e.timeline.forEach((x) => s.timeline.push(Object.assign({ tournamentName: t.name, date: t.startDate || '' }, x)));
        const pl = places.find((x) => x.teamId === p.teamId);
        s.torneios.push({ id: t.id, name: t.name, category: t.category, teamName: p.teamName, place: pl ? pl.place : null, jogos: e.jogos, mvps: e.mvps, index: e.index });
      });
    });
    return bySport;
  }

  // ---------------------------------------------------------------- data da última atualização da tabela

  /*
   * "Impressão digital" da tabela de jogos: grupos, confrontos, placares, situação, data, hora e quadra.
   * Muda só quando algo que aparece na tabela muda (fotos, atletas e textos não contam).
   */
  function tableSignature(t) {
    if (!(t.matches || []).length) return '';
    const data = JSON.stringify([
      (t.groups || []).map((g) => [g.id, g.name, g.teamIds]),
      (t.matches || []).map((m) => [m.id, m.round, m.home || '', m.away || '', m.byeWinner || '', m.status, m.score || null, !!m.wo, m.date || '', m.time || '', m.court || ''])
    ]);
    let h = 5381;
    for (let i = 0; i < data.length; i++) h = ((h << 5) + h + data.charCodeAt(i)) | 0;
    return (h >>> 0).toString(36) + '.' + data.length.toString(36);
  }

  // Quando a tabela mudou pela última vez (ISO). Eventos antigos, sem a marca, usam a última gravação.
  function tableUpdatedAt(t) {
    if (!(t.matches || []).length) return '';
    return t.tableUpdatedAt || t.updatedAt || t.drawnAt || '';
  }

  const api = {
    uid, shuffle, setRules, drawGroups, roundRobin, bracketOrder, buildKnockout, groupQualifiers, generate, teamsOutsideDraw, drawStarted, addTeamsToDraw, tableSignature, tableUpdatedAt,
    matchResult, validateSets, standings, groupStandings, leagueStandings, groupsComplete, resolve,
    finalMatch, isFinished, placements, publicSummary, refereeFee, REFEREE_FEE_PAYERS, EVENT_TYPES, eventType, eventPhrase, refereeChoice, startTime, dateRange, allPlayers, playerTotals, leaders, awards, teamHighlights,
    teamRanking, athleteProfile, placementPoints, performanceIndex, withDerived, customPoints, sportOf
  };
  root.TournamentEngine = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
