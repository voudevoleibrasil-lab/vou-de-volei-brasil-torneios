/*
 * Direitos: © Antero Consultoria e Registro de Marcas. Todos os direitos reservados.
 *
 * Telas do torneio: criar/editar, gerenciar (equipes, sorteio, jogos, tabela, chave, atletas, destaques, cobrança) e a página pública.
 */
const TournamentViews = (() => {
  'use strict';

  const { esc, money, num } = UI;
  const E = TournamentEngine;
  let ctx = null; // { t, readOnly, tab, base }

  // ------------------------------------------------------------------ criar / editar

  function defaults(sportId) {
    const s = UI.sport(sportId);
    const sets = s.sets || {};
    const f = (s.formations || [])[0];
    return {
      id: E.uid('t'), name: '', sport: s.id, formation: f ? f.id : '', teamSize: f ? f.size : 0, category: 'Livre', gender: '', ageGroup: '', format: 'grupos', status: 'rascunho', public: true, eventType: '', eventTypeOther: '',
      settings: { turns: 1, groupCount: 2, qualifiersPerGroup: 2, thirdPlace: true, seeding: 'cabecas', bestOf: sets.bestOf || '', pointsPerSet: sets.pointsPerSet || '', tieBreakPoints: sets.tieBreakPoints || '', superTieBreak: false, matchDuration: '', customPoints: false, winPts: '', drawPts: '', lossPts: '' },
      location: '', mapsUrl: '', startDate: '', startTime: '', endDate: '', description: '', entryFee: '', contact: '',
      logo: null, banner: null, regulation: null,
      responsible: { name: '', phone: '', whatsapp: '', email: '', showPublic: true },
      registration: { enabled: false, fee: '', maxTeams: '', deadline: '', pixKey: '', pixName: '', pixCity: '', instructions: '' },
      referees: [], media: [],
      teams: [], groups: [], matches: [], billing: { status: 'pendente', paidAmount: 0 }
    };
  }

  // Campos de arquivo do formulário: a escolha sobe na hora e o link fica guardado num campo escondido.
  function fileSlot(name, label, item, kind, hint) {
    const accept = kind === 'pdf' ? 'application/pdf' : kind === 'video' ? 'video/*' : 'image/*';
    const preview = item && item.url
      ? (kind === 'pdf' ? `<a href="${esc(Media.pdfViewUrl(item))}" target="_blank" rel="noopener" class="text-sm font-semibold text-brand-700 underline">📄 ${esc(item.name || 'Regulamento.pdf')}</a>` : Media.img(item.url, label, kind === 'banner' ? 'w-full h-24 object-cover rounded-xl' : 'w-16 h-16 object-cover rounded-xl', 600))
      : '<span class="text-xs text-ink-400">Nenhum arquivo</span>';
    return `<div class="field">
      <span>${esc(label)}</span>
      <input type="hidden" name="${name}" value="${esc(item ? JSON.stringify(item) : '')}" />
      <div class="flex flex-wrap items-center gap-3" data-preview="${name}">${preview}</div>
      <div class="mt-2 flex flex-wrap gap-2">
        <label class="btn-xs cursor-pointer">Escolher arquivo<input type="file" accept="${accept}" class="hidden" data-change="pickFile" data-target="${name}" data-kind="${kind}" /></label>
        <button type="button" class="btn-xs" data-action="clearFile" data-arg="${name}">Remover</button>
      </div>
      ${hint ? `<p class="mt-1 text-[11px] text-ink-400">${esc(hint)}</p>` : ''}
    </div>`;
  }

  // Naipe e faixa de idade (as mesmas para todos os esportes).
  function categoryFields(t) {
    const c = SportsRules.categoryOf(t);
    const opts = (list, current, empty) => `<option value="">${empty}</option>` + list.map((x) => `<option ${x === current ? 'selected' : ''}>${esc(x)}</option>`).join('');
    return `<label class="field"><span>Naipe</span><select name="gender" class="input">${opts(SportsRules.GENDERS, c.gender, 'Livre (sem naipe)')}</select></label>
      <label class="field"><span>Categoria de idade</span><select name="ageGroup" class="input">${opts(SportsRules.AGE_GROUPS, c.ageGroup, 'Livre (sem idade)')}</select></label>
      <p class="sm:col-span-2 -mt-1 mb-2 text-[11px] text-ink-400">A idade é conferida pela data de nascimento, com a idade que o atleta completa no ano do evento: Sub-15 vai até 14 anos; Master 40+ é de 40 anos em diante. Para várias categorias no mesmo evento, crie um evento para cada uma.</p>`;
  }

  function formationOptions(s, current) {
    return (s.formations || []).map((f) => `<option value="${esc(f.id)}" ${f.id === current ? 'selected' : ''}>${esc(f.label)}</option>`).join('');
  }

  function presetOptions(s, st) {
    const list = s.setPresets || [];
    const match = list.find((p) => Number(p.bestOf) === Number(st.bestOf) && Number(p.pointsPerSet) === Number(st.pointsPerSet) && Number(p.tieBreakPoints) === Number(st.tieBreakPoints) && !!p.superTieBreak === !!st.superTieBreak);
    return list.map((p) => `<option value="${esc(p.id)}" ${match && match.id === p.id ? 'selected' : ''}>${esc(p.label)}</option>`).join('') + `<option value="" ${match ? '' : 'selected'}>Personalizado</option>`;
  }

  function pointsRuleText(s) {
    return s.rulesNote.split('. ').slice(0, 2).join('. ').replace(/\.?$/, '.');
  }

  function form(view, query, id) {
    if (!Store.isLogged()) { location.hash = '#/entrar'; return; }
    const params = new URLSearchParams(query || '');
    const editing = id ? Store.get(id) : null;
    if (id && !editing) { view.innerHTML = SiteViews.page('Editar evento', '', UI.empty('Evento não encontrado', 'Ele pode ter sido apagado.', '<a href="#/painel" class="btn-primary">Meus eventos</a>')); return; }
    if (editing && isClosed(editing)) {
      view.innerHTML = SiteViews.page('Editar evento', editing.name, UI.empty('Este evento já terminou', 'Eventos encerrados não podem mais ser editados, para o resultado, o relatório e os certificados ficarem como foram.', `<a href="#/t/${esc(editing.id)}" class="btn-primary">Voltar ao evento</a>`));
      return;
    }
    const t = editing || defaults(params.get('esporte') || 'futebol');
    const s = UI.sportOf(t);
    const st = t.settings || {};
    const rp = t.responsible || {};
    const rg = t.registration || {};
    const locked = editing && (t.matches || []).length;
    const pr = Store.pricing();
    view.innerHTML = SiteViews.page(editing ? 'Editar evento' : 'Criar evento', editing ? t.name : 'Comece pelo esporte. Tudo pode ser ajustado depois.', `
      <form class="grid lg:grid-cols-3 gap-4" data-form="tournament" data-id="${editing ? esc(t.id) : ''}" data-tid="${esc(t.id)}">
        <div class="lg:col-span-2 space-y-4">
          <div class="card p-6">
            <p class="eyebrow">1. Esporte e formação</p>
            <div class="mt-3 grid grid-cols-3 sm:grid-cols-5 gap-2">
              ${Object.values(SportsRules.SPORTS).map((x) => `
                <label class="sport-option"><input type="radio" name="sport" value="${x.id}" ${x.id === t.sport ? 'checked' : ''} ${locked ? 'disabled' : ''} data-change="sportChanged" />
                  <span><span class="text-2xl">${x.emoji}</span><span class="block text-xs sm:text-sm font-bold text-navy-800 leading-tight mt-1">${esc(x.name)}</span></span></label>`).join('')}
            </div>
            ${locked ? '<p class="mt-2 text-xs text-ink-400">O esporte e a formação não mudam depois do sorteio.</p>' : ''}
            <label class="field mt-3 ${(s.formations || []).length > 1 ? '' : 'hidden'}" id="formation-box"><span>Formação (atletas por time)</span>
              <select name="formation" class="input" ${locked ? 'disabled' : ''}>${formationOptions(s, (s.formation || {}).id)}</select></label>
            <p class="mt-2 text-xs text-ink-500" id="sport-note">${esc(s.rulesNote)}</p>
          </div>
          <div class="card p-6">
            <p class="eyebrow">2. Dados do evento</p>
            <div class="mt-3 grid sm:grid-cols-2 gap-x-4">
              ${eventTypeFields(t)}
              <label class="field sm:col-span-2"><span>Nome do evento</span><input name="name" required value="${esc(t.name)}" class="input" placeholder="Ex.: Copa de Verão 2027" /></label>
              ${categoryFields(t)}
              <label class="field"><span>Local (nome)</span><input name="location" value="${esc(t.location)}" class="input" placeholder="Arena, quadra, cidade" /></label>
              <label class="field sm:col-span-2"><span>Link do Google Maps</span><input name="mapsUrl" type="url" inputmode="url" value="${esc(t.mapsUrl || '')}" class="input" placeholder="Cole aqui o link de compartilhar do Google Maps" /></label>
              <label class="field"><span>Data de início</span><input name="startDate" type="date" value="${esc(t.startDate)}" class="input" /></label>
              <label class="field"><span>Horário de início</span><input name="startTime" type="time" step="300" value="${esc(E.startTime(t))}" class="input" /></label>
              <label class="field"><span>Data de fim <small class="font-normal text-ink-400">(se durar mais de um dia)</small></span><input name="endDate" type="date" value="${esc(t.endDate)}" class="input" /></label>
              <label class="field sm:col-span-2"><span>Informações do evento</span><textarea name="description" rows="3" class="input" placeholder="Premiação, horários, uniforme, observações...">${esc(t.description)}</textarea></label>
            </div>
            <label class="mt-1 flex items-start gap-3 rounded-2xl border border-slate-200 p-4">
              <input type="checkbox" name="public" ${t.public ? 'checked' : ''} class="w-5 h-5 mt-0.5 accent-brand-600" />
              <span><b class="text-navy-800">Mostrar na lista pública de eventos</b><span class="block text-xs text-ink-500">O evento aparece em Eventos esportivos (próximos e passados) e qualquer pessoa abre pelo link. Com o servidor ligado, ele entra na lista durante o teste grátis ou depois do pagamento.</span></span>
            </label>
          </div>
          <div class="card p-6">
            <p class="eyebrow">3. Logo, banner e regulamento</p>
            <div class="mt-3 grid sm:grid-cols-2 gap-x-6">
              ${fileSlot('logo', 'Logo do evento', t.logo, 'logo', 'Quadrada, PNG ou JPG.')}
              ${fileSlot('banner', 'Banner do evento', t.banner, 'banner', 'Horizontal, de preferência 1600 x 600.')}
              <div class="sm:col-span-2">${fileSlot('regulation', 'Regulamento em PDF (opcional)', t.regulation, 'pdf', 'O público pode ver e baixar na página do evento.')}</div>
            </div>
          </div>
          <div class="card p-6">
            <p class="eyebrow">4. Responsável pelo evento</p>
            <div class="mt-3 grid sm:grid-cols-2 gap-x-4">
              <label class="field sm:col-span-2"><span>Nome</span><input name="respName" value="${esc(rp.name || '')}" class="input" /></label>
              <label class="field"><span>Telefone</span><input name="respPhone" type="tel" inputmode="tel" value="${esc(rp.phone || '')}" class="input" placeholder="(85) 99999-9999" /></label>
              <label class="field"><span>WhatsApp</span><input name="respWhatsapp" type="tel" inputmode="tel" value="${esc(rp.whatsapp || '')}" class="input" placeholder="(85) 99999-9999" /></label>
              <label class="field sm:col-span-2"><span>E-mail</span><input name="respEmail" type="email" value="${esc(rp.email || '')}" class="input" /></label>
            </div>
            <label class="mt-1 flex items-center gap-2 text-sm text-ink-700"><input type="checkbox" name="respShowPublic" ${rp.showPublic !== false ? 'checked' : ''} class="w-4 h-4 accent-brand-600" /> Mostrar estes contatos na página pública do evento</label>
          </div>
          <div class="card p-6">
            <p class="eyebrow">5. Inscrições e arbitragem</p>
            <div class="mt-3 grid sm:grid-cols-2 gap-x-4">
              <label class="field"><span>Valor da inscrição por ${esc(s.teamLabel.toLowerCase())} (R$)</span><input name="entryFee" type="number" min="0" step="0.01" value="${esc(rg.fee || t.entryFee || '')}" class="input" /></label>
              <label class="field"><span>Contato para inscrição (texto livre)</span><input name="contact" value="${esc(t.contact)}" class="input" placeholder="Ex.: falar com a Ana no WhatsApp" /></label>
            </div>
            ${refereeFeeFields(t)}
            ${RegViews.enabledOnPlatform() || rg.enabled ? `<label class="mt-2 flex items-start gap-3 rounded-2xl border border-brand-200 bg-brand-50/60 p-4">
              <input type="checkbox" name="regEnabled" ${rg.enabled ? 'checked' : ''} ${Store.premium(t) ? '' : 'disabled'} class="mt-1 w-5 h-5 accent-brand-600" data-change="regToggle" />
              <span><b class="text-navy-800">Receber inscrições e pagamentos das equipes pelo app</b>
                <span class="block text-xs text-ink-600 mt-1">Opcional e pago à parte: as equipes se inscrevem na página do evento, enviam logo e atletas e pagam a inscrição por Pix para a plataforma, que repassa a você o total já sem a taxa do evento. A taxa do evento aumenta ${num(pr.onlineRegPct)}% sobre as inscrições (mínimo de ${money(pr.onlineRegMinPerTeam)} por equipe), calculada pelas vagas abertas.</span>${Store.premium(t) ? '' : '<span class="block text-xs font-semibold text-navy-800 mt-1">Disponível no período de teste e nos eventos pagos.</span>'}</span>
            </label>
            <div id="reg-box" class="mt-3 grid sm:grid-cols-2 gap-x-4 ${rg.enabled ? '' : 'hidden'}">
              <label class="field"><span>Vagas abertas pelo app</span><input name="regMax" type="number" min="1" value="${esc(rg.maxTeams || '')}" class="input" /></label>
              <label class="field"><span>Inscrições até</span><input name="regDeadline" type="date" value="${esc(rg.deadline || '')}" class="input" /></label>
              <label class="field"><span>Sua chave Pix para receber o repasse</span><input name="pixKey" value="${esc(rg.pixKey || '')}" class="input" placeholder="CPF, CNPJ, e-mail, telefone ou aleatória" /></label>
              <label class="field"><span>Nome do titular da chave</span><input name="pixName" value="${esc(rg.pixName || '')}" class="input" /></label>
              <label class="field sm:col-span-2"><span>Instruções para as equipes</span><textarea name="regInstructions" rows="2" class="input" placeholder="Ex.: levar documento com foto no dia do jogo">${esc(rg.instructions || '')}</textarea></label>
              <p class="sm:col-span-2 text-xs text-ink-500">Sua chave Pix fica visível só para você e para a administração da plataforma.</p>
            </div>` : ''}
          </div>
        </div>
        <div class="space-y-4">
          <div class="card p-6">
            <p class="eyebrow">6. Formato</p>
            <div class="mt-3 space-y-2">
              ${Object.values(SportsRules.FORMATS).map((f) => `
                <label class="format-option"><input type="radio" name="format" value="${f.id}" ${f.id === t.format ? 'checked' : ''} />
                  <span><b class="text-navy-800">${esc(f.name)}</b><span class="block text-xs text-ink-500">${esc(f.description)}</span></span></label>`).join('')}
            </div>
            <div class="mt-4 grid grid-cols-2 gap-x-3">
              <label class="field"><span>Turnos</span><select name="turns" class="input"><option value="1" ${st.turns != 2 ? 'selected' : ''}>Só ida</option><option value="2" ${st.turns == 2 ? 'selected' : ''}>Ida e volta</option></select></label>
              <label class="field"><span>Nº de grupos</span><input name="groupCount" type="number" min="1" max="16" value="${esc(st.groupCount || 2)}" class="input" /></label>
              <label class="field"><span>Classificam por grupo</span><input name="qualifiersPerGroup" type="number" min="1" max="8" value="${esc(st.qualifiersPerGroup || 2)}" class="input" /></label>
              <label class="field"><span>Sorteio</span><select name="seeding" class="input"><option value="cabecas" ${st.seeding !== 'aleatorio' ? 'selected' : ''}>Com cabeças de chave</option><option value="aleatorio" ${st.seeding === 'aleatorio' ? 'selected' : ''}>Totalmente aleatório</option></select></label>
            </div>
            <label class="mt-2 flex items-center gap-2 text-sm text-ink-700"><input type="checkbox" name="thirdPlace" ${st.thirdPlace ? 'checked' : ''} class="w-4 h-4 accent-brand-600" /> Disputa de 3º lugar</label>
          </div>
          <div class="card p-6">
            <p class="eyebrow">7. Pontuação</p>
            <div id="sets-box" class="${s.scoring === 'sets' ? '' : 'hidden'}">
              <label class="field mt-3"><span>Modelo de jogo</span><select name="setPreset" class="input" data-change="setPreset">${presetOptions(s, st)}</select></label>
              <div class="grid grid-cols-3 gap-x-3">
                <label class="field"><span>Melhor de</span><select name="bestOf" class="input">${[1, 3, 5].map((n) => `<option ${Number(st.bestOf) === n ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
                <label class="field"><span id="pps-label">${s.sets && s.sets.unit === 'games' ? 'Games por set' : 'Pontos por set'}</span><input name="pointsPerSet" type="number" min="0" value="${esc(st.pointsPerSet)}" class="input" /></label>
                <label class="field"><span>Tie-break</span><input name="tieBreakPoints" type="number" min="0" value="${esc(st.tieBreakPoints)}" class="input" /></label>
              </div>
              <label class="flex items-center gap-2 text-sm text-ink-700 ${s.sets && s.sets.unit === 'games' ? '' : 'hidden'}" id="stb-box"><input type="checkbox" name="superTieBreak" ${st.superTieBreak ? 'checked' : ''} class="w-4 h-4 accent-brand-600" /> Set decisivo no super tie-break de 10</label>
              <p class="text-xs text-ink-400 mt-1" id="sets-unit">Placar anotado em ${esc((s.sets || {}).unit || 'pontos')}.</p>
            </div>
            <label class="field ${s.scoring === 'goals' ? '' : 'hidden'}" id="duration-box"><span>Tempo de jogo</span><input name="matchDuration" value="${esc(st.matchDuration || '')}" class="input" placeholder="${s.id === 'basquete' ? 'Ex.: 4 quartos de 10 min' : 'Ex.: 2 tempos de 20 min'}" /></label>
            <label class="field mt-2"><span>Pontos na tabela</span><select name="customPoints" class="input" data-change="customPointsToggle">
              <option value="" ${st.customPoints ? '' : 'selected'}>Regra oficial do esporte</option>
              <option value="1" ${st.customPoints ? 'selected' : ''}>Personalizar</option></select></label>
            <p class="text-xs text-ink-500 ${st.customPoints ? 'hidden' : ''}" id="points-official">${esc(pointsRuleText(s))}</p>
            <div class="grid grid-cols-3 gap-x-3 ${st.customPoints ? '' : 'hidden'}" id="points-custom">
              <label class="field"><span>Vitória</span><input name="winPts" type="number" min="0" value="${esc(st.winPts !== '' && st.winPts != null ? st.winPts : 3)}" class="input" /></label>
              <label class="field"><span>Empate</span><input name="drawPts" type="number" min="0" value="${esc(st.drawPts !== '' && st.drawPts != null ? st.drawPts : 1)}" class="input" /></label>
              <label class="field"><span>Derrota</span><input name="lossPts" type="number" min="0" value="${esc(st.lossPts !== '' && st.lossPts != null ? st.lossPts : 0)}" class="input" /></label>
            </div>
          </div>
          <button class="btn-primary btn-lg w-full">${editing ? 'Salvar alterações' : 'Criar e cadastrar equipes →'}</button>
        </div>
      </form>`);
  }

  function sportChanged(input) {
    const s = UI.sport(input.value);
    const f = input.form;
    document.getElementById('sport-note').textContent = s.rulesNote;
    document.getElementById('sets-box').classList.toggle('hidden', s.scoring !== 'sets');
    document.getElementById('duration-box').classList.toggle('hidden', s.scoring !== 'goals');
    const fb = document.getElementById('formation-box');
    f.formation.innerHTML = formationOptions(s, ((s.formations || [])[0] || {}).id);
    fb.classList.toggle('hidden', (s.formations || []).length < 2);
    document.getElementById('points-official').textContent = pointsRuleText(s);
    if (s.sets) {
      f.bestOf.value = String(s.sets.bestOf);
      f.pointsPerSet.value = s.sets.pointsPerSet;
      f.tieBreakPoints.value = s.sets.tieBreakPoints;
      f.superTieBreak.checked = false;
      f.setPreset.innerHTML = presetOptions(s, s.sets);
      document.getElementById('sets-unit').textContent = 'Placar anotado em ' + s.sets.unit + '.';
      document.getElementById('pps-label').textContent = s.sets.unit === 'games' ? 'Games por set' : 'Pontos por set';
      document.getElementById('stb-box').classList.toggle('hidden', s.sets.unit !== 'games');
    }
  }

  function setPreset(select) {
    const f = select.form;
    const s = UI.sport(f.querySelector('[name=sport]:checked').value);
    const p = (s.setPresets || []).find((x) => x.id === select.value);
    if (!p) return;
    f.bestOf.value = String(p.bestOf);
    f.pointsPerSet.value = p.pointsPerSet;
    f.tieBreakPoints.value = p.tieBreakPoints;
    f.superTieBreak.checked = !!p.superTieBreak;
  }

  function customPointsToggle(select) {
    document.getElementById('points-custom').classList.toggle('hidden', !select.value);
    document.getElementById('points-official').classList.toggle('hidden', !!select.value);
  }

  function regToggle(input) {
    document.getElementById('reg-box').classList.toggle('hidden', !input.checked);
  }

  // Arquivo escolhido: envia (ou guarda no aparelho) e mostra a prévia.
  async function pickFile(input) {
    const file = input.files && input.files[0];
    if (!file) return;
    const name = input.dataset.target;
    const formEl = input.closest('form');
    const hidden = formEl.querySelector(`input[type=hidden][name="${name}"]`);
    const preview = formEl.querySelector(`[data-preview="${name}"]`);
    preview.innerHTML = '<span class="text-xs text-ink-500">Enviando...</span>';
    try {
      const item = await Media.store(file, input.dataset.kind, formEl.dataset.tid || '');
      hidden.value = JSON.stringify(item);
      preview.innerHTML = input.dataset.kind === 'pdf' || input.dataset.kind === 'video'
        ? `<span class="text-sm font-semibold text-brand-700">${input.dataset.kind === 'pdf' ? '📄' : '🎬'} ${esc(item.name)}</span>`
        : Media.img(item.url, '', input.dataset.kind === 'banner' ? 'w-full h-24 object-cover rounded-xl' : 'w-16 h-16 object-cover rounded-xl', 600);
    } catch (err) {
      preview.innerHTML = '<span class="text-xs text-red-600">' + esc(err.message) + '</span>';
    } finally {
      input.value = '';
    }
  }

  function openFile(arg) {
    const [field, mode] = String(arg).split('|');
    const item = ctx && ctx.t && ctx.t[field];
    if (item) Media.open(item, mode === 'download');
  }

  function clearFile(name) {
    const hidden = document.querySelector(`input[type=hidden][name="${name}"]`);
    if (hidden) hidden.value = '';
    const preview = document.querySelector(`[data-preview="${name}"]`);
    if (preview) preview.innerHTML = '<span class="text-xs text-ink-400">Nenhum arquivo</span>';
  }

  // Tipo do evento esportivo (Campeonato, Torneio, Liga...). "Outro" abre um campo para escrever.
  function eventTypeFields(t) {
    const types = E.EVENT_TYPES;
    return `<label class="field"><span>Tipo de evento</span><select name="eventType" required class="input" data-change="eventTypeChanged">
        <option value="">Escolha...</option>${Object.keys(types).map((k) => `<option value="${k}" ${t.eventType === k ? 'selected' : ''}>${esc(types[k].label)}</option>`).join('')}</select></label>
      <label class="field ${t.eventType === 'outro' ? '' : 'hidden'}" id="event-type-other"><span>Qual tipo?</span><input name="eventTypeOther" maxlength="40" value="${esc(t.eventTypeOther || '')}" class="input" placeholder="Ex.: Desafio, Encontro, Copa Kids" /></label>`;
  }

  function eventTypeChanged(select) {
    const box = document.getElementById('event-type-other');
    if (box) box.classList.toggle('hidden', select.value !== 'outro');
  }

  /*
   * Arbitragem no cadastro do evento. Responder se vai ter arbitragem é obrigatório para salvar;
   * a taxa só aparece com "Sim". Os árbitros em si são cadastrados depois, na aba Árbitros.
   */
  function refereeFeeFields(t) {
    const rf = t.refereeFee || {};
    const payers = E.REFEREE_FEE_PAYERS;
    const choice = E.refereeChoice(t);
    const option = (value, label) => `<label class="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 font-semibold text-navy-800 cursor-pointer">
        <input type="radio" name="hasReferees" value="${value}" required ${choice === value ? 'checked' : ''} class="w-5 h-5 accent-brand-600" data-change="refereeToggle" />${label}</label>`;
    return `<div class="mt-4 rounded-2xl border border-slate-200 bg-slate-50/70 p-4" id="referee-choice">
      <p class="font-bold text-navy-800">Arbitragem <span class="text-red-600" aria-hidden="true">*</span></p>
      <p class="mt-1 text-sm text-ink-600">Vai ter arbitragem neste evento? Esta resposta é obrigatória para salvar. Os nomes dos árbitros podem ser cadastrados depois, na aba <b>Árbitros</b>.</p>
      <div class="mt-3 grid grid-cols-2 gap-2">${option('sim', 'Sim, vai ter')}${option('nao', 'Não vai ter')}</div>
      <div id="ref-fee-box" class="mt-3 ${choice === 'sim' ? '' : 'hidden'}">
      <div class="grid sm:grid-cols-2 gap-x-4">
        <label class="field"><span>Taxa de arbitragem por jogo (R$)</span><input name="refFee" type="number" min="0" step="0.01" inputmode="decimal" value="${esc(rf.perMatch || '')}" class="input" placeholder="Ex.: 80,00" /></label>
        <label class="field"><span>Quem paga a arbitragem</span><select name="refFeePaidBy" class="input">${Object.keys(payers).map((k) => `<option value="${k}" ${(rf.paidBy || 'equipes') === k ? 'selected' : ''}>${esc(payers[k])}</option>`).join('')}</select></label>
        <label class="field sm:col-span-2"><span>Observação sobre a arbitragem (opcional)</span><input name="refFeeNote" maxlength="200" value="${esc(rf.note || '')}" class="input" placeholder="Ex.: pagar ao mesário antes do jogo, em dinheiro ou Pix" /></label>
      </div>
      <p class="text-xs text-ink-500">Deixe a taxa em branco se não houver. O valor não aparece na página pública: ele vai para as equipes no <b>arquivo do evento</b>. Os árbitros, bandeiras e mesários são cadastrados na aba <b>Árbitros</b> do evento, quando você tiver os nomes.</p>
      </div>
    </div>`;
  }

  function refereeToggle(input) {
    const box = document.getElementById('ref-fee-box');
    if (box) box.classList.toggle('hidden', input.value !== 'sim');
  }

  // Evento encerrado: todos os jogos terminaram. Não se edita mais.
  function isClosed(t) {
    return !!(t && (t.matches || []).length && E.isFinished(t));
  }

  function parseItem(v) {
    if (!v) return null;
    try { const o = JSON.parse(v); return o && o.url ? o : null; } catch (e) { return null; }
  }

  function submitForm(formEl) {
    const d = UI.formData(formEl);
    const id = formEl.dataset.id;
    const t = id ? Store.get(id) : defaults(d.sport || 'futebol');
    if (id && isClosed(t)) { UI.toast('Este evento já terminou e não pode mais ser editado.', 'error'); return; }
    if (!E.EVENT_TYPES[d.eventType]) { UI.toast('Escolha o tipo do evento: campeonato, torneio, liga ou outro.', 'error'); return; }
    if (d.eventType === 'outro' && !String(d.eventTypeOther || '').trim()) { UI.toast('Escreva qual é o tipo do evento.', 'error'); return; }
    if (d.hasReferees !== 'sim' && d.hasReferees !== 'nao') {
      UI.toast('Informe se o evento vai ter arbitragem (Sim ou Não). Os nomes dos árbitros podem ficar para depois.', 'error');
      const box = document.getElementById('referee-choice');
      if (box && box.scrollIntoView) box.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    if (!d.name) { UI.toast('Dê um nome ao evento.', 'error'); return; }
    if (d.mapsUrl && !/^https:\/\//i.test(d.mapsUrl)) { UI.toast('O link do mapa precisa começar com https://', 'error'); return; }
    if (d.regEnabled && !d.pixKey) { UI.toast('Informe a chave Pix em que você quer receber o repasse das inscrições.', 'error'); return; }
    if (d.regEnabled && !(Number(d.regMax) > 0)) { UI.toast('Informe quantas vagas ficam abertas pelo app.', 'error'); return; }
    const formatChanged = id && t.format !== d.format && (t.matches || []).length;
    const locked = id && (t.matches || []).length;
    if (d.sport && !locked) {
      t.sport = d.sport;
      const s = UI.sport(t.sport);
      const f = (s.formations || []).find((x) => x.id === d.formation) || (s.formations || [])[0];
      t.formation = f ? f.id : '';
      t.teamSize = f ? f.size : 0;
    }
    t.gender = SportsRules.GENDERS.indexOf(d.gender) >= 0 ? d.gender : '';
    t.ageGroup = SportsRules.AGE_GROUPS.indexOf(d.ageGroup) >= 0 ? d.ageGroup : '';
    t.category = SportsRules.categoryLabel(t.gender, t.ageGroup);
    ['name', 'location', 'mapsUrl', 'startDate', 'startTime', 'endDate', 'contact', 'description', 'format'].forEach((k) => { if (d[k] !== undefined) t[k] = d[k]; });
    t.entryFee = d.entryFee;
    t.eventType = d.eventType;
    t.eventTypeOther = d.eventType === 'outro' ? String(d.eventTypeOther || '').trim().slice(0, 40) : '';
    t.hasReferees = d.hasReferees === 'sim';
    t.public = !!d.public;
    t.logo = parseItem(d.logo);
    t.banner = parseItem(d.banner);
    t.regulation = parseItem(d.regulation);
    t.responsible = { name: d.respName || '', phone: d.respPhone || '', whatsapp: d.respWhatsapp || '', email: d.respEmail || '', showPublic: !!d.respShowPublic };
    t.registration = Object.assign({}, t.registration, {
      enabled: !!d.regEnabled, fee: d.entryFee, maxTeams: d.regMax || '', deadline: d.regDeadline || '',
      pixKey: d.pixKey || '', pixName: d.pixName || '', instructions: d.regInstructions || ''
    });
    t.settings = Object.assign({}, t.settings, {
      turns: Number(d.turns) || 1, groupCount: Number(d.groupCount) || 2, qualifiersPerGroup: Number(d.qualifiersPerGroup) || 2,
      seeding: d.seeding, thirdPlace: !!d.thirdPlace, bestOf: d.bestOf, pointsPerSet: d.pointsPerSet, tieBreakPoints: d.tieBreakPoints,
      superTieBreak: !!d.superTieBreak, matchDuration: d.matchDuration || '',
      customPoints: !!d.customPoints, winPts: d.winPts, drawPts: d.drawPts, lossPts: d.lossPts
    });
    const refFee = Math.max(0, Number(String(d.refFee || '').replace(',', '.')) || 0);
    if (refFee && t.hasReferees) t.refereeFee = { perMatch: refFee, paidBy: E.REFEREE_FEE_PAYERS[d.refFeePaidBy] ? d.refFeePaidBy : 'equipes', note: String(d.refFeeNote || '').trim().slice(0, 200) };
    else delete t.refereeFee;
    t.referees = t.referees || [];
    t.media = t.media || [];
    if (formatChanged) { t.matches = []; t.groups = []; UI.toast('O formato mudou: faça o sorteio de novo na aba Jogos.'); }
    Store.save(t);
    // Torneio novo: ao abrir a página dele, oferece o arquivo do evento para mandar às equipes.
    if (!id) offerFlyerFor = t.id;
    location.hash = '#/t/' + t.id + (id ? '' : '/equipes');
  }

  // ------------------------------------------------------------------ página do torneio

  /*
   * Três visões do mesmo torneio:
   *   organizer  quem criou o evento: vê e edita tudo;
   *   admin      administração da plataforma (permissão Eventos): vê tudo, gera relatório e certificados, não edita;
   *   public     qualquer pessoa: tudo durante o evento; depois que acaba, só o resultado principal
   *              (pódio, melhores atletas e destaques), as fotos e, se o organizador liberar, o certificado.
   */
  const BASES = { organizer: '#/t/', public: '#/p/', admin: '#/adm/t/' };
  const C = () => TournamentCertificate;

  function availableTabs(t, mode) {
    const readOnly = mode !== 'organizer';
    if (mode === 'public' && (t.matches || []).length && E.isFinished(t)) {
      const archived = [['resumo', 'Resultado']];
      if ((t.media || []).length) archived.push(['fotos', 'Fotos e vídeos']);
      if (C().athletesCanRequest(t)) archived.push(['certificado', 'Meu certificado']);
      return archived;
    }
    const tabs = [['resumo', 'Resumo']];
    if (mode === 'organizer' && !isClosed(t)) tabs.push(['editar', 'Editar evento']);
    tabs.push(['equipes', UI.sportOf(t).kind === 'dupla' ? 'Duplas' : 'Equipes'], ['jogos', 'Jogos']);
    if (t.format !== 'mata') tabs.push(['classificacao', 'Classificação']);
    if ((t.matches || []).some((m) => m.stage === 'mata')) tabs.push(['chave', 'Chave']);
    tabs.push(['atletas', 'Atletas'], ['destaques', 'Destaques']);
    if (!readOnly || (t.media || []).length) tabs.push(['fotos', 'Fotos e vídeos']);
    if (!readOnly || (t.referees || []).length || (mode === 'admin' && E.refereeFee(t))) tabs.push(['arbitros', 'Árbitros']);
    if (mode !== 'public') tabs.push(['certificados', 'Certificados']);
    const appReg = RegViews.enabledOnPlatform();
    if (mode === 'public' && appReg && t.registration && t.registration.enabled) tabs.push(['inscricao', 'Inscrever equipe']);
    if (!readOnly && ((appReg && t.registration && t.registration.enabled) || (t.teams || []).some((tm) => tm.viaApp))) tabs.push(['inscricoes', 'Inscrições']);
    if (!readOnly) tabs.push(['cobranca', 'Cobrança']);
    return tabs;
  }

  // mode: 'organizer', 'public' ou 'admin' (true e false continuam valendo como público e organizador).
  async function show(view, id, tab, mode) {
    if (mode === true) mode = 'public';
    else if (!mode) mode = 'organizer';
    const readOnly = mode !== 'organizer';
    let t;
    if (mode === 'organizer') {
      if (!Store.isLogged()) { location.hash = '#/entrar'; return; }
      t = Store.get(id);
    } else {
      if (mode === 'admin' && !Store.can('eventos')) { location.hash = '#/admin'; return; }
      view.innerHTML = '<p class="max-w-6xl mx-auto px-4 py-10 text-ink-500">Carregando evento...</p>';
      try { t = mode === 'admin' ? await Store.adminGet(id) : await Store.publicGet(id); } catch (err) {
        view.innerHTML = SiteViews.page('Evento', '', UI.empty('Evento indisponível', err.message));
        return;
      }
    }
    if (!t) { view.innerHTML = SiteViews.page('Evento', '', UI.empty('Evento não encontrado', 'Ele pode ter sido apagado ou ainda não foi publicado.')); return; }
    const tabs = availableTabs(t, mode);
    if (mode === 'organizer' && tab === 'editar' && !isClosed(t)) { location.hash = '#/editar/' + t.id; return; }
    const current = tabs.some(([k]) => k === tab && k !== 'editar') ? tab : 'resumo';
    const tabHref = (k) => (k === 'editar' ? '#/editar/' + t.id : ctx.base + '/' + k);
    const et = E.eventType(t);
    ctx = { t, mode, readOnly, admin: mode === 'admin', tab: current, base: BASES[mode] + t.id };
    const s = UI.sportOf(t);
    const banner = t.banner && t.banner.url ? Media.img(t.banner.url, 'Banner do evento ' + t.name, 'w-full h-32 sm:h-56 object-cover', 1600) : '';
    const logo = t.logo && t.logo.url ? Media.img(t.logo.url, 'Logo do evento', 'w-full h-full object-cover rounded-2xl', 256) : s.emoji;
    view.innerHTML = `
      ${banner ? `<div class="bg-navy-900">${banner}</div>` : ''}
      <section class="hero-bg border-b border-slate-100">
        <div class="max-w-6xl mx-auto px-4 sm:px-6 pt-6 sm:pt-10 pb-0">
          <div class="flex flex-wrap items-start justify-between gap-4">
            <div class="flex items-start gap-4 min-w-0">
              <span class="w-14 h-14 sm:w-16 sm:h-16 shrink-0 rounded-2xl bg-white shadow-card flex items-center justify-center text-3xl overflow-hidden">${logo}</span>
              <div class="min-w-0">
                <div class="flex flex-wrap items-center gap-2">${UI.statusChip(t.status)}${et ? `<span class="chip bg-brand-50 text-brand-700">${esc(et.label)}</span>` : ''}<span class="chip">${esc(t.category || 'Livre')}</span></div>
                <h1 class="mt-2 font-display text-2xl sm:text-4xl font-extrabold text-navy-800 tracking-tight leading-tight">${esc(t.name)}</h1>
                <p class="mt-1 text-sm text-ink-500 text-left">${esc(s.name)} · ${esc((SportsRules.FORMATS[t.format] || {}).name || '')}${t.startDate ? ' · ' + E.dateRange(t, UI.date) : ''}${t.location ? ' · ' + esc(t.location) : ''}</p>
              </div>
            </div>
            ${mode === 'public' ? '' : mode === 'admin' ? `<div class="flex flex-wrap items-center gap-2">
              <span class="chip bg-sun-100">Visão da administração</span>
              ${flyerButton('btn-outline')}
              ${canReport(t) ? reportButton('btn-outline') : ''}
              <a href="#/admin" class="btn-ghost">Voltar à ADM</a></div>` : `<div class="flex flex-wrap gap-2">
              ${isClosed(t) ? '' : `<a href="#/editar/${esc(t.id)}" class="btn-outline">Editar evento</a>`}
              <button class="btn-outline" data-action="share">Compartilhar</button>
              ${flyerButton('btn-outline')}
              ${canReport(t) ? reportButton('btn-outline') : ''}
              <button class="btn-ghost text-red-600" data-action="deleteTournament">Excluir</button></div>`}
          </div>
          <div class="tabs-scroller mt-6 -mb-px" data-tabs>
            <button type="button" class="tabs-arrow tabs-arrow-left" data-tabs-prev aria-label="Ver as abas anteriores" hidden>‹</button>
            <nav class="tabs-track flex gap-1 overflow-x-auto" data-tabs-track aria-label="Seções do evento">
              ${tabs.map(([k, label]) => `<a href="${tabHref(k)}" class="tab-link ${k === current ? 'active' : ''}${k === 'editar' ? ' tab-edit' : ''}"${k === current ? ' aria-current="page"' : ''}>${k === 'editar' ? '✏️ ' : ''}${esc(label)}</a>`).join('')}
            </nav>
            <button type="button" class="tabs-arrow tabs-arrow-right" data-tabs-next aria-label="Ver mais abas" hidden>›</button>
          </div>
        </div>
      </section>
      <section class="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8" id="tab-body"></section>`;
    UI.tabScroller(view.querySelector('[data-tabs]'));
    renderTab();
    schedulePoll();
    if (mode === 'organizer' && offerFlyerFor === t.id && typeof TournamentFlyer !== 'undefined') { offerFlyerFor = null; offerFlyer(t); }
  }

  // ------------------------------------------------------------------ página pública: placar ao vivo

  const POLL_LIVE_MS = 15000;    // com jogo ao vivo
  const POLL_IDLE_MS = 60000;    // sem jogo ao vivo (para perceber quando um começa)
  let pollTimer = null;

  function liveNote() {
    return `<p class="mt-1 mb-3 text-xs text-ink-500">O placar dos jogos ao vivo atualiza sozinho a cada ${POLL_LIVE_MS / 1000} segundos.</p>`;
  }

  // Na página pública, busca o torneio de novo de tempos em tempos para mostrar o placar ao vivo.
  function schedulePoll() {
    clearTimeout(pollTimer);
    pollTimer = null;
    if (!ctx || ctx.mode !== 'public' || !Store.isRemote()) return;
    const anyLive = (ctx.t.matches || []).some(LiveScore.isLive);
    pollTimer = setTimeout(pollPublic, anyLive ? POLL_LIVE_MS : POLL_IDLE_MS);
  }

  async function pollPublic() {
    const mine = ctx;
    if (!mine || mine.mode !== 'public' || (location.hash || '').indexOf(mine.base) !== 0) return;
    const modalOpen = !!(document.getElementById('modal-root') || {}).innerHTML;
    if (!document.hidden && !modalOpen) {
      try {
        const fresh = await Store.publicGet(mine.t.id);
        if (fresh && ctx === mine && fresh.updatedAt !== mine.t.updatedAt) {
          mine.t = fresh;
          renderTab();
        }
      } catch (e) { /* sem conexão: tenta de novo na próxima volta */ }
    }
    if (ctx === mine) schedulePoll();
  }

  function renderTab() {
    const body = document.getElementById('tab-body');
    if (!body || !ctx) return;
    const renderers = { resumo, equipes, jogos, classificacao, chave, atletas, destaques, cobranca,
      fotos: (t) => MediaViews.fotosTab(t, ctx.readOnly), arbitros: (t) => MediaViews.arbitrosTab(t, ctx.readOnly, ctx.mode),
      inscricao: (t) => RegViews.publicTab(t), inscricoes: (t) => RegViews.organizerTab(t),
      certificados: (t) => CertViews.organizerTab(t, ctx.admin), certificado: (t) => CertViews.publicTab(t) };
    body.innerHTML = (renderers[ctx.tab] || resumo)(ctx.t);
    if (ctx.tab === 'inscricao') RegViews.afterPublic(ctx.t);
    if (ctx.tab === 'inscricoes') RegViews.afterOrganizer(ctx.t);
    if (ctx.tab === 'cobranca') afterBilling(ctx.t);
  }

  // Quem criou o evento e a administração veem tudo (relatório completo, certificados de todos).
  const fullAccess = () => !!ctx && ctx.mode !== 'public';

  function refresh() {
    if (!ctx) return;
    const view = document.getElementById('view');
    show(view, ctx.t.id, ctx.tab, ctx.mode);
  }

  function commit(t) {
    E.resolve(t);
    const games = (t.matches || []).filter((m) => m.status !== 'bye');
    if (games.length && E.isFinished(t)) t.status = 'encerrado';
    else if (games.some((m) => m.status === 'encerrado' || m.status === LiveScore.LIVE)) t.status = 'andamento';
    else if (t.status === 'encerrado' || t.status === 'andamento') t.status = 'inscricoes';
    Store.save(t);
  }

  // ------------------------------------------------------------------ aba resumo

  // Local, mapa, informações e regulamento do evento.
  function eventInfo(t) {
    const maps = Media.safeUrl(t.mapsUrl);
    const reg = t.regulation && t.regulation.url ? t.regulation : null;
    if (!t.description && !t.location && !maps && !reg) return '';
    return `<div class="card p-5">
      <h2 class="font-display text-lg font-bold text-navy-800">Informações do evento</h2>
      ${t.location || maps ? `<div class="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-slate-50 px-4 py-3">
        <p class="text-sm text-ink-700">📍 <b>${esc(t.location || 'Local do evento')}</b>${t.startDate ? `<span class="block text-xs text-ink-500 mt-0.5">${E.dateRange(t, UI.date)}</span>` : ''}</p>
        ${maps ? `<a href="${esc(maps)}" target="_blank" rel="noopener noreferrer" class="btn-outline">Abrir no mapa</a>` : ''}
      </div>` : ''}
      ${t.description ? `<p class="mt-3 text-sm text-ink-600 whitespace-pre-line">${esc(t.description)}</p>` : ''}
      ${reg ? `<div class="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 px-4 py-3">
        <p class="text-sm text-ink-700">📄 <b>Regulamento</b><span class="block text-xs text-ink-500">${esc(reg.name || 'Regulamento.pdf')}</span></p>
        <div class="flex gap-2"><button class="btn-outline" data-action="openFile" data-arg="regulation|view">Ver</button><button class="btn-primary" data-action="openFile" data-arg="regulation|download">Baixar</button></div>
      </div>` : ''}
    </div>`;
  }

  // Responsável e inscrição. Os contatos aparecem ao público só se o organizador deixou.
  function responsibleCard(t, s) {
    const r = t.responsible || {};
    const showContacts = fullAccess() || r.showPublic !== false;
    const digits = (v) => String(v || '').replace(/\D/g, '');
    const wa = digits(r.whatsapp);
    const waLink = wa ? 'https://wa.me/' + (wa.length <= 11 ? '55' + wa : wa) : '';
    const fee = (t.registration && t.registration.fee) || t.entryFee;
    const lines = [];
    if (fee) lines.push(`<p><b>Inscrição:</b> ${money(fee)} por ${esc(s.teamLabel.toLowerCase())}</p>`);
    // A taxa de arbitragem só aparece para o organizador e a administração (as equipes recebem pelo arquivo do evento).
    const rf = fullAccess() ? E.refereeFee(t) : null;
    if (rf) lines.push(`<p class="mt-1"><b>Arbitragem:</b> ${money(rf.perMatch)} por jogo${rf.perTeam ? ` (${money(rf.perTeam)} para cada ${esc(s.teamLabel.toLowerCase())})` : ''}<span class="block text-xs text-ink-500">${esc(rf.payerLabel)}${rf.note ? '. ' + esc(rf.note) : ''}</span></p>`);
    if (ctx.mode === 'public' && RegViews.status(t).open) lines.push(`<a href="${ctx.base}/inscricao" class="btn-primary mt-3">Inscrever equipe pelo app</a>`);
    if (r.name) lines.push(`<p class="mt-1"><b>Responsável:</b> ${esc(r.name)}</p>`);
    if (showContacts && r.phone) lines.push(`<p class="mt-1">📞 <a class="underline" href="tel:${esc(digits(r.phone))}">${esc(r.phone)}</a></p>`);
    if (showContacts && waLink) lines.push(`<p class="mt-1">💬 <a class="underline" href="${esc(waLink)}" target="_blank" rel="noopener">WhatsApp ${esc(r.whatsapp)}</a></p>`);
    if (showContacts && r.email) lines.push(`<p class="mt-1">✉️ <a class="underline break-all" href="mailto:${esc(r.email)}">${esc(r.email)}</a></p>`);
    if (t.contact) lines.push(`<p class="mt-1"><b>Contato:</b> ${esc(t.contact)}</p>`);
    if (!ctx.readOnly && r.showPublic === false && (r.phone || r.email || r.whatsapp)) lines.push('<p class="mt-2 text-xs text-ink-400">Os contatos acima só aparecem para você.</p>');
    if (!lines.length) return '';
    return `<div class="card p-5 text-sm text-ink-600"><h2 class="font-display text-lg font-bold text-navy-800 mb-2">Organização</h2>${lines.join('')}</div>`;
  }

  function resumo(t) {
    if (ctx.mode === 'public' && (t.matches || []).length && E.isFinished(t)) return archivedResumo(t);
    const s = UI.sportOf(t);
    const games = (t.matches || []).filter((m) => m.status !== 'bye' && m.home && m.away);
    const done = games.filter((m) => m.status === 'encerrado').length;
    const next = (t.matches || []).filter((m) => m.status === 'agendado' && m.home && m.away).slice(0, 4);
    const liveNow = (t.matches || []).filter(LiveScore.isLive);
    const places = E.placements(t);
    const champion = places.find((p) => p.place === 1);
    const progress = games.length ? Math.round((done / games.length) * 100) : 0;
    return `
      ${ctx.mode === 'organizer' ? listingNotice(t) : ''}
      ${champion ? podium(t, places) : ''}
      ${champion && canReport(t) ? `<div class="card p-5 mt-4 flex flex-wrap items-center justify-between gap-3">
        <p class="text-sm text-ink-600"><b class="text-navy-800">Relatório completo do evento</b><span class="block text-xs text-ink-500">Campeão, classificação, todos os jogos, melhores jogadores e estatísticas em PDF.</span></p>
        ${reportButton('btn-primary')}</div>` : ''}
      <div class="grid lg:grid-cols-3 gap-4 ${champion ? 'mt-4' : ''}">
        <div class="lg:col-span-2 space-y-4">
          <div class="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div class="stat-box"><span class="stat-value">${(t.teams || []).length}</span><span class="stat-label">${esc(s.teamLabel)}s</span></div>
            <div class="stat-box"><span class="stat-value">${E.allPlayers(t).length}</span><span class="stat-label">Atletas</span></div>
            <div class="stat-box"><span class="stat-value">${done}/${games.length}</span><span class="stat-label">Jogos realizados</span></div>
            <div class="stat-box"><span class="stat-value">${progress}%</span><span class="stat-label">Concluído</span></div>
          </div>
          ${liveNow.length ? `<div class="card p-5 border-red-100">
            <div class="flex flex-wrap items-center justify-between gap-2"><h2 class="font-display text-lg font-bold text-navy-800">Ao vivo agora</h2><span class="live-badge">${liveNow.length} ${liveNow.length > 1 ? 'jogos' : 'jogo'}</span></div>
            ${ctx.mode === 'public' ? liveNote() : ''}
            <div class="mt-3 space-y-2">${liveNow.map((m) => matchCard(t, m)).join('')}</div></div>` : ''}
          <div class="card p-5">
            <h2 class="font-display text-lg font-bold text-navy-800">Próximos jogos</h2>
            ${next.length ? `<div class="mt-3 space-y-2">${next.map((m) => matchCard(t, m)).join('')}</div>`
              : `<p class="mt-2 text-sm text-ink-500">${(t.matches || []).length ? 'Nenhum jogo pendente com as duas equipes definidas.' : 'A tabela ainda não foi gerada.'}</p>${!ctx.readOnly && !(t.matches || []).length ? `<a href="${ctx.base}/${(t.teams || []).length >= 2 ? 'jogos' : 'equipes'}" class="btn-primary mt-4">${(t.teams || []).length >= 2 ? 'Fazer o sorteio' : 'Cadastrar equipes'}</a>` : ''}`}
          </div>
          ${eventInfo(t)}
        </div>
        <div class="space-y-4">
          <div class="card p-5">
            <h2 class="font-display text-lg font-bold text-navy-800">Regras de ${esc(s.name)}</h2>
            <p class="mt-2 text-sm text-ink-600">${esc(s.rulesNote)}</p>
            ${s.scoring === 'sets' ? `<p class="mt-2 text-sm text-ink-600">Neste evento: melhor de ${E.setRules(t).bestOf}${E.setRules(t).pointsPerSet ? `, sets de ${E.setRules(t).pointsPerSet} ${esc(E.setRules(t).unit)}` : ''}${E.setRules(t).bestOf > 1 && E.setRules(t).tieBreakPoints ? `, desempate de ${E.setRules(t).tieBreakPoints}` : ''}${E.setRules(t).superTieBreak ? ', set decisivo no super tie-break de 10' : ''}.</p>` : ''}
            ${(t.settings || {}).matchDuration ? `<p class="mt-2 text-sm text-ink-600">Tempo de jogo: ${esc(t.settings.matchDuration)}.</p>` : ''}
            ${E.customPoints(t) ? `<p class="mt-2 text-sm text-ink-600">Pontos na tabela: vitória ${num(E.customPoints(t).win)}, empate ${num(E.customPoints(t).draw)}, derrota ${num(E.customPoints(t).loss)}.</p>` : ''}
            <p class="mt-3 text-xs font-bold uppercase tracking-wide text-brand-600">Destaques do evento</p>
            <ul class="mt-1 text-sm text-ink-600 space-y-1">${['⭐ ' + (s.mvpAward || 'Craque do campeonato'), '📈 Melhor desempenho geral'].concat(s.awards.map((a) => a.icon + ' ' + a.label)).map((x) => `<li>${esc(x)}</li>`).join('')}</ul>
          </div>
          ${responsibleCard(t, s)}
        </div>
      </div>`;
  }

  // Página pública de um torneio que já acabou: só o resultado principal, como no histórico.
  /*
   * Aviso para o organizador quando o evento não aparece na lista pública (Eventos esportivos):
   * marcado como privado, ou, com o servidor ligado, aguardando o pagamento da taxa do evento.
   */
  function listingNotice(t) {
    if (!t.public) {
      return `<div class="card p-4 mb-4 flex flex-wrap items-center justify-between gap-3 border-sun-200 bg-sun-100/60">
        <p class="text-sm text-navy-800"><b>Este evento não aparece na lista pública de eventos.</b><span class="block text-xs text-ink-600">Ele está como privado: só abre para quem tem o link. Para aparecer em Próximos e Passados, mostre na lista.</span></p>
        <button class="btn-primary w-full sm:w-auto" data-action="makePublic">Mostrar na lista</button></div>`;
    }
    if (Store.isRemote() && !billingInfo(t).released) {
      return `<div class="card p-4 mb-4 flex flex-wrap items-center justify-between gap-3 border-sun-200 bg-sun-100/60">
        <p class="text-sm text-navy-800"><b>O evento entra na lista pública depois do pagamento.</b><span class="block text-xs text-ink-600">Ele já está marcado para aparecer em Próximos e Passados. A liberação acontece com o pagamento da taxa do evento.</span></p>
        <a href="${esc(ctx.base)}/cobranca" class="btn-primary w-full sm:w-auto">Ver cobrança</a></div>`;
    }
    return '';
  }

  function makePublic() {
    if (!ctx || ctx.mode !== 'organizer') return;
    ctx.t.public = true;
    Store.save(ctx.t);
    refresh();
    UI.toast('Pronto: o evento aparece na lista pública de eventos.', 'ok');
  }

  function archivedResumo(t) {
    const sum = t.summary || E.publicSummary(t);
    return `
      ${podium(t, E.placements(t))}
      <div class="grid lg:grid-cols-3 gap-4 mt-4">
        <div class="lg:col-span-2 space-y-4">
          <div class="card p-5"><h2 class="font-display text-lg font-bold text-navy-800">Melhores atletas e destaques</h2>
            ${sum ? SiteViews.summaryBlocks(Object.assign({}, sum, { podium: [] }), false) : '<p class="mt-2 text-sm text-ink-500">Sem estatísticas lançadas neste evento.</p>'}</div>
          ${eventInfo(t)}
        </div>
        <div class="space-y-4">${responsibleCard(t, UI.sportOf(t))}</div>
      </div>`;
  }

  function podium(t, places) {
    const get = (n) => places.find((p) => p.place === n);
    const slot = (n, h, label) => {
      const p = get(n);
      return `<div class="flex flex-col items-center justify-end">
        <span class="text-3xl">${UI.placeMedal(n)}</span>
        <span class="mt-1 text-center text-sm font-bold text-navy-800 max-w-[9rem] truncate">${p ? esc((UI.teamOf(t, p.teamId) || {}).name || '') : '—'}</span>
        <div class="mt-2 w-full rounded-t-2xl ${n === 1 ? 'bg-sun-400' : 'bg-white/70'} ${h} flex items-start justify-center pt-2 text-xs font-bold text-navy-800">${label}</div>
      </div>`;
    };
    return `<div class="card p-6 bg-gradient-to-br from-brand-50 via-white to-sun-100">
      <p class="eyebrow text-center">Pódio</p>
      <div class="mt-4 grid grid-cols-3 gap-3 items-end max-w-lg mx-auto">${slot(2, 'h-16', 'Vice')}${slot(1, 'h-24', 'Campeão')}${slot(3, 'h-12', '3º lugar')}</div>
    </div>`;
  }

  // ------------------------------------------------------------------ aba equipes

  function equipes(t) {
    const s = UI.sportOf(t);
    const label = s.teamLabel;
    const locked = (t.matches || []).length > 0;
    const actions = ctx.readOnly ? '' : `<div class="flex flex-wrap gap-2">
      <button class="btn-primary" data-action="editTeam" data-arg="">+ ${s.kind === 'dupla' ? 'Dupla' : 'Equipe'}</button>
      <button class="btn-outline" data-action="bulkTeams">Adicionar várias</button></div>`;
    const list = t.teams || [];
    return `
      <div class="flex flex-wrap items-center justify-between gap-3 mb-4">
        <p class="text-sm text-ink-500">${list.length} ${esc(label.toLowerCase())}(s) · ${E.allPlayers(t).length} atleta(s)${!ctx.readOnly && t.settings.seeding === 'cabecas' ? ' · marque ⭐ nos cabeças de chave' : ''}</p>
        ${actions}
      </div>
      ${!ctx.readOnly && outOfAge(t).length ? `<p class="mb-4 text-xs rounded-xl bg-red-50 border border-red-200 text-navy-800 px-4 py-3"><b>⚠ Atletas fora da idade da categoria ${esc(SportsRules.categoryOf(t).ageGroup)}:</b> ${outOfAge(t).map((p) => esc(p.name + ' (' + p.teamName + ')')).join(', ')}. Confira as datas de nascimento ou o regulamento.</p>` : ''}
      ${locked && !ctx.readOnly ? `<p class="mb-4 text-sm rounded-xl bg-sun-100 text-navy-800 px-4 py-3 text-left">${E.drawStarted(t)
    ? 'Os jogos já começaram. Nomes, logos e atletas continuam editáveis; para incluir ou tirar equipes, só refazendo o sorteio na aba Jogos.'
    : 'O sorteio já foi feito. Nomes, logos e atletas continuam editáveis. Chegou equipe nova? Cadastre aqui e toque em <b>Incluir equipe no sorteio</b> na aba Jogos.'}</p>` : ''}
      ${list.length ? `<div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">${list.map((tm) => `
        <div class="card p-4 ${ctx.readOnly ? '' : 'card-hover cursor-pointer'}" ${ctx.readOnly ? '' : `data-action="editTeam" data-arg="${esc(tm.id)}"`}>
          <div class="flex items-center justify-between gap-2">${UI.teamBadge(t, tm.id)}${tm.seed ? '<span title="Cabeça de chave">⭐</span>' : ''}</div>
          <p class="mt-2 text-xs text-ink-500 line-clamp-2">${(tm.players || []).length ? (tm.players || []).map((p) => esc((p.number ? '#' + p.number + ' ' : '') + p.name)).join(', ') : 'Sem atletas cadastrados'}</p>
          ${fullAccess() && (tm.staff || []).length ? `<p class="mt-1 text-xs text-ink-400 line-clamp-2"><b>Comissão:</b> ${tm.staff.map((p) => esc(p.name + (p.role ? ' (' + p.role + ')' : ''))).join(', ')}</p>` : ''}
        </div>`).join('')}</div>`
        : UI.empty('Nenhum(a) ' + label.toLowerCase() + ' ainda', s.kind === 'dupla' ? 'Cadastre as duplas com os dois atletas. Em "Adicionar várias", escreva uma dupla por linha: Ana / Bia.' : 'Cadastre as equipes e, se quiser estatísticas individuais, os atletas de cada uma.', ctx.readOnly ? '' : `<button class="btn-primary" data-action="bulkTeams">Adicionar várias</button>`)}`;
  }

  const COLORS = ['#063b74', '#16954a', '#eab308', '#dc2626', '#7c3aed', '#0891b2', '#ea580c', '#db2777', '#4b5563', '#065f46', '#1d4ed8', '#9a3412'];

  function teamModal(teamId) {
    const t = ctx.t;
    const s = UI.sportOf(t);
    const tm = (t.teams || []).find((x) => x.id === teamId) || { id: '', name: '', shortName: '', color: COLORS[(t.teams || []).length % COLORS.length], seed: false, players: [] };
    const players = (tm.players || []).slice();
    const need = s.teamSize && s.teamSize <= 6 ? s.teamSize : 1;
    while (players.length < need) players.push({ id: '', name: '', number: '', position: '' });
    UI.modal(teamId ? 'Editar ' + s.teamLabel.toLowerCase() : 'Nova ' + s.teamLabel.toLowerCase(), `
      <form data-form="team" data-id="${esc(tm.id)}" data-tid="${esc(t.id)}" class="space-y-1">
        <div class="grid grid-cols-3 gap-3">
          <label class="field col-span-2"><span>Nome</span><input name="name" required value="${esc(tm.name)}" class="input" placeholder="${s.kind === 'dupla' ? 'Ex.: Ana / Bia' : 'Ex.: Tubarões FC'}" /></label>
          <label class="field"><span>Sigla</span><input name="shortName" maxlength="4" value="${esc(tm.shortName)}" class="input uppercase" /></label>
        </div>
        <div class="flex items-center gap-4">
          <label class="field"><span>Cor</span><input name="color" type="color" value="${esc(tm.color)}" class="h-11 w-16 rounded-xl border border-slate-200" /></label>
          <label class="flex items-center gap-2 text-sm text-ink-700 mt-4"><input type="checkbox" name="seed" ${tm.seed ? 'checked' : ''} class="w-4 h-4 accent-brand-600" /> ⭐ Cabeça de chave</label>
        </div>
        ${fileSlot('teamLogo', 'Logo da ' + s.teamLabel.toLowerCase() + ' (opcional)', tm.logo, 'logo', 'Aparece na tabela, nos jogos e na página do evento.')}
        <p class="pt-3 text-sm font-bold text-navy-800">Atletas</p>
        <div id="players-rows" class="space-y-2">${players.map((p) => playerRow(s, p)).join('')}</div>
        ${s.kind === 'dupla' && (s.teamSize || 2) <= 2 ? '' : '<button type="button" class="btn-xs mt-2" data-action="addPlayerRow">+ Atleta</button>'}
        <label class="field mt-3"><span>Colar lista (um atleta por linha, opcional)</span><textarea name="paste" rows="2" class="input" placeholder="10 João Silva&#10;Pedro"></textarea></label>
        ${s.teamLabel === 'Atleta' ? '' : `<p class="pt-3 text-sm font-bold text-navy-800">Comissão técnica <span class="font-normal text-xs text-ink-400">(opcional; aparece só para você e a ADM e vale para os certificados)</span></p>
        <div id="staff-rows" class="space-y-2">${(tm.staff || []).map(staffRow).join('')}</div>
        <button type="button" class="btn-xs mt-2" data-action="addStaffRow">+ Comissão técnica</button>
        ${roleList('staff-roles', TournamentCertificate.STAFF_ROLES)}`}
        <div class="pt-4 flex flex-wrap gap-2 justify-between">
          ${teamId && (!(t.matches || []).length || E.teamsOutsideDraw(t).some((x) => x.id === teamId)) ? '<button type="button" class="btn-ghost text-red-600" data-action="removeTeam" data-arg="' + esc(tm.id) + '">Remover</button>' : '<span></span>'}
          <button class="btn-primary">Salvar</button>
        </div>
      </form>`);
  }

  // Técnico, auxiliares, preparador físico... (nome e função).
  function staffRow(p) {
    const x = p || {};
    return `<div class="staff-row grid grid-cols-12 gap-2" data-staff-id="${esc(x.id || '')}">
      <input name="sname" value="${esc(x.name || '')}" class="input col-span-6" placeholder="Nome" aria-label="Nome da comissão técnica" />
      <input name="srole" value="${esc(x.role || '')}" class="input col-span-6" placeholder="Função (ex.: Técnico(a))" list="staff-roles" aria-label="Função" />
    </div>`;
  }

  function addStaffRow() {
    const box = document.getElementById('staff-rows');
    if (box) box.insertAdjacentHTML('beforeend', staffRow({}));
  }

  // Sugestões de função num campo de texto (a pessoa pode escrever outra).
  function roleList(id, roles) {
    return `<datalist id="${id}">${roles.map((r) => `<option value="${esc(r)}"></option>`).join('')}</datalist>`;
  }

  // Documento e nascimento ficam no cadastro do atleta (privado do organizador), nunca no torneio público.
  function playerRow(sport, p) {
    const a = (p.athleteId && Store.athlete(p.athleteId)) || {};
    const fit = SportsRules.fitsAgeGroup(a.birthDate, SportsRules.categoryOf(ctx.t || {}).ageGroup, refYear(ctx.t || {}));
    return `<div class="player-row rounded-2xl border border-slate-200 p-2 grid grid-cols-12 gap-2" data-player-id="${esc(p.id || '')}" data-athlete-id="${esc(p.athleteId || '')}">
      <input name="pnumber" value="${esc(p.number || '')}" class="input col-span-2 text-center" placeholder="Nº" inputmode="numeric" />
      <input name="pname" value="${esc(p.name || '')}" class="input col-span-6" placeholder="Nome do atleta" />
      <select name="pposition" class="input col-span-4"><option value="">Posição</option>${sport.positions.map((x) => `<option ${x === p.position ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select>
      <label class="col-span-7 text-[11px] font-semibold text-ink-500">Documento (CPF ou RG)<input name="pdoc" value="${esc(a.document || '')}" maxlength="20" class="input mt-0.5" placeholder="Só você e a ADM veem" autocomplete="off" /></label>
      <label class="col-span-5 text-[11px] font-semibold text-ink-500">Nascimento${fit === false ? ' <span class="text-red-600">⚠ fora da idade</span>' : ''}<input name="pbirth" type="date" value="${esc(a.birthDate || '')}" class="input mt-0.5" /></label>
    </div>`;
  }

  function refYear(t) {
    const m = String(t.startDate || '').match(/^(\d{4})/);
    return m ? Number(m[1]) : new Date().getFullYear();
  }

  // Atletas com data de nascimento fora da faixa de idade do torneio.
  function outOfAge(t) {
    const age = SportsRules.categoryOf(t).ageGroup;
    if (!age) return [];
    return E.allPlayers(t).filter((p) => {
      const a = p.athleteId && Store.athlete(p.athleteId);
      return a && SportsRules.fitsAgeGroup(a.birthDate, age, refYear(t)) === false;
    });
  }

  function addPlayerRow() {
    document.getElementById('players-rows').insertAdjacentHTML('beforeend', playerRow(UI.sportOf(ctx.t), {}));
  }

  function saveTeam(formEl) {
    const t = ctx.t;
    const d = UI.formData(formEl);
    if (!d.name) { UI.toast('Dê um nome.', 'error'); return; }
    const id = formEl.dataset.id;
    if (!id && E.drawStarted(t)) { UI.toast('Algum jogo já começou. Para incluir mais participantes, refaça o sorteio na aba Jogos.', 'error'); return; }
    const tm = id ? t.teams.find((x) => x.id === id) : { id: E.uid('tm'), players: [] };
    tm.name = d.name;
    tm.shortName = (d.shortName || '').toUpperCase();
    tm.color = d.color;
    tm.seed = !!d.seed;
    tm.logo = parseItem(d.teamLogo);
    const oldById = {};
    (tm.players || []).forEach((p) => { oldById[p.id] = p; });
    const players = [];
    formEl.querySelectorAll('.player-row').forEach((row) => {
      const name = row.querySelector('[name=pname]').value.trim();
      if (!name) return;
      const pid = row.dataset.playerId || E.uid('p');
      const old = oldById[pid] || {};
      const athlete = old.athleteId && UI.normalize(old.name) === UI.normalize(name) ? Store.athlete(old.athleteId) || Store.athleteByName(name) : Store.athleteByName(name);
      if (athlete) {
        const doc = row.querySelector('[name=pdoc]').value.trim();
        const birth = row.querySelector('[name=pbirth]').value;
        if (doc !== (athlete.document || '') || birth !== (athlete.birthDate || '')) Store.saveAthlete(Object.assign({}, athlete, { document: doc, birthDate: birth }));
      }
      players.push({ id: pid, athleteId: athlete ? athlete.id : null, name, number: row.querySelector('[name=pnumber]').value.trim(), position: row.querySelector('[name=pposition]').value });
    });
    String(d.paste || '').split('\n').map((l) => l.trim()).filter(Boolean).forEach((line) => {
      const m = line.match(/^#?(\d{1,3})\s+(.+)$/);
      const name = m ? m[2] : line;
      const athlete = Store.athleteByName(name);
      players.push({ id: E.uid('p'), athleteId: athlete ? athlete.id : null, name, number: m ? m[1] : '', position: '' });
    });
    tm.players = players;
    const staff = [];
    formEl.querySelectorAll('.staff-row').forEach((row) => {
      const name = row.querySelector('[name=sname]').value.trim();
      if (name) staff.push({ id: row.dataset.staffId || E.uid('cm'), name, role: row.querySelector('[name=srole]').value.trim() });
    });
    if (staff.length) tm.staff = staff; else delete tm.staff;
    if (!id) {
      t.teams.push(tm);
      if (t.status === 'rascunho') t.status = 'inscricoes';
    }
    commit(t);
    UI.closeModal();
    if (!id && (t.matches || []).length) UI.toast('Equipe salva. Para pô-la na tabela, toque em Incluir equipe no sorteio, na aba Jogos.', 'ok');
    refresh();
    const age = SportsRules.categoryOf(t).ageGroup;
    const out = outOfAge(t).filter((p) => players.some((x) => x.id === p.id));
    if (out.length) UI.toast(`${out.map((p) => p.name).join(', ')}: fora da idade da categoria ${age}. Confira o regulamento.`, 'error');
  }

  function removeTeam(id) {
    const t = ctx.t;
    UI.confirmBox('Remover esta equipe do evento?', () => {
      t.teams = t.teams.filter((x) => x.id !== id);
      commit(t);
      UI.closeModal();
      refresh();
    }, 'Remover');
  }

  function bulkTeamsModal() {
    const s = UI.sportOf(ctx.t);
    UI.modal('Adicionar várias', `
      <form data-form="bulkTeams">
        <p class="text-sm text-ink-500">${s.kind === 'dupla' ? 'Uma dupla por linha, com os dois nomes separados por barra. Ex.: Ana Souza / Bia Lima' : 'Uma equipe por linha. Os atletas podem ser incluídos depois, tocando na equipe.'}</p>
        <textarea name="lines" rows="10" class="input mt-3" required placeholder="${s.kind === 'dupla' ? 'Ana / Bia&#10;Carla / Duda' : 'Tubarões&#10;Gaviões&#10;Leões'}"></textarea>
        <button class="btn-primary mt-4 w-full">Adicionar</button>
      </form>`);
  }

  function saveBulkTeams(formEl) {
    const t = ctx.t;
    if (E.drawStarted(t)) { UI.toast('Algum jogo já começou. Para incluir mais participantes, refaça o sorteio na aba Jogos.', 'error'); return; }
    const s = UI.sportOf(t);
    const lines = String(UI.formData(formEl).lines || '').split('\n').map((l) => l.trim()).filter(Boolean);
    lines.forEach((line) => {
      const tm = { id: E.uid('tm'), name: line, shortName: '', color: COLORS[t.teams.length % COLORS.length], seed: false, players: [] };
      if (s.kind === 'dupla') {
        const names = line.split(/\s*[\/&]\s*|\s+e\s+/i).map((x) => x.trim()).filter(Boolean).slice(0, 2);
        tm.players = names.map((n) => {
          const a = Store.athleteByName(n);
          return { id: E.uid('p'), athleteId: a ? a.id : null, name: n, number: '', position: '' };
        });
        tm.name = names.join(' / ') || line;
      }
      t.teams.push(tm);
    });
    if (t.status === 'rascunho') t.status = 'inscricoes';
    commit(t);
    UI.closeModal();
    UI.toast(lines.length + ' adicionada(s).' + ((t.matches || []).length ? ' Na aba Jogos, toque em Incluir equipe no sorteio.' : ''), 'ok');
    refresh();
  }

  // ------------------------------------------------------------------ aba jogos (sorteio + resultados)

  function jogos(t) {
    const matches = t.matches || [];
    if (!matches.length) {
      if (ctx.readOnly) return UI.empty('Tabela ainda não divulgada', 'Os jogos aparecem aqui depois do sorteio.');
      const f = SportsRules.FORMATS[t.format];
      const st = t.settings;
      const n = (t.teams || []).length;
      const desc = t.format === 'liga' ? `${n} participantes, todos contra todos${st.turns == 2 ? ' em ida e volta' : ''}: ${(n * (n - 1)) / 2 * (st.turns == 2 ? 2 : 1)} jogos.`
        : t.format === 'grupos' ? `${n} participantes em ${st.groupCount} grupos; ${st.qualifiersPerGroup} de cada grupo seguem para o mata-mata${st.thirdPlace ? ', com disputa de 3º lugar' : ''}.`
          : `${n} participantes em chave eliminatória${st.thirdPlace ? ', com disputa de 3º lugar' : ''}. Quem não tiver adversário na 1ª fase avança direto.`;
      return `<div class="card p-6 sm:p-8 text-center max-w-2xl mx-auto">
        <div class="mx-auto w-16 h-16 rounded-2xl bg-sun-100 flex items-center justify-center text-3xl">🎲</div>
        <h2 class="mt-4 font-display text-2xl font-bold text-navy-800">Sorteio: ${esc(f.name)}</h2>
        <p class="mt-2 text-ink-600">${esc(desc)}</p>
        <p class="mt-1 text-sm text-ink-500">${st.seeding === 'cabecas' ? 'Cabeças de chave (⭐) ficam em grupos diferentes e do lado oposto da chave.' : 'Sorteio totalmente aleatório.'}</p>
        <div class="mt-6 flex flex-wrap gap-2 justify-center">
          <button class="btn-primary btn-lg" data-action="draw" ${n < 2 ? 'disabled' : ''}>Gerar sorteio</button>
          <button class="btn-outline btn-lg" data-action="drawShow" ${n < 2 ? 'disabled' : ''}>🎬 Sorteio para o Instagram</button>
          <a href="#/editar/${esc(t.id)}" class="btn-outline btn-lg">Mudar formato</a>
        </div>
        <p class="mt-3 text-sm text-ink-500">🎬 <b>Sorteio para o Instagram</b>: abre a tela em pé, no formato do Story. Ligue a gravação de tela do celular e toque em <b>Começar sorteio</b>: as equipes aparecem uma de cada vez. No fim, o botão <b>Mandar imagem</b> abre o Instagram com o resultado.</p>
        ${n < 2 ? '<p class="mt-3 text-sm text-red-600">Cadastre pelo menos 2 participantes.</p>' : ''}
      </div>`;
    }
    const groupsHtml = (t.groups || []).length ? `<div class="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 mb-6">${t.groups.map((g) => `
      <div class="card p-4"><p class="eyebrow">${esc(g.name)}</p><ul class="mt-2 space-y-1.5 text-sm">${g.teamIds.map((id) => `<li>${UI.teamBadge(t, id)}</li>`).join('')}</ul></div>`).join('')}</div>` : '';
    const rounds = {};
    matches.forEach((m) => {
      const key = m.stage === 'mata' ? 'k' + String(m.round).padStart(3, '0') + (m.thirdPlace ? 'b' : 'a') : 'r' + String(m.round).padStart(3, '0');
      (rounds[key] = rounds[key] || { title: m.stage === 'mata' ? m.roundName : 'Rodada ' + m.round, list: [] }).list.push(m);
    });
    const keys = Object.keys(rounds).sort();
    return `
      ${ctx.readOnly ? '' : newTeamsNote(t)}
      ${ctx.readOnly ? '' : `<div class="flex flex-wrap items-center justify-between gap-3 mb-4"><p class="text-sm text-ink-500">Toque em um jogo para marcar ao vivo, lançar o placar ou mudar a agenda.</p><div class="flex flex-wrap gap-2"><button class="btn-outline" data-action="scoutMenu">🖨️ Fichas de scout</button><button class="btn-outline" data-action="drawShow">🎬 Mostrar no Instagram</button><button class="btn-outline" data-action="redraw">Refazer sorteio</button></div></div>`}
      ${ctx.mode === 'public' && matches.some(LiveScore.isLive) ? liveNote() : ''}
      ${scheduleBar(t)}
      ${groupsHtml}
      <div class="space-y-6">${keys.map((k) => {
        const list = rounds[k].list.filter((m) => m.status !== 'bye' || ctx.readOnly === false);
        return `<div><h3 class="font-display text-lg font-bold text-navy-800 mb-2">${esc(rounds[k].title)}</h3><div class="grid md:grid-cols-2 gap-2">${list.map((m) => matchCard(t, m)).join('')}</div></div>`;
      }).join('')}</div>`;
  }

  function scoreText(t, m) {
    const r = E.matchResult(t, m);
    if (!r) return null;
    if (m.wo) return { main: r.winner === 'home' ? 'W.O.' : 'W.O.', detail: 'Vitória por W.O.' };
    if (UI.sportOf(t).scoring === 'goals') {
      return { main: r.homeScore + ' x ' + r.awayScore, detail: r.byPenalties ? `Pênaltis ${m.score.penalties[0]} x ${m.score.penalties[1]}` : '' };
    }
    return { main: r.homeSets + ' x ' + r.awaySets, detail: ((m.score && m.score.sets) || []).filter((s) => s[0] !== '' || s[1] !== '').map((s) => s[0] + '-' + s[1]).join('  ') };
  }

  function matchCard(t, m) {
    const live = LiveScore.isLive(m);
    const sc = live ? LiveScore.summary(t, m) : scoreText(t, m);
    const r = E.matchResult(t, m);
    const group = m.groupId ? (t.groups || []).find((g) => g.id === m.groupId) : null;
    const when = [m.date ? UI.date(m.date) : '', m.time, m.court].filter(Boolean).join(' · ');
    if (m.status === 'bye') {
      return `<div class="match-card opacity-70"><div class="text-xs text-ink-400">Jogo ${UI.matchNumber(t, m)} · ${esc(m.roundName)}</div><div class="mt-2 text-sm">${UI.teamBadge(t, m.byeWinner, { placeholder: 'A definir' })} <span class="text-ink-400">avança direto (folga)</span></div></div>`;
    }
    const side = (id, src, isWinner) => `<div class="flex items-center justify-between gap-2 ${isWinner ? 'font-bold' : ''}">${id ? UI.teamBadge(t, id) : `<span class="text-ink-400 italic text-sm">${esc(UI.sourceLabel(t, src))}</span>`}</div>`;
    const clickable = m.home && m.away;
    // O organizador volta direto para a marcação de um jogo ao vivo; o público vê o placar.
    const action = live && !ctx.readOnly ? 'openLive' : 'openMatch';
    return `<div class="match-card ${live ? 'match-card-live' : ''} ${clickable ? 'cursor-pointer card-hover' : ''}" ${clickable ? `data-action="${action}" data-arg="${esc(m.id)}"` : ''}>
      <div class="flex items-center justify-between gap-2 text-[11px] text-ink-400 font-semibold uppercase tracking-wide">
        <span>Jogo ${UI.matchNumber(t, m)}${group ? ' · ' + esc(group.name) : ''}${m.stage === 'mata' ? ' · ' + esc(m.roundName) : ''}</span>
        <span>${live ? '<span class="live-badge live-badge-sm">Ao vivo</span>' : m.status === 'encerrado' ? '<span class="text-brand-600">Encerrado</span>' : esc(when || 'A agendar')}</span>
      </div>
      <div class="mt-2 grid grid-cols-[1fr_auto] gap-x-3 gap-y-1 items-center">
        ${side(m.home, m.homeSrc, r && r.winner === 'home')}
        <span class="row-span-2 text-center">${sc ? `<span class="font-display text-xl font-extrabold ${live ? 'text-red-600' : 'text-navy-800'} whitespace-nowrap">${esc(sc.main)}</span>${sc.detail ? `<span class="block text-[11px] text-ink-400">${esc(sc.detail)}</span>` : ''}` : '<span class="text-ink-300 font-bold">vs</span>'}</span>
        ${side(m.away, m.awaySrc, r && r.winner === 'away')}
      </div>
      ${m.mvp ? `<div class="mt-2 text-xs text-ink-500">⭐ ${esc(UI.sportOf(t).mvpLabel || 'Craque da partida')}: <b>${esc((E.allPlayers(t).find((p) => p.id === m.mvp) || {}).name || '')}</b></div>` : ''}
    </div>`;
  }

  function draw() {
    const t = ctx.t;
    try {
      E.generate(t);
    } catch (err) { UI.toast(err.message, 'error'); return; }
    if (t.status === 'rascunho') t.status = 'inscricoes';
    commit(t);
    refresh();
    revealDraw(t);
  }

  // Aviso na aba Jogos quando há equipes cadastradas depois do sorteio.
  function newTeamsNote(t) {
    const fora = E.teamsOutsideDraw(t);
    if (!fora.length) return '';
    const nomes = fora.map((tm) => esc(tm.name)).join(', ');
    const started = E.drawStarted(t);
    const onde = t.format === 'grupos' ? 'Cada equipe nova entra no grupo com menos equipes; os outros grupos não mudam.'
      : t.format === 'liga' ? 'A tabela de rodadas é montada de novo com a equipe nova.'
        : 'A equipe nova entra numa vaga de folga da 1ª fase.';
    return `<div class="rounded-2xl p-4 sm:p-5 mb-5 border-2 border-sun-300 bg-sun-100 shadow-sm" data-new-teams>
      <p class="font-display font-bold text-navy-800">${fora.length === 1 ? '1 equipe ainda fora do sorteio' : fora.length + ' equipes ainda fora do sorteio'}</p>
      <p class="mt-1 text-sm text-ink-700 text-left">${nomes}</p>
      ${started
    ? '<p class="mt-2 text-sm text-ink-600 text-left">Algum jogo já começou. Para incluir agora, só com <b>Refazer sorteio</b>, que apaga placares e estatísticas.</p>'
    : `<p class="mt-2 text-sm text-ink-600 text-left">${onde}</p>
      <button class="btn-primary btn-lg mt-3 w-full sm:w-auto" data-action="includeTeams">➕ Incluir equipe no sorteio</button>`}
    </div>`;
  }

  function includeTeams() {
    const t = ctx.t;
    const fora = E.teamsOutsideDraw(t);
    if (!fora.length) { UI.toast('Todas as equipes já estão no sorteio.'); return; }
    const msg = t.format === 'grupos'
      ? `Incluir ${fora.length === 1 ? fora[0].name : fora.length + ' equipes'} no sorteio? Cada uma vai para o grupo com menos equipes. Os jogos desse grupo e o mata-mata são montados de novo; os outros grupos ficam como estão.`
      : t.format === 'liga'
        ? `Incluir ${fora.length === 1 ? fora[0].name : fora.length + ' equipes'} na liga? As rodadas são montadas de novo e as datas e quadras já marcadas precisam ser revistas.`
        : `Incluir ${fora.length === 1 ? fora[0].name : fora.length + ' equipes'} na chave? Cada uma ocupa uma vaga de folga da 1ª fase, sorteada.`;
    UI.confirmBox(msg, () => {
      let added;
      try { added = E.addTeamsToDraw(t); } catch (err) { UI.toast(err.message, 'error'); return; }
      commit(t);
      refresh();
      const lista = added.map((a) => `<li class="flex items-center justify-between gap-3 rounded-xl bg-slate-50 px-4 py-3 reveal">${UI.teamBadge(t, a.team.id)}<span class="text-sm font-semibold text-green-700">${esc(a.place)}</span></li>`).join('');
      UI.modal('Equipe incluída no sorteio', `<ul class="space-y-2">${lista}</ul>
        <button class="btn-primary mt-5 w-full" data-action="closeModal">Ver a tabela</button>
        <button class="btn-outline mt-2 w-full" data-action="drawShow">🎬 Mostrar no formato do Instagram</button>`, { noFocus: true });
    }, 'Incluir no sorteio');
  }

  function redraw() {
    const t = ctx.t;
    const played = (t.matches || []).filter((m) => m.status === 'encerrado' || LiveScore.isLive(m)).length;
    UI.confirmBox(played ? `Já existem ${played} jogo(s) com resultado. Refazer o sorteio apaga todos os jogos, placares e estatísticas. Continuar?` : 'Refazer o sorteio? Os jogos atuais serão substituídos.', () => {
      t.matches = []; t.groups = [];
      commit(t);
      draw();
    }, 'Refazer sorteio');
  }

  /*
   * Sorteio para o Instagram (js/drawshow.js).
   * Sem sorteio feito: o sorteio só acontece quando a pessoa toca em "Começar sorteio" na tela em pé,
   * para dar tempo de ligar a gravação de tela. Com sorteio feito: só mostra de novo, sem mudar nada.
   */
  function drawShow() {
    const t = ctx.t;
    UI.closeModal();
    if ((t.matches || []).length) { DrawShow.open(t); return; }
    if ((t.teams || []).length < 2) { UI.toast('Cadastre pelo menos 2 participantes.', 'error'); return; }
    DrawShow.open(t, {
      onStart: () => {
        E.generate(t);
        if (t.status === 'rascunho') t.status = 'inscricoes';
        commit(t);
        return t;
      },
      onClose: (drawn) => { if (drawn) refresh(); }
    });
  }

  function revealDraw(t) {
    const body = (t.groups || []).length
      ? `<div class="grid sm:grid-cols-2 gap-3">${t.groups.map((g, gi) => `<div class="rounded-2xl bg-slate-50 p-4 reveal" style="animation-delay:${gi * 160}ms"><p class="eyebrow">${esc(g.name)}</p><ul class="mt-2 space-y-1.5 text-sm">${g.teamIds.map((id) => `<li>${UI.teamBadge(t, id)}</li>`).join('')}</ul></div>`).join('')}</div>`
      : `<div class="space-y-2">${(t.matches || []).filter((m) => m.round === Math.min.apply(null, t.matches.map((x) => x.round))).map((m, i) => `<div class="rounded-xl bg-slate-50 px-4 py-3 text-sm reveal flex items-center justify-between gap-2" style="animation-delay:${i * 120}ms">${m.status === 'bye' ? UI.teamBadge(t, m.byeWinner) + '<span class="text-ink-400">folga</span>' : UI.teamBadge(t, m.home) + '<span class="text-ink-400 font-bold">x</span>' + UI.teamBadge(t, m.away)}</div>`).join('')}</div>`;
    UI.modal('Resultado do sorteio', body + '<button class="btn-primary mt-5 w-full" data-action="closeModal">Ver a tabela</button><button class="btn-outline mt-2 w-full" data-action="drawShow">🎬 Mostrar no formato do Instagram</button>', { noFocus: true });
  }

  // ------------------------------------------------------------------ jogo: placar, agenda e estatísticas

  function openLive(id) {
    location.hash = '#/aovivo/' + ctx.t.id + '/' + id;
  }

  // Caixa do topo do jogo: entrar na marcação ao vivo, ou conferir antes de encerrar.
  function liveBox(t, m, finishing) {
    if (m.status === 'encerrado') return '';
    if (LiveScore.isLive(m)) {
      return `<div class="rounded-2xl bg-red-50 border border-red-100 p-4 text-sm text-ink-700">
        <p class="font-bold text-red-700">${finishing ? 'Confira e salve para encerrar' : 'Este jogo está ao vivo'}</p>
        <p class="mt-1">${finishing ? 'O placar e as estatísticas marcados ao vivo já estão abaixo. Desmarque quem não entrou em quadra, escolha o destaque e toque em Salvar resultado.' : 'Para continuar marcando ponto a ponto, volte à tela ao vivo. Salvar resultado aqui encerra o jogo.'}</p>
        <a href="#/aovivo/${esc(t.id)}/${esc(m.id)}" class="btn-outline mt-3">${finishing ? '← Voltar ao ao vivo' : '▶ Voltar ao ao vivo'}</a></div>`;
    }
    return `<a href="#/aovivo/${esc(t.id)}/${esc(m.id)}" class="live-entry">
      <span class="text-2xl" aria-hidden="true">▶</span>
      <span class="text-left"><span class="block font-display font-bold text-base">Marcar ao vivo</span>
      <span class="block text-xs opacity-85">Placar ponto a ponto e estatísticas de cada atleta com um toque</span></span></a>`;
  }

  function openMatch(id, options) {
    const t = ctx.t;
    const m = t.matches.find((x) => x.id === id);
    if (!m) return;
    if (ctx.readOnly) { matchDetails(t, m); return; }
    const finishing = !!(options && options.finishing);
    const s = UI.sportOf(t);
    const rules = E.setRules(t);
    const home = UI.teamOf(t, m.home);
    const away = UI.teamOf(t, m.away);
    const sc = m.score || {};
    const scoreHtml = s.scoring === 'goals'
      ? `<div class="grid grid-cols-[1fr_auto_1fr] gap-3 items-center">
          <input name="home" type="number" min="0" inputmode="numeric" value="${esc(sc.home != null ? sc.home : '')}" class="input text-center text-2xl font-bold" />
          <span class="font-bold text-ink-400">x</span>
          <input name="away" type="number" min="0" inputmode="numeric" value="${esc(sc.away != null ? sc.away : '')}" class="input text-center text-2xl font-bold" />
        </div>
        ${s.noDraw ? '<p class="mt-3 text-xs text-ink-500">Não há empate: lance o placar final com a prorrogação.</p>' : ''}
        ${m.stage === 'mata' && !s.noDraw ? `<p class="mt-3 text-xs text-ink-500">Empate no mata-mata? Lance os pênaltis:</p>
        <div class="grid grid-cols-[1fr_auto_1fr] gap-3 items-center mt-1">
          <input name="penHome" type="number" min="0" value="${esc(sc.penalties ? sc.penalties[0] : '')}" class="input text-center" placeholder="Pên." />
          <span class="text-ink-400">x</span>
          <input name="penAway" type="number" min="0" value="${esc(sc.penalties ? sc.penalties[1] : '')}" class="input text-center" placeholder="Pên." />
        </div>` : ''}`
      : `<p class="text-xs text-ink-500 mb-2">Melhor de ${rules.bestOf}${rules.pointsPerSet ? ` · sets de ${rules.pointsPerSet}${rules.bestOf > 1 && rules.tieBreakPoints ? `, desempate de ${rules.tieBreakPoints}` : ''}` : ''} · anote ${esc(rules.unit)} de cada lado. Deixe vazios os sets que não foram jogados.</p>
        <div class="space-y-2">${Array.from({ length: rules.bestOf }, (_, i) => {
          const set = (sc.sets || [])[i] || ['', ''];
          return `<div class="grid grid-cols-[4.5rem_1fr_auto_1fr] gap-2 items-center"><span class="text-xs font-bold text-ink-500">Set ${i + 1}</span>
            <input name="sh${i}" type="number" min="0" inputmode="numeric" value="${esc(set[0])}" class="input text-center font-bold" />
            <span class="text-ink-400">x</span>
            <input name="sa${i}" type="number" min="0" inputmode="numeric" value="${esc(set[1])}" class="input text-center font-bold" /></div>`;
        }).join('')}</div>`;
    const statsFor = (team) => team && (team.players || []).length ? `
      <details class="rounded-2xl border border-slate-200 p-3" ${Object.keys(m.stats || {}).length ? 'open' : ''}>
        <summary class="cursor-pointer text-sm font-bold text-navy-800">${esc(team.name)}: estatísticas dos atletas</summary>
        <div class="mt-3 overflow-x-auto"><table class="tbl tbl-tight"><thead><tr><th>Atleta</th><th title="Jogou">✔</th>${s.playerStats.map((st) => `<th title="${esc(st.label)}">${esc(st.short)}</th>`).join('')}</tr></thead><tbody>
          ${(team.players || []).map((p) => {
            const ps = (m.stats || {})[p.id] || {};
            const played = m.stats && m.stats[p.id] ? ps.jogou !== false : !Object.keys(m.stats || {}).length;
            return `<tr data-stat-player="${esc(p.id)}"><td class="whitespace-nowrap text-sm">${esc((p.number ? p.number + ' ' : '') + p.name)}</td>
              <td><input type="checkbox" name="jogou" ${played ? 'checked' : ''} class="w-4 h-4 accent-brand-600" /></td>
              ${s.playerStats.map((st) => `<td><input type="number" min="0" inputmode="numeric" name="${esc(st.key)}" value="${esc(ps[st.key] || '')}" class="stat-input" /></td>`).join('')}</tr>`;
          }).join('')}
        </tbody></table></div>
      </details>` : '';
    const allP = [home, away].filter(Boolean).flatMap((tm) => (tm.players || []).map((p) => ({ p, tm })));
    UI.modal('Jogo ' + UI.matchNumber(t, m) + (m.roundName ? ' · ' + m.roundName : ''), `
      <form data-form="match" data-id="${esc(m.id)}" class="space-y-4">
        ${liveBox(t, m, finishing)}
        ${finishing || m.status === 'encerrado' ? '' : `<button type="button" class="btn-outline w-full" data-action="scoutMenu" data-arg="${esc(m.id)}">🖨️ Ficha de scout deste jogo (imprimir)</button>`}
        ${finishing ? '' : `<p class="text-xs font-bold uppercase tracking-wide text-ink-400">${LiveScore.isLive(m) ? 'Placar marcado até agora' : 'Ou lance o resultado final'}</p>`}
        <div class="grid grid-cols-2 gap-3 text-sm"><div class="text-center">${UI.teamBadge(t, m.home)}</div><div class="text-center">${UI.teamBadge(t, m.away)}</div></div>
        <div>${scoreHtml}</div>
        <label class="field"><span>W.O. (ausência)</span><select name="wo" class="input">
          <option value="">Não houve W.O.</option>
          <option value="home" ${m.wo === 'home' ? 'selected' : ''}>${esc(home ? home.name : 'Mandante')} não compareceu</option>
          <option value="away" ${m.wo === 'away' ? 'selected' : ''}>${esc(away ? away.name : 'Visitante')} não compareceu</option></select></label>
        <div class="grid grid-cols-3 gap-2">
          <label class="field"><span>Data</span><input name="date" type="date" value="${esc(m.date)}" class="input" /></label>
          <label class="field"><span>Hora</span><input name="time" type="time" value="${esc(m.time)}" class="input" /></label>
          <label class="field"><span>${s.kind === 'dupla' ? 'Quadra' : 'Local/quadra'}</span><input name="court" value="${esc(m.court)}" class="input" /></label>
        </div>
        ${allP.length ? `<label class="field"><span>⭐ ${esc(s.mvpLabel || 'Craque da partida')}</span><select name="mvp" class="input"><option value="">Ninguém escolhido</option>${allP.map(({ p, tm }) => `<option value="${esc(p.id)}" ${m.mvp === p.id ? 'selected' : ''}>${esc(p.name)} (${esc(tm.name)})</option>`).join('')}</select></label>` : '<p class="text-xs text-ink-400">Cadastre os atletas das equipes para lançar estatísticas e escolher o ' + esc((s.mvpLabel || 'craque da partida').toLowerCase()) + '.</p>'}
        ${statsFor(home)}${statsFor(away)}
        <div id="match-warnings"></div>
        <div class="flex flex-wrap gap-2 justify-between pt-2">
          <div class="flex gap-2">${m.status === 'encerrado' || LiveScore.isLive(m) ? '<button type="button" class="btn-ghost text-red-600" data-action="clearMatch" data-arg="' + esc(m.id) + '">' + (LiveScore.isLive(m) ? 'Zerar jogo' : 'Apagar resultado') + '</button>' : ''}<button type="submit" name="intent" value="schedule" class="btn-outline">Salvar só a agenda</button></div>
          <button type="submit" name="intent" value="finish" class="btn-primary">Salvar resultado</button>
        </div>
      </form>`, { wide: true, noFocus: true });
  }

  function saveMatch(formEl, intent) {
    const t = ctx.t;
    const m = t.matches.find((x) => x.id === formEl.dataset.id);
    const s = UI.sportOf(t);
    const d = UI.formData(formEl);
    m.date = d.date; m.time = d.time; m.court = d.court;
    if (intent === 'schedule') { commit(t); UI.closeModal(); refresh(); UI.toast('Agenda salva.', 'ok'); return; }
    m.wo = d.wo || null;
    let score;
    if (s.scoring === 'goals') {
      score = { home: d.home === '' ? '' : Number(d.home), away: d.away === '' ? '' : Number(d.away) };
      if (d.penHome !== undefined && d.penHome !== '' && d.penAway !== '') score.penalties = [Number(d.penHome), Number(d.penAway)];
      if (!m.wo && (score.home === '' || score.away === '')) { UI.toast('Preencha o placar (ou marque W.O.).', 'error'); return; }
    } else {
      const sets = [];
      for (let i = 0; i < E.setRules(t).bestOf; i++) {
        const h = d['sh' + i]; const a = d['sa' + i];
        if (h !== '' || a !== '') sets.push([h === '' ? 0 : Number(h), a === '' ? 0 : Number(a)]);
      }
      if (!m.wo && !sets.length) { UI.toast('Preencha pelo menos um set (ou marque W.O.).', 'error'); return; }
      score = { sets };
      const warnings = m.wo ? [] : E.validateSets(t, sets);
      if (warnings.length && !formEl.dataset.confirmed) {
        document.getElementById('match-warnings').innerHTML = `<div class="rounded-xl bg-sun-100 px-4 py-3 text-sm text-navy-800"><b>Confira o placar:</b><ul class="list-disc pl-5 mt-1">${warnings.map((w) => `<li>${esc(w)}</li>`).join('')}</ul><p class="mt-1">Se estiver certo (regra combinada no evento), toque em Salvar resultado de novo.</p></div>`;
        formEl.dataset.confirmed = '1';
        return;
      }
    }
    if (s.noDraw && !m.wo && score.home !== '' && score.home === score.away) { UI.toast('No ' + s.name.toLowerCase() + ' não existe empate: lance o placar com a prorrogação.', 'error'); return; }
    m.score = score;
    const r = E.matchResult(t, Object.assign({}, m, { status: 'encerrado' }));
    if (r.draw && m.stage === 'mata') { UI.toast('No mata-mata precisa haver um vencedor' + (s.scoring === 'goals' ? ': lance os pênaltis.' : '.'), 'error'); return; }
    // Estatísticas: guarda só quem jogou ou tem algum número.
    const stats = {};
    formEl.querySelectorAll('[data-stat-player]').forEach((row) => {
      const pid = row.dataset.statPlayer;
      const jogou = row.querySelector('[name=jogou]').checked;
      const entry = { jogou };
      let any = false;
      s.playerStats.forEach((st) => {
        const v = Number(row.querySelector(`[name="${st.key}"]`).value) || 0;
        if (v) { entry[st.key] = v; any = true; }
      });
      if (jogou || any) stats[pid] = entry;
    });
    m.stats = stats;
    m.mvp = d.mvp || null;
    m.status = 'encerrado';
    LiveScore.clear(m);
    commit(t);
    UI.closeModal();
    refresh();
    UI.toast('Resultado salvo. Tabela e destaques atualizados.', 'ok');
  }

  function clearMatch(id) {
    const t = ctx.t;
    const live = LiveScore.isLive(t.matches.find((x) => x.id === id));
    UI.confirmBox(live ? 'Zerar este jogo? O placar e as estatísticas marcados ao vivo são apagados e o jogo volta a não ter começado.'
      : 'Apagar o resultado deste jogo? Os jogos seguintes do mata-mata que dependem dele também voltam a ficar sem resultado.', () => {
      const m = t.matches.find((x) => x.id === id);
      m.status = 'agendado'; m.score = null; m.wo = null; m.stats = {}; m.mvp = null;
      LiveScore.clear(m);
      commit(t);
      UI.closeModal();
      refresh();
    }, 'Apagar');
  }

  function matchDetails(t, m) {
    const s = UI.sportOf(t);
    const live = LiveScore.isLive(m);
    const sc = live ? LiveScore.summary(t, m) : scoreText(t, m);
    const players = E.allPlayers(t);
    const rows = Object.keys(m.stats || {}).map((pid) => ({ p: players.find((x) => x.id === pid), st: m.stats[pid] })).filter((x) => x.p && s.playerStats.some((k) => x.st[k.key]));
    UI.modal('Jogo ' + UI.matchNumber(t, m), `
      <div class="grid grid-cols-[1fr_auto_1fr] gap-3 items-center text-center">
        <div>${UI.teamBadge(t, m.home)}</div>
        <div><span class="font-display text-3xl font-extrabold text-navy-800">${sc ? esc(sc.main) : 'vs'}</span>${sc && sc.detail ? `<span class="block text-xs text-ink-400">${esc(sc.detail)}</span>` : ''}</div>
        <div>${UI.teamBadge(t, m.away)}</div>
      </div>
      ${live ? '<p class="mt-3 text-center"><span class="live-badge">Ao vivo</span></p>' : ''}
      <p class="mt-3 text-center text-sm text-ink-500">${esc([m.roundName, m.date ? UI.date(m.date) : '', m.time, m.court].filter(Boolean).join(' · '))}</p>
      ${m.mvp ? `<p class="mt-4 text-center">⭐ ${esc(UI.sportOf(t).mvpLabel || 'Craque da partida')}: <b>${esc((players.find((p) => p.id === m.mvp) || {}).name || '')}</b></p>` : ''}
      ${rows.length ? `<div class="mt-4 overflow-x-auto"><table class="tbl"><thead><tr><th>Atleta</th>${s.playerStats.map((k) => `<th title="${esc(k.label)}">${esc(k.short)}</th>`).join('')}</tr></thead><tbody>
        ${rows.map(({ p, st }) => `<tr><td>${esc(p.name)}<div class="text-xs text-ink-400">${esc(p.teamName)}</div></td>${s.playerStats.map((k) => `<td>${st[k.key] || ''}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` : ''}`, { noFocus: true });
  }

  // ------------------------------------------------------------------ aba classificação

  function standingsTable(t, rows, highlight) {
    const s = UI.sportOf(t);
    const sets = s.scoring === 'sets';
    const unit = sets ? E.setRules(t).unit : 'gols';
    return `<div class="overflow-x-auto"><table class="tbl"><thead><tr><th>#</th><th class="text-left">${esc(s.teamLabel)}</th><th>P</th><th>J</th><th>V</th>${sets ? '' : '<th>E</th>'}<th>D</th>
      ${sets ? '<th title="Sets pró x contra">Sets</th><th title="Average de sets">AvS</th><th title="' + esc(unit) + ' pró x contra">' + esc(unit.slice(0, 3)) + '</th><th title="Average de ' + esc(unit) + '">AvP</th>' : '<th title="Gols pró">GP</th><th title="Gols contra">GC</th><th title="Saldo">SG</th>'}
      <th class="hidden sm:table-cell">Últimos</th></tr></thead><tbody>
      ${rows.map((r) => `<tr class="${highlight && r.pos <= highlight ? 'bg-brand-50/60' : ''}"><td class="font-bold">${r.pos}</td><td class="text-left">${UI.teamBadge(t, r.teamId)}</td><td class="font-extrabold text-navy-800">${r.pontos}</td><td>${r.jogos}</td><td>${r.vitorias}</td>${sets ? '' : `<td>${r.empates}</td>`}<td>${r.derrotas}</td>
        ${sets ? `<td>${r.setsPro}-${r.setsContra}</td><td>${fmtAvg(r.setAverage)}</td><td>${r.pro}-${r.contra}</td><td>${fmtAvg(r.pointAverage)}</td>` : `<td>${r.pro}</td><td>${r.contra}</td><td>${r.saldo > 0 ? '+' : ''}${r.saldo}</td>`}
        <td class="hidden sm:table-cell"><span class="inline-flex gap-1">${r.form.map((f) => `<span class="form-dot form-${f}">${f}</span>`).join('')}</span></td></tr>`).join('')}
    </tbody></table></div>`;
  }

  function fmtAvg(v) {
    if (v >= Number.MAX_SAFE_INTEGER) return 'MAX';
    return num(v, 3);
  }

  function classificacao(t) {
    if (!(t.matches || []).length) return UI.empty('Classificação aparece após o sorteio', 'Gere a tabela na aba Jogos.');
    const s = UI.sportOf(t);
    const legend = `<p class="mt-3 text-xs text-ink-400">Critérios: ${esc(s.tiebreakers.map((c) => ({ pontos: 'pontos', vitorias: 'vitórias', saldo: 'saldo de gols', pro: 'gols pró', confronto: 'confronto direto', setAverage: 'average de sets', pointAverage: 'average de ' + E.setRules(t).unit }[c])).join(' → '))}.</p>`;
    if (t.format === 'liga') return `<div class="card p-4 sm:p-5">${standingsTable(t, E.leagueStandings(t), 1)}${legend}</div>`;
    const q = Number(t.settings.qualifiersPerGroup) || 2;
    return `<div class="grid lg:grid-cols-2 gap-4">${E.groupStandings(t).map(({ group, rows }) => `
      <div class="card p-4 sm:p-5"><div class="flex items-center justify-between"><h3 class="font-display text-lg font-bold text-navy-800">${esc(group.name)}</h3>${E.groupsComplete(t, group.id) ? '<span class="text-xs font-bold text-brand-600">Encerrado</span>' : ''}</div><div class="mt-2">${standingsTable(t, rows, q)}</div></div>`).join('')}</div>
      <p class="mt-3 text-xs text-ink-500">Em verde, as posições que vão para o mata-mata (${q} por grupo).</p>${legend}`;
  }

  // ------------------------------------------------------------------ aba chave (mata-mata)

  function chave(t) {
    const ko = (t.matches || []).filter((m) => m.stage === 'mata' && !m.thirdPlace);
    if (!ko.length) return UI.empty('Sem mata-mata', 'Este formato não tem chave eliminatória.');
    const rounds = Array.from(new Set(ko.map((m) => m.round))).sort((a, b) => a - b);
    const third = (t.matches || []).find((m) => m.thirdPlace);
    const box = (m) => {
      const r = E.matchResult(t, m);
      const sc = scoreText(t, m);
      const line = (id, src, side) => {
        const won = r && r.winner === side;
        let score = '';
        if (r) {
          if (UI.sportOf(t).scoring === 'goals') score = side === 'home' ? r.homeScore : r.awayScore;
          else score = side === 'home' ? r.homeSets : r.awaySets;
          if (m.wo) score = won ? 'WO' : '-';
        }
        return `<div class="flex items-center justify-between gap-2 px-3 py-2 ${won ? 'bg-brand-50 font-bold' : ''}">${id ? UI.teamBadge(t, id) : `<span class="text-xs text-ink-400 italic">${esc(m.status === 'bye' && (src || {}).t === 'bye' ? 'Folga' : UI.sourceLabel(t, src))}</span>`}<span class="font-display font-extrabold text-navy-800">${score}</span></div>`;
      };
      return `<div class="bracket-match ${m.home && m.away ? 'cursor-pointer' : ''}" ${m.home && m.away ? `data-action="openMatch" data-arg="${esc(m.id)}"` : ''}>
        ${line(m.home, m.homeSrc, 'home')}<div class="border-t border-slate-100"></div>${line(m.away, m.awaySrc, 'away')}
        ${sc && sc.detail ? `<div class="px-3 pb-1 text-[10px] text-ink-400">${esc(sc.detail)}</div>` : ''}
      </div>`;
    };
    return `<div class="overflow-x-auto pb-4"><div class="bracket">${rounds.map((round) => {
      const list = ko.filter((m) => m.round === round).sort((a, b) => a.slot - b.slot);
      return `<div class="bracket-col"><p class="eyebrow text-center mb-3">${esc(list[0].roundName)}</p><div class="bracket-stack">${list.map(box).join('')}</div></div>`;
    }).join('')}</div></div>
    ${third ? `<div class="max-w-xs"><p class="eyebrow mb-2">Disputa de 3º lugar</p>${box(third)}</div>` : ''}`;
  }

  // ------------------------------------------------------------------ aba atletas

  function atletas(t) {
    const s = UI.sportOf(t);
    const totals = Object.values(E.playerTotals(t));
    if (!totals.length) return UI.empty('Nenhum atleta cadastrado', 'Inclua os atletas de cada equipe para acompanhar estatísticas e evolução.');
    const stats = SportsRules.displayStats(s);
    const boards = stats.filter((st) => (st.weight || 0) >= 0 || st.derived).map((st) => ({ st, list: E.leaders(t, st.key, 5) })).filter((b) => b.list.length);
    const sorted = totals.slice().sort((a, b) => b.index - a.index || b.mvps - a.mvps);
    return `
      ${boards.length ? `<div class="grid sm:grid-cols-2 lg:grid-cols-3 gap-3 mb-6">${boards.map(({ st, list }) => `
        <div class="card p-4"><p class="eyebrow">${esc(st.label)}</p><ol class="mt-2 space-y-1.5">${list.map((x, i) => `<li class="flex items-center justify-between gap-2 text-sm"><span class="truncate">${i + 1}. <button class="font-semibold text-navy-700 hover:underline" data-action="playerCard" data-arg="${esc(x.entry.player.id)}">${esc(x.entry.player.name)}</button> <span class="text-xs text-ink-400">${esc(x.entry.player.teamName)}</span></span><span class="font-display font-extrabold text-navy-800">${num(x.value)}</span></li>`).join('')}</ol></div>`).join('')}</div>` : '<p class="mb-4 text-sm text-ink-500">As estatísticas aparecem quando os resultados forem lançados com os números de cada atleta.</p>'}
      <div class="card p-4 sm:p-5"><div class="overflow-x-auto"><table class="tbl"><thead><tr><th class="text-left">Atleta</th><th>J</th><th title="${esc(UI.sportOf(ctx.t).mvpLabel || 'Craque da partida')}">⭐</th>${stats.map((st) => `<th title="${esc(st.label)}">${esc(st.short)}</th>`).join('')}<th title="Índice de desempenho">Índice</th></tr></thead><tbody>
        ${sorted.map((e) => `<tr><td class="text-left"><button class="font-semibold text-navy-700 hover:underline text-left" data-action="playerCard" data-arg="${esc(e.player.id)}">${esc(e.player.name)}</button><div class="text-xs text-ink-400">${esc(e.player.teamName)}</div></td><td>${e.jogos}</td><td>${e.mvps}</td>${stats.map((st) => `<td>${num(e.stats[st.key] || 0)}</td>`).join('')}<td class="font-bold text-navy-800">${num(e.index)}</td></tr>`).join('')}
      </tbody></table></div>
      <p class="mt-3 text-xs text-ink-400">Índice de desempenho: ${esc(s.playerStats.map((st) => st.label + ' × ' + String(st.weight).replace('.', ',')).join(' · '))}.</p></div>`;
  }

  function playerCard(pid) {
    const t = ctx.t;
    const s = UI.sportOf(t);
    const e = E.playerTotals(t)[pid];
    if (!e) return;
    const stats = SportsRules.displayStats(s);
    const a = !ctx.readOnly && e.player.athleteId ? Store.athlete(e.player.athleteId) : null;
    UI.modal(e.player.name, `
      ${a && a.photo && a.photo.url ? `<div class="mb-3 flex justify-center">${Media.img(a.photo.url, e.player.name, 'w-24 h-24 rounded-2xl object-cover', 300)}</div>` : ''}
      <p class="text-sm text-ink-500">${esc(e.player.teamName)}${e.player.position ? ' · ' + esc(e.player.position) : ''}${e.player.number ? ' · nº ' + esc(e.player.number) : ''}</p>
      <div class="mt-4 grid grid-cols-3 gap-2">
        <div class="stat-box"><span class="stat-value">${e.jogos}</span><span class="stat-label">Jogos</span></div>
        <div class="stat-box"><span class="stat-value">${e.mvps}</span><span class="stat-label">${esc(UI.sportOf(ctx.t).mvpLabel || 'Craque da partida')}</span></div>
        <div class="stat-box"><span class="stat-value">${num(e.indexPerGame)}</span><span class="stat-label">Índice por jogo</span></div>
        ${stats.map((st) => `<div class="stat-box"><span class="stat-value">${num(e.stats[st.key] || 0)}</span><span class="stat-label">${esc(st.label)}</span></div>`).join('')}
      </div>
      <h4 class="mt-5 text-sm font-bold text-navy-800">Evolução no evento</h4>
      <div class="mt-2">${UI.sparkline(e.timeline.map((x) => x.index))}</div>
      <p class="text-xs text-ink-400">${e.timeline.map((x, i) => `J${i + 1}: ${esc(x.roundName)}${x.mvp ? ' ⭐' : ''}`).join(' · ')}</p>
      ${!ctx.readOnly && e.player.athleteId ? `<a href="#/atleta/${esc(e.player.athleteId)}" class="btn-outline mt-5 w-full" data-action="closeModal">Ficha completa (todos os eventos)</a>` : ''}`, { noFocus: true });
  }

  // ------------------------------------------------------------------ aba destaques

  function destaques(t) {
    const places = E.placements(t);
    const aw = E.awards(t);
    const teamsHl = E.teamHighlights(t);
    const players = E.allPlayers(t);
    const mvps = (t.matches || []).filter((m) => m.status === 'encerrado' && m.mvp);
    const anything = places.length || teamsHl.length || aw.some((a) => a.winners.length) || mvps.length;
    if (!anything) return UI.empty('Os destaques aparecem com os resultados', 'Lance os placares, as estatísticas e o ' + (UI.sportOf(ctx.t).mvpLabel || 'craque da partida').toLowerCase() + ' de cada jogo.');
    return `
      ${places.length ? podium(t, places) : ''}
      ${teamsHl.length ? `<h2 class="mt-6 font-display text-xl font-bold text-navy-800">Equipes em destaque</h2>
        <div class="mt-3 grid sm:grid-cols-2 lg:grid-cols-4 gap-3">${teamsHl.map((h) => `<div class="card p-4"><p class="text-2xl">${h.icon}</p><p class="mt-1 eyebrow">${esc(h.label)}</p><div class="mt-2">${UI.teamBadge(t, h.teamId)}</div><p class="mt-1 text-xs text-ink-500">${esc(h.value)}</p></div>`).join('')}</div>` : ''}
      <h2 class="mt-6 font-display text-xl font-bold text-navy-800">Prêmios individuais</h2>
      <div class="mt-3 grid sm:grid-cols-2 lg:grid-cols-3 gap-3">${aw.map((a) => `
        <div class="card p-4"><div class="flex items-center gap-2"><span class="text-2xl">${a.icon}</span><p class="font-display font-bold text-navy-800 leading-tight">${esc(a.label)}</p></div>
          ${a.winners.length ? `<ol class="mt-3 space-y-1.5">${a.winners.map((w, i) => `<li class="flex items-center justify-between gap-2 text-sm ${i === 0 ? 'font-bold' : ''}"><span class="truncate">${i === 0 ? '🏆 ' : i + 1 + '. '}<button class="hover:underline" data-action="playerCard" data-arg="${esc(w.entry.player.id)}">${esc(w.entry.player.name)}</button> <span class="text-xs font-normal text-ink-400">${esc(w.entry.player.teamName)}</span></span><span class="font-display font-extrabold text-navy-800">${num(w.value)}</span></li>`).join('')}</ol><p class="mt-2 text-[11px] text-ink-400">${esc(a.unit)}</p>` : '<p class="mt-3 text-sm text-ink-400">Sem dados ainda.</p>'}
        </div>`).join('')}</div>
      ${mvps.length ? `<h2 class="mt-6 font-display text-xl font-bold text-navy-800">${esc(UI.sportOf(ctx.t).mvpLabel || 'Craque da partida')} de cada jogo</h2>
        <div class="mt-3 card divide-y divide-slate-100">${mvps.map((m) => {
          const p = players.find((x) => x.id === m.mvp) || {};
          const sc = scoreText(t, m);
          return `<div class="px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-sm"><span>⭐ <b>${esc(p.name || '')}</b> <span class="text-ink-400">${esc(p.teamName || '')}</span></span><span class="text-ink-500">Jogo ${UI.matchNumber(t, m)}: ${esc((UI.teamOf(t, m.home) || {}).name || '')} ${sc ? esc(sc.main) : ''} ${esc((UI.teamOf(t, m.away) || {}).name || '')}</span></div>`;
        }).join('')}</div>` : ''}`;
  }

  // ------------------------------------------------------------------ aba cobrança

  function billingInfo(t) {
    const q = PricingEngine.quote(t, Store.pricing());
    const b = t.billing || { status: 'pendente', paidAmount: 0 };
    const paid = Number(b.paidAmount) || 0;
    const trial = b.status === 'teste' || b.trial === true;
    const due = b.status === 'isento' || q.free ? 0 : Math.max(0, q.total - paid);
    return { q, b, paid, due, trial, released: q.free || b.status === 'isento' || due === 0 || trial };
  }

  function cobranca(t) {
    const { q, b, paid, due, released, trial } = billingInfo(t);
    const s = UI.sportOf(t);
    const word = q.kind === 'dupla' ? 'atletas' : 'equipes';
    const teamsCount = Math.max(1, (t.teams || []).length);
    const entry = Number((t.registration || {}).fee || t.entryFee) || 0;
    const wa = APP_CONFIG.billingContactWhatsapp && Platform.showsPayments() ? `https://wa.me/${APP_CONFIG.billingContactWhatsapp.replace(/\D/g, '')}?text=${encodeURIComponent(`Olá! Quero liberar o evento "${t.name}" (${q.count} ${q.label}). Valor: ${money(due)}. Código: ${t.id}`)}` : '';
    const status = released
      ? (q.free ? 'Evento gratuito: recursos básicos liberados (tabela, sorteio, resultados e destaques).'
        : b.status === 'isento' ? 'Evento isento pela administração: tudo liberado.'
        : trial && due > 0 ? `Você está no período de teste: tudo liberado sem pagar. Depois do teste, este evento passa a custar ${money(q.total)}.`
        : 'Pagamento confirmado: tudo liberado.')
      : `Falta pagar ${money(due)}. Você já pode montar, sortear e lançar resultados; o link público fica liberado após o pagamento.`
        + (b.trialAccount ? ` O teste grátis cobre eventos com até ${PricingEngine.trialLimitText(q.kind, Store.pricing())}; este tem ${q.count} ${esc(q.label)}.` : '');
    return `<div class="grid lg:grid-cols-3 gap-4">
      <div class="lg:col-span-2 card p-6">
        <p class="eyebrow">Taxa da plataforma</p>
        <p class="mt-2 font-display text-4xl font-extrabold text-navy-800">${q.free ? 'Grátis' : money(q.total)}</p>
        <div class="mt-4 text-sm text-ink-600 space-y-1">
          ${q.free ? `<p>${q.count} ${esc(q.label)} (até ${q.freeLimit} é grátis)</p>` : `
          <p>Valor mínimo do evento (inclui até ${q.included} ${word}): ${money(q.base)}</p>
          ${q.extraUnits ? `<p>${q.extraUnits} ${word} a mais × ${money(q.unitPrice)} = ${money(q.extras)}</p>` : ''}
          ${q.discountPct ? `<p>Desconto por volume nos extras: ${q.discountPct}% (−${money(q.discount)})</p>` : ''}
          ${q.onlineExtra ? `<p>Inscrição pelo app (${q.onlineTeams} vagas): ${money(q.onlineExtra)}</p>` : ''}`}
          ${paid ? `<p>Já pago: ${money(paid)}</p>` : ''}
          ${entry && !q.free ? `<p class="pt-2 text-ink-500">Com inscrição de ${money(entry)}, a taxa equivale a ${money(q.total / teamsCount)} por ${esc(s.teamLabel.toLowerCase())} (${num((q.total / (entry * teamsCount)) * 100)}% da arrecadação).</p>` : ''}
        </div>
        <div class="mt-5 rounded-2xl ${released ? 'bg-brand-50 text-brand-700' : 'bg-sun-100 text-navy-800'} px-4 py-3 text-sm font-semibold">${status}</div>
        ${!released || (trial && due > 0) ? `<p class="mt-4 text-sm text-ink-500">${esc(APP_CONFIG.billingContactText)}</p>${wa ? `<a href="${esc(wa)}" target="_blank" rel="noopener" class="btn-primary mt-3">Pedir liberação pelo WhatsApp</a>` : ''}` : ''}
        ${feePix(t, due) ? `<div class="mt-6 border-t border-slate-100 pt-4 grid sm:grid-cols-[200px,1fr] gap-4 items-start">
          <div id="fee-qr" class="bg-white rounded-xl p-2 w-[216px]"></div>
          <div><p class="font-semibold text-navy-800">Pague ${money(due)} por Pix</p>
            <p class="text-xs text-ink-500 mt-1">Chave da plataforma: ${esc(Store.pricing().adminPixKey)}. Depois de pagar, envie o comprovante à administração para liberar o evento.</p>
            <textarea id="fee-pix" readonly rows="3" class="input text-xs font-mono mt-2">${esc(feePix(t, due))}</textarea>
            <button type="button" class="btn-outline mt-2" data-action="copyFeePix">Copiar código Pix</button></div>
        </div>` : ''}
      </div>
      <div class="card p-6 text-sm text-ink-600">
        <h3 class="font-display text-lg font-bold text-navy-800">Como é calculado</h3>
        <p class="mt-2">Todo evento pago tem o valor mínimo de ${money(Store.pricing().minimumEvent)}, que já inclui até ${q.included || Store.pricing().includedTeams} ${word}. ${q.kind === 'dupla' ? 'Acima disso, cada atleta a mais' : 'Acima disso, cada equipe a mais'} custa um valor fixo, com desconto para eventos grandes.</p>
        <p class="mt-2">A inscrição pelo app soma uma pequena porcentagem das inscrições. Se entrarem mais participantes depois do pagamento, só a diferença é cobrada.</p>
        <a href="#/precos" class="btn-outline mt-4">Ver tabela de preços</a>
      </div>
    </div>`;
  }

  // Pix da taxa do torneio para a chave da plataforma (só no modo online, com valor a pagar).
  function feePix(t, due) {
    const p = Store.pricing();
    if (!Store.isRemote() || !Platform.showsPayments() || !(due > 0) || !p.adminPixKey) return '';
    return Media.pixCode({ key: p.adminPixKey, name: p.adminPixName || APP_CONFIG.appName, city: p.adminPixCity, amount: due, txid: t.id });
  }

  function afterBilling(t) {
    const code = feePix(t, billingInfo(t).due);
    if (code) Media.drawQr(document.getElementById('fee-qr'), code);
  }

  async function copyFeePix() {
    const el = document.getElementById('fee-pix');
    if (!el) return;
    try { await navigator.clipboard.writeText(el.value); UI.toast('Código Pix copiado.', 'ok'); } catch (err) { el.select(); UI.toast('Selecione e copie o código.'); }
  }

  // ------------------------------------------------------------------ compartilhar e excluir

  // ------------------------------------------------------------------ arquivo do evento (cartaz para as equipes)

  let offerFlyerFor = null; // id do evento recém-criado, para oferecer o arquivo uma vez
  let lastFlyer = null;     // { url, file, name, title }

  function flyerButton(cls) {
    return typeof TournamentFlyer === 'undefined' ? '' : `<button class="${cls}" data-action="flyerPdf">Arquivo do evento</button>`;
  }

  // Imagem principal do arquivo do evento, grande na tela: o banner; sem banner, a logo.
  function flyerHero(t) {
    const banner = t.banner && t.banner.url;
    const logo = t.logo && t.logo.url;
    if (!banner && !logo) return '<p class="text-xs rounded-xl bg-sun-100 px-3 py-2 text-navy-800 mb-3">Sem banner e sem logo, o arquivo sai só com o nome do evento no alto. Envie o banner em <b>Editar evento</b> para ele ficar em destaque.</p>';
    return `<figure class="mb-4 rounded-2xl overflow-hidden bg-navy-800" data-flyer-hero="${banner ? 'banner' : 'logo'}">
        ${banner ? Media.img(banner, 'Banner do evento', 'w-full max-h-72 object-contain', 1600)
          : `<div class="p-4 flex justify-center"><span class="block w-48 h-48 sm:w-56 sm:h-56 rounded-2xl bg-white p-2">${Media.img(logo, 'Logo do evento', 'w-full h-full object-contain', 900)}</span></div>`}
      </figure>
      <p class="-mt-2 mb-3 text-xs text-ink-500">${banner ? 'O banner ocupa o alto do arquivo, em destaque.' : 'Sem banner, a logo assume o alto do arquivo, em destaque.'}</p>`;
  }

  // Logo depois de criar o torneio: um convite curto, com o botão grande para o celular.
  function offerFlyer(t) {
    UI.modal('Evento criado', `
      ${flyerHero(t)}
      <p class="text-sm text-ink-600">Quer gerar agora o <b>arquivo do evento</b> para mandar às equipes? É um cartaz em PDF com data, local, inscrição, quem paga a arbitragem e o aviso de levar documento oficial com foto.</p>
      <div class="mt-4 grid gap-2 sm:flex">
        <button class="btn-primary w-full sm:w-auto" data-action="flyerPdf">Gerar o arquivo do evento</button>
        <button class="btn-ghost w-full sm:w-auto" data-action="closeModal">Agora não</button>
      </div>
      <p class="mt-3 text-xs text-ink-500">Você também encontra o botão <b>Arquivo do evento</b> no alto da página do evento, quando quiser.</p>`, { noFocus: true });
  }

  async function flyerPdf() {
    const t = ctx.t;
    UI.modal('Arquivo do evento', '<p class="text-sm text-ink-600" id="flyer-status">Montando o arquivo do evento...</p>', { noFocus: true });
    try {
      const { doc, fileName, model } = await TournamentFlyer.createPdf(t);
      const blob = doc.output('blob');
      if (lastFlyer) URL.revokeObjectURL(lastFlyer.url);
      const file = typeof File === 'function' ? new File([blob], fileName, { type: 'application/pdf' }) : null;
      const title = 'Arquivo do evento – ' + model.name;
      lastFlyer = { url: URL.createObjectURL(blob), file, name: fileName, title };
      const canShare = !!(file && navigator.canShare && navigator.canShare({ files: [file] }));
      const missing = [!t.startDate && 'data', !E.startTime(t) && 'horário de início', !t.location && 'local', !E.refereeChoice(t) && 'se vai ter arbitragem'].filter(Boolean);
      UI.modal('Arquivo do evento pronto', `
        ${flyerHero(t)}
        <div class="rounded-2xl bg-brand-50 px-4 py-3 text-sm text-navy-800"><b>${esc(fileName)}</b><span class="block text-xs text-ink-500">Cartaz em PDF para as equipes · 1 página</span></div>
        ${missing.length ? `<p class="mt-3 text-xs rounded-xl bg-sun-100 px-3 py-2 text-navy-800">Faltou informar: ${esc(missing.join(', '))}. Toque em <b>Editar evento</b>, complete e gere o arquivo de novo.</p>` : ''}
        <div class="mt-4 grid gap-2 sm:flex sm:flex-wrap">
          ${canShare ? '<button class="btn-primary w-full sm:w-auto" data-action="flyerShare">Enviar (WhatsApp, e-mail...)</button>' : ''}
          <a class="${canShare ? 'btn-outline' : 'btn-primary'} w-full sm:w-auto" href="${esc(lastFlyer.url)}" download="${esc(fileName)}">Baixar PDF</a>
          <a class="btn-outline w-full sm:w-auto" href="${esc(lastFlyer.url)}" target="_blank" rel="noopener">Abrir</a>
        </div>
        <div class="mt-3 flex flex-wrap gap-2">
          <a class="btn-xs" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(title + ': ' + model.link)}">Abrir o WhatsApp</a>
          <a class="btn-xs" href="mailto:?subject=${encodeURIComponent(title)}&body=${encodeURIComponent('Segue em anexo o arquivo do evento com as informações para as equipes. Tabela e jogos: ' + model.link)}">Abrir o e-mail</a>
        </div>
        <p class="mt-3 text-xs text-ink-500">${canShare ? 'No celular, toque em Enviar e escolha o grupo do WhatsApp ou o e-mail: o PDF vai anexado. ' : ''}No computador, baixe o PDF e anexe na conversa ou no e-mail. O valor da arbitragem vai só neste arquivo, não na página pública.</p>`, { noFocus: true });
    } catch (err) {
      const box = document.getElementById('flyer-status');
      if (box) { box.className = 'text-sm text-red-600'; box.textContent = err.message || 'Não deu para gerar o arquivo do evento.'; }
      else UI.toast(err.message || 'Não deu para gerar o arquivo do evento.', 'error');
    }
  }

  async function flyerShare() {
    if (!lastFlyer || !lastFlyer.file) return;
    try {
      await navigator.share({ files: [lastFlyer.file], title: lastFlyer.title });
      UI.closeModal();
    } catch (err) {
      if (err && err.name !== 'AbortError') UI.toast('Não deu para enviar. Use Baixar PDF.', 'error');
    }
  }

  // ------------------------------------------------------------------ tabela de jogos em PDF (todos podem baixar)

  // Faixa no alto da aba Jogos: data da última atualização e o botão de compartilhar a tabela.
  function scheduleBar(t) {
    if (!(t.matches || []).length || typeof TournamentReport === 'undefined') return '';
    const when = TournamentReport.fmtStamp(E.tableUpdatedAt(t));
    return `<div class="rounded-2xl border border-brand-100 bg-brand-50 p-4 mb-5 flex flex-col sm:flex-row sm:items-center gap-3" data-schedule-bar>
      <div class="flex-1 min-w-0">
        <p class="font-display font-bold text-navy-800">📄 Tabela de jogos</p>
        <p class="text-sm text-ink-600">${when ? `Atualizada em <b>${esc(when)}</b>.` : ''} ${ctx.readOnly ? 'Baixe ou envie para a sua equipe.' : 'Compartilhe com as equipes sempre que mudar algo.'}</p>
      </div>
      <button class="btn-primary btn-lg w-full sm:w-auto" data-action="schedulePdf">📤 Compartilhar tabela (PDF)</button>
    </div>`;
  }

  let lastSchedule = null; // { url, file, name }

  // ------------------------------------------------------------------ ficha de scout para imprimir (js/scout.js)

  let lastScout = null; // { url, file, name }

  function scoutGameLabel(t, m) {
    const g = m.groupId ? (t.groups || []).find((x) => x.id === m.groupId) : null;
    const side = (id, src) => (id ? (UI.teamOf(t, id) || {}).name : '') || (src ? UI.sourceLabel(t, src) : 'A definir');
    return 'Jogo ' + UI.matchNumber(t, m) + (g ? ' · ' + g.name : m.roundName ? ' · ' + m.roundName : '') + ': ' + side(m.home, m.homeSrc) + ' x ' + side(m.away, m.awaySrc);
  }

  function scoutMenu(matchId) {
    const t = ctx.t;
    const list = TournamentScout.printableMatches(t);
    if (!list.length) { UI.toast('Faça o sorteio primeiro para imprimir as fichas.', 'error'); return; }
    const open = list.filter((m) => m.status !== 'encerrado');
    UI.modal('Fichas de scout para imprimir', `
      <p class="text-sm text-ink-600">Ficha para marcar à mão, na beira da quadra, os pontos de cada atleta em cada fundamento. Nomes, números, equipes, data, horário e quadra já saem preenchidos; o resto fica em branco para preencher.</p>
      <label class="field mt-4"><span>Jogo</span><select class="input" id="scout-match">
        <option value="">Todos os jogos a jogar (${open.length})</option>
        ${list.map((m) => `<option value="${esc(m.id)}" ${m.id === matchId ? 'selected' : ''}>${esc(scoutGameLabel(t, m))}${m.status === 'encerrado' ? ' (encerrado)' : ''}</option>`).join('')}
      </select></label>
      <div class="mt-4 grid gap-2">
        <button class="btn-primary btn-lg w-full" data-action="scoutPdf" data-arg="jogo">📋 Ficha do jogo (as duas equipes)</button>
        <button class="btn-outline btn-lg w-full" data-action="scoutPdf" data-arg="atleta">👤 Fichas individuais (uma por atleta)</button>
      </div>
      <p class="mt-3 text-xs text-ink-500">Imprima em folha A4. A ficha do jogo sai deitada, uma página para cada equipe. As fichas individuais saem duas por folha, com linha de recorte. Só nome e número dos atletas vão para a ficha.</p>`, { noFocus: true });
  }

  async function scoutPdf(kind) {
    const t = ctx.t;
    const sel = document.getElementById('scout-match');
    const matchId = sel ? sel.value : '';
    UI.modal('Fichas de scout', '<p class="text-sm text-ink-600" id="scout-status">Montando as fichas em PDF...</p>', { noFocus: true });
    try {
      const { doc, model } = await TournamentScout.createPdf(t, matchId ? [matchId] : [], kind);
      const blob = doc.output('blob');
      if (lastScout) URL.revokeObjectURL(lastScout.url);
      const file = typeof File === 'function' ? new File([blob], model.fileName, { type: 'application/pdf' }) : null;
      lastScout = { url: URL.createObjectURL(blob), file, name: model.fileName };
      const canShare = !!(file && navigator.canShare && navigator.canShare({ files: [file] }));
      const pages = doc.internal.getNumberOfPages();
      const what = model.kind === 'atleta' ? `${model.cards} ficha${model.cards === 1 ? '' : 's'} individua${model.cards === 1 ? 'l' : 'is'}` : `ficha de ${model.games.length} jogo${model.games.length === 1 ? '' : 's'}`;
      UI.modal('Fichas de scout', `
        <div class="rounded-2xl bg-brand-50 border border-brand-100 px-4 py-3 text-sm text-navy-800"><b>Pronto: ${esc(what)}</b>
          <span class="block text-xs text-ink-600">${pages} página${pages === 1 ? '' : 's'} A4 · ${esc(model.fileName)}</span></div>
        <div class="mt-4 grid gap-2">
          <a class="btn-primary btn-lg w-full" href="${esc(lastScout.url)}" target="_blank" rel="noopener">🖨️ Abrir para imprimir</a>
          ${canShare ? '<button class="btn-outline w-full" data-action="scoutShare">📤 Enviar o PDF (WhatsApp, e-mail, impressora)</button>' : ''}
          <a class="btn-outline w-full" href="${esc(lastScout.url)}" download="${esc(model.fileName)}">⬇️ Baixar PDF</a>
          <button class="btn-ghost w-full" data-action="scoutMenu" data-arg="${esc(matchId)}">← Escolher outro jogo</button>
        </div>
        <p class="mt-3 text-xs text-ink-500">No celular, abra o PDF e use o menu do leitor (⋮ ou compartilhar) e Imprimir. Marque um risco a cada ação e escreva o total na caixinha.</p>`, { noFocus: true });
    } catch (err) {
      const box = document.getElementById('scout-status');
      if (box) { box.className = 'text-sm text-red-600'; box.textContent = err.message || 'Não deu para gerar as fichas.'; }
      else UI.toast(err.message || 'Não deu para gerar as fichas.', 'error');
    }
  }

  async function scoutShare() {
    if (!lastScout || !lastScout.file) return;
    try {
      await navigator.share({ files: [lastScout.file], title: lastScout.name });
    } catch (err) {
      if (err && err.name !== 'AbortError') UI.toast('Não deu para enviar. Use Baixar PDF.', 'error');
    }
  }

  async function schedulePdf() {
    const t = ctx.t;
    UI.modal('Tabela de jogos', '<p class="text-sm text-ink-600" id="schedule-status">Montando a tabela de jogos em PDF...</p>', { noFocus: true });
    try {
      const { doc, model } = await TournamentReport.createSchedulePdf(t);
      const blob = doc.output('blob');
      if (lastSchedule) URL.revokeObjectURL(lastSchedule.url);
      const file = typeof File === 'function' ? new File([blob], model.fileName, { type: 'application/pdf' }) : null;
      lastSchedule = { url: URL.createObjectURL(blob), file, name: model.fileName };
      const canShare = !!(file && navigator.canShare && navigator.canShare({ files: [file] }));
      const link = location.origin + location.pathname + '#/p/' + t.id + '/jogos';
      const msg = `${t.name}: tabela de jogos atualizada em ${model.updatedAt || model.generatedAt}. Acompanhe os jogos e baixe a versão mais nova: ${link}`;
      UI.modal('Tabela de jogos', `
        <div class="rounded-2xl bg-sun-100 border border-sun-300 px-4 py-3 text-sm text-navy-800"><b>Tabela atualizada em ${esc(model.updatedAt || model.generatedAt)}</b>
          <span class="block text-xs text-ink-600">${model.progress.done} de ${model.progress.total} jogos encerrados · ${esc(model.fileName)}</span></div>
        <div class="mt-4 grid gap-2">
          ${canShare ? '<button class="btn-primary btn-lg w-full" data-action="scheduleShare">📤 Compartilhar PDF (WhatsApp, e-mail...)</button>' : ''}
          <a class="${canShare ? 'btn-outline' : 'btn-primary btn-lg'} w-full" href="${esc(lastSchedule.url)}" download="${esc(model.fileName)}">⬇️ Baixar PDF</a>
          <a class="btn-outline w-full" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(msg)}">Enviar o link no WhatsApp</a>
        </div>
        <p class="mt-3 text-xs text-ink-500">O PDF mostra a tabela deste momento. O link abre a página do evento, que está sempre com a tabela mais nova.</p>`, { noFocus: true });
    } catch (err) {
      const box = document.getElementById('schedule-status');
      if (box) { box.className = 'text-sm text-red-600'; box.textContent = err.message || 'Não deu para gerar a tabela.'; }
      else UI.toast(err.message || 'Não deu para gerar a tabela.', 'error');
    }
  }

  async function scheduleShare() {
    if (!lastSchedule || !lastSchedule.file) return;
    try {
      await navigator.share({ files: [lastSchedule.file], title: lastSchedule.name });
      UI.closeModal();
    } catch (err) {
      if (err && err.name !== 'AbortError') UI.toast('Não deu para compartilhar. Use Baixar PDF.', 'error');
    }
  }

  // ------------------------------------------------------------------ relatório em PDF

  // Só o organizador e a administração, a qualquer momento depois do sorteio (antes do fim sai como parcial).
  function canReport(t) {
    return typeof TournamentReport !== 'undefined' && !!(t.matches || []).length && fullAccess();
  }

  function reportButton(cls) {
    return `<button class="${cls}" data-action="reportPdf">Relatório em PDF</button>`;
  }

  let lastReport = null; // { url, file }

  async function reportPdf() {
    const t = ctx.t;
    UI.modal('Relatório em PDF', '<p class="text-sm text-ink-600" id="report-status">Montando o relatório com todos os jogos e estatísticas...</p>', { noFocus: true });
    try {
      const { doc, model } = await TournamentReport.createPdf(t);
      const blob = doc.output('blob');
      if (lastReport) URL.revokeObjectURL(lastReport.url);
      const file = typeof File === 'function' ? new File([blob], model.fileName, { type: 'application/pdf' }) : null;
      lastReport = { url: URL.createObjectURL(blob), file, name: model.fileName };
      const canShare = !!(file && navigator.canShare && navigator.canShare({ files: [file] }));
      const pages = doc.internal.getNumberOfPages();
      UI.modal('Relatório em PDF', `
        <div class="rounded-2xl bg-brand-50 px-4 py-3 text-sm text-navy-800"><b>${esc(model.fileName)}</b><span class="block text-xs text-ink-500">${pages} ${pages === 1 ? 'página' : 'páginas'} · ${model.progress.finished ? 'evento encerrado' : `parcial: ${model.progress.done} de ${model.progress.total} jogos encerrados`}</span></div>
        ${model.progress.finished ? '' : '<p class="mt-3 text-xs text-ink-500">O evento ainda não terminou, então campeão, classificação e prêmios podem mudar. Gere de novo no fim para ter o relatório final.</p>'}
        <p class="mt-3 text-xs text-ink-500">O relatório não mostra documento, data de nascimento nem foto dos atletas.</p>
        <div class="mt-4 flex flex-wrap gap-2">
          <a class="btn-primary" href="${esc(lastReport.url)}" download="${esc(model.fileName)}">Baixar PDF</a>
          <a class="btn-outline" href="${esc(lastReport.url)}" target="_blank" rel="noopener">Abrir</a>
          ${canShare ? '<button class="btn-outline" data-action="reportShare">Compartilhar</button>' : ''}
        </div>`, { noFocus: true });
    } catch (err) {
      const box = document.getElementById('report-status');
      if (box) { box.className = 'text-sm text-red-600'; box.textContent = err.message || 'Não deu para gerar o relatório.'; }
      else UI.toast(err.message || 'Não deu para gerar o relatório.', 'error');
    }
  }

  // Envia o PDF pelo menu do celular (WhatsApp, e-mail, Arquivos...).
  async function reportShare() {
    if (!lastReport || !lastReport.file) return;
    try {
      await navigator.share({ files: [lastReport.file], title: lastReport.name });
      UI.closeModal();
    } catch (err) {
      if (err && err.name !== 'AbortError') UI.toast('Não deu para compartilhar. Use Baixar PDF.', 'error');
    }
  }

  function share() {
    const t = ctx.t;
    const { released, due } = billingInfo(t);
    const url = location.origin + location.pathname + '#/p/' + t.id;
    const remote = Store.isRemote();
    UI.modal('Compartilhar evento', `
      <label class="flex items-center gap-3 rounded-2xl border border-slate-200 p-4">
        <input type="checkbox" id="public-toggle" ${t.public ? 'checked' : ''} class="w-5 h-5 accent-brand-600" data-change="togglePublic" />
        <span><b class="text-navy-800">Evento público</b><span class="block text-xs text-ink-500">Aparece na lista de eventos e pode ser aberto por qualquer pessoa com o link.</span></span>
      </label>
      ${remote && !released ? `<p class="mt-3 text-sm rounded-xl bg-sun-100 px-4 py-3 text-navy-800">O link público abre para o público depois do pagamento de ${money(due)} (aba Cobrança).</p>` : ''}
      ${!remote ? '<p class="mt-3 text-sm rounded-xl bg-slate-100 px-4 py-3 text-ink-600">Modo local: o link abre só neste aparelho. Para atletas e torcida acompanharem de qualquer celular, ligue o servidor (README).</p>' : ''}
      <label class="field mt-4"><span>Link</span><input readonly value="${esc(url)}" class="input" id="share-url" /></label>
      <div class="mt-3 flex flex-wrap gap-2">
        <button class="btn-primary" data-action="copyLink">Copiar link</button>
        <a class="btn-outline" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(t.name + ' – tabela, jogos e destaques: ' + url)}">Enviar no WhatsApp</a>
      </div>`, { noFocus: true });
  }

  function togglePublic(input) {
    ctx.t.public = input.checked;
    Store.save(ctx.t);
    UI.toast(input.checked ? 'Evento marcado como público.' : 'Evento agora é privado.', 'ok');
  }

  function deleteTournament() {
    const t = ctx.t;
    UI.confirmBox(`Excluir o evento "${t.name}"? Isso apaga equipes, jogos e estatísticas e não tem como desfazer.`, async () => {
      try {
        await Store.remove(t.id);
        location.hash = '#/painel';
        UI.toast('Evento excluído.', 'ok');
      } catch (err) { UI.toast(err.message, 'error'); }
    }, 'Excluir');
  }

  return {
    form, sportChanged, setPreset, customPointsToggle, regToggle, pickFile, clearFile, openFile, fileSlot, parseItem, submitForm, show, refresh, teamModal, addPlayerRow, saveTeam, removeTeam, bulkTeamsModal, saveBulkTeams,
    addStaffRow, draw, redraw, drawShow, includeTeams, openMatch, openLive, saveMatch, clearMatch, playerCard, copyFeePix, share, togglePublic, makePublic, flyerHero, eventTypeChanged, refereeToggle, deleteTournament, commit, reportPdf, reportShare, schedulePdf, scheduleShare, scoutMenu, scoutPdf, scoutShare, flyerPdf, flyerShare,
    context: () => ctx
  };
})();
