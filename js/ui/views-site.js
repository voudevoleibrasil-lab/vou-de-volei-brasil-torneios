/*
 * Direitos: © Antero Consultoria e Registro de Marcas. Todos os direitos reservados.
 *
 * Telas gerais: início, preços, entrar, painel do organizador, ranking, ficha do atleta e administração.
 */
const SiteViews = (() => {
  'use strict';

  const { esc, money, num } = UI;

  // ------------------------------------------------------------------ início

  async function home(view) {
    const sports = Object.values(SportsRules.SPORTS);
    view.innerHTML = `
      <section class="hero-bg">
        <div class="max-w-6xl mx-auto px-4 sm:px-6 pt-10 sm:pt-16 pb-14 grid lg:grid-cols-2 gap-10 lg:gap-14 items-center">
          <div>
            <span class="eyebrow-pill">🏆 Seu evento, bem organizado</span>
            <h1 class="mt-6 font-display font-extrabold text-[2.6rem] leading-[1.02] sm:text-6xl text-navy-800 tracking-tight">
              Esporte é festa.<br><span class="text-brand-600">Organizar</span> é jogar mais.
            </h1>
            <p class="mt-6 text-lg text-ink-600 leading-relaxed max-w-xl">Cadastre seu campeonato de futebol, futsal, vôlei de quadra, vôlei de areia, futevôlei, beach tennis, tênis, basquete ou carimba. O sorteio dos grupos e das chaves sai na hora, e a tabela, os artilheiros e os destaques se atualizam a cada resultado.</p>
            <p class="mt-3 text-sm text-ink-500 max-w-xl">Feito para quem organiza e para quem joga: cada atleta acompanha a própria evolução, e cada equipe sobe no ranking a cada campanha.</p>
            <div class="mt-8 grid grid-cols-1 sm:grid-cols-3 gap-3 max-w-2xl">
              <a href="#/novo" class="btn-primary btn-lg justify-between">Criar evento <span aria-hidden="true">→</span></a>
              <a href="#/torneios" class="btn-outline btn-lg">Ver eventos</a>
              <a href="#/precos" class="btn-outline btn-lg">Planos e preços</a>
            </div>
            <ul class="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-sm text-ink-500">
              <li class="check">Sorteio automático</li><li class="check">Link público</li><li class="check">Feito para celular</li>
            </ul>
          </div>
          <div class="relative">
            <div class="hero-frame">
              <img src="assets/img/logo.jpg" alt="${esc(APP_CONFIG.appName)}" class="w-full h-full object-cover rounded-[1.6rem]" />
              <div class="absolute left-5 right-5 bottom-5 bg-white/95 backdrop-blur rounded-2xl px-5 py-4 flex items-center justify-between gap-3 shadow-card">
                <div>
                  <p class="text-[11px] font-bold tracking-[0.18em] uppercase text-brand-600">O próximo campeão começa aqui</p>
                  <p class="font-display font-bold text-navy-800 text-lg leading-tight">Sorteio, tabela e pódio.</p>
                </div>
                <span class="w-11 h-11 rounded-xl bg-sun-400 flex items-center justify-center text-xl">🏆</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <div id="home-events">${homeEventsLoading()}</div>

      <section class="max-w-6xl mx-auto px-4 sm:px-6 -mt-2">
        <div class="card p-6 sm:p-8">
          <p class="eyebrow">Esportes</p>
          <h2 class="section-title">Um lugar para cada modalidade.</h2>
          <p class="mt-2 text-sm text-ink-500 max-w-2xl">Cada esporte tem a própria contagem de pontos, critérios de desempate e destaques.</p>
          <div class="mt-6 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
            ${sports.map((s) => `
              <a href="#/novo?esporte=${s.id}" class="sport-card">
                <span class="text-3xl">${s.emoji}</span>
                <span class="font-display font-bold text-navy-800 leading-tight">${esc(s.name)}</span>
                <span class="text-xs text-ink-500">${s.kind === 'dupla' ? 'Duplas' : 'Equipes'} · ${s.awards.length + 2} destaques</span>
              </a>`).join('')}
          </div>
        </div>
      </section>

      <section class="max-w-6xl mx-auto px-4 sm:px-6 py-16">
        <p class="eyebrow">Do cadastro ao pódio</p>
        <h2 class="section-title">Uma rotina simples para o seu campeonato.</h2>
        <div class="mt-8 grid md:grid-cols-3 gap-4">
          ${[
            ['01', '📝', 'Crie o evento', 'Escolha o esporte, a categoria e o formato: pontos corridos, grupos com mata-mata ou mata-mata direto.'],
            ['02', '🎲', 'Sorteie e monte a tabela', 'Cadastre as equipes, marque os cabeças de chave e gere grupos, rodadas e chaves com um toque.'],
            ['03', '🏅', 'Lance os resultados', 'Classificação, chaveamento, artilharia, MVP da partida e ranking se atualizam sozinhos.']
          ].map(([n, ic, title, text]) => `
            <div class="card p-6">
              <div class="flex items-start justify-between"><span class="font-display text-3xl font-bold text-brand-200">${n}</span><span class="w-10 h-10 rounded-xl bg-brand-50 flex items-center justify-center">${ic}</span></div>
              <h3 class="mt-5 font-display text-lg font-bold text-navy-800">${title}</h3>
              <p class="mt-2 text-sm text-ink-500 leading-relaxed">${text}</p>
            </div>`).join('')}
        </div>
      </section>

      <div id="home-mural"></div>

      <section class="bg-navy-800 text-white">
        <div class="max-w-6xl mx-auto px-4 sm:px-6 py-16 grid lg:grid-cols-3 gap-10">
          <div>
            <p class="text-[11px] font-bold tracking-[0.2em] uppercase text-brand-200">Tudo no mesmo lugar</p>
            <h2 class="mt-3 font-display text-3xl font-bold leading-tight">Menos planilha.<br>Mais jogo.</h2>
            <p class="mt-4 text-navy-100 text-sm leading-relaxed">Uma visão clara do que importa para quem organiza e para quem joga.</p>
          </div>
          <div class="lg:col-span-2 grid sm:grid-cols-2 gap-4">
            ${[
              ['🎲', 'Sorteio inteligente', 'Cabeças de chave separados, grupos equilibrados e chaves com folga automática.'],
              ['⭐', 'Destaques por esporte', 'Artilheiro, cestinha, melhor sacador, maior queimador e o craque ou MVP de cada partida.'],
              ['📊', 'Ranking das equipes', 'Pontos por colocação e por vitória, somando todos os eventos da categoria.'],
              ['📈', 'Evolução do atleta', 'Ficha individual com estatísticas e o desempenho jogo a jogo.']
            ].map(([ic, title, text]) => `
              <div class="rounded-2xl bg-white/5 border border-white/10 p-5">
                <span class="text-xl">${ic}</span>
                <h3 class="mt-3 font-bold">${title}</h3>
                <p class="mt-1 text-sm text-navy-100">${text}</p>
              </div>`).join('')}
          </div>
        </div>
      </section>`;
    homeEvents(document.getElementById('home-events'));
    MediaViews.homeMural(document.getElementById('home-mural'));
  }

  // ------------------------------------------------------------------ eventos na página inicial (carrossel)

  /*
   * Logo abaixo do topo da página inicial: dois carrosséis que passam sozinhos a cada 3 segundos
   * (js/carousel.js, o mesmo padrão do site do escritório).
   *   Próximos eventos   do mais perto para o mais longe, com o botão de inscrição quando as inscrições
   *                      pelo app estão abertas, ou o contato do responsável (se ele deixou público).
   *   Eventos realizados do mais recente para o mais antigo, com campeão e vice.
   * Só entram os eventos públicos e liberados: a mesma lista de "Eventos esportivos".
   */
  const HOME_EVENTS_MAX = 12;

  function homeEventsLoading() {
    return `<section class="max-w-6xl mx-auto px-4 sm:px-6 pt-10" aria-busy="true"><p class="text-sm text-ink-500">Carregando os eventos...</p></section>`;
  }

  async function homeEvents(el) {
    if (!el) return;
    let list = [];
    try { list = await Store.publicList(); } catch (e) { el.innerHTML = ''; return; }
    if (!el.isConnected) return;
    const upcoming = list.filter((t) => !isDone(t)).sort(byStart).slice(0, HOME_EVENTS_MAX);
    const past = list.filter(isDone).sort((a, b) => String(finishedOn(b)).localeCompare(String(finishedOn(a)))).slice(0, HOME_EVENTS_MAX);
    el.innerHTML = `<section class="max-w-6xl mx-auto px-4 sm:px-6 pt-10 pb-12" id="home-events-section">
      <p class="eyebrow">Eventos esportivos</p>
      <h2 class="section-title">Quem vai jogar e quem já jogou.</h2>
      <p class="mt-2 text-sm text-ink-500 max-w-2xl">Os eventos passam sozinhos. Arraste para o lado para ver mais, ou toque em um evento para abrir.</p>
      ${eventsCarousel('proximos', 'Próximos eventos', upcoming, upcomingSlide,
        'Nenhum evento marcado agora. Quando um organizador publicar um evento, ele aparece aqui.')}
      ${eventsCarousel('passados', 'Eventos realizados', past, pastSlide,
        'Nenhum evento terminou ainda. Os resultados aparecem aqui assim que o último jogo terminar.')}
    </section>`;
    Carousel.mountAll(el);
  }

  function eventsCarousel(id, title, list, slide, emptyText) {
    const head = `<div class="mt-8 mb-3 flex flex-wrap items-end justify-between gap-3">
        <h3 class="font-display text-xl sm:text-2xl font-extrabold text-navy-800">${esc(title)} <span class="text-base font-semibold text-ink-400">(${list.length})</span></h3>
        ${list.length ? `<a href="#/torneios?ver=${id}" class="text-sm font-bold text-brand-600">Ver todos →</a>` : ''}
      </div>`;
    if (!list.length) return head + `<p class="card p-5 text-sm text-ink-500" data-home-empty="${id}">${esc(emptyText)}</p>`;
    const arrows = list.length > 1;
    return head + `<div class="evc${arrows ? '' : ' evc-cabe'}" data-evc data-evc-total="${list.length}" data-home-carousel="${id}" role="region" aria-roledescription="carrossel" aria-label="${esc(title)}">
        ${arrows ? '<button type="button" class="evc-seta" data-evc-prev aria-label="Evento anterior">‹</button>' : ''}
        <div class="evc-trilho" data-evc-track tabindex="0">${list.map(slide).join('')}</div>
        ${arrows ? '<button type="button" class="evc-seta" data-evc-next aria-label="Próximo evento">›</button>' : ''}
      </div>`;
  }

  // Faixa de cima do cartão: o banner do evento, ou o emoji do esporte num fundo da marca.
  function slideCover(t) {
    const s = UI.sportOf(t);
    const cover = (t.banner && t.banner.url) || '';
    const logo = (t.logo && t.logo.url) || '';
    return `<div class="relative aspect-[16/9] shrink-0 bg-gradient-to-br from-navy-800 to-brand-600 flex items-center justify-center text-5xl">
        ${cover ? Media.img(cover, '', 'absolute inset-0 w-full h-full object-cover object-top', 900) : `<span aria-hidden="true">${s.emoji}</span>`}
        ${logo ? `<span class="absolute left-4 -bottom-6 w-14 h-14 rounded-2xl bg-white shadow-card overflow-hidden">${Media.img(logo, '', 'w-full h-full object-cover', 160)}</span>` : ''}
      </div>`;
  }

  function slideDates(t) {
    return TournamentEngine.dateRange(t, UI.date) || 'Data a definir';
  }

  // Contato público do responsável (só quando ele deixou os contatos visíveis).
  function publicWhatsapp(t) {
    const r = t.responsible || {};
    if (r.showPublic === false) return '';
    const wa = String(r.whatsapp || r.phone || '').replace(/\D/g, '');
    if (wa.length < 10) return '';
    const text = 'Olá! Vi no ' + APP_CONFIG.appName + ' e quero inscrever minha equipe no evento "' + (t.name || '') + '".';
    return 'https://wa.me/' + (wa.length <= 11 ? '55' + wa : wa) + '?text=' + encodeURIComponent(text);
  }

  function upcomingSlide(t) {
    const s = UI.sportOf(t);
    const word = s.teamLabel.toLowerCase();
    const st = RegViews.status(t);
    const reg = t.registration || {};
    const fee = Number(reg.fee || t.entryFee) || 0;
    const wa = st.open ? '' : publicWhatsapp(t);
    let regLine = '';
    if (st.open) regLine = `<p class="text-xs font-bold text-emerald-700">✅ Inscrições abertas${st.left !== null && st.left !== undefined ? ` · ${st.left} vaga(s)` : ''}${reg.deadline ? ' · até ' + UI.date(reg.deadline) : ''}</p>`;
    else if (wa) regLine = '<p class="text-xs font-semibold text-ink-500">Inscrições com o responsável pelo evento.</p>';
    const main = st.open
      ? `<a href="#/p/${esc(t.id)}/inscricao" class="btn-primary w-full justify-center" data-home-inscricao>Fazer inscrição</a>`
      : wa ? `<a href="${esc(wa)}" target="_blank" rel="noopener" class="btn-primary w-full justify-center" data-home-whatsapp>Quero participar</a>` : '';
    return `<article class="evc-item card overflow-hidden flex flex-col" data-home-event="${esc(t.id)}">
      ${slideCover(t)}
      <div class="p-5 pt-8 flex flex-col gap-2 flex-1">
        <div class="flex flex-wrap items-center gap-2">${UI.statusChip(t.status)}<span class="chip">${s.emoji} ${esc(s.name)}</span></div>
        <h4 class="font-display text-lg font-bold text-navy-800 leading-tight">${esc(t.name)}</h4>
        <p class="text-xs text-ink-500">${typeLabel(t)}${esc(t.category || 'Livre')}</p>
        <p class="text-sm text-ink-700">📅 ${slideDates(t)}${t.location ? `<span class="block">📍 ${esc(t.location)}</span>` : ''}</p>
        ${fee ? `<p class="text-sm text-ink-700">💰 Inscrição: <b>${money(fee)}</b> por ${esc(word)}</p>` : ''}
        ${regLine}
        <div class="mt-auto pt-3 grid gap-2">
          ${main}
          <a href="#/p/${esc(t.id)}" class="btn-outline w-full justify-center">Ver evento</a>
        </div>
      </div>
    </article>`;
  }

  function pastSlide(t) {
    const s = UI.sportOf(t);
    const podium = ((t.summary || {}).podium || []).slice().sort((a, b) => a.place - b.place).slice(0, 2);
    const label = { 1: 'Campeão', 2: 'Vice' };
    return `<article class="evc-item card overflow-hidden flex flex-col" data-home-event="${esc(t.id)}">
      ${slideCover(t)}
      <div class="p-5 pt-8 flex flex-col gap-2 flex-1">
        <div class="flex flex-wrap items-center gap-2"><span class="chip">🏁 Realizado</span><span class="chip">${s.emoji} ${esc(s.name)}</span></div>
        <h4 class="font-display text-lg font-bold text-navy-800 leading-tight">${esc(t.name)}</h4>
        <p class="text-xs text-ink-500">${typeLabel(t)}${esc(t.category || 'Livre')} · ${slideDates(t)}${t.location ? ' · ' + esc(t.location) : ''}</p>
        ${podium.length ? `<ul class="mt-1 space-y-1 text-sm">${podium.map((p) => `<li class="flex items-center gap-2"><span class="text-lg">${UI.placeMedal(p.place)}</span><span class="text-xs font-bold uppercase text-ink-400 w-16">${label[p.place]}</span><b class="text-navy-800 truncate">${esc(p.name)}</b></li>`).join('')}</ul>`
          : '<p class="text-sm text-ink-500">Resultado na página do evento.</p>'}
        <div class="mt-auto pt-3"><a href="#/p/${esc(t.id)}" class="btn-outline w-full justify-center">Ver resultado</a></div>
      </div>
    </article>`;
  }

  // ------------------------------------------------------------------ torneios e competições (públicos)

  /*
   * Página pública "Torneios e competições". Primeiro a pessoa escolhe o que quer ver:
   *   Próximos  torneios em andamento ou que vão começar: nome, esporte, categoria, data, local, equipes;
   *   Passados  histórico dos que já acabaram, por modalidade: campeão, vice, 3º lugar, os melhores
   *             atletas e os destaques das equipes.
   * O resto (todos os jogos, estatísticas, relatório em PDF) fica com quem organizou e com a ADM.
   * A escolha fica no endereço (#/torneios?ver=proximos|passados) para poder ser compartilhada.
   */
  const PUBLIC_VIEWS = Object.freeze({
    proximos: { label: 'Próximos', icon: '📅', title: 'Próximos e em andamento', text: 'Eventos que estão acontecendo ou vão começar: data, local, modalidade e equipes.' },
    passados: { label: 'Passados', icon: '🏆', title: 'Eventos realizados', text: 'Campeão, vice, 3º lugar, melhores atletas e destaques de cada modalidade.' }
  });

  let publicCache = [];
  let publicSport = '';
  let publicView = '';

  async function publicTournaments(view, query) {
    const ver = new URLSearchParams(query || '').get('ver');
    publicView = PUBLIC_VIEWS[ver] ? ver : '';
    view.innerHTML = page('Eventos e competições', 'Escolha se quer ver os próximos eventos ou os que já aconteceram.', '<div id="pub-list"><p class="text-ink-500">Carregando...</p></div>');
    const box = document.getElementById('pub-list');
    try {
      publicCache = await Store.publicList();
      if (publicSport && !publicCache.some((t) => UI.sportOf(t).id === publicSport)) publicSport = '';
      renderPublicList();
    } catch (err) {
      box.innerHTML = `<p class="text-red-600">${esc(err.message)}</p>`;
    }
  }

  function filterPublicSport(sportId) {
    publicSport = sportId || '';
    renderPublicList();
  }

  // Encerrado: tem o resultado guardado ou a situação "encerrado".
  const isDone = (t) => !!t.summary || t.status === 'encerrado';
  const byStart = (a, b) => String((a.startDate || '9999') + (a.startTime || '')).localeCompare(String((b.startDate || '9999') + (b.startTime || '')));

  function renderPublicList() {
    const box = document.getElementById('pub-list');
    if (!box) return;
    if (!publicCache.length) {
      box.innerHTML = UI.empty('Nenhum evento publicado ainda', Store.isRemote() ? 'Quando um organizador publicar um evento, ele aparece aqui.' : 'No modo local, aparecem aqui os eventos deste aparelho marcados como públicos.');
      return;
    }
    const upcoming = publicCache.filter((t) => !isDone(t));
    const past = publicCache.filter(isDone);
    const counts = { proximos: upcoming.length, passados: past.length };
    if (!publicView) { box.innerHTML = viewChooser(counts); return; }

    const pool = publicView === 'passados' ? past : upcoming;
    const sports = [];
    pool.forEach((t) => { const s = UI.sportOf(t); if (!sports.some((x) => x.id === s.id)) sports.push(s); });
    const list = pool.filter((t) => !publicSport || UI.sportOf(t).id === publicSport);
    const chip = (id, label) => `<button type="button" class="chip-filter ${publicSport === id ? 'active' : ''}" data-action="pubSport" data-arg="${esc(id)}" aria-pressed="${publicSport === id}">${label}</button>`;
    const v = PUBLIC_VIEWS[publicView];
    box.innerHTML = `
      ${viewTabs(counts)}
      <h2 class="font-display text-xl font-bold text-navy-800">${esc(v.title)}</h2>
      <p class="text-sm text-ink-500 mb-4">${esc(v.text)}</p>
      ${sports.length > 1 ? `<div class="flex flex-wrap gap-2 mb-6" role="group" aria-label="Modalidade">${chip('', 'Todas')}${sports.map((s) => chip(s.id, s.emoji + ' ' + esc(s.name))).join('')}</div>` : ''}
      ${publicView === 'passados' ? pastList(list) : upcomingList(list)}`;
  }

  // Primeira tela: dois cartões grandes, Próximos e Passados.
  function viewChooser(counts) {
    return `<div class="grid sm:grid-cols-2 gap-4">${Object.keys(PUBLIC_VIEWS).map((id) => {
      const v = PUBLIC_VIEWS[id];
      return `<a href="#/torneios?ver=${id}" class="card card-hover p-6 sm:p-8 block" data-view-choice="${id}">
        <span class="text-4xl" aria-hidden="true">${v.icon}</span>
        <h2 class="mt-3 font-display text-2xl font-extrabold text-navy-800">${esc(v.label)}</h2>
        <p class="mt-1 text-sm text-ink-500">${esc(v.text)}</p>
        <p class="mt-4 text-sm font-bold text-brand-600">${counts[id]} evento${counts[id] === 1 ? '' : 's'} →</p>
      </a>`;
    }).join('')}</div>`;
  }

  // Abas Próximos | Passados no alto da lista, para trocar sem voltar.
  function viewTabs(counts) {
    return `<nav class="flex gap-2 mb-6" aria-label="Ver eventos">${Object.keys(PUBLIC_VIEWS).map((id) => `
      <a href="#/torneios?ver=${id}" class="chip-filter ${publicView === id ? 'active' : ''}" ${publicView === id ? 'aria-current="page"' : ''}>${PUBLIC_VIEWS[id].icon} ${esc(PUBLIC_VIEWS[id].label)} <span class="opacity-70">(${counts[id]})</span></a>`).join('')}</nav>`;
  }

  function upcomingList(list) {
    if (!list.length) return `<p class="text-sm text-ink-500">${publicSport ? 'Nenhum evento desta modalidade marcado agora.' : 'Nenhum evento marcado agora.'}</p>`;
    return `<div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">${list.slice().sort(byStart).map((t) => tournamentCard(t, '#/p/' + t.id)).join('')}</div>`;
  }

  function pastList(list) {
    if (!list.length) return `<p class="text-sm text-ink-500">${publicSport ? 'Nenhum evento desta modalidade terminou ainda.' : 'Nenhum evento terminou ainda.'}</p>`;
    const bySport = {};
    list.slice().sort((a, b) => String(finishedOn(b)).localeCompare(String(finishedOn(a))))
      .forEach((t) => { const id = UI.sportOf(t).id; (bySport[id] = bySport[id] || []).push(t); });
    return Object.keys(bySport).map((id) => {
      const s = UI.sportOf({ sport: id });
      return `<section class="mb-8"><h3 class="font-display text-lg font-bold text-navy-700 mb-3">${s.emoji} ${esc(s.name)}</h3>
        <div class="grid lg:grid-cols-2 gap-4">${bySport[id].map(resultCard).join('')}</div></section>`;
    }).join('');
  }

  function finishedOn(t) {
    return (t.summary && t.summary.finishedAt) || t.startDate || '';
  }

  // Cartão do histórico com o resultado principal de um torneio encerrado.
  function resultCard(t) {
    const s = UI.sportOf(t);
    const sum = t.summary;
    return `<article class="card p-5">
      <div class="flex items-start justify-between gap-3">
        <div class="min-w-0">
          <h4 class="font-display text-lg font-bold text-navy-800 leading-tight">${esc(t.name)}</h4>
          <p class="mt-1 text-xs text-ink-500">${typeLabel(t)}${esc(s.name)} · ${esc(t.category || 'Livre')}${t.startDate ? ' · ' + UI.date(t.startDate) : ''}${t.location ? ' · ' + esc(t.location) : ''}</p>
        </div>
        <a href="#/p/${esc(t.id)}" class="btn-xs shrink-0">Abrir</a>
      </div>
      ${sum ? summaryBlocks(sum, true) : '<p class="mt-3 text-sm text-ink-500">Resultado na página do evento.</p>'}
    </article>`;
  }

  /*
   * Pódio, melhores atletas e destaques das equipes de um torneio encerrado.
   * compact: versão do cartão do histórico (até 4 prêmios e 3 destaques).
   */
  function summaryBlocks(sum, compact) {
    const podium = (sum.podium || []).slice().sort((a, b) => a.place - b.place);
    const best = (sum.best || []).slice(0, compact ? 4 : 20);
    const highlights = (sum.highlights || []).slice(0, compact ? 3 : 20);
    const num = (v) => Number(v || 0).toLocaleString('pt-BR', { maximumFractionDigits: 1 });
    const placeLabel = { 1: 'Campeão', 2: 'Vice', 3: '3º lugar' };
    return `
      <ul class="mt-4 space-y-1.5" aria-label="Pódio">${podium.map((p) => `<li class="flex items-center gap-2 text-sm"><span class="text-xl w-7 text-center">${UI.placeMedal(p.place)}</span><span class="w-16 text-xs font-bold uppercase tracking-wide text-ink-400">${placeLabel[p.place] || p.place + 'º'}</span><b class="text-navy-800 truncate">${esc(p.name)}</b></li>`).join('')}</ul>
      ${best.length ? `<p class="mt-4 text-xs font-bold uppercase tracking-wide text-brand-600">Melhores atletas</p>
        <ul class="mt-1 space-y-1 text-sm text-ink-600">${best.map((b) => `<li><span aria-hidden="true">${esc(b.icon || '')}</span> ${esc(b.label)}: <b class="text-navy-800">${esc(b.player)}</b>${b.team ? ` <span class="text-ink-400">(${esc(b.team)})</span>` : ''}${compact ? '' : ` · ${num(b.value)} ${esc(b.unit || '')}`}</li>`).join('')}</ul>` : ''}
      ${highlights.length ? `<p class="mt-4 text-xs font-bold uppercase tracking-wide text-brand-600">Destaques das equipes</p>
        <ul class="mt-1 space-y-1 text-sm text-ink-600">${highlights.map((h) => `<li><span aria-hidden="true">${esc(h.icon || '')}</span> ${esc(h.label)}: <b class="text-navy-800">${esc(h.team)}</b>${compact ? '' : ` · ${esc(h.value)}`}</li>`).join('')}</ul>` : ''}`;
  }

  // "Campeonato · ", "Liga · "... antes do esporte, quando o tipo do evento foi escolhido.
  function typeLabel(t) {
    const et = TournamentEngine.eventType(t);
    return et ? esc(et.label) + ' · ' : '';
  }

  function tournamentCard(t, href) {
    const s = UI.sportOf(t);
    const fmt = SportsRules.FORMATS[t.format] || {};
    return `<a href="${href}" class="card card-hover p-5 block">
      <div class="flex items-start justify-between gap-3">
        <span class="text-3xl">${s.emoji}</span>
        ${UI.statusChip(t.status)}
      </div>
      <h3 class="mt-3 font-display text-lg font-bold text-navy-800 leading-tight">${esc(t.name)}</h3>
      <p class="mt-1 text-sm text-ink-500">${typeLabel(t)}${esc(s.name)} · ${esc(t.category || 'Livre')} · ${esc(fmt.name || '')}</p>
      ${href.indexOf('#/t/') === 0 && !t.public ? '<p class="mt-2"><span class="chip bg-sun-100">Fora da lista pública</span></p>' : ''}
      <p class="mt-3 text-xs text-ink-400">${t.startDate ? '📅 ' + TournamentEngine.dateRange(t, UI.date) : ''} ${t.location ? ' · 📍 ' + esc(t.location) : ''}</p>
      <p class="mt-2 text-xs font-semibold text-navy-600">${(t.teams || []).length} ${esc(s.teamLabel.toLowerCase())}(s)</p>
    </a>`;
  }

  function page(title, subtitle, body, actions) {
    return `<section class="max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
      <div class="flex flex-wrap items-end justify-between gap-4 mb-6">
        <div><h1 class="font-display text-3xl sm:text-4xl font-extrabold text-navy-800 tracking-tight">${esc(title)}</h1>${subtitle ? `<p class="mt-1 text-ink-500">${esc(subtitle)}</p>` : ''}</div>
        ${actions || ''}
      </div>${body}</section>`;
  }

  // ------------------------------------------------------------------ preços

  function pricingPage(view) {
    const p = Store.pricing();
    const appReg = !!Number(p.appRegEnabled);
    const examples = [
      ['futsal', 8, 'Futsal com 8 times'],
      ['volei_quadra', 12, 'Vôlei de quadra com 12 equipes'],
      ['futebol', 16, 'Futebol com 16 times'],
      ['basquete', 24, 'Basquete com 24 times'],
      ['futebol', 40, 'Copa com 40 times'],
      ['beach_tennis', 32, 'Beach tennis com 16 duplas (32 atletas)'],
      ['volei_areia', 64, 'Vôlei de areia com 32 duplas (64 atletas)']
    ];
    const discounts = (p.volumeDiscounts || []).map((d) => `${d.pct}% de desconto nos participantes extras a partir de ${d.from} inscritos`).join(' · ');
    view.innerHTML = page('Planos e preços', 'Você paga por evento. O valor mínimo é ' + money(p.minimumEvent) + ' e cresce pouco a pouco com o número de inscritos.', `
      <div class="grid ${appReg ? 'md:grid-cols-3' : 'md:grid-cols-2'} gap-4">
        <div class="card p-6">
          <p class="eyebrow">Grátis</p>
          <p class="mt-2 font-display text-4xl font-extrabold text-navy-800">R$ 0</p>
          <p class="mt-2 text-sm text-ink-500">${p.trialDays} dias de teste com tudo liberado para novas contas, em eventos com até ${p.trialTeams} equipes ou ${p.trialAthletes} atletas. Depois, eventos com até ${p.freeTeams} equipes ou ${p.freeAthletes} atletas seguem grátis, com os recursos básicos (tabela, sorteio, resultados e destaques).</p>
        </div>
        <div class="card p-6 ring-2 ring-brand-400">
          <p class="eyebrow">Evento</p>
          <p class="mt-2 font-display text-4xl font-extrabold text-navy-800">${money(p.minimumEvent)}<span class="text-base font-semibold text-ink-500"> por evento</span></p>
          <p class="mt-2 text-sm text-ink-500">Inclui até ${p.includedTeams} equipes (ou ${p.includedAthletes} atletas em duplas, trios e simples). Acima disso, ${money(p.perExtraTeam)} por equipe ou ${money(p.perExtraAthlete)} por atleta. Tudo liberado: fotos e vídeos, árbitros, mural e página pública.</p>
        </div>
        ${appReg ? `<div class="card p-6">
          <p class="eyebrow">Inscrição pelo app</p>
          <p class="mt-2 font-display text-4xl font-extrabold text-navy-800">+${num(p.onlineRegPct)}%<span class="text-base font-semibold text-ink-500"> das inscrições</span></p>
          <p class="mt-2 text-sm text-ink-500">Opcional. As equipes se inscrevem e pagam por Pix pelo app; a plataforma repassa o valor ao organizador já sem a taxa do evento. Mínimo de ${money(p.onlineRegMinPerTeam)} por vaga aberta.</p>
        </div>` : ''}
      </div>
      ${discounts ? `<p class="mt-4 text-sm text-brand-700 font-semibold">${esc(discounts)}.</p>` : ''}

      <div class="mt-8 grid lg:grid-cols-2 gap-4">
        <div class="card p-6">
          <h2 class="font-display text-xl font-bold text-navy-800">Exemplos</h2>
          <div class="mt-4 divide-y divide-slate-100">
            ${examples.map(([sport, count, label]) => {
              const q = PricingEngine.quoteFor(PricingEngine.SPORT_KIND[sport], count, p);
              return `<div class="py-3 flex items-center justify-between gap-3"><span class="text-sm text-ink-700">${UI.sport(sport).emoji} ${esc(label)}</span><span class="font-bold text-navy-800">${q.free ? 'Grátis' : money(q.total)}</span></div>`;
            }).join('')}
          </div>
        </div>
        <form class="card p-6" data-form="simulate">
          <h2 class="font-display text-xl font-bold text-navy-800">Simule o seu evento</h2>
          <label class="field mt-4"><span>Esporte</span>
            <select name="sport" class="input">${Object.values(SportsRules.SPORTS).map((s) => `<option value="${s.id}">${s.emoji} ${esc(s.name)}</option>`).join('')}</select></label>
          <label class="field"><span>Número de equipes (ou de duplas)</span><input name="count" type="number" min="1" value="16" class="input" /></label>
          <label class="field"><span>Valor da inscrição que você cobra por equipe/dupla (opcional)</span><input name="entry" type="number" min="0" step="0.01" placeholder="Ex.: 200" class="input" /></label>
          ${appReg ? '<label class="mt-1 flex items-center gap-2 text-sm text-ink-700"><input type="checkbox" name="online" class="w-4 h-4 accent-brand-600" /> Receber as inscrições e os pagamentos pelo app</label>' : ''}
          <div id="sim-result" class="mt-4 rounded-2xl bg-brand-50 p-4 text-sm text-navy-800">Preencha e toque em Calcular.</div>
          <button class="btn-primary mt-4 w-full">Calcular</button>
        </form>
      </div>
      <div class="mt-8 card p-6 text-sm text-ink-600 leading-relaxed">
        <h2 class="font-display text-xl font-bold text-navy-800">Como funciona a cobrança</h2>
        <ul class="mt-3 space-y-2 list-disc pl-5">
          <li>Você monta o evento, cadastra as equipes e faz o sorteio antes de pagar.</li>
          <li>O valor é calculado pelo número de inscritos. Se entrarem mais equipes depois, só a diferença é cobrada.</li>
          <li>O link público, com tabela, chave, destaques, fotos e vídeos, é liberado após a confirmação do pagamento.</li>
          <li>Dica: muitos organizadores somam a taxa ao valor da inscrição de cada equipe.</li>
        </ul>
      </div>`);
  }

  function simulate(form) {
    const d = UI.formData(form);
    const kind = PricingEngine.SPORT_KIND[d.sport];
    const count = Math.max(1, Number(d.count) || 1);
    const units = kind === 'dupla' ? count * 2 : count;
    const entry = Number(d.entry) || 0;
    const p = Store.pricing();
    const online = d.online && Number(p.appRegEnabled);
    let q = PricingEngine.quoteFor(kind, units, p, online ? { onlineTeams: count, entryFee: entry } : null);
    if (q.free && online) q = Object.assign(PricingEngine.quoteFor(kind, q.freeLimit + 1, p, { onlineTeams: count, entryFee: entry }), { count: units });
    const word = kind === 'dupla' ? 'atletas' : 'equipes';
    let extra = '';
    if (entry > 0 && !q.free) {
      const revenue = entry * count;
      extra = `<p class="mt-2">Com inscrição de ${money(entry)}, você arrecada ${money(revenue)}. A taxa da plataforma equivale a <b>${num((q.total / revenue) * 100)}%</b> disso, ou ${money(q.total / count)} por ${kind === 'dupla' ? 'dupla' : 'equipe'}.</p>`;
    }
    document.getElementById('sim-result').innerHTML = q.free
      ? `<p class="font-bold">Grátis.</p><p>Até ${q.freeLimit} ${word} o evento não paga nada (recursos básicos).</p>`
      : `<p class="font-display text-2xl font-extrabold">${money(q.total)}</p>
         <p>Valor mínimo de ${money(q.base)}, com até ${q.included} ${word}.</p>
         ${q.extraUnits ? `<p>${q.extraUnits} ${word} a mais × ${money(q.unitPrice)} = ${money(q.extras)}${q.discountPct ? `, com ${q.discountPct}% de desconto (−${money(q.discount)})` : ''}.</p>` : ''}
         ${q.onlineExtra ? `<p>Inscrição pelo app: ${money(q.onlineExtra)}.</p>` : ''}${extra}`;
  }

  // ------------------------------------------------------------------ entrar / criar conta

  function login(view) {
    if (!Store.isRemote()) {
      view.innerHTML = page('Entrar', '', UI.empty('Modo local ativo', 'Neste modo os eventos ficam guardados neste aparelho e não é preciso login. Para ter contas de organizadores e links públicos, ligue o servidor (veja o README).', '<a href="#/painel" class="btn-primary">Ir para o painel</a>'));
      return;
    }
    const fromAdm = sessionStorage.getItem('vdvb-adm-login') === '1';
    if (Store.isLogged()) { sessionStorage.removeItem('vdvb-adm-login'); location.hash = fromAdm ? '#/admin' : '#/painel'; return; }
    view.innerHTML = `<section class="max-w-md mx-auto px-4 py-10">
      ${fromAdm ? '<p class="mb-4 rounded-2xl border border-brand-200 bg-brand-50 px-5 py-4 text-sm text-navy-800"><b>Área ADM.</b> Entre com o e-mail de administração cadastrado. Se ainda não criou a conta, use a aba Criar conta com esse mesmo e-mail.</p>' : ''}
      <div class="card p-6 sm:p-8">
        <div class="flex rounded-xl bg-slate-100 p-1 text-sm font-bold">
          <button class="tab-pill flex-1 active" data-action="authTab" data-arg="login">Entrar</button>
          <button class="tab-pill flex-1" data-action="authTab" data-arg="register">Criar conta</button>
        </div>
        <form data-form="login" class="mt-6 space-y-1" id="form-login">
          <label class="field"><span>E-mail</span><input name="email" type="email" required class="input" autocomplete="email" /></label>
          <label class="field"><span>Senha</span><input name="senha" type="password" required class="input" autocomplete="current-password" /></label>
          <button class="btn-primary w-full mt-4">Entrar</button>
        </form>
        <form data-form="register" class="mt-6 space-y-1 hidden" id="form-register">
          <label class="field"><span>Seu nome ou da organização</span><input name="nome" required class="input" /></label>
          <label class="field"><span>CPF ou CNPJ do responsável pelos eventos</span><input name="documento" required inputmode="numeric" maxlength="18" class="input" placeholder="000.000.000-00 ou 00.000.000/0000-00" data-change="checkDocument" /></label>
          <div id="doc-in-use" class="hidden"></div>
          <label class="field"><span>E-mail</span><input name="email" type="email" required class="input" autocomplete="email" /></label>
          <label class="field"><span>WhatsApp</span><input name="telefone" class="input" placeholder="(85) 9...." /></label>
          <label class="field"><span>Senha (mínimo 6 caracteres)</span><input name="senha" type="password" minlength="6" required class="input" autocomplete="new-password" /></label>
          <label class="mt-3 flex items-start gap-3 rounded-2xl border border-slate-200 p-4 text-sm text-ink-700">
            <input type="checkbox" name="consentimento" required class="mt-0.5 w-5 h-5 shrink-0 accent-brand-600" />
            <span>Autorizo a divulgação das imagens (fotos e vídeos) dos eventos que eu publicar na plataforma e declaro que li a <a href="#/privacidade" class="font-semibold text-brand-700 underline" target="_blank" rel="noopener">Política de Privacidade</a>. Os dados pessoais são tratados conforme a Lei Geral de Proteção de Dados (Lei 13.709/2018).</span>
          </label>
          <p class="text-xs text-ink-500">Sua conta começa com ${esc(String(Store.pricing().trialDays))} dias de teste com tudo liberado, em eventos com até ${esc(String(Store.pricing().trialTeams))} equipes ou ${esc(String(Store.pricing().trialAthletes))} atletas. O teste e os eventos grátis valem uma vez por CPF ou CNPJ: uma nova conta com o mesmo documento não tem uso grátis. O documento fica visível só para você e para a administração.</p>
          <button class="btn-primary w-full mt-4">Criar conta de organizador</button>
        </form>
      </div></section>`;
  }

  // ------------------------------------------------------------------ painel do organizador

  function dashboard(view) {
    if (!Store.isLogged()) { location.hash = '#/entrar'; return; }
    const list = Store.list();
    const s = Store.session();
    const who = Store.isRemote() && s ? s.organizer.nome : 'Modo local (dados neste aparelho)';
    view.innerHTML = page('Meus eventos', who, `
      ${localModeBanner()}
      ${documentBanner()}
      ${trialBanner()}
      ${list.length ? `<div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">${list.map((t) => tournamentCard(t, '#/t/' + t.id)).join('')}</div>`
        : UI.empty('Nenhum evento ainda', 'Crie o primeiro: escolha o esporte, cadastre as equipes e gere o sorteio.', '<a href="#/novo" class="btn-primary">Criar evento</a>')}
      <div class="mt-10 grid md:grid-cols-2 gap-4">
        <div class="card p-6">
          <h2 class="font-display text-lg font-bold text-navy-800">Cópia de segurança</h2>
          <p class="mt-1 text-sm text-ink-500">Baixe um arquivo com todos os eventos e atletas, ou traga um arquivo salvo antes.</p>
          <div class="mt-4 flex flex-wrap gap-2">
            <button class="btn-outline" data-action="exportBackup">Baixar backup</button>
            <label class="btn-outline cursor-pointer">Restaurar backup<input type="file" accept="application/json" class="hidden" data-change="importBackup" /></label>
          </div>
        </div>
        <div class="card p-6">
          <h2 class="font-display text-lg font-bold text-navy-800">Atletas cadastrados</h2>
          <p class="mt-1 text-sm text-ink-500">${Store.athletes().length} atleta(s). Cada um tem uma ficha com a evolução em todos os eventos.</p>
          <div class="mt-4 flex flex-wrap gap-2">
            <a class="btn-outline" href="#/atletas">Ver atletas</a>
            <a class="btn-outline" href="#/ranking">Ranking</a>
            ${Store.isAdmin() ? '<a class="btn-outline" href="#/admin">Administração</a>' : ''}
            ${Store.isRemote() ? '<button class="btn-ghost" data-action="logout">Sair</button>' : ''}
          </div>
        </div>
      </div>
      ${Store.isRemote() ? `<details class="mt-6 card p-6 text-sm text-ink-600">
        <summary class="cursor-pointer font-semibold text-navy-800">Excluir minha conta</summary>
        <form data-form="deleteAccount" class="mt-3">
          <p>Apaga a sua conta, os seus eventos, as inscrições recebidas e os atletas cadastrados. Não dá para desfazer. Fica guardado só um código do CPF/CNPJ, para o uso grátis não ser repetido.</p>
          <label class="field mt-2"><span>Confirme a sua senha</span><input name="senha" type="password" required class="input max-w-xs" autocomplete="current-password" /></label>
          <label class="mt-2 flex items-center gap-2"><input type="checkbox" name="confirmo" required class="w-5 h-5 accent-brand-600" />Entendo que a exclusão é definitiva.</label>
          <button class="btn-outline mt-3 text-red-600">Excluir conta</button>
        </form></details>` : ''}`, '<a href="#/novo" class="btn-primary">+ Criar evento</a>');
  }

  // Cadastro: avisa quando o CPF/CNPJ já tem conta e deixa criar outra, sem uso grátis.
  async function checkDocument(el) {
    const box = document.getElementById('doc-in-use');
    if (!box) return;
    if (!PricingEngine.documentDigits(el.value)) { box.classList.add('hidden'); box.innerHTML = ''; return; }
    try {
      const res = await Store.checkDocument(el.value);
      showDocumentInUse(res.existe ? (res.contas.length ? res.contas : ['conta já excluída']) : null);
    } catch (err) { /* sem conexão: o servidor confere de novo ao criar a conta */ }
  }

  function showDocumentInUse(contas) {
    const box = document.getElementById('doc-in-use');
    if (!box) return;
    if (!contas || !contas.length) { box.classList.add('hidden'); box.innerHTML = ''; return; }
    box.classList.remove('hidden');
    box.innerHTML = `<div class="mt-2 rounded-2xl border border-sun-300 bg-sun-100 p-4 text-sm text-navy-800">
      <b>Este CPF/CNPJ já tem cadastro</b> (${contas.map(esc).join(', ')}). Você pode <button type="button" class="font-semibold text-brand-700 underline" data-action="authTab" data-arg="login">entrar na conta existente</button>.
      <label class="mt-3 flex items-start gap-3"><input type="checkbox" name="semGratisAceito" class="mt-0.5 w-5 h-5 shrink-0 accent-brand-600" />
      <span>Quero criar outra conta com outro e-mail. Entendo que ela não terá teste grátis nem eventos grátis, porque o uso grátis fica ligado ao CPF/CNPJ.</span></label></div>`;
  }

  // Contas criadas antes da exigência do CPF/CNPJ informam o documento uma vez, antes de salvar eventos.
  // Sem servidor ligado não existem contas: avisa como ligar (config.js › apiUrl).
  function localModeBanner() {
    if (Store.isRemote()) return '';
    return `<div class="mb-6 rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4 text-sm text-navy-800">
      <b>O servidor não está ligado (modo local).</b> Neste modo não há login nem conta de administrador, e os eventos ficam só neste aparelho.
      Para criar a conta de administrador, cole o endereço que termina em <b>/exec</b> no campo <b>apiUrl</b> do arquivo <b>js/config.js</b>, envie esse arquivo de novo ao GitHub e recarregue o site.</div>`;
  }

  function documentBanner() {
    if (!Store.isRemote()) return '';
    const o = (Store.session() || {}).organizer || {};
    if (o.role === 'admin') return '';
    if (o.documento) return `<p class="mb-3 text-xs text-ink-500">Responsável pela conta: ${esc(o.documento)} (visível só para você e para a administração).${o.semGratis ? ' Esta conta foi criada com um CPF/CNPJ que já tinha cadastro, então não tem teste nem eventos grátis.' : ''}</p>`;
    return `<form data-form="setDocument" class="mb-6 rounded-2xl border border-red-200 bg-red-50 px-5 py-4 text-sm text-navy-800">
      <b>Informe o CPF ou CNPJ do responsável pelos eventos.</b> Ele é exigido para salvar eventos e vincula o teste grátis a uma só pessoa ou empresa. Depois de informado, só a administração pode trocar.
      <div class="mt-3 flex flex-wrap gap-2"><input name="documento" required inputmode="numeric" maxlength="18" class="input max-w-xs" placeholder="CPF ou CNPJ" /><button class="btn-primary">Salvar</button></div></form>`;
  }

  // Aviso do teste grátis no painel do organizador.
  function trialBanner() {
    if (!Store.isRemote()) return '';
    const o = (Store.session() || {}).organizer || {};
    if (o.role === 'admin') return '';
    const p = Store.pricing();
    if (o.semGratis) return `<div class="mb-6 rounded-2xl bg-sun-100 px-5 py-4 text-sm text-navy-800"><b>Conta sem uso grátis.</b> Todos os eventos pagam a taxa da plataforma, na aba Cobrança.</div>`;
    const freeLine = `eventos com até ${p.freeTeams} equipes ou ${p.freeAthletes} atletas seguem grátis, com os recursos básicos`;
    if (o.testeAtivo) {
      return `<div class="mb-6 rounded-2xl bg-brand-50 border border-brand-200 px-5 py-4 text-sm text-navy-800">
        <b>Teste grátis: ${o.diasDeTeste} dia(s) restante(s).</b> Até ${UI.date(String(o.testeAte).slice(0, 10))} está tudo liberado, inclusive fotos e vídeos, árbitros e inscrição pelo app, em eventos com até ${p.trialTeams} equipes ou ${p.trialAthletes} atletas. Eventos maiores pagam a taxa normal. Depois do teste, ${freeLine}.</div>`;
    }
    return `<div class="mb-6 rounded-2xl bg-sun-100 px-5 py-4 text-sm text-navy-800">
      <b>Seu teste grátis terminou.</b> Agora ${freeLine}. Eventos maiores e os recursos extras são liberados com o pagamento do evento, na aba Cobrança.</div>`;
  }

  // ------------------------------------------------------------------ privacidade (LGPD)

  function privacy(view) {
    const sec = (title, body) => `<h2 class="mt-8 font-display text-xl font-bold text-navy-800">${title}</h2><div class="mt-2 space-y-2 text-sm text-ink-600 leading-relaxed">${body}</div>`;
    view.innerHTML = page('Política de Privacidade e uso de imagens', 'Como a plataforma trata dados pessoais, conforme a LGPD (Lei 13.709/2018).', `
      <article class="card p-6 sm:p-8 max-w-3xl">
        ${sec('1. Quem somos', '<p>A plataforma Vou de Vôlei Brasil Torneios é mantida pela Antero Consultoria e Registro de Marcas, que define como os dados são tratados (controladora). Cada organizador é responsável pelos dados que cadastra sobre o seu evento, equipes, atletas e árbitros.</p>')}
        ${sec('2. Quais dados tratamos', '<p><b>Organizadores:</b> nome, CPF ou CNPJ do responsável, e-mail, telefone ou WhatsApp e senha (guardada de forma cifrada). O CPF/CNPJ serve para identificar o responsável pelos eventos e evitar mais de um teste grátis para a mesma pessoa ou empresa; ele não aparece nas páginas públicas e só é visto pelo próprio organizador e pela administração.</p><p><b>Eventos:</b> nome, local, datas, regulamento, contatos do responsável, equipes, nomes e números dos atletas, resultados, estatísticas, fotos e vídeos, e nome, foto e descrição dos árbitros.</p><p><b>Cadastro dos atletas:</b> documento (CPF ou RG), data de nascimento e foto, informados pelo organizador para a inscrição e a conferência da categoria de idade. No caso de atletas menores de idade, o organizador declara ter a autorização do responsável legal.</p><p><b>Inscrições pelo app:</b> nome da equipe, logo, nome e contato do capitão, atletas e comprovante de pagamento.</p>')}
        ${sec('3. Para que usamos', '<p>Para organizar e divulgar os eventos (tabelas, resultados, destaques, rankings, mural e galeria), permitir a inscrição das equipes, cobrar o uso da plataforma e falar com os organizadores. As bases legais são a execução do serviço contratado, o consentimento e o legítimo interesse na divulgação esportiva dos eventos.</p>')}
        ${sec('4. Imagens', '<p>Ao criar a conta, o organizador autoriza a divulgação das fotos e vídeos que publicar e declara ter a autorização das pessoas que aparecem nelas (ou de seus responsáveis, no caso de menores de idade). Qualquer pessoa pode pedir a retirada de uma imagem pelo contato abaixo.</p>')}
        ${sec('5. O que fica público', '<p>Na página do evento ficam públicos: informações do evento, equipes, nomes dos atletas, jogos, resultados, classificação, destaques, fotos, vídeos e árbitros. Os contatos das equipes, as inscrições, os comprovantes e o cadastro dos atletas (documento, data de nascimento e foto) ficam visíveis só para o responsável do evento e para a administração. Os contatos do responsável só aparecem se ele escolher mostrar.</p>')}
        ${sec('6. Onde ficam e com quem compartilhamos', '<p>Os dados ficam em serviços do Google (Planilhas e Drive) usados pela plataforma. Não vendemos dados. Quando a inscrição pelo app está ligada, as equipes pagam por Pix à plataforma, que repassa o valor ao organizador já sem a taxa do evento.</p>')}
        ${sec('7. Por quanto tempo', '<p>Enquanto a conta e os eventos existirem, e depois pelo tempo exigido por lei. O organizador pode apagar os seus eventos a qualquer momento.</p>')}
        ${sec('8. Seus direitos', '<p>Você pode pedir acesso, correção, exclusão, portabilidade e informações sobre o uso dos seus dados, e retirar o consentimento, pelo contato da administração da plataforma. O organizador também pode excluir a própria conta no painel (Meus eventos › Excluir minha conta): os dados pessoais, eventos, inscrições e atletas são apagados, e fica guardado só um código cifrado do CPF/CNPJ, para impedir que o uso grátis seja repetido.</p>')}
        <p class="mt-8 text-xs text-ink-400">Versão de 14/12/2026. © Antero Consultoria e Registro de Marcas. Todos os direitos reservados.</p>
      </article>`);
  }

  // ------------------------------------------------------------------ atletas e ranking

  function athletesList(view) {
    const list = Store.athletes();
    view.innerHTML = page('Atletas', 'Toque em um atleta para ver a ficha e a evolução.', list.length
      ? `<div class="card divide-y divide-slate-100">${list.map((a) => `<a href="#/atleta/${a.id}" class="flex items-center justify-between gap-3 px-5 py-3 hover:bg-slate-50"><span class="flex items-center gap-3"><span class="w-10 h-10 shrink-0 rounded-xl bg-slate-100 overflow-hidden flex items-center justify-center">${a.photo && a.photo.url ? Media.img(a.photo.url, a.name, 'w-full h-full object-cover', 120) : '👤'}</span><span><span class="block font-semibold text-navy-800">${esc(a.name)}</span>${a.birthDate ? `<span class="block text-xs text-ink-400">Nascimento: ${esc(UI.date ? UI.date(a.birthDate) : a.birthDate)}</span>` : ''}</span></span><span class="text-ink-400">›</span></a>`).join('')}</div>`
      : UI.empty('Nenhum atleta ainda', 'Os atletas entram aqui quando você cadastra os jogadores das equipes.'));
  }

  // Cadastro do atleta: foto, documento e nascimento. Fica só no cadastro do organizador
  // (e na planilha da administração); nunca vai para as páginas públicas dos torneios.
  function athleteDataCard(a) {
    if (!a) return '';
    return `<form class="card p-6 mb-4" data-form="athleteData" data-id="${esc(a.id)}" data-tid="">
      <div class="flex flex-wrap items-start justify-between gap-2"><h2 class="font-display text-lg font-bold text-navy-800">Cadastro do atleta</h2><span class="chip">🔒 Só você e a ADM veem</span></div>
      <div class="mt-3 grid sm:grid-cols-3 gap-x-4">
        <div class="sm:row-span-2">${TournamentViews.fileSlot('athletePhoto', 'Foto do atleta', a.photo, 'avatar', 'Rosto bem visível. Fica no cadastro, não nas páginas públicas.')}</div>
        <label class="field sm:col-span-2"><span>Nome</span><input name="name" required value="${esc(a.name)}" class="input" /></label>
        <label class="field"><span>Documento (CPF ou RG)</span><input name="document" maxlength="20" value="${esc(a.document || '')}" class="input" autocomplete="off" /></label>
        <label class="field"><span>Data de nascimento</span><input name="birthDate" type="date" value="${esc(a.birthDate || '')}" class="input" /></label>
      </div>
      <p class="mt-2 text-xs text-ink-500">Dados pessoais tratados conforme a LGPD (Lei 13.709/2018), só para a inscrição e a conferência da categoria. Para atletas menores de idade, colete a autorização do responsável.</p>
      <button class="btn-primary mt-4">Salvar cadastro</button>
    </form>`;
  }

  function saveAthleteData(f) {
    const a = Store.athlete(f.dataset.id);
    if (!a) return;
    const d = UI.formData(f);
    if (!d.name) { UI.toast('Informe o nome.', 'error'); return; }
    Store.saveAthlete(Object.assign({}, a, { name: d.name.trim(), document: (d.document || '').trim(), birthDate: d.birthDate || '', photo: TournamentViews.parseItem(d.athletePhoto) }));
    UI.toast('Cadastro salvo.', 'ok');
  }

  async function athlete(view, id) {
    const a = Store.athlete(id);
    view.innerHTML = page(a ? a.name : 'Atleta', 'Ficha individual', `${athleteDataCard(a)}<div id="athlete-body">Carregando...</div>`);
    const tournaments = await Store.allForRanking();
    const profile = TournamentEngine.athleteProfile(tournaments, id);
    const box = document.getElementById('athlete-body');
    const sports = Object.values(profile);
    if (!sports.length) { box.innerHTML = UI.empty('Sem jogos ainda', 'Quando este atleta jogar e tiver estatística lançada, a ficha aparece aqui.'); return; }
    box.innerHTML = sports.map((sp) => {
      const stats = SportsRules.displayStats(sp.sport);
      return `<div class="card p-6 mb-4">
        <div class="flex items-center justify-between gap-3"><h2 class="font-display text-xl font-bold text-navy-800">${sp.sport.emoji} ${esc(sp.sport.name)}</h2><span class="chip">${sp.jogos} jogo(s) · ⭐ ${sp.mvps} craque(s) da partida</span></div>
        <div class="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-3">
          ${stats.map((st) => `<div class="stat-box"><span class="stat-value">${num(sp.stats[st.key] || 0)}</span><span class="stat-label">${esc(st.label)}</span><span class="text-[11px] text-ink-400">${sp.jogos ? num((sp.stats[st.key] || 0) / sp.jogos) + ' por jogo' : ''}</span></div>`).join('')}
        </div>
        <h3 class="mt-6 text-sm font-bold text-navy-800">Desempenho jogo a jogo</h3>
        <p class="text-xs text-ink-400">Índice que soma as estatísticas do jogo com pesos do esporte (cartões e erros descontam).</p>
        <div class="mt-2">${UI.sparkline(sp.timeline.map((x) => x.index))}</div>
        <h3 class="mt-6 text-sm font-bold text-navy-800">Eventos</h3>
        <div class="mt-2 overflow-x-auto"><table class="tbl"><thead><tr><th>Evento</th><th>Equipe</th><th>Colocação</th><th>Jogos</th><th>Craque</th><th>Índice</th></tr></thead><tbody>
          ${sp.torneios.map((x) => `<tr><td>${esc(x.name)}<div class="text-xs text-ink-400">${esc(x.category || '')}</div></td><td>${esc(x.teamName)}</td><td>${UI.placeMedal(x.place)}</td><td>${x.jogos}</td><td>${x.mvps}</td><td>${num(x.index)}</td></tr>`).join('')}
        </tbody></table></div>
      </div>`;
    }).join('');
  }

  async function ranking(view, query) {
    const params = new URLSearchParams(query || '');
    let all = null;
    let sportId = params.get('esporte') || '';
    if (!sportId) {
      // Sem escolha, abre no esporte que tem mais eventos com jogos (Futebol só se não houver nenhum).
      all = await Store.allForRanking();
      const count = {};
      all.filter((t) => (t.matches || []).length).forEach((t) => { count[t.sport] = (count[t.sport] || 0) + 1; });
      sportId = Object.values(SportsRules.SPORTS).map((s) => s.id).filter((id) => count[id]).sort((a, b) => count[b] - count[a])[0] || 'futebol';
    }
    const gender = params.get('naipe') || '';
    const ageGroup = params.get('idade') || '';
    const inCategory = (t) => { const c = SportsRules.categoryOf(t); return (!gender || c.gender === gender) && (!ageGroup || c.ageGroup === ageGroup); };
    const sel = (name, list, current, empty) => `<select name="${name}" class="input"><option value="">${empty}</option>${list.map((c) => `<option ${c === current ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select>`;
    view.innerHTML = page('Ranking', 'As melhores equipes e atletas somando os eventos.', `
      <form class="card p-4 flex flex-wrap gap-3 items-end" data-form="rankingFilter">
        <label class="field flex-1 min-w-[180px]"><span>Esporte</span><select name="esporte" class="input">${Object.values(SportsRules.SPORTS).map((s) => `<option value="${s.id}" ${s.id === sportId ? 'selected' : ''}>${s.emoji} ${esc(s.name)}</option>`).join('')}</select></label>
        <label class="field flex-1 min-w-[140px]"><span>Naipe</span>${sel('naipe', SportsRules.GENDERS, gender, 'Todos')}</label>
        <label class="field flex-1 min-w-[140px]"><span>Categoria de idade</span>${sel('idade', SportsRules.AGE_GROUPS, ageGroup, 'Todas')}</label>
        <button class="btn-primary">Filtrar</button>
      </form>
      <div id="ranking-body" class="mt-6">Carregando...</div>`);
    const tournaments = (all || await Store.allForRanking()).filter((t) => (t.matches || []).length && inCategory(t));
    const teams = TournamentEngine.teamRanking(tournaments, sportId, '');
    const sport = UI.sport(sportId);
    // Atletas: soma por cadastro de atleta (ou pelo nome, quando não há cadastro).
    const athletes = {};
    tournaments.filter((t) => t.sport === sportId).forEach((t) => {
      Object.values(TournamentEngine.playerTotals(t)).forEach((e) => {
        const key = e.player.athleteId || 'n:' + UI.normalize(e.player.name);
        const row = athletes[key] || (athletes[key] = { id: e.player.athleteId, name: e.player.name, team: e.player.teamName, jogos: 0, mvps: 0, index: 0, main: 0 });
        row.jogos += e.jogos; row.mvps += e.mvps; row.index += e.index;
        row.main += e.stats[sport.awards[0].stat] || 0;
      });
    });
    const topAthletes = Object.values(athletes).filter((a) => a.jogos).sort((a, b) => b.index - a.index || b.mvps - a.mvps).slice(0, 20);
    const mainLabel = sport.awards[0].label.replace(/^Maior |^Mais /, '');
    document.getElementById('ranking-body').innerHTML = `
      <div class="grid lg:grid-cols-2 gap-4">
        <div class="card p-5">
          <h2 class="font-display text-lg font-bold text-navy-800">Equipes</h2>
          <p class="text-xs text-ink-400">Campeão 100 · vice 75 · 3º 60 · 4º 50 · até 8º 35 · até 16º 20 · participação 10 · +3 por vitória.</p>
          ${teams.length ? `<div class="mt-3 overflow-x-auto"><table class="tbl"><thead><tr><th>#</th><th>Equipe</th><th>Pts</th><th>🏆</th><th>V</th><th>Torn.</th></tr></thead><tbody>
            ${teams.slice(0, 30).map((r, i) => `<tr><td class="font-bold">${i + 1}</td><td class="font-semibold">${esc(r.name)}</td><td class="font-bold text-navy-800">${r.pontos}</td><td>${r.titulos}</td><td>${r.vitorias}</td><td>${r.torneios}</td></tr>`).join('')}
          </tbody></table></div>` : '<p class="mt-4 text-sm text-ink-500">Ainda não há eventos com jogos neste filtro.</p>'}
        </div>
        <div class="card p-5">
          <h2 class="font-display text-lg font-bold text-navy-800">Atletas</h2>
          <p class="text-xs text-ink-400">Ordenado pelo índice de desempenho somado.</p>
          ${topAthletes.length ? `<div class="mt-3 overflow-x-auto"><table class="tbl"><thead><tr><th>#</th><th>Atleta</th><th>Índice</th><th>⭐</th><th>${esc(mainLabel)}</th><th>J</th></tr></thead><tbody>
            ${topAthletes.map((a, i) => `<tr><td class="font-bold">${i + 1}</td><td>${a.id && Store.athlete(a.id) ? `<a class="font-semibold text-navy-700 underline-offset-2 hover:underline" href="#/atleta/${a.id}">${esc(a.name)}</a>` : `<span class="font-semibold">${esc(a.name)}</span>`}<div class="text-xs text-ink-400">${esc(a.team)}</div></td><td class="font-bold text-navy-800">${num(a.index)}</td><td>${a.mvps}</td><td>${num(a.main)}</td><td>${a.jogos}</td></tr>`).join('')}
          </tbody></table></div>` : '<p class="mt-4 text-sm text-ink-500">Sem estatísticas de atletas neste filtro.</p>'}
        </div>
      </div>`;
  }

  // ------------------------------------------------------------------ administração da plataforma

  async function admin(view) {
    if (!Store.isRemote()) {
      view.innerHTML = page('ADM', '', `${localModeBanner()}${UI.empty('Administração indisponível no modo local', 'Sem o servidor ligado não há contas, nem a área ADM.')}`); return;
    }
    if (!Store.isLogged()) { sessionStorage.setItem('vdvb-adm-login', '1'); location.hash = '#/entrar'; return; }
    if (!Store.isAdmin()) {
      view.innerHTML = page('ADM', '', UI.empty('Esta conta não tem acesso à área ADM', 'A área ADM é só do administrador principal e da equipe que ele cadastrar. Se você é o administrador, saia e entre com o e-mail de administração cadastrado.', '<button class="btn-outline" data-action="logout">Sair</button>')); return;
    }
    const p = Store.pricing();
    const can = Store.can;
    view.innerHTML = page('Administração', 'Você vê só as áreas liberadas para a sua conta.', `
      ${can('mural') ? MediaViews.adminMuralCard() : ''}
      ${can('precos') ? `<div class="grid lg:grid-cols-2 gap-4">
        <form class="card p-6" data-form="pricing">
          <h2 class="font-display text-lg font-bold text-navy-800">Tabela de preços</h2>
          <div class="mt-4 grid grid-cols-2 gap-x-4">
            ${[['minimumEvent', 'Valor mínimo por evento (R$)'], ['includedTeams', 'Equipes incluídas no mínimo'], ['includedAthletes', 'Atletas incluídos no mínimo (duplas)'], ['perExtraTeam', 'Por equipe a mais (R$)'], ['perExtraAthlete', 'Por atleta a mais (R$)'], ['freeTeams', 'Grátis até (equipes)'], ['freeAthletes', 'Grátis até (atletas)'], ['trialDays', 'Dias de teste para novas contas'], ['trialTeams', 'Teste: até quantas equipes por evento'], ['trialAthletes', 'Teste: até quantos atletas por evento'], ['paymentFeePix', 'Taxa do Pix (%)'], ['paymentFeeCard', 'Taxa do cartão (%)'], ['monthlyFixedCost', 'Custo fixo mensal (R$)']]
              .map(([k, label]) => `<label class="field"><span>${label}</span><input name="${k}" type="number" step="0.01" min="0" value="${esc(p[k])}" class="input" /></label>`).join('')}
            <label class="field col-span-2"><span>Descontos por volume (inscritos:percentual, separados por vírgula)</span><input name="volumeDiscounts" value="${esc((p.volumeDiscounts || []).map((d) => d.from + ':' + d.pct).join(', '))}" class="input" placeholder="33:10, 65:15" /><span class="text-[11px] text-ink-400">O desconto vale só para os participantes a mais.</span></label>
          </div>
          <div class="mt-4 rounded-2xl border border-slate-200 p-4">
            <label class="flex items-start gap-3"><input type="checkbox" name="appRegEnabled" ${Number(p.appRegEnabled) ? 'checked' : ''} class="mt-1 w-5 h-5 accent-brand-600" />
              <span><b class="text-navy-800">Inscrição das equipes pelo app</b><span class="block text-xs text-ink-500 mt-1">Desligado, a opção fica escondida para todos. Ligado, os organizadores podem abrir inscrições; as equipes pagam no Pix da plataforma (abaixo) e você repassa ao organizador já sem a taxa do evento, em Repasses.</span></span></label>
            <div class="mt-3 grid grid-cols-2 gap-x-4">
              <label class="field col-span-2"><span>Chave Pix da plataforma</span><input name="adminPixKey" maxlength="77" value="${esc(p.adminPixKey || '')}" class="input" /></label>
              <label class="field"><span>Nome do recebedor</span><input name="adminPixName" maxlength="25" value="${esc(p.adminPixName || '')}" class="input" /></label>
              <label class="field"><span>Cidade do recebedor</span><input name="adminPixCity" maxlength="15" value="${esc(p.adminPixCity || '')}" class="input" /></label>
              <label class="field"><span>Acréscimo na taxa do evento (% das inscrições)</span><input name="onlineRegPct" type="number" step="0.01" min="0" value="${esc(p.onlineRegPct)}" class="input" /></label>
              <label class="field"><span>Acréscimo mínimo por vaga (R$)</span><input name="onlineRegMinPerTeam" type="number" step="0.01" min="0" value="${esc(p.onlineRegMinPerTeam)}" class="input" /></label>
            </div>
          </div>
          <button class="btn-primary mt-4">Salvar preços</button>
        </form>
        <form class="card p-6" data-form="profit">
          <h2 class="font-display text-lg font-bold text-navy-800">Simulação de lucro por mês</h2>
          <label class="field"><span>Eventos pagos por mês</span><input name="events" type="number" min="0" value="10" class="input" /></label>
          <label class="field"><span>Média de equipes por evento (esportes de equipe)</span><input name="teams" type="number" min="1" value="12" class="input" /></label>
          <label class="field"><span>Parte paga no cartão (%)</span><input name="cardShare" type="number" min="0" max="100" value="30" class="input" /></label>
          <div id="profit-result" class="mt-4 rounded-2xl bg-brand-50 p-4 text-sm text-navy-800">Toque em Calcular.</div>
          <button class="btn-primary mt-4 w-full">Calcular</button>
        </form>
      </div>` : ''}
      ${can('equipe') ? `<div class="card p-6 mt-4">
        <h2 class="font-display text-lg font-bold text-navy-800">Equipe da administração</h2>
        <p class="mt-1 text-sm text-ink-500">A pessoa cria a conta dela no app, com a senha dela. Depois você informa o e-mail aqui e escolhe as áreas que ela pode usar. Ninguém vê a senha de ninguém.</p>
        <div id="admin-team" class="mt-3 text-sm text-ink-500">Carregando...</div>
        <form data-form="adminTeam" class="mt-4 rounded-2xl border border-slate-200 p-4">
          <label class="field"><span>E-mail da conta</span><input name="email" type="email" required class="input" /></label>
          <div class="mt-2 grid sm:grid-cols-2 gap-2 text-sm">${TEAM_AREAS.filter(([k]) => k !== 'equipe' || (Store.session().organizer || {}).principal)
            .map(([k, label]) => `<label class="flex items-center gap-2"><input type="checkbox" name="perm_${k}" class="w-5 h-5 accent-brand-600" />${label}</label>`).join('')}</div>
          <button class="btn-primary mt-3">Dar acesso</button>
        </form>
      </div>` : ''}
      ${can('organizadores') ? `<div class="card p-6 mt-4">
        <h2 class="font-display text-lg font-bold text-navy-800">Organizadores</h2>
        <p class="mt-1 text-sm text-ink-500">Cadastro, aceite da LGPD, dias de teste e liberação de cada conta.</p>
        <div id="admin-orgs" class="mt-3 text-sm text-ink-500">${Store.isRemote() ? 'Carregando...' : 'No modo local não há contas de organizadores. Ligue o servidor para ver esta lista.'}</div>
      </div>` : ''}
      ${can('repasses') && Number(p.appRegEnabled) ? `<div class="card p-6 mt-4">
        <h2 class="font-display text-lg font-bold text-navy-800">Repasses das inscrições pelo app</h2>
        <p class="mt-1 text-sm text-ink-500">Por evento: o que entrou no Pix da plataforma, a taxa do evento descontada e o líquido a repassar ao organizador.</p>
        <div id="admin-payouts" class="mt-3 text-sm text-ink-500">${Store.isRemote() ? 'Carregando...' : 'No modo local, confirme os pagamentos na aba Inscrições de cada evento. Os repasses ficam no modo online.'}</div>
      </div>` : ''}
      ${can('eventos') ? `<div class="card p-6 mt-4">
        <h2 class="font-display text-lg font-bold text-navy-800">Eventos e pagamentos</h2>
        <p class="mt-1 text-sm text-ink-500">Toque em Abrir para ver tudo de qualquer evento: equipes, comissão técnica, jogos, estatísticas, relatório em PDF e certificados.</p>
        <div id="admin-list" class="mt-3 text-sm text-ink-500">Carregando...</div>
      </div>` : ''}`);
    if (can('mural')) MediaViews.loadAdminMural();
    if (can('eventos')) loadAdminList();
    if (can('organizadores')) loadAdminOrganizers();
    if (can('repasses') && Number(p.appRegEnabled)) loadAdminPayouts();
    if (can('equipe')) loadAdminTeam();
  }

  const TEAM_AREAS = [['organizadores', 'Organizadores'], ['eventos', 'Eventos e liberações'], ['precos', 'Tabela de preços e lucro'], ['repasses', 'Pagamentos e repasses'], ['mural', 'Mural (fotos e vídeos)'], ['equipe', 'Equipe da administração']];

  async function loadAdminTeam() {
    const box = document.getElementById('admin-team');
    if (!box) return;
    try {
      const res = await Store.adminListTeam();
      if (!document.getElementById('admin-team')) return;
      const names = Object.fromEntries(TEAM_AREAS);
      const me = (Store.session().organizer || {}).id;
      box.innerHTML = (res.team || []).map((m) => `<div class="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-100 px-3 py-2">
        <span><b class="text-navy-800">${esc(m.nome)}</b> <span class="text-xs text-ink-400">${esc(m.email)}</span>
          <span class="block text-xs">${m.principal ? 'Administrador principal (todas as áreas)' : m.permissoes.map((k) => esc(names[k] || k)).join(', ')}</span></span>
        ${m.principal || m.id === me ? '' : `<button class="btn-xs text-red-600" data-action="adminTeamRemove" data-arg="${esc(m.email)}">Tirar acesso</button>`}</div>`).join('') || '<p>Só você por enquanto.</p>';
    } catch (err) {
      box.innerHTML = `<span class="text-red-600">${esc(err.message)}</span>`;
    }
  }

  async function adminTeamSave(f) {
    const d = UI.formData(f);
    const perms = TEAM_AREAS.map(([k]) => k).filter((k) => d['perm_' + k]);
    if (!perms.length) { UI.toast('Escolha pelo menos uma área.', 'error'); return; }
    try { await Store.adminSetTeamMember(d.email, perms, false); UI.toast('Acesso salvo.', 'ok'); f.reset(); loadAdminTeam(); } catch (err) { UI.toast(err.message, 'error'); }
  }

  function adminTeamRemove(email) {
    UI.confirmBox(`Tirar o acesso de ${email} à administração? A conta continua existindo como organizador.`, async () => {
      try { await Store.adminSetTeamMember(email, [], true); UI.toast('Acesso retirado.', 'ok'); loadAdminTeam(); } catch (err) { UI.toast(err.message, 'error'); }
    }, 'Tirar acesso');
  }

  async function loadAdminPayouts() {
    const box = document.getElementById('admin-payouts');
    if (!box) return;
    try {
      const list = await Store.adminSettlements();
      if (!document.getElementById('admin-payouts')) return;
      if (!list.length) { box.innerHTML = '<p>Nenhuma inscrição pelo app até agora.</p>'; return; }
      box.innerHTML = list.map((s) => `<div class="mt-3 rounded-2xl border border-slate-200 p-4 text-ink-700">
        <div class="flex flex-wrap items-start justify-between gap-2">
          <div><b class="text-navy-800">${esc(s.nome)}</b><div class="text-xs text-ink-400">${esc(s.organizador)} ${s.contato ? '· ' + esc(s.contato) : ''}</div>
            <div class="text-xs text-ink-500 mt-1">Pix para repasse: ${s.pixRepasse ? esc(s.pixRepasse) + (s.pixNome ? ' (' + esc(s.pixNome) + ')' : '') : '<span class="text-red-600">não informado</span>'}</div></div>
          <div class="text-right"><p class="text-xs text-ink-400">Líquido a repassar</p><p class="font-display text-2xl font-extrabold text-navy-800">${money(s.liquido)}</p></div>
        </div>
        <div class="mt-2 grid sm:grid-cols-4 gap-2 text-xs">
          <span>Arrecadado: <b>${money(s.arrecadado)}</b> (${s.confirmadas} confirmada(s))</span>
          <span>Taxa a descontar agora: <b>${money(s.reterAgora)}</b></span>
          <span>Taxa já retida: ${money(s.taxaRetida)} de ${money(s.taxaEvento)}${s.cobertura ? (s.cobertura === 'teste' ? ' (teste grátis: só a taxa da inscrição pelo app)' : ' (evento isento: só a taxa da inscrição pelo app)') : ''}</span>
          <span>Já repassado: ${money(s.repassado)}</span>
        </div>
        ${s.devolver.length ? `<p class="mt-2 text-xs text-red-600">Devolver às equipes recusadas: ${s.devolver.map((d) => esc(d.equipe) + ' ' + money(d.valor)).join(', ')}</p>` : ''}
        <details class="mt-2"><summary class="cursor-pointer text-xs text-brand-700">Inscrições (${s.inscricoes}${s.aguardando ? ', ' + s.aguardando + ' aguardando conferência' : ''})</summary>
          <div class="mt-2 divide-y divide-slate-100">${s.registros.map((r) => `<div class="py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span><b>${esc(r.equipe)}</b> · ${money(r.valor)} · ${r.pagamento === 'confirmado' ? 'pagamento confirmado' : 'aguardando conferência'}${r.status === 'recusada' ? ' · recusada pelo organizador' : r.status === 'aprovada' ? ' · na tabela' : ''}</span>
            <span class="flex gap-2">${r.comprovante ? `<button class="btn-xs" data-action="adminReceipt" data-arg="${esc(s.id + '|' + r.id)}">Comprovante</button>` : ''}${r.pagamento !== 'confirmado' ? `<button class="btn-xs" data-action="adminConfirmPay" data-arg="${esc(r.id)}">Confirmar pagamento</button>` : ''}</span></div>`).join('')}</div>
        </details>
        ${s.liquido > 0 || s.reterAgora > 0 ? `<button class="btn-primary mt-3" data-action="adminPayout" data-arg="${esc(s.id + '|' + s.liquido)}">Registrar repasse de ${money(s.liquido)}</button>` : ''}
      </div>`).join('');
    } catch (err) {
      box.innerHTML = `<p class="text-red-600">${esc(err.message)}</p>`;
    }
  }

  function adminPayout(arg) {
    const [id, value] = String(arg).split('|');
    UI.confirmBox(`Confirmar que você fez o Pix de ${money(Number(value))} para o organizador? A taxa do evento fica descontada e quitada.`, async () => {
      try { await Store.adminPayout(id, Number(value), ''); UI.toast('Repasse registrado.'); loadAdminPayouts(); loadAdminList(); } catch (err) { UI.toast(err.message, 'error'); }
    }, 'Registrar repasse');
  }

  async function adminConfirmPay(id) {
    try { await Store.confirmPayment({ id: '' }, id, true); UI.toast('Pagamento confirmado.'); loadAdminPayouts(); } catch (err) { UI.toast(err.message, 'error'); }
  }

  async function adminReceipt(arg) {
    const [tid, rid] = String(arg).split('|');
    try { const item = await Store.registrationReceipt({ id: tid }, rid); if (item) Media.open(item, false); } catch (err) { UI.toast(err.message, 'error'); }
  }

  async function loadAdminOrganizers() {
    const box = document.getElementById('admin-orgs');
    if (!box) return;
    try {
      const res = await Api.post('adminListOrganizers', { token: Store.session().token });
      const rows = res.organizers || [];
      const d = (v) => (v ? UI.date(String(v).slice(0, 10)) : '-');
      box.innerHTML = rows.length ? `<div class="overflow-x-auto"><table class="tbl"><thead><tr><th>Organizador</th><th>Cadastro</th><th>LGPD</th><th>Teste</th><th>Eventos</th><th>Conta</th><th></th></tr></thead><tbody>
        ${rows.map((o) => `<tr><td><b>${esc(o.nome)}</b><div class="text-xs text-ink-400">${esc(o.email)}${o.telefone ? ' · ' + esc(o.telefone) : ''}</div>
          <div class="text-xs">${o.documento ? 'CPF/CNPJ ' + esc(o.documento) : '<span class="text-red-600">Sem CPF/CNPJ</span>'}${o.contasMesmoDocumento > 1 ? ` <span class="font-bold text-red-600">· mesmo documento em ${o.contasMesmoDocumento} contas</span>` : ''}${o.semGratis ? ' <span class="text-ink-500">· sem uso grátis</span>' : ''}</div></td>
          <td>${d(o.criadoEm)}</td><td>${o.consentimentoEm ? 'Aceito em ' + d(o.consentimentoEm) : '<span class="text-red-600">Sem aceite</span>'}</td>
          <td>${o.testeAtivo ? `${o.diasDeTeste} dia(s), até ${d(o.testeAte)}` : 'Encerrado'}</td><td>${o.eventos}</td><td>${o.ativo ? 'Ativa' : '<span class="text-red-600">Suspensa</span>'}</td>
          <td class="whitespace-nowrap"><button class="btn-xs" data-action="adminOrg" data-arg="${esc(o.id)}|dias|10">+10 dias de teste</button>
            ${o.testeAtivo ? `<button class="btn-xs" data-action="adminOrg" data-arg="${esc(o.id)}|fim|1">Encerrar teste</button>` : ''}
            ${o.papel === 'admin' ? '' : `<button class="btn-xs ${o.ativo ? 'text-red-600' : ''}" data-action="adminOrg" data-arg="${esc(o.id)}|ativo|${o.ativo ? '0' : '1'}">${o.ativo ? 'Suspender' : 'Reativar'}</button>`}</td></tr>`).join('')}
      </tbody></table></div>` : 'Nenhum organizador cadastrado ainda.';
    } catch (err) {
      box.innerHTML = `<span class="text-red-600">${esc(err.message)}</span>`;
    }
  }

  async function loadAdminList() {
    const box = document.getElementById('admin-list');
    try {
      const res = await Api.post('adminList', { token: Store.session().token });
      const rows = res.tournaments || [];
      box.innerHTML = rows.length ? `<div class="overflow-x-auto"><table class="tbl"><thead><tr><th>Evento</th><th>Organizador</th><th>Inscritos</th><th>Valor</th><th>Pago</th><th>Situação</th><th></th></tr></thead><tbody>
        ${rows.map((r) => `<tr><td><b>${esc(r.nome)}</b><div class="text-xs text-ink-400">${esc(UI.sport(r.esporte).name)} · ${esc(r.categoria)}</div></td><td>${esc(r.organizador)}<div class="text-xs text-ink-400">${esc(r.contato || '')}</div></td><td>${r.unidades}</td><td>${money(r.valor)}</td><td>${money(r.valorPago)}</td><td>${esc(({ gratis: 'Grátis', isento: 'Isento', pago: 'Pago', teste: 'Em teste', pendente: 'Pendente' })[r.pagamento] || r.pagamento)}</td>
          <td class="whitespace-nowrap"><a class="btn-xs" href="#/adm/t/${esc(r.id)}" title="Ver tudo do evento, relatório em PDF e certificados">Abrir</a> <button class="btn-xs" data-action="adminBilling" data-arg="${esc(r.id)}|pago">Marcar pago</button> <button class="btn-xs" data-action="adminBilling" data-arg="${esc(r.id)}|isento">Isentar</button> <button class="btn-xs" data-action="adminBilling" data-arg="${esc(r.id)}|pendente">Pendente</button></td></tr>`).join('')}
      </tbody></table></div>` : 'Nenhum evento cadastrado ainda.';
    } catch (err) {
      box.innerHTML = `<span class="text-red-600">${esc(err.message)}</span>`;
    }
  }

  function profit(form) {
    const d = UI.formData(form);
    const p = Store.pricing();
    const events = Number(d.events) || 0;
    const q = PricingEngine.quoteFor('coletivo', Number(d.teams) || 1, p);
    const cardShare = Math.min(100, Math.max(0, Number(d.cardShare) || 0)) / 100;
    const gross = q.total * events;
    const fees = gross * (cardShare * p.paymentFeeCard + (1 - cardShare) * p.paymentFeePix) / 100;
    const profitValue = gross - fees - Number(p.monthlyFixedCost);
    const be = PricingEngine.breakEven(q.total, p);
    document.getElementById('profit-result').innerHTML = `
      <p>Cada evento: <b>${q.free ? 'grátis' : money(q.total)}</b></p>
      <p>Faturamento no mês: <b>${money(gross)}</b></p>
      <p>Taxas de pagamento: ${money(fees)} · Custo fixo: ${money(p.monthlyFixedCost)}</p>
      <p class="mt-2 font-display text-xl font-extrabold ${profitValue >= 0 ? 'text-brand-700' : 'text-red-600'}">Lucro: ${money(profitValue)}</p>
      <p class="mt-1 text-xs text-ink-500">${be ? `Com eventos deste tamanho, ${be} evento(s) pago(s) por mês cobrem o custo fixo.` : ''} Impostos não estão incluídos (dependem de como você formalizar a empresa).</p>`;
  }

  return { homeEvents, saveAthleteData, privacy, loadAdminTeam, adminTeamSave, adminTeamRemove, trialBanner, documentBanner, checkDocument, showDocumentInUse, loadAdminOrganizers, loadAdminPayouts, adminPayout, adminConfirmPay, adminReceipt, home, publicTournaments, filterPublicSport, summaryBlocks, pricingPage, simulate, login, dashboard, athletesList, athlete, ranking, admin, loadAdminList, profit, page, tournamentCard };
})();
