/*
 * Direitos: © Antero Consultoria e Registro de Marcas. Todos os direitos reservados.
 *
 * Tela de marcação ao vivo (#/aovivo/<torneio>/<jogo>), feita para o celular na beira da quadra:
 * placar grande com botões de um toque, atletas com as estatísticas em um toque,
 * Desfazer sempre à mão e salvamento automático a cada lance.
 * As regras do placar ficam em js/live.js; aqui é só a tela.
 */
const LiveViews = (() => {
  'use strict';

  const { esc } = UI;
  const L = LiveScore;
  const E = TournamentEngine;

  let ctx = null;        // { tid, mid }
  let wakeLock = null;

  // ---------------------------------------------------------------- dados

  function current() {
    if (!ctx) return {};
    const t = Store.get(ctx.tid);
    const m = t && (t.matches || []).find((x) => x.id === ctx.mid);
    return { t, m };
  }

  const otherSide = (side) => (side === 'home' ? 'away' : 'home');
  const teamName = (t, m, side) => (UI.teamOf(t, m[side]) || {}).name || (side === 'home' ? 'Mandante' : 'Visitante');

  // Palavra do placar: ponto, gol ou game.
  function unitWord(t, n) {
    const s = UI.sportOf(t);
    const unit = s.scoring === 'goals' ? (s.scoreUnit === 'gols' ? 'gol' : 'ponto') : (E.setRules(t).unit === 'games' ? 'game' : 'ponto');
    return Math.abs(n) === 1 ? unit : unit + 's';
  }

  function effectText(t, stat) {
    const [own, opp] = L.scoreEffect(stat);
    if (own) return '+' + own + ' ' + unitWord(t, own) + ' no placar';
    if (opp) return '+' + opp + ' ' + unitWord(t, opp) + ' para o adversário';
    return 'só estatística';
  }

  function playerOf(t, pid) {
    for (const tm of t.teams || []) {
      const p = (tm.players || []).find((x) => x.id === pid);
      if (p) return { p, tm };
    }
    return { p: { name: 'Atleta' }, tm: {} };
  }

  // Frase de um lance (texto simples), para "Último lance", o histórico e os avisos.
  function describe(t, m, entry) {
    if (!entry) return '';
    if (entry.k === 'set') return 'Começou o set ' + (entry.n || '');
    if (entry.k === 'pt') return (entry.n > 0 ? '+' : '') + entry.n + ' ' + unitWord(t, entry.n) + ' · ' + teamName(t, m, entry.s);
    const { p } = playerOf(t, entry.p);
    const def = UI.sportOf(t).playerStats.find((s) => s.key === entry.key) || { label: entry.key };
    const score = entry.own ? ` (+${entry.own} ${teamName(t, m, entry.s)})` : entry.opp ? ` (+${entry.opp} ${teamName(t, m, otherSide(entry.s))})` : '';
    return `${def.label} · ${p.name}${score}`;
  }

  // ---------------------------------------------------------------- tela

  function show(view, tid, mid) {
    if (!Store.isLogged()) { location.hash = '#/entrar'; return; }
    ctx = { tid, mid };
    const { t, m } = current();
    if (!t || !m) {
      view.innerHTML = SiteViews.page('Ao vivo', '', UI.empty('Jogo não encontrado', 'Ele pode ter sido apagado ou o sorteio foi refeito.'));
      return;
    }
    keepScreenOn();
    render();
  }

  function render() {
    const view = document.getElementById('view');
    const { t, m } = current();
    if (!view || !t || !m) return;
    const back = `#/t/${esc(t.id)}/jogos`;
    const title = 'Jogo ' + UI.matchNumber(t, m) + (m.roundName ? ' · ' + m.roundName : '');
    if (m.status === 'encerrado') {
      view.innerHTML = SiteViews.page(title, '', `<div class="card p-6 text-center max-w-xl mx-auto">
        <p class="font-display text-xl font-bold text-navy-800">Este jogo já foi encerrado.</p>
        <p class="mt-2 text-ink-600 text-center">Para corrigir o placar ou as estatísticas, abra o jogo na aba Jogos.</p>
        <a href="${back}" class="btn-primary mt-5">Ir para os jogos</a></div>`);
      return;
    }
    view.innerHTML = `
      <section class="bg-navy-950 text-white">
        <div class="max-w-4xl mx-auto px-3 sm:px-6 pt-4 pb-6">
          <div class="flex items-center justify-between gap-3 text-sm">
            <a href="${back}" class="text-white/70 hover:text-white font-semibold">← Jogos</a>
            <span class="truncate text-white/80 font-semibold">${esc(title)}</span>
            ${L.isLive(m) ? '<span class="live-badge">Ao vivo</span>' : '<span class="text-white/50 text-xs font-bold uppercase">Não começou</span>'}
          </div>
          ${L.isLive(m) ? scoreboard(t, m) : startPanel(t, m)}
        </div>
      </section>
      ${L.isLive(m) ? `<section class="max-w-4xl mx-auto px-3 sm:px-6 py-5 space-y-4">${playersPanel(t, m)}${logPanel(t, m)}</section>` : ''}`;
  }

  function startPanel(t, m) {
    return `
      <div class="mt-6 grid grid-cols-[1fr_auto_1fr] items-center gap-3 text-center">
        ${teamHead(t, m, 'home')}<span class="text-white/40 font-bold">x</span>${teamHead(t, m, 'away')}
      </div>
      <div class="mt-8 text-center">
        <button class="live-start" data-action="liveStart">▶ Começar a marcar</button>
        <p class="mt-4 text-sm text-white/70 text-center max-w-md mx-auto">Placar e estatísticas são salvos a cada toque e aparecem ao vivo na página pública do torneio. O jogo só entra na tabela quando você encerrar.</p>
      </div>`;
  }

  function teamHead(t, m, side) {
    const tm = UI.teamOf(t, m[side]);
    const logo = tm && tm.logo && tm.logo.url ? Media.img(tm.logo.url, '', 'w-full h-full object-cover', 128) : esc(((tm && (tm.shortName || tm.name)) || '?').slice(0, 3).toUpperCase());
    return `<div class="min-w-0 flex flex-col items-center gap-2">
      <span class="live-logo" style="${tm && tm.logo && tm.logo.url ? '' : 'background:' + esc((tm && tm.color) || '#0a4d94')}">${logo}</span>
      <span class="font-display font-bold text-base sm:text-lg leading-tight line-clamp-2">${esc(teamName(t, m, side))}</span></div>`;
  }

  function scoreboard(t, m) {
    const st = L.state(t, m);
    const s = UI.sportOf(t);
    const side = (key, i) => {
      const quick = s.id === 'basquete'
        ? `<div class="grid grid-cols-3 gap-2">${[1, 2, 3].map((n) => `<button class="live-plus text-xl" data-action="livePoint" data-arg="${key}|${n}" aria-label="Mais ${n} para ${esc(teamName(t, m, key))}">+${n}</button>`).join('')}</div>`
        : `<button class="live-plus" data-action="livePoint" data-arg="${key}|1" aria-label="Mais 1 ${unitWord(t, 1)} para ${esc(teamName(t, m, key))}">+1 <span class="text-base font-bold opacity-80">${unitWord(t, 1)}</span></button>`;
      return `<div class="live-side">
        ${teamHead(t, m, key)}
        ${st.sets ? `<span class="mt-2 inline-block rounded-full bg-white/10 px-3 py-0.5 text-xs font-bold">Sets: ${st.won[i]}</span>` : ''}
        <div class="live-score" aria-live="polite">${st.points[i]}</div>
        ${quick}
        <button class="mt-2 text-sm font-semibold text-white/60 hover:text-white" data-action="livePoint" data-arg="${key}|-1">−1 corrigir</button>
      </div>`;
    };
    const last = m.live.log[m.live.log.length - 1];
    return `
      <div class="mt-4 grid grid-cols-2 gap-3">${side('home', 0)}${side('away', 1)}</div>
      ${st.sets ? setStrip(t, m, st) : ''}
      ${banner(t, m, st)}
      <div class="mt-4 grid grid-cols-2 sm:grid-cols-3 gap-2">
        <button class="live-tool" data-action="liveUndo" ${last ? '' : 'disabled'}>↶ Desfazer</button>
        ${st.sets && !st.lastSet && !st.setOver ? '<button class="live-tool" data-action="liveNextSet">Fechar set</button>' : ''}
        <button class="live-tool live-tool-finish ${st.sets && !st.lastSet && !st.setOver ? 'col-span-2 sm:col-span-1' : ''}" data-action="liveFinish">Encerrar jogo</button>
      </div>
      <p class="mt-3 text-sm text-white/70 min-h-[1.25rem]">${last ? 'Último lance: ' + esc(describe(t, m, last)) : 'Toque em +1 ou no atleta para marcar.'}</p>
      <p class="text-xs text-white/50" id="live-sync">${syncText(Store.syncStatus())}</p>`;
  }

  function setStrip(t, m, st) {
    const chips = st.closed.map((x, i) => `<span class="live-chip">Set ${i + 1}: ${x[0]}-${x[1]}</span>`);
    chips.push(`<span class="live-chip live-chip-now">Set ${st.index + 1}${st.target ? ' · até ' + st.target : ''}</span>`);
    return `<div class="mt-3 flex flex-wrap justify-center gap-2">${chips.join('')}</div>`;
  }

  // Aviso quando o set ou o jogo chegou ao fim pela regra: um toque continua.
  function banner(t, m, st) {
    if (!st.sets || !st.setOver) return '';
    const winner = teamName(t, m, st.points[0] > st.points[1] ? 'home' : 'away');
    const score = st.points[0] + ' x ' + st.points[1];
    if (st.decided) {
      return `<div class="live-banner"><p><b>Jogo decidido:</b> ${st.wonAfter[0]} x ${st.wonAfter[1]} em sets para ${esc(winner)}.</p>
        <button class="live-banner-go live-banner-finish" data-action="liveFinish">Encerrar e salvar</button></div>`;
    }
    return `<div class="live-banner"><p><b>Fim do set ${st.index + 1}:</b> ${score} para ${esc(winner)}.</p>
      <button class="live-banner-go" data-action="liveNextSet">Começar o set ${st.index + 2}</button></div>`;
  }

  function playersPanel(t, m) {
    const s = UI.sportOf(t);
    const scoring = s.playerStats.filter((st) => L.scoreEffect(st)[0]).map((st) => st.label.toLowerCase());
    const col = (side) => {
      const team = UI.teamOf(t, m[side]);
      const players = (team && team.players) || [];
      return `<div><p class="text-sm font-bold text-navy-800 mb-2">${esc(teamName(t, m, side))}</p>
        ${players.length ? `<div class="space-y-1.5">${players.map((p) => playerButton(t, m, p)).join('')}</div>`
          : '<p class="text-sm text-ink-500">Sem atletas cadastrados. Use os botões +1 do placar.</p>'}</div>`;
    };
    return `<div class="card p-4 sm:p-5">
      <h2 class="font-display text-lg font-bold text-navy-800">Toque no atleta para marcar</h2>
      <p class="mt-1 text-sm text-ink-500">${scoring.length ? 'Ao marcar ' + esc(joinWords(scoring)) + ', o ponto já entra no placar. Não precisa tocar no +1.' : 'Escolha o atleta e a estatística. O placar segue pelos botões +1.'}</p>
      <div class="mt-4 grid sm:grid-cols-2 gap-5">${col('home')}${col('away')}</div>
    </div>`;
  }

  function joinWords(list) {
    return list.length > 1 ? list.slice(0, -1).join(', ') + ' ou ' + list[list.length - 1] : list[0];
  }

  function playerButton(t, m, p) {
    const s = UI.sportOf(t);
    const st = (m.stats || {})[p.id] || {};
    const counts = s.playerStats.filter((k) => st[k.key]).map((k) => `<span class="live-count">${esc(k.short)} ${st[k.key]}</span>`).join('');
    return `<button class="live-player" data-action="livePlayer" data-arg="${esc(p.id)}">
      <span class="live-number">${esc(p.number || '·')}</span>
      <span class="min-w-0 flex-1 text-left"><span class="block font-semibold text-ink-900 truncate">${esc(p.name)}</span>
        ${counts ? `<span class="flex flex-wrap gap-1 mt-0.5">${counts}</span>` : ''}</span>
      <span class="text-ink-400 text-lg" aria-hidden="true">›</span></button>`;
  }

  function logPanel(t, m) {
    const log = m.live.log.slice(-15).reverse();
    if (!log.length) return '';
    return `<details class="card p-4 sm:p-5">
      <summary class="cursor-pointer font-display text-base font-bold text-navy-800">Lances do jogo (${m.live.log.length})</summary>
      <ol class="mt-3 space-y-1.5 text-sm text-ink-600">${log.map((e) => `<li class="flex justify-between gap-3"><span>${esc(describe(t, m, e))}</span><span class="text-ink-400 whitespace-nowrap">${esc(clock(e.at))}</span></li>`).join('')}</ol>
      <p class="mt-2 text-xs text-ink-400">O Desfazer volta um lance de cada vez, do mais novo para o mais antigo.</p>
    </details>`;
  }

  function clock(iso) {
    const d = new Date(iso);
    return isNaN(d) ? '' : d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  }

  function syncText(status) {
    if (!Store.isRemote()) return 'Salvo neste aparelho.';
    return status === 'saving' ? 'Salvando...' : status === 'error' ? 'Sem conexão: está salvo neste aparelho e vai para o servidor no próximo toque.' : 'Salvo. A página pública mostra o placar ao vivo.';
  }

  // ---------------------------------------------------------------- toques

  function save(t) {
    TournamentViews.commit(t);
    render();
  }

  function start() {
    const { t, m } = current();
    if (!t || !m) return;
    if (!L.start(t, m)) { UI.toast('Este jogo ainda não tem as duas equipes definidas.', 'error'); return; }
    save(t);
    UI.toast('Jogo ao vivo. Bom jogo!', 'ok');
  }

  function point(arg) {
    const { t, m } = current();
    const [side, n] = String(arg).split('|');
    if (!t || !L.point(t, m, side, Number(n))) return;
    vibrate();
    save(t);
  }

  // Folha com as estatísticas do atleta, em botões grandes.
  function playerSheet(pid) {
    const { t, m } = current();
    if (!t) return;
    const { p, tm } = playerOf(t, pid);
    const st = (m.stats || {})[pid] || {};
    const s = UI.sportOf(t);
    UI.modal((p.number ? p.number + ' · ' : '') + p.name, `
      <p class="text-sm text-ink-500 -mt-1 mb-4">${esc(tm.name || '')}: toque no que aconteceu.</p>
      <div class="grid grid-cols-2 gap-2">${s.playerStats.map((k) => {
        const [own, opp] = L.scoreEffect(k);
        const tone = own ? 'live-stat-good' : opp || (k.weight || 0) < 0 ? 'live-stat-bad' : '';
        return `<button class="live-stat ${tone}" data-action="liveStat" data-arg="${esc(pid)}|${esc(k.key)}">
          <span class="font-bold">${esc(k.label)}</span>
          <span class="text-xs opacity-80">${esc(effectText(t, k))}</span>
          ${st[k.key] ? `<span class="live-stat-count">${st[k.key]}</span>` : ''}</button>`;
      }).join('')}</div>
      <button class="btn-ghost w-full mt-4" data-action="closeModal">Voltar ao placar</button>`, { noFocus: true });
  }

  function stat(arg) {
    const { t, m } = current();
    const [pid, key] = String(arg).split('|');
    const entry = t && L.stat(t, m, pid, key);
    UI.closeModal();
    if (!entry) return;
    vibrate();
    save(t);
    UI.toast(describe(t, m, entry), 'ok');
  }

  function undo() {
    const { t, m } = current();
    const entry = t && L.undo(t, m);
    if (!entry) return;
    save(t);
    UI.toast('Desfeito: ' + describe(t, m, entry));
  }

  function nextSet() {
    const { t, m } = current();
    if (!t) return;
    const st = L.state(t, m);
    const go = () => { if (L.nextSet(t, m)) { save(t); UI.toast('Set ' + (m.live.set + 1) + ' começou.', 'ok'); } };
    if (st.setOver) go();
    else UI.confirmBox(`Fechar o set ${st.index + 1} com ${st.points[0]} x ${st.points[1]}? O placar ainda não chegou ao fim pela regra do torneio.`, go, 'Fechar set');
  }

  // Encerrar: abre a confirmação do jogo (placar, W.O., destaque e quem jogou) já preenchida.
  function finish() {
    const { t, m } = current();
    if (!t) return;
    L.prepareFinish(t, m);
    Store.save(t);
    window.addEventListener('hashchange', () => setTimeout(() => TournamentViews.openMatch(m.id, { finishing: true }), 0), { once: true });
    location.hash = `#/t/${t.id}/jogos`;
  }

  // ---------------------------------------------------------------- celular

  function vibrate() {
    try { if (navigator.vibrate) navigator.vibrate(15); } catch (e) { /* sem vibração */ }
  }

  // Mantém a tela acesa enquanto a marcação estiver aberta (quando o aparelho permite).
  async function keepScreenOn() {
    try {
      if (navigator.wakeLock && !wakeLock) {
        wakeLock = await navigator.wakeLock.request('screen');
        wakeLock.addEventListener('release', () => { wakeLock = null; });
      }
    } catch (e) { wakeLock = null; }
  }

  function onLiveRoute() {
    return /^#\/aovivo\//.test(location.hash || '');
  }

  window.addEventListener('hashchange', () => {
    if (!onLiveRoute() && wakeLock) { wakeLock.release().catch(() => {}); wakeLock = null; }
  });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && onLiveRoute()) keepScreenOn(); });
  // Voltou a internet: manda o placar guardado no aparelho.
  window.addEventListener('online', () => { const { t } = current(); if (t && onLiveRoute()) Store.save(t); });
  Store.onSync((status) => { const el = document.getElementById('live-sync'); if (el) el.textContent = syncText(status); });

  return { show, render, start, point, playerSheet, stat, undo, nextSet, finish, describe };
})();
