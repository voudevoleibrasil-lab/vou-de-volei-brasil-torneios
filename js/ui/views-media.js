/*
 * Direitos: © Antero Consultoria e Registro de Marcas. Todos os direitos reservados.
 *
 * Fotos e vídeos de cada evento, árbitros, o mural dos eventos e o carrossel de fotos.
 */
const MediaViews = (() => {
  'use strict';

  const { esc } = UI;
  const ctx = () => TournamentViews.context();

  function save(t) {
    try { Store.save(t); } catch (err) { UI.toast('O aparelho ficou sem espaço para guardar isso. Use o modo online (servidor) para fotos e vídeos.', 'error'); return false; }
    return true;
  }

  // ------------------------------------------------------------------ fotos e vídeos do evento

  function lockedNote(what) {
    return `<div class="mb-4 rounded-2xl bg-sun-100 px-5 py-4 text-sm text-navy-800"><b>${esc(what)} faz parte dos recursos extras.</b> Fica liberado no período de teste e nos eventos pagos. Veja a aba Cobrança deste torneio.</div>`;
  }

  function fotosTab(t, readOnly) {
    const items = t.media || [];
    const owner = !readOnly && Store.premium(t);
    const locked = !readOnly && !owner ? lockedNote('A galeria de fotos e vídeos') : '';
    const tools = !owner ? locked : `<div class="flex flex-wrap items-center justify-between gap-3 mb-4">
        <p class="text-sm text-ink-500">As fotos aparecem aqui, no mural e no carrossel da plataforma quando o torneio é público. Todos podem baixar.</p>
        <div class="flex flex-wrap gap-2">
          <label class="btn-primary cursor-pointer">+ Fotos<input type="file" accept="image/*" multiple class="hidden" data-change="addPhotos" /></label>
          <button class="btn-outline" data-action="addVideo">+ Vídeo</button>
        </div>
      </div>`;
    if (!items.length) return tools + UI.empty('Nenhuma foto ou vídeo ainda', owner ? 'Adicione as fotos do evento. Vídeos podem ser um link do YouTube ou do Google Drive.' : 'Quando a organização publicar fotos e vídeos, eles aparecem aqui.');
    const photos = items.filter((m) => m.type === 'photo');
    const videos = items.filter((m) => m.type === 'video');
    const tile = (m) => {
      const v = m.type === 'video' ? Media.video(m.url) : null;
      const thumb = m.type === 'photo' ? Media.img(m.url, m.caption || 'Foto do evento', 'w-full h-full object-cover', 600)
        : (v && v.thumb ? `<img src="${esc(v.thumb)}" alt="" class="w-full h-full object-cover" loading="lazy" referrerpolicy="no-referrer" />` : '<span class="text-4xl">🎬</span>');
      return `<div class="relative group">
        <button class="block w-full aspect-square overflow-hidden rounded-2xl bg-slate-100 flex items-center justify-center" data-action="viewMedia" data-arg="${esc(m.id)}" aria-label="Abrir">${thumb}${m.type === 'video' ? '<span class="absolute inset-0 flex items-center justify-center"><span class="w-12 h-12 rounded-full bg-black/60 text-white text-xl flex items-center justify-center">▶</span></span>' : ''}</button>
        ${m.caption ? `<p class="mt-1 text-xs text-ink-500 truncate">${esc(m.caption)}</p>` : ''}
        ${owner ? `<button class="absolute top-2 right-2 w-8 h-8 rounded-full bg-white/90 text-red-600 shadow" data-action="removeMedia" data-arg="${esc(m.id)}" aria-label="Remover">×</button>` : ''}
      </div>`;
    };
    return `${tools}
      ${photos.length ? `<h2 class="font-display text-xl font-bold text-navy-800 mb-3">Fotos <span class="text-ink-400 text-base">(${photos.length})</span></h2>
        <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">${photos.map(tile).join('')}</div>` : ''}
      ${videos.length ? `<h2 class="mt-8 font-display text-xl font-bold text-navy-800 mb-3">Vídeos <span class="text-ink-400 text-base">(${videos.length})</span></h2>
        <div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">${videos.map(tile).join('')}</div>` : ''}`;
  }

  async function addPhotos(input) {
    const c = ctx();
    if (!c || c.readOnly) return;
    const files = Array.from(input.files || []);
    input.value = '';
    if (!files.length) return;
    const t = c.t;
    t.media = t.media || [];
    let ok = 0;
    for (let i = 0; i < files.length; i++) {
      UI.toast(`Enviando foto ${i + 1} de ${files.length}...`);
      try {
        const item = await Media.store(files[i], 'photo', t.id);
        t.media.push({ id: TournamentEngine.uid('md'), type: 'photo', url: item.url, downloadUrl: item.downloadUrl, name: item.name, caption: '', addedAt: new Date().toISOString() });
        ok++;
      } catch (err) { UI.toast(files[i].name + ': ' + err.message, 'error'); }
    }
    if (ok && save(t)) { UI.toast(ok + ' foto(s) adicionada(s).', 'ok'); TournamentViews.refresh(); }
  }

  function videoModal() {
    const c = ctx();
    if (!c || c.readOnly) return;
    UI.modal('Adicionar vídeo', `
      <form data-form="video" data-tid="${esc(c.t.id)}" class="space-y-1">
        <label class="field"><span>Link do YouTube ou do Google Drive</span><input name="link" type="url" inputmode="url" class="input" placeholder="https://..." /></label>
        <p class="text-xs text-ink-500">Ou envie um vídeo curto (até 10 MB no modo online):</p>
        ${TournamentViews.fileSlot('videoFile', 'Arquivo de vídeo', null, 'video', 'Vídeos maiores: publique no YouTube ou no Drive e cole o link acima.')}
        <label class="field"><span>Legenda (opcional)</span><input name="caption" maxlength="120" class="input" /></label>
        <div class="pt-3 flex justify-end"><button class="btn-primary">Adicionar</button></div>
      </form>`);
  }

  function saveVideo(formEl) {
    const c = ctx();
    const d = UI.formData(formEl);
    const file = TournamentViews.parseItem(d.videoFile);
    const link = Media.safeUrl(d.link);
    if (d.link && !link) { UI.toast('O link precisa começar com https://', 'error'); return; }
    if (!link && !file) { UI.toast('Cole um link ou envie um arquivo de vídeo.', 'error'); return; }
    const t = c.t;
    t.media = t.media || [];
    t.media.push({ id: TournamentEngine.uid('md'), type: 'video', url: link || file.url, downloadUrl: file ? file.downloadUrl : '', name: file ? file.name : '', caption: d.caption || '', addedAt: new Date().toISOString() });
    if (save(t)) { UI.closeModal(); TournamentViews.refresh(); UI.toast('Vídeo adicionado.', 'ok'); }
  }

  function viewMedia(id) {
    const c = ctx();
    const m = (c.t.media || []).find((x) => x.id === id);
    if (!m) return;
    const v = m.type === 'video' ? Media.video(m.url) : null;
    const canDownload = m.type === 'photo' || (v && v.kind === 'file') || (v && v.provider === 'Google Drive');
    const body = m.type === 'photo'
      ? `<div class="flex justify-center">${Media.img(m.url, m.caption || 'Foto do evento', 'max-h-[70vh] w-auto rounded-2xl', 1600)}</div>`
      : Media.videoPlayer(m.url);
    UI.modal(m.caption || (m.type === 'photo' ? 'Foto' : 'Vídeo'), `${body}
      <div class="mt-4 flex flex-wrap justify-end gap-2">
        ${canDownload ? `<button class="btn-primary" data-action="downloadMedia" data-arg="${esc(m.id)}">Baixar</button>` : ''}
        ${v && v.provider === 'YouTube' ? `<a class="btn-outline" href="${esc(Media.safeUrl(m.url))}" target="_blank" rel="noopener noreferrer">Abrir no YouTube</a>` : ''}
      </div>`, { wide: true });
  }

  function downloadMedia(id) {
    const m = (ctx().t.media || []).find((x) => x.id === id);
    if (m) Media.open(m, true);
  }

  function removeMedia(id) {
    const c = ctx();
    if (!c || c.readOnly) return;
    UI.confirmBox('Remover este item da galeria?', () => {
      c.t.media = (c.t.media || []).filter((x) => x.id !== id);
      if (save(c.t)) TournamentViews.refresh();
    }, 'Remover');
  }

  // ------------------------------------------------------------------ árbitros

  // Resumo da taxa de arbitragem (só organizador e administração): valor por jogo, quem paga e o total previsto.
  function refereeFeeCard(t, readOnly) {
    const rf = TournamentEngine.refereeFee(t);
    const money = UI.money;
    const label = UI.sportOf(t).teamLabel.toLowerCase();
    if (!rf) {
      return readOnly ? '' : `<div class="card p-5 mb-4 flex flex-wrap items-center justify-between gap-3">
        <p class="text-sm text-ink-600"><b class="text-navy-800">Taxa de arbitragem</b><span class="block text-xs text-ink-500">Nenhuma taxa informada. Você pode pôr o valor por jogo e quem paga no cadastro do torneio.</span></p>
        <a class="btn-outline" href="#/editar/${esc(t.id)}">Informar taxa</a></div>`;
    }
    const cells = [
      ['Por jogo', money(rf.perMatch)],
      rf.perTeam ? ['Cada ' + label + ' paga', money(rf.perTeam) + ' por jogo'] : null,
      !readOnly && rf.games ? ['Total previsto', `${money(rf.total)} <span class="text-xs font-normal text-ink-500">(${rf.games} jogo${rf.games > 1 ? 's' : ''})</span>`] : null
    ].filter(Boolean);
    return `<div class="card p-5 mb-4">
      <div class="flex flex-wrap items-start justify-between gap-3">
        <div><h2 class="font-display text-lg font-bold text-navy-800">Taxa de arbitragem</h2><p class="text-sm text-ink-500">${esc(rf.payerLabel)}${rf.note ? '. ' + esc(rf.note) : ''}</p></div>
        ${readOnly ? '' : `<a class="btn-xs" href="#/editar/${esc(t.id)}">Alterar</a>`}
      </div>
      <dl class="mt-3 grid grid-cols-2 sm:grid-cols-3 gap-3">${cells.map(([k, v]) => `<div class="rounded-2xl bg-slate-50 px-4 py-3"><dt class="text-xs font-bold uppercase tracking-wide text-ink-400">${esc(k)}</dt><dd class="mt-1 font-display text-lg font-bold text-navy-800">${v}</dd></div>`).join('')}</dl>
    </div>`;
  }

  // mode 'public': a taxa de arbitragem não aparece (as equipes recebem pelo arquivo do evento).
  function arbitrosTab(t, readOnly, mode) {
    const refs = t.referees || [];
    const owner = !readOnly && Store.premium(t);
    const tools = owner ? `<div class="flex flex-wrap items-center justify-between gap-3 mb-4"><p class="text-sm text-ink-500">Árbitros, assistentes (bandeiras), mesários e apontadores do evento: nome, função, foto e descrição. Valem também para os certificados.</p><button class="btn-primary" data-action="editReferee">+ Árbitro</button></div>` : (!readOnly ? lockedNote('O cadastro de árbitros') : '');
    const fee = mode === 'public' ? '' : refereeFeeCard(t, readOnly);
    if (!refs.length) return fee + tools + UI.empty('Nenhum árbitro cadastrado', owner ? 'Cadastre a arbitragem do evento para aparecer na página pública.' : 'A organização ainda não publicou a arbitragem.');
    return `${fee}${tools}<div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">${refs.map((r) => `
      <div class="card p-5 flex gap-4">
        <span class="w-20 h-20 shrink-0 rounded-2xl bg-slate-100 overflow-hidden flex items-center justify-center text-3xl">${r.photo && r.photo.url ? Media.img(r.photo.url, r.name, 'w-full h-full object-cover', 300) : '🧑‍⚖️'}</span>
        <div class="min-w-0">
          <h3 class="font-display text-lg font-bold text-navy-800 leading-tight">${esc(r.name)}</h3>
          ${r.role ? `<p class="text-xs font-bold uppercase tracking-wide text-brand-600 mt-1">${esc(r.role)}</p>` : ''}
          ${r.description ? `<p class="mt-2 text-sm text-ink-600 whitespace-pre-line">${esc(r.description)}</p>` : ''}
          ${owner ? `<div class="mt-3 flex gap-2"><button class="btn-xs" data-action="editReferee" data-arg="${esc(r.id)}">Editar</button><button class="btn-xs text-red-600" data-action="removeReferee" data-arg="${esc(r.id)}">Remover</button></div>` : ''}
        </div>
      </div>`).join('')}</div>`;
  }

  function refereeModal(id) {
    const c = ctx();
    if (!c || c.readOnly) return;
    const r = (c.t.referees || []).find((x) => x.id === id) || { id: '', name: '', role: '', description: '', photo: null };
    UI.modal(id ? 'Editar árbitro' : 'Novo árbitro', `
      <form data-form="referee" data-id="${esc(r.id)}" data-tid="${esc(c.t.id)}" class="space-y-1">
        <label class="field"><span>Nome</span><input name="name" required value="${esc(r.name)}" class="input" /></label>
        <label class="field"><span>Função</span><input name="role" value="${esc(r.role)}" class="input" list="referee-roles" placeholder="Ex.: Árbitro(a) principal, assistente (bandeira), mesário(a)" /></label>
        <datalist id="referee-roles">${TournamentCertificate.REFEREE_ROLES.map((x) => `<option value="${esc(x)}"></option>`).join('')}</datalist>
        ${TournamentViews.fileSlot('refPhoto', 'Foto', r.photo, 'avatar', '')}
        <label class="field"><span>Descrição</span><textarea name="description" rows="3" class="input" placeholder="Experiência, federação, certificações...">${esc(r.description)}</textarea></label>
        <div class="pt-3 flex justify-end"><button class="btn-primary">Salvar</button></div>
      </form>`);
  }

  function saveReferee(formEl) {
    const c = ctx();
    const d = UI.formData(formEl);
    if (!d.name) { UI.toast('Informe o nome.', 'error'); return; }
    const t = c.t;
    t.referees = t.referees || [];
    const id = formEl.dataset.id;
    const r = id ? t.referees.find((x) => x.id === id) : { id: TournamentEngine.uid('rf') };
    Object.assign(r, { name: d.name, role: d.role || '', description: d.description || '', photo: TournamentViews.parseItem(d.refPhoto) });
    if (!id) t.referees.push(r);
    if (save(t)) { UI.closeModal(); TournamentViews.refresh(); UI.toast('Árbitro salvo.', 'ok'); }
  }

  function removeReferee(id) {
    const c = ctx();
    UI.confirmBox('Remover este árbitro?', () => {
      c.t.referees = (c.t.referees || []).filter((x) => x.id !== id);
      if (save(c.t)) TournamentViews.refresh();
    }, 'Remover');
  }

  // ------------------------------------------------------------------ carrossel e mural

  /*
   * Fotos de todos os torneios públicos, as mais recentes primeiro. Cada foto leva o que a
   * identifica no carrossel: evento, modalidade, categoria, data, local e a legenda.
   */
  function photosOf(list, limit) {
    const out = [];
    list.forEach((t) => {
      const s = UI.sportOf(t);
      (t.photos || (t.media || []).filter((m) => m.type === 'photo')).forEach((m) => out.push({
        url: m.url, caption: m.caption, addedAt: m.addedAt || '', tid: t.id, tname: t.name,
        sport: s.emoji + ' ' + s.name, category: t.category || '', date: t.startDate || '', location: t.location || ''
      }));
    });
    out.sort((a, b) => String(b.addedAt).localeCompare(String(a.addedAt)));
    return out.slice(0, limit || 24);
  }

  // Fotos que a administração publicou no mural da plataforma, no mesmo formato do carrossel.
  function platformPhotos() {
    return Store.platformMural().filter((m) => m.type === 'photo')
      .map((m) => ({ url: m.url, caption: m.caption, addedAt: m.addedAt || '', tid: '', tname: APP_CONFIG.appName, sport: 'Mural da plataforma', date: String(m.addedAt || '').slice(0, 10) }));
  }

  // Linha que identifica a foto: "⚽ Futebol · Masculino · 12/01/2027 · Arena Central".
  function photoInfo(p) {
    return [p.sport, p.category && p.category !== 'Livre' ? p.category : '', p.date ? UI.date(p.date) : '', p.location]
      .filter(Boolean).map(esc).join(' · ');
  }

  function carousel(photos) {
    if (!photos.length) return '';
    const total = photos.length;
    return `<div class="relative rounded-3xl overflow-hidden bg-navy-900 shadow-card" data-carousel>
      <div class="flex overflow-x-auto snap-x snap-mandatory no-scrollbar scroll-smooth" data-track>
        ${photos.map((p, i) => `<a href="${p.tid ? '#/p/' + esc(p.tid) + '/fotos' : '#/mural'}" class="relative shrink-0 w-full snap-center block" aria-label="${esc(p.tname + (p.caption ? ': ' + p.caption : ''))}">
          ${Media.img(p.url, p.caption || p.tname, 'w-full h-60 sm:h-[26rem] object-cover', 1600)}
          ${total > 1 ? `<span class="absolute top-3 right-3 rounded-full bg-black/55 px-2.5 py-1 text-xs font-bold text-white">${i + 1}/${total}</span>` : ''}
          <span class="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/50 to-transparent px-5 pt-12 pb-4 text-white">
            <span class="block font-display font-bold text-lg leading-tight">${esc(p.tname)}</span>
            ${photoInfo(p) ? `<span class="block text-xs font-semibold text-white/85 mt-0.5">${photoInfo(p)}</span>` : ''}
            ${p.caption ? `<span class="block text-sm text-white/90 mt-1">${esc(p.caption)}</span>` : ''}
          </span></a>`).join('')}
      </div>
      ${total > 1 ? `<button class="absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/85 text-navy-800 text-xl shadow" data-action="carousel" data-arg="-1" aria-label="Anterior">‹</button>
      <button class="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-white/85 text-navy-800 text-xl shadow" data-action="carousel" data-arg="1" aria-label="Próxima">›</button>` : ''}
    </div>`;
  }

  function step(track, dir) {
    const w = track.clientWidth || 1;
    const max = track.scrollWidth - w;
    let next = track.scrollLeft + dir * w;
    if (next > max + 4) next = 0;
    if (next < -4) next = max;
    if (track.scrollTo) track.scrollTo({ left: next, behavior: 'smooth' }); else track.scrollLeft = next;
  }

  function carouselStep(dir, el) {
    const box = el && el.closest('[data-carousel]');
    const track = box && box.querySelector('[data-track]');
    if (track) { box.dataset.touched = String(Date.now()); step(track, Number(dir) || 1); }
  }

  // Passa as fotos sozinho a cada 5 segundos (pausa por 10 s depois de um toque).
  let timer = null;
  function startAutoplay() {
    if (timer || typeof window === 'undefined') return;
    timer = setInterval(() => {
      if (document.hidden) return;
      document.querySelectorAll('[data-carousel]').forEach((box) => {
        if (Date.now() - Number(box.dataset.touched || 0) < 10000) return;
        const track = box.querySelector('[data-track]');
        if (track && track.children.length > 1) step(track, 1);
      });
    }, 5000);
  }

  function muralCard(t) {
    const s = UI.sportOf(t);
    const cover = (t.banner && t.banner.url) || (t.cover || '');
    const logo = (t.logo && t.logo.url) || '';
    return `<a href="#/p/${esc(t.id)}" class="card card-hover overflow-hidden block">
      <div class="h-32 bg-gradient-to-br from-navy-800 to-brand-600 flex items-center justify-center text-5xl">${cover ? Media.img(cover, '', 'w-full h-32 object-cover', 900) : s.emoji}</div>
      <div class="p-5 flex gap-3">
        ${logo ? `<span class="w-12 h-12 -mt-10 shrink-0 rounded-2xl bg-white shadow-card overflow-hidden">${Media.img(logo, '', 'w-full h-full object-cover', 160)}</span>` : ''}
        <div class="min-w-0">
          <div class="flex flex-wrap items-center gap-2">${UI.statusChip(t.status)}<span class="chip">${s.emoji} ${esc(s.name)}</span></div>
          <h3 class="mt-2 font-display text-lg font-bold text-navy-800 leading-tight">${esc(t.name)}</h3>
          <p class="mt-1 text-xs text-ink-500">${t.startDate ? '📅 ' + UI.date(t.startDate) : ''}${t.location ? ' · 📍 ' + esc(t.location) : ''}</p>
        </div>
      </div></a>`;
  }

  async function mural(view) {
    view.innerHTML = SiteViews.page('Mural dos eventos', 'As fotos passam sozinhas; cada uma mostra de qual evento é, a modalidade, a data e o local.', '<div id="mural-body"><p class="text-ink-500">Carregando...</p></div>');
    const box = document.getElementById('mural-body');
    try {
      const list = await Store.publicList();
      const photos = platformPhotos().concat(photosOf(list, 24)).slice(0, 36);
      const videos = Store.platformMural().filter((m) => m.type === 'video');
      const sorted = list.slice().sort((a, b) => String(b.startDate || '').localeCompare(String(a.startDate || '')));
      box.innerHTML = (photos.length ? carousel(photos) : '')
        + (videos.length ? `<h2 class="mt-8 mb-3 font-display text-xl font-bold text-navy-800">Vídeos</h2><div class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">${videos.map((m) => platformTile(m, false)).join('')}</div>` : '')
        + (sorted.length ? `<div class="${photos.length ? 'mt-8' : ''} grid sm:grid-cols-2 lg:grid-cols-3 gap-4">${sorted.map(muralCard).join('')}</div>`
          : (photos.length || videos.length ? '' : UI.empty('O mural está vazio', 'Quando os organizadores publicarem torneios e fotos, eles aparecem aqui.')));
      startAutoplay();
    } catch (err) {
      box.innerHTML = `<p class="text-red-600">${esc(err.message)}</p>`;
    }
  }

  // Na página inicial: carrossel e os eventos mais recentes, se houver.
  async function homeMural(el) {
    if (!el) return;
    try {
      const list = await Store.publicList();
      const photos = platformPhotos().concat(photosOf(list, 12)).slice(0, 16);
      if (!list.length && !photos.length) return;
      const recent = list.slice(0, 3);
      el.innerHTML = `<section class="max-w-6xl mx-auto px-4 sm:px-6 py-10">
        <div class="flex items-end justify-between gap-4 mb-5"><div><p class="eyebrow">Mural</p><h2 class="font-display text-2xl sm:text-3xl font-extrabold text-navy-800">Eventos e fotos</h2></div><a href="#/mural" class="btn-outline">Ver mural</a></div>
        ${carousel(photos)}
        ${recent.length ? `<div class="${photos.length ? 'mt-6' : ''} grid sm:grid-cols-2 lg:grid-cols-3 gap-4">${recent.map(muralCard).join('')}</div>` : ''}
      </section>`;
      startAutoplay();
    } catch (e) { /* a página inicial funciona sem o mural */ }
  }

  // ------------------------------------------------------------------ mural da plataforma (ADM)
  // A administração publica fotos e vídeos direto no mural e no carrossel da página inicial.

  function platformTile(m, removable) {
    const v = m.type === 'video' ? Media.video(m.url) : null;
    const thumb = m.type === 'photo' ? Media.img(m.url, m.caption || 'Foto', 'w-full h-full object-cover', 600)
      : (v && v.thumb ? `<img src="${esc(v.thumb)}" alt="" class="w-full h-full object-cover" loading="lazy" referrerpolicy="no-referrer" />` : '<span class="text-4xl">🎬</span>');
    return `<div class="relative">
      <button class="block w-full aspect-square overflow-hidden rounded-2xl bg-slate-100 flex items-center justify-center" data-action="viewPlatformMedia" data-arg="${esc(m.id)}" aria-label="Abrir">${thumb}${m.type === 'video' ? '<span class="absolute inset-0 flex items-center justify-center"><span class="w-12 h-12 rounded-full bg-black/60 text-white text-xl flex items-center justify-center">▶</span></span>' : ''}</button>
      ${m.caption ? `<p class="mt-1 text-xs text-ink-500 truncate">${esc(m.caption)}</p>` : ''}
      ${removable ? `<button class="absolute top-2 right-2 w-8 h-8 rounded-full bg-white/90 text-red-600 shadow" data-action="removePlatformMedia" data-arg="${esc(m.id)}" aria-label="Remover">×</button>` : ''}
    </div>`;
  }

  function adminMuralCard() {
    return `<div class="card p-6 mb-4">
      <div class="flex flex-wrap items-start justify-between gap-3">
        <div><h2 class="font-display text-lg font-bold text-navy-800">Mural da plataforma</h2>
          <p class="mt-1 text-sm text-ink-500">Fotos e vídeos postados aqui aparecem na hora no Mural e no carrossel da página inicial.</p></div>
        <div class="flex flex-wrap gap-2">
          <label class="btn-primary cursor-pointer">+ Fotos<input type="file" accept="image/*" multiple class="hidden" data-change="addPlatformPhotos" /></label>
          <button class="btn-outline" data-action="addPlatformVideo">+ Vídeo</button>
        </div>
      </div>
      <label class="field mt-3"><span>Legenda das próximas fotos (obrigatória: de que evento é, onde e quando)</span><input id="mural-caption" maxlength="120" class="input" placeholder="Ex.: Final do Torneio de Verão · Arena Central · jan/2027" /></label>
      <div id="admin-mural" class="mt-3 text-sm text-ink-500">Carregando...</div>
    </div>`;
  }

  async function loadAdminMural() {
    const box = document.getElementById('admin-mural');
    if (!box) return;
    try { await Store.publicList(); } catch (e) { /* mostra o que já se sabe */ }
    const items = Store.platformMural();
    box.innerHTML = items.length
      ? `<div class="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-6 gap-3">${items.slice().reverse().map((m) => platformTile(m, true)).join('')}</div>
         <p class="mt-2 text-[11px] text-ink-400">${items.length} item(ns). O mural guarda os ${Store.MURAL_LIMIT} mais recentes.</p>`
      : '<p>Nada postado ainda. Toque em + Fotos ou + Vídeo.</p>';
  }

  async function saveMural(items, okText) {
    try { await Store.adminSetMural(items); UI.toast(okText, 'ok'); } catch (err) { UI.toast(err.message, 'error'); }
    loadAdminMural();
  }

  async function addPlatformPhotos(input) {
    const files = Array.from(input.files || []);
    input.value = '';
    if (!files.length) return;
    const captionEl = document.getElementById('mural-caption');
    const caption = captionEl ? captionEl.value.trim() : '';
    // Toda foto do mural precisa dizer de onde é: sem legenda, nada sobe.
    if (!caption) { UI.toast('Escreva a legenda (de que evento é a foto) antes de escolher as fotos.', 'error'); if (captionEl) captionEl.focus(); return; }
    const items = Store.platformMural().slice();
    let ok = 0;
    for (let i = 0; i < files.length; i++) {
      UI.toast(`Enviando foto ${i + 1} de ${files.length}...`);
      try {
        const item = await Media.store(files[i], 'photo', '');
        items.push({ id: TournamentEngine.uid('mu'), type: 'photo', url: item.url, downloadUrl: item.downloadUrl || '', caption, addedAt: new Date().toISOString() });
        ok++;
      } catch (err) { UI.toast(files[i].name + ': ' + err.message, 'error'); }
    }
    if (ok) await saveMural(items, ok + ' foto(s) no mural.');
  }

  function platformVideoModal() {
    UI.modal('Vídeo no mural', `
      <form data-form="platformVideo" data-tid="" class="space-y-1">
        <label class="field"><span>Link do YouTube ou do Google Drive</span><input name="link" type="url" inputmode="url" class="input" placeholder="https://..." /></label>
        <p class="text-xs text-ink-500">Ou envie um vídeo curto (até 10 MB):</p>
        ${TournamentViews.fileSlot('videoFile', 'Arquivo de vídeo', null, 'video', 'Vídeos maiores: publique no YouTube ou no Drive e cole o link acima.')}
        <label class="field"><span>Legenda (opcional)</span><input name="caption" maxlength="120" class="input" /></label>
        <div class="pt-3 flex justify-end"><button class="btn-primary">Publicar no mural</button></div>
      </form>`);
  }

  async function savePlatformVideo(formEl) {
    const d = UI.formData(formEl);
    const file = TournamentViews.parseItem(d.videoFile);
    const link = Media.safeUrl(d.link);
    if (d.link && !link) { UI.toast('O link precisa começar com https://', 'error'); return; }
    if (!link && !file) { UI.toast('Cole um link ou envie um arquivo de vídeo.', 'error'); return; }
    const items = Store.platformMural().slice();
    items.push({ id: TournamentEngine.uid('mu'), type: 'video', url: link || file.url, downloadUrl: file ? file.downloadUrl || '' : '', caption: d.caption || '', addedAt: new Date().toISOString() });
    UI.closeModal();
    await saveMural(items, 'Vídeo no mural.');
  }

  function removePlatformMedia(id) {
    UI.confirmBox('Tirar este item do mural?', () => saveMural(Store.platformMural().filter((m) => m.id !== id), 'Item retirado.'), 'Tirar');
  }

  function viewPlatformMedia(id) {
    const m = Store.platformMural().find((x) => x.id === id);
    if (!m) return;
    const v = m.type === 'video' ? Media.video(m.url) : null;
    const body = m.type === 'photo'
      ? `<div class="flex justify-center">${Media.img(m.url, m.caption || 'Foto', 'max-h-[70vh] w-auto rounded-2xl', 1600)}</div>`
      : Media.videoPlayer(m.url);
    UI.modal(m.caption || (m.type === 'photo' ? 'Foto' : 'Vídeo'), `${body}
      <div class="mt-4 flex flex-wrap justify-end gap-2">
        ${m.type === 'photo' || (v && v.kind === 'file') ? `<button class="btn-primary" data-action="downloadPlatformMedia" data-arg="${esc(m.id)}">Baixar</button>` : ''}
      </div>`, { wide: true });
  }

  function downloadPlatformMedia(id) {
    const m = Store.platformMural().find((x) => x.id === id);
    if (m) Media.open(m, true);
  }

  return { adminMuralCard, loadAdminMural, addPlatformPhotos, platformVideoModal, savePlatformVideo, removePlatformMedia, viewPlatformMedia, downloadPlatformMedia, fotosTab, addPhotos, videoModal, saveVideo, viewMedia, downloadMedia, removeMedia, arbitrosTab, refereeModal, saveReferee, removeReferee, carousel, carouselStep, photosOf, mural, homeMural };
})();
