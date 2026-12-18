/*
 * Direitos: © Antero Consultoria e Registro de Marcas. Todos os direitos reservados.
 *
 * Inscrição das equipes pelo app (recurso escondido, ligado só pela administração):
 * formulário público com o Pix da plataforma e comprovante, e a aba "Inscrições" do organizador.
 * O dinheiro vai para o Pix da plataforma; a administração confirma o pagamento e repassa ao
 * organizador o valor arrecadado já sem a taxa do evento (Administração › Repasses).
 */
const RegViews = (() => {
  'use strict';

  const { esc, money } = UI;
  const ctx = () => TournamentViews.context();
  const LOCAL_RECEIPT_MAX = 1.2 * 1024 * 1024;
  const REMOTE_RECEIPT_MAX = 5 * 1024 * 1024;
  let cache = { id: null, list: [] };

  function today() {
    const d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  // Situação das inscrições pelo app (vale para a página pública e para o organizador).
  function enabledOnPlatform() {
    return !!Number(Store.pricing().appRegEnabled);
  }

  function status(t, takenOverride) {
    const reg = (t && t.registration) || {};
    if (!enabledOnPlatform()) return { open: false, reason: 'Este evento não recebe inscrições pelo app.' };
    if (!reg.enabled) return { open: false, reason: 'Este evento não recebe inscrições pelo app.' };
    const max = Number(reg.maxTeams) || 0;
    const taken = takenOverride !== undefined ? takenOverride : Number(reg.taken) || 0;
    const left = max ? Math.max(0, max - taken) : null;
    if (reg.deadline && today() > reg.deadline) return { open: false, reason: 'As inscrições pelo app terminaram em ' + UI.date(reg.deadline) + '.', left, max, taken };
    if (max && left === 0) return { open: false, reason: 'As vagas pelo app acabaram.', left, max, taken };
    return { open: true, left, max, taken };
  }

  // O pagamento vai para o Pix da plataforma (configurado na Administração).
  function pixFor(t) {
    const reg = t.registration || {};
    const p = Store.pricing();
    const fee = Number(reg.fee) || 0;
    if (!p.adminPixKey || !fee) return '';
    return Media.pixCode({ key: p.adminPixKey, name: p.adminPixName || APP_CONFIG.appName, city: p.adminPixCity, amount: fee, txid: 'INSC' + String(t.id).replace(/[^A-Za-z0-9]/g, '') });
  }

  // ------------------------------------------------------------------ página pública

  function publicTab(t) {
    const s = UI.sportOf(t);
    const reg = t.registration || {};
    const st = status(t);
    const word = s.teamLabel.toLowerCase();
    if (!st.open) return UI.empty('Inscrições fechadas', st.reason);
    const fee = Number(reg.fee) || 0;
    const pix = pixFor(t);
    const size = Number(t.teamSize) || 0;
    return `<div class="grid lg:grid-cols-5 gap-4" id="reg-public">
      <div class="lg:col-span-2 card p-6">
        <p class="eyebrow">1. Pague a inscrição</p>
        <p class="mt-2 font-display text-3xl font-extrabold text-navy-800">${fee ? money(fee) : 'Sem taxa'}<span class="text-base font-semibold text-ink-500"> por ${esc(word)}</span></p>
        ${st.left !== null ? `<p class="mt-1 text-sm text-ink-500">${st.left} vaga(s) restante(s)${reg.deadline ? ' · até ' + UI.date(reg.deadline) : ''}</p>` : reg.deadline ? `<p class="mt-1 text-sm text-ink-500">Inscrições até ${UI.date(reg.deadline)}</p>` : ''}
        ${pix ? `<div class="mt-4 flex justify-center"><div id="reg-qr" class="bg-white p-2 rounded-xl" aria-label="QR Code do Pix"></div></div>
          <label class="field mt-4"><span>Pix copia e cola</span><textarea id="reg-pix" readonly rows="3" class="input text-xs font-mono">${esc(pix)}</textarea></label>
          <button type="button" class="btn-outline w-full" data-action="copyPix">Copiar código Pix</button>
          <p class="mt-3 text-xs text-ink-500">Recebedor: ${esc(Store.pricing().adminPixName || APP_CONFIG.appName || 'plataforma')}, a plataforma do evento. A plataforma confirma o pagamento e repassa o valor ao organizador do evento.</p>` : fee ? '<p class="mt-4 text-sm text-ink-500">Combine o pagamento com o responsável pelo evento.</p>' : ''}
        ${reg.instructions ? `<p class="mt-4 text-sm text-ink-600 whitespace-pre-line">${esc(reg.instructions)}</p>` : ''}
      </div>
      <form class="lg:col-span-3 card p-6" data-form="publicRegistration" novalidate>
        <p class="eyebrow">2. Dados ${s.kind === 'dupla' ? 'da dupla' : 'da equipe'}</p>
        <label class="field mt-3"><span>Nome ${s.kind === 'dupla' ? 'da dupla' : 'da equipe'} *</span><input name="teamName" required maxlength="80" class="input" /></label>
        <label class="field"><span>Logo (opcional)</span><input name="logoFile" type="file" accept="image/*" class="input" /></label>
        <div class="grid sm:grid-cols-3 gap-3">
          <label class="field"><span>Responsável *</span><input name="captainName" required maxlength="80" class="input" autocomplete="name" /></label>
          <label class="field"><span>WhatsApp *</span><input name="captainPhone" required maxlength="20" inputmode="tel" class="input" autocomplete="tel" /></label>
          <label class="field"><span>E-mail *</span><input name="captainEmail" type="email" required maxlength="120" class="input" autocomplete="email" /></label>
        </div>
        <label class="field"><span>Atletas (um por linha${size > 1 ? ', ' + size + ' ou mais' : ''})</span><textarea name="players" rows="${Math.min(8, Math.max(3, size || 4))}" class="input" placeholder="Nome do atleta"></textarea></label>
        ${fee ? `<label class="field"><span>Comprovante do Pix (foto ou PDF)</span><input name="receiptFile" type="file" accept="image/*,application/pdf" class="input" /><span class="text-[11px] text-ink-400">Se não tiver agora, envie depois para o responsável pelo evento.</span></label>` : ''}
        <label class="mt-2 flex items-start gap-3 rounded-2xl bg-brand-50 p-4 text-sm text-navy-800">
          <input type="checkbox" name="consentimento" required class="mt-1 w-5 h-5 accent-brand-600" />
          <span>Autorizo o uso dos dados desta inscrição pelo organizador do evento, apenas para organizar o evento, e a divulgação de fotos e vídeos dos jogos, de acordo com a <a href="#/privacidade" class="underline">Política de Privacidade</a> e a LGPD (Lei 13.709/2018).</span>
        </label>
        <button class="btn-primary mt-4 w-full">Enviar inscrição</button>
        <p class="mt-2 text-xs text-ink-400">A equipe entra na tabela depois que o organizador confere o pagamento.</p>
      </form>
    </div>`;
  }

  function afterPublic(t) {
    const pix = pixFor(t);
    if (pix) Media.drawQr(document.getElementById('reg-qr'), pix);
  }

  async function copyPix() {
    const el = document.getElementById('reg-pix');
    if (!el) return;
    try { await navigator.clipboard.writeText(el.value); } catch (e) { el.select(); document.execCommand('copy'); }
    UI.toast('Código Pix copiado.');
  }

  async function readReceipt(file) {
    if (!file) return null;
    let dataUrl;
    if (/^image\//.test(file.type)) dataUrl = await Media.compressImage(file, 1600, 0.8);
    else if (file.type === 'application/pdf' || /\.pdf$/i.test(file.name)) dataUrl = await Media.readAsDataUrl(file);
    else throw new Error('O comprovante precisa ser uma foto ou um PDF.');
    const limit = Store.isRemote() ? REMOTE_RECEIPT_MAX : LOCAL_RECEIPT_MAX;
    if (Media.bytesOf(dataUrl) > limit) throw new Error('Comprovante grande demais (até ' + (Store.isRemote() ? '5 MB' : '1,2 MB') + ').');
    return { dataUrl, name: file.name, type: file.type || 'application/pdf' };
  }

  async function submit(form) {
    const t = ctx().t;
    const d = UI.formData(form);
    const clean = (v, n) => String(v || '').trim().slice(0, n);
    const data = {
      teamName: clean(d.teamName, 80), captainName: clean(d.captainName, 80), captainPhone: clean(d.captainPhone, 20), captainEmail: clean(d.captainEmail, 120),
      players: String(d.players || '').split('\n').map((l) => l.trim().slice(0, 80)).filter(Boolean).slice(0, 40),
      consentimento: !!d.consentimento
    };
    if (data.teamName.length < 2) return UI.toast('Informe o nome da equipe.', 'error');
    if (!data.captainName) return UI.toast('Informe o nome do responsável.', 'error');
    if (String(data.captainPhone).replace(/\D/g, '').length < 10) return UI.toast('Informe um WhatsApp com DDD.', 'error');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.captainEmail)) return UI.toast('Informe um e-mail válido.', 'error');
    if (!data.consentimento) return UI.toast('Para se inscrever, marque a autorização de uso de imagem e de dados (LGPD).', 'error');
    const button = form.querySelector('button');
    button.disabled = true;
    button.textContent = 'Enviando...';
    try {
      const logoFile = form.querySelector('[name=logoFile]').files[0];
      if (logoFile) {
        if (!/^image\//.test(logoFile.type)) throw new Error('A logo precisa ser uma imagem.');
        data.logo = await Media.compressImage(logoFile, 512, 0.85);
      }
      const receiptInput = form.querySelector('[name=receiptFile]');
      const receipt = await readReceipt(receiptInput && receiptInput.files[0]);
      if (receipt) { data.receipt = receipt.dataUrl; data.receiptName = receipt.name; data.receiptType = receipt.type; }
      await Store.publicRegister(t.id, data);
      document.getElementById('reg-public').innerHTML = `<div class="lg:col-span-5 card p-8 text-center">
        <p class="text-4xl">✅</p>
        <h2 class="mt-3 font-display text-2xl font-extrabold text-navy-800">Inscrição enviada</h2>
        <p class="mt-2 text-ink-600">"${esc(data.teamName)}" está na lista do organizador. Ele confere o pagamento e confirma a equipe na tabela.</p>
        ${receipt ? '' : '<p class="mt-2 text-sm text-ink-500">Lembre de enviar o comprovante do Pix para o responsável pelo evento.</p>'}
      </div>`;
    } catch (err) {
      UI.toast(err.message, 'error');
      button.disabled = false;
      button.textContent = 'Enviar inscrição';
    }
  }

  // ------------------------------------------------------------------ aba do organizador

  const STATUS = { pendente: ['Aguardando', 'bg-sun-100 text-navy-800'], aprovada: ['Confirmada', 'bg-brand-50 text-brand-700'], recusada: ['Recusada', 'bg-red-50 text-red-700'] };

  function organizerTab(t) {
    if (!Store.premium(t)) {
      return `<div class="rounded-2xl bg-sun-100 px-5 py-4 text-sm text-navy-800"><b>A inscrição pelo app faz parte dos recursos extras.</b> Fica liberada no período de teste e nos eventos pagos. Veja a aba Cobrança.</div>`;
    }
    const reg = t.registration || {};
    const link = location.origin + location.pathname + '#/p/' + t.id + '/inscricao';
    return `<div class="flex flex-wrap items-center justify-between gap-3 mb-4">
        <p class="text-sm text-ink-500">${reg.enabled ? `As equipes se inscrevem pela página pública do evento${t.public ? '' : ' (deixe o evento público em Compartilhar)'} e pagam no Pix da plataforma. A plataforma confirma cada pagamento e repassa a você o total já sem a taxa do evento. Você confirma quais equipes entram.` : 'As inscrições pelo app estão desligadas. Ligue em Editar, seção Inscrições.'}</p>
        ${reg.enabled ? `<button class="btn-outline" data-action="copyRegLink" data-arg="${esc(link)}">Copiar link de inscrição</button>` : ''}
      </div>
      <div id="reg-list"><p class="text-sm text-ink-500">Carregando inscrições...</p></div>`;
  }

  async function afterOrganizer(t) {
    const box = document.getElementById('reg-list');
    if (!box || !Store.premium(t)) return;
    try {
      const list = await Store.registrations(t);
      cache = { id: t.id, list };
      if (!document.getElementById('reg-list')) return;
      box.innerHTML = renderList(t, list);
    } catch (err) {
      box.innerHTML = `<p class="text-sm text-red-600">${esc(err.message)}</p>`;
    }
  }

  function renderList(t, list) {
    const st = status(t, list.filter((r) => r.status !== 'recusada').length);
    const head = st.max ? `<p class="mb-3 text-sm font-semibold text-navy-800">${st.taken} de ${st.max} vagas ocupadas${st.open ? '' : ' · ' + esc(st.reason)}</p>` : '';
    if (!list.length) return head + UI.empty('Nenhuma inscrição ainda', 'Mande o link de inscrição para as equipes.');
    const sorted = list.slice().sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
    return head + `<div class="grid md:grid-cols-2 gap-3">${sorted.map((r) => {
      const [label, cls] = STATUS[r.status] || STATUS.pendente;
      const wa = String((r.captain || {}).phone || '').replace(/\D/g, '');
      const logo = r.logo && r.logo.url ? Media.img(r.logo.url, 'Logo', 'w-12 h-12 rounded-xl object-cover', 128) : '<span class="w-12 h-12 rounded-xl bg-slate-100 flex items-center justify-center">🛡️</span>';
      return `<div class="card p-4">
        <div class="flex items-start gap-3">${logo}
          <div class="min-w-0 flex-1">
            <div class="flex flex-wrap items-center gap-2"><b class="text-navy-800">${esc(r.teamName)}</b><span class="chip ${cls}">${label}</span>${r.amount ? `<span class="chip ${r.payment === 'confirmado' ? 'bg-brand-50 text-brand-700' : 'bg-slate-100 text-ink-600'}">${r.payment === 'confirmado' ? 'Pagamento confirmado' : 'Pagamento em conferência'} · ${money(r.amount)}</span>` : ''}</div>
            <p class="text-xs text-ink-400">${r.createdAt ? UI.date(String(r.createdAt).slice(0, 10)) : ''}</p>
          </div>
        </div>
        <div class="mt-3 text-sm text-ink-600 space-y-1">
          <p>${esc((r.captain || {}).name || '')}${wa ? ` · <a class="underline" target="_blank" rel="noopener" href="https://wa.me/${esc(wa.length <= 11 ? '55' + wa : wa)}">WhatsApp</a>` : ''}${(r.captain || {}).email ? ` · <a class="underline" href="mailto:${esc(r.captain.email)}">${esc(r.captain.email)}</a>` : ''}</p>
          ${(r.players || []).length ? `<p class="text-xs text-ink-500">${(r.players || []).map(esc).join(', ')}</p>` : ''}
        </div>
        <div class="mt-3 flex flex-wrap gap-2">
          ${r.hasReceipt ? `<button class="btn-xs" data-action="regReceipt" data-arg="${esc(r.id)}">Ver comprovante</button>` : '<span class="text-xs text-ink-400 self-center">Sem comprovante</span>'}
          ${Store.can('repasses') && r.amount && r.payment !== 'confirmado' ? `<button class="btn-xs" data-action="regConfirmPay" data-arg="${esc(r.id)}">Confirmar pagamento (ADM)</button>` : ''}
          ${r.status === 'pendente' ? `<button class="btn-xs" data-action="regApprove" data-arg="${esc(r.id)}">Confirmar e incluir</button><button class="btn-xs text-red-600" data-action="regReject" data-arg="${esc(r.id)}">Recusar</button>` : ''}
        </div>
      </div>`;
    }).join('')}</div>`;
  }

  function find(id) {
    return (cache.list || []).find((r) => r.id === id);
  }

  async function approve(id) {
    const t = ctx().t;
    const r = find(id);
    if (!r || r.status !== 'pendente') return;
    if (TournamentEngine.drawStarted(t)) { UI.toast('Algum jogo já começou. Para incluir mais equipes, refaça o sorteio na aba Jogos.', 'error'); return; }
    if ((t.teams || []).some((tm) => tm.registrationId === r.id)) return;
    const E = TournamentEngine;
    t.teams = t.teams || [];
    t.teams.push({
      id: E.uid('tm'), name: r.teamName, shortName: '', color: '', seed: false, logo: r.logo || null, viaApp: true, registrationId: r.id,
      contact: { name: (r.captain || {}).name || '', phone: (r.captain || {}).phone || '', email: (r.captain || {}).email || '' },
      players: (r.players || []).map((name) => { const a = Store.athleteByName(name); return { id: E.uid('p'), athleteId: a ? a.id : null, name, number: '', position: '' }; })
    });
    if (t.status === 'rascunho') t.status = 'inscricoes';
    try {
      await Store.setRegistration(t, r.id, 'aprovada');
    } catch (err) {
      t.teams = t.teams.filter((tm) => tm.registrationId !== r.id);
      UI.toast(err.message, 'error');
      return;
    }
    TournamentViews.commit(t);
    UI.toast(r.teamName + ' confirmada e incluída nas equipes.');
    TournamentViews.refresh();
  }

  async function reject(id) {
    const t = ctx().t;
    const r = find(id);
    if (!r || r.status !== 'pendente') return;
    UI.confirmBox('Recusar a inscrição de "' + r.teamName + '"? A vaga volta a ficar livre. Se a equipe já pagou, combine a devolução com ela.', async () => {
      try {
        await Store.setRegistration(t, r.id, 'recusada');
        TournamentViews.refresh();
      } catch (err) { UI.toast(err.message, 'error'); }
    }, 'Recusar');
  }

  async function receipt(id) {
    try {
      const item = await Store.registrationReceipt(ctx().t, id);
      if (!item) { UI.toast('Esta inscrição não tem comprovante.', 'error'); return; }
      Media.open(item, false);
    } catch (err) { UI.toast(err.message, 'error'); }
  }

  async function confirmPay(id) {
    if (!Store.can('repasses')) return;
    try {
      await Store.confirmPayment(ctx().t, id, true);
      UI.toast('Pagamento confirmado.');
      TournamentViews.refresh();
    } catch (err) { UI.toast(err.message, 'error'); }
  }

  async function copyLink(link) {
    try { await navigator.clipboard.writeText(link); UI.toast('Link de inscrição copiado.'); } catch (e) { UI.toast(link); }
  }

  return { status, publicTab, afterPublic, copyPix, submit, organizerTab, afterOrganizer, approve, reject, receipt, confirmPay, copyLink, enabledOnPlatform };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = RegViews;
