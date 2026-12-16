/*
 * Direitos: © Antero Consultoria e Registro de Marcas. Todos os direitos reservados.
 *
 * Marcação ao vivo de um jogo: placar ponto a ponto e estatísticas de cada atleta.
 *
 * Só regras, sem tela: cada toque vira um lance (ponto, estatística ou troca de set) que
 * muda m.score e m.stats na hora e fica num histórico curto, para o botão Desfazer.
 * O placar e as estatísticas ficam no mesmo formato do lançamento normal, então
 * encerrar o jogo é só confirmar o que já foi marcado.
 *
 * Enquanto o jogo está ao vivo (m.status = 'aovivo') ele não entra na tabela nem nos
 * destaques: isso só acontece quando o resultado é salvo como encerrado.
 */
(function (root) {
  'use strict';

  const E = root.TournamentEngine || (typeof require === 'function' ? require('./engine.js') : null);
  const LIVE = 'aovivo';
  const LOG_LIMIT = 80;   // lances guardados para desfazer (mantém o torneio leve no servidor)

  // ---------------------------------------------------------------- leitura

  const isLive = (m) => !!m && m.status === LIVE;
  const isSets = (t) => E.sportOf(t).scoring === 'sets';

  // Lado ('home' ou 'away') da equipe de um atleta neste jogo.
  function sideOf(t, m, playerId) {
    const has = (teamId) => ((t.teams || []).find((tm) => tm.id === teamId) || { players: [] }).players
      .some((p) => p.id === playerId);
    if (has(m.home)) return 'home';
    if (has(m.away)) return 'away';
    return null;
  }

  // Quanto uma estatística muda o placar: [pontos da própria equipe, pontos do adversário].
  function scoreEffect(stat) {
    const own = stat.livePoints != null ? Number(stat.livePoints) : stat.countsAsPoint ? Number(stat.pointValue || 1) : 0;
    return [own, Number(stat.liveOpponentPoints || 0)];
  }

  // Alvo de pontos do set atual (0 = sem alvo, como na carimba).
  function setTarget(t, index) {
    const r = E.setRules(t);
    const decisive = r.bestOf > 1 && index === r.bestOf - 1;
    if (decisive && r.superTieBreak) return 10;
    return decisive && r.tieBreakPoints ? r.tieBreakPoints : r.pointsPerSet;
  }

  // O set chegou ao fim pela regra do torneio?
  function setIsOver(t, index, points) {
    const r = E.setRules(t);
    const target = setTarget(t, index);
    if (!target) return false;
    const hi = Math.max(points[0], points[1]);
    const lo = Math.min(points[0], points[1]);
    const decisive = r.bestOf > 1 && index === r.bestOf - 1;
    if (r.unit === 'games' && !(decisive && r.superTieBreak)) {
      return (hi === target && lo <= target - 2) || hi === target + 1;
    }
    return hi >= target && hi - lo >= Math.max(r.minLead, decisive && r.superTieBreak ? 2 : 1);
  }

  /*
   * Fotografia do placar para a tela: pontos/gols atuais, sets vencidos,
   * sets já fechados e se o set ou o jogo já podem ser encerrados.
   */
  function state(t, m) {
    const sc = m.score || {};
    if (!isSets(t)) {
      const home = Number(sc.home) || 0;
      const away = Number(sc.away) || 0;
      return { sets: false, points: [home, away], won: [0, 0], closed: [], index: 0, setOver: false, decided: false };
    }
    const r = E.setRules(t);
    const sets = (sc.sets || []).map((s) => [Number(s[0]) || 0, Number(s[1]) || 0]);
    const index = Math.max(0, Math.min(m.live ? m.live.set : sets.length - 1, sets.length - 1));
    const points = sets[index] || [0, 0];
    const closed = sets.slice(0, index);
    const won = [0, 0];
    closed.forEach((s) => { if (s[0] > s[1]) won[0]++; else if (s[1] > s[0]) won[1]++; });
    const setOver = setIsOver(t, index, points);
    const toWin = Math.floor(r.bestOf / 2) + 1;
    const after = won.slice();
    if (setOver) after[points[0] > points[1] ? 0 : 1]++;
    return {
      sets: true, points, won, closed, index, setOver, bestOf: r.bestOf, target: setTarget(t, index),
      decided: after[0] >= toWin || after[1] >= toWin, wonAfter: after, lastSet: index >= r.bestOf - 1
    };
  }

  // Texto curto do placar ao vivo, para os cards de jogo e a página pública.
  function summary(t, m) {
    const s = state(t, m);
    if (!s.sets) return { main: s.points[0] + ' x ' + s.points[1], detail: 'Ao vivo' };
    const done = s.closed.map((x) => x[0] + '-' + x[1]).join('  ');
    return {
      main: s.won[0] + ' x ' + s.won[1],
      detail: (done ? done + '  ' : '') + 'Set ' + (s.index + 1) + ': ' + s.points[0] + '-' + s.points[1]
    };
  }

  // ---------------------------------------------------------------- lances

  function addTo(t, m, side, n) {
    if (!n) return 0;
    const i = side === 'home' ? 0 : 1;
    if (isSets(t)) {
      const set = m.score.sets[m.live.set];
      const before = set[i];
      set[i] = Math.max(0, (Number(set[i]) || 0) + n);
      return set[i] - before;
    }
    const before = Number(m.score[side]) || 0;
    m.score[side] = Math.max(0, before + n);
    return m.score[side] - before;
  }

  function remember(m, entry) {
    m.live.log.push(Object.assign({ at: new Date().toISOString() }, entry));
    if (m.live.log.length > LOG_LIMIT) m.live.log.splice(0, m.live.log.length - LOG_LIMIT);
    m.live.updatedAt = new Date().toISOString();
  }

  /*
   * Começa (ou retoma) a marcação ao vivo. Quem está nas equipes entra como "jogou";
   * na hora de encerrar, o organizador desmarca quem não entrou em quadra.
   */
  function start(t, m) {
    if (m.status === 'encerrado' || m.status === 'bye' || !m.home || !m.away) return false;
    if (!isLive(m)) {
      const sets = isSets(t);
      const has = m.score && (sets ? (m.score.sets || []).length : m.score.home !== '' && m.score.home != null);
      if (!has) m.score = sets ? { sets: [[0, 0]] } : { home: 0, away: 0 };
      if (sets) m.score.sets = m.score.sets.map((s) => [Number(s[0]) || 0, Number(s[1]) || 0]);
      m.stats = m.stats || {};
      [m.home, m.away].forEach((teamId) => {
        const team = (t.teams || []).find((tm) => tm.id === teamId);
        (team ? team.players || [] : []).forEach((p) => { if (!m.stats[p.id]) m.stats[p.id] = { jogou: true }; });
      });
      m.status = LIVE;
      m.wo = null;
      m.live = { set: sets ? m.score.sets.length - 1 : 0, startedAt: new Date().toISOString(), log: [] };
    }
    m.live = m.live || { set: 0, log: [] };
    m.live.log = m.live.log || [];
    return true;
  }

  // Ponto (ou gol) direto para uma equipe. n negativo corrige um ponto a mais.
  function point(t, m, side, n) {
    if (!isLive(m) || (side !== 'home' && side !== 'away')) return null;
    const done = addTo(t, m, side, Number(n) || 1);
    if (!done) return null;
    const entry = { k: 'pt', s: side, n: done };
    remember(m, entry);
    return entry;
  }

  // Estatística de um atleta; quando a estatística vale ponto, o placar anda junto.
  function stat(t, m, playerId, key) {
    if (!isLive(m)) return null;
    const def = E.sportOf(t).playerStats.find((s) => s.key === key);
    const side = sideOf(t, m, playerId);
    if (!def || !side) return null;
    const [own, opp] = scoreEffect(def);
    const entry = m.stats[playerId] = m.stats[playerId] || { jogou: true };
    entry.jogou = true;
    entry[key] = (Number(entry[key]) || 0) + 1;
    const other = side === 'home' ? 'away' : 'home';
    const log = { k: 'st', p: playerId, key, s: side, own: addTo(t, m, side, own), opp: addTo(t, m, other, opp) };
    remember(m, log);
    return log;
  }

  // Fecha o set atual e começa o próximo (só nos esportes de sets).
  function nextSet(t, m) {
    if (!isLive(m) || !isSets(t)) return false;
    if (m.live.set >= E.setRules(t).bestOf - 1) return false;
    m.score.sets.splice(m.live.set + 1);
    m.score.sets.push([0, 0]);
    m.live.set = m.score.sets.length - 1;
    remember(m, { k: 'set', n: m.live.set + 1 });
    return true;
  }

  // Desfaz o último lance. Devolve o lance desfeito, ou null se não houver.
  function undo(t, m) {
    if (!isLive(m) || !m.live.log.length) return null;
    const last = m.live.log.pop();
    const other = (side) => (side === 'home' ? 'away' : 'home');
    if (last.k === 'pt') addTo(t, m, last.s, -last.n);
    else if (last.k === 'st') {
      const entry = m.stats[last.p] || {};
      entry[last.key] = Math.max(0, (Number(entry[last.key]) || 0) - 1);
      if (!entry[last.key]) delete entry[last.key];
      addTo(t, m, last.s, -last.own);
      addTo(t, m, other(last.s), -last.opp);
    } else if (last.k === 'set' && isSets(t) && m.live.set > 0) {
      m.score.sets.splice(m.live.set, 1);
      m.live.set -= 1;
    }
    m.live.updatedAt = new Date().toISOString();
    return last;
  }

  // Placar pronto para a confirmação final: tira o set que nem começou (0 x 0).
  function prepareFinish(t, m) {
    if (!isLive(m) || !isSets(t)) return;
    const sets = m.score.sets;
    while (sets.length > 1 && !sets[sets.length - 1][0] && !sets[sets.length - 1][1]) sets.pop();
    m.live.set = sets.length - 1;
  }

  // Quando o resultado é salvo, o histórico de lances deixa de ser necessário.
  function clear(m) {
    delete m.live;
  }

  const api = { LIVE, LOG_LIMIT, isLive, sideOf, scoreEffect, setTarget, setIsOver, state, summary, start, point, stat, nextSet, undo, prepareFinish, clear };
  root.LiveScore = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
