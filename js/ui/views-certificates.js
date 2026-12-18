/*
 * Direitos: © Antero Consultoria e Registro de Marcas. Todos os direitos reservados.
 *
 * Telas dos certificados de participação e de destaque.
 *   organizerTab   aba "Certificados" do organizador e da administração: ajustes, melhores atletas
 *                  (certificado de destaque com os números do relatório), lista por equipe
 *                  (atletas e comissão técnica) e arbitragem; gera um, uma equipe ou todos.
 *   publicTab      aba "Meu certificado" da página pública, quando o organizador libera e o torneio acabou.
 * O PDF sai na hora e pode ser baixado ou enviado pelo menu do celular (WhatsApp, e-mail...).
 */
const CertViews = (() => {
  'use strict';

  const esc = UI.esc;
  const Cert = () => TournamentCertificate;
  const ctx = () => TournamentViews.context();

  // ------------------------------------------------------------------ aba do organizador e da ADM

  function organizerTab(t, admin) {
    const cfg = Cert().settings(t);
    const people = Cert().people(t);
    const finished = (t.matches || []).length && TournamentEngine.isFinished(t);
    const label = UI.sportOf(t).teamLabel;
    const row = (p) => `<li class="flex items-center justify-between gap-3 py-2 border-b border-slate-100 last:border-0">
        <span class="min-w-0"><b class="text-navy-800">${esc(p.name)}</b><span class="block text-xs text-ink-500">${esc(p.role)}</span></span>
        <button class="btn-xs shrink-0" data-action="certOne" data-arg="${esc(p.key)}">Gerar</button></li>`;
    const teams = (t.teams || []).map((tm) => {
      const list = people.filter((p) => p.teamId === tm.id);
      if (!list.length) return '';
      return `<details class="card p-4" ${t.teams.length <= 2 ? 'open' : ''}>
        <summary class="flex items-center justify-between gap-3 cursor-pointer"><span class="min-w-0">${UI.teamBadge(t, tm.id)}</span><span class="text-xs text-ink-500 shrink-0">${list.length} pessoa(s)</span></summary>
        <div class="mt-3"><button class="btn-xs" data-action="certGroup" data-arg="team:${esc(tm.id)}">Gerar todos ${SportsRules.teamArticles(label).do} ${esc(label.toLowerCase())} (um PDF)</button></div>
        <ul class="mt-2">${list.map(row).join('')}</ul></details>`;
    }).join('');
    const refs = people.filter((p) => p.kind === 'arbitragem');
    const best = Cert().bestAthletes(t);
    const bestRow = (p) => `<li class="flex items-center justify-between gap-3 py-2 border-b border-slate-100 last:border-0">
        <span class="min-w-0"><b class="text-navy-800">${esc(p.award.icon || '⭐')} ${esc(p.name)}</b><span class="block text-xs text-ink-500">${esc(p.award.label)}${p.teamName ? ' · ' + esc(p.teamName) : ''} · ${esc(String(p.award.value).replace('.', ','))} ${esc(SportsRules.softLower(p.award.unit))}</span></span>
        <button class="btn-xs shrink-0" data-action="certOne" data-arg="${esc(p.key)}">Gerar</button></li>`;
    const bestCard = `<div class="card p-4 mb-4 border-sun-200">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <h3 class="font-display font-bold text-navy-800">🏅 Melhores atletas (certificado de destaque)</h3>
          ${best.length ? `<button class="btn-primary w-full sm:w-auto" data-action="certGroup" data-arg="best">Gerar todos os destaques (${best.length})</button>` : ''}
        </div>
        ${best.length
          ? `<p class="mt-1 text-xs text-ink-500">Cada prêmio do relatório do evento vira um certificado, com o número da estatística do atleta. Empates recebem o mesmo prêmio.</p><ul class="mt-2">${best.map(bestRow).join('')}</ul>`
          : `<p class="mt-2 text-sm text-ink-500">${finished ? 'Nenhum atleta tem estatística lançada nos jogos. Lance os números nas súmulas para gerar os destaques.' : 'Disponível quando o último jogo terminar: os destaques saem com os números finais do relatório do evento.'}</p>`}
      </div>`;

    const settingsCard = admin ? `<div class="card p-5">
        <h2 class="font-display text-lg font-bold text-navy-800">Ajustes do organizador</h2>
        <p class="mt-2 text-sm text-ink-600">Assinatura: <b>${esc(cfg.signName || '—')}</b>${cfg.signRole ? ' · ' + esc(cfg.signRole) : ''}${cfg.workload ? ' · carga horária ' + esc(cfg.workload) : ''}</p>
        <p class="mt-1 text-sm text-ink-600">Atletas geram o próprio certificado na página pública: <b>${cfg.athletes ? 'sim' : 'não'}</b>.</p>
      </div>` : `<form class="card p-5 space-y-1" data-form="certSettings" data-tid="${esc(t.id)}">
        <h2 class="font-display text-lg font-bold text-navy-800">Ajustes do certificado</h2>
        <div class="grid sm:grid-cols-2 gap-3">
          <label class="field"><span>Nome de quem assina</span><input name="signName" value="${esc(cfg.signName)}" maxlength="80" class="input" placeholder="Responsável pelo evento" /></label>
          <label class="field"><span>Função de quem assina</span><input name="signRole" value="${esc(cfg.signRole)}" maxlength="80" class="input" placeholder="Organização do evento" /></label>
        </div>
        <label class="field"><span>Carga horária (opcional)</span><input name="workload" value="${esc(cfg.workload)}" maxlength="30" class="input" placeholder="Ex.: 8 horas" /></label>
        <label class="flex items-start gap-3 rounded-2xl border border-slate-200 p-4 mt-2">
          <input type="checkbox" name="athletes" ${cfg.athletes ? 'checked' : ''} class="w-5 h-5 mt-0.5 accent-brand-600" />
          <span><b class="text-navy-800">Atletas podem gerar o próprio certificado</b><span class="block text-xs text-ink-500">Depois que o evento acabar, a página pública ganha a aba "Meu certificado": o atleta escolhe a equipe e o nome e baixa o PDF.</span></span>
        </label>
        <div class="pt-2 flex justify-end"><button class="btn-primary">Salvar ajustes</button></div>
      </form>`;

    return `
      <div class="flex flex-wrap items-center justify-between gap-3 mb-4">
        <p class="text-sm text-ink-500 max-w-2xl">Certificados em PDF: de destaque para os melhores atletas e de participação para atletas, comissão técnica e arbitragem. Sai na hora e pode ser enviado por WhatsApp ou e-mail. Não leva documento, nascimento nem foto.</p>
        ${people.length ? `<button class="btn-outline w-full sm:w-auto" data-action="certGroup" data-arg="all">Gerar todos de participação (${people.length})</button>` : ''}
      </div>
      ${finished ? '' : '<p class="mb-4 text-xs rounded-xl bg-sun-100 text-navy-800 px-4 py-3">O evento ainda não acabou: os certificados saem sem colocação e sem prêmios. Gere de novo no fim para incluir as conquistas.</p>'}
      ${bestCard}
      <div class="grid lg:grid-cols-3 gap-4">
        <div class="lg:col-span-2 space-y-3">
          ${teams || UI.empty('Ninguém cadastrado ainda', 'Cadastre os atletas e a comissão técnica na aba ' + (label === 'Atleta' ? 'Atletas' : label + 's') + '.')}
          <div class="card p-4">
            <div class="flex flex-wrap items-center justify-between gap-3"><h3 class="font-display font-bold text-navy-800">Arbitragem</h3>
              ${refs.length ? '<button class="btn-xs" data-action="certGroup" data-arg="arb">Gerar todos da arbitragem (um PDF)</button>' : ''}</div>
            ${refs.length ? `<ul class="mt-2">${refs.map(row).join('')}</ul>` : `<p class="mt-2 text-sm text-ink-500">Cadastre árbitros, assistentes (bandeiras), mesários e apontadores na aba <a class="font-semibold text-navy-700 underline" href="${esc(ctx().base)}/arbitros">Árbitros</a>.</p>`}
          </div>
        </div>
        <div class="space-y-4">${settingsCard}</div>
      </div>`;
  }

  function saveSettings(formEl) {
    const c = ctx();
    if (!c || c.mode !== 'organizer') return;
    const d = UI.formData(formEl);
    c.t.certificates = { athletes: !!d.athletes, signName: String(d.signName || '').trim(), signRole: String(d.signRole || '').trim(), workload: String(d.workload || '').trim() };
    Store.save(c.t);
    TournamentViews.refresh();
    UI.toast('Ajustes do certificado salvos.', 'ok');
  }

  // ------------------------------------------------------------------ aba pública

  function publicTab(t) {
    if (!Cert().athletesCanRequest(t)) return UI.empty('Certificados indisponíveis', 'A organização ainda não liberou os certificados deste evento.');
    const people = Cert().people(t).filter((p) => p.kind === 'atleta');
    const groups = (t.teams || []).map((tm) => {
      const list = people.filter((p) => p.teamId === tm.id);
      return list.length ? `<optgroup label="${esc(tm.name)}">${list.map((p) => `<option value="${esc(p.key)}">${esc(p.name)}</option>`).join('')}</optgroup>` : '';
    }).join('');
    return `<div class="card p-6 max-w-xl">
      <h2 class="font-display text-xl font-bold text-navy-800">Meu certificado de participação</h2>
      <p class="mt-1 text-sm text-ink-500">Escolha o seu nome na lista da sua ${esc(UI.sportOf(t).teamLabel.toLowerCase())}. O PDF sai na hora, para baixar ou enviar por WhatsApp e e-mail.</p>
      <label class="field mt-4"><span>Seu nome</span><select id="cert-person" class="input"><option value="">Escolha...</option>${groups}</select></label>
      <button class="btn-primary mt-4" data-action="certPublic">Gerar meu certificado</button>
      <p class="mt-3 text-xs text-ink-400">Não achou o seu nome? Fale com a organização do evento.</p>
    </div>`;
  }

  // ------------------------------------------------------------------ gerar e enviar

  function pick(arg) {
    const c = ctx();
    if (!c) return [];
    const all = Cert().people(c.t);
    if (c.mode === 'public') return all.filter((p) => p.kind === 'atleta' && p.key === arg);
    const best = Cert().bestAthletes(c.t);
    if (arg === 'best') return best;
    if (String(arg).indexOf('d.') === 0) return best.filter((p) => p.key === arg);
    if (arg === 'all') return all;
    if (arg === 'arb') return all.filter((p) => p.kind === 'arbitragem');
    if (String(arg).indexOf('team:') === 0) return all.filter((p) => p.teamId === arg.slice(5));
    return all.filter((p) => p.key === arg);
  }

  function generateOne(arg) { return generate(pick(arg)); }
  function generateGroup(arg) { return generate(pick(arg)); }

  function generatePublic() {
    const c = ctx();
    const sel = document.getElementById('cert-person');
    if (!c || !sel || !sel.value) { UI.toast('Escolha o seu nome na lista.', 'error'); return; }
    if (!Cert().athletesCanRequest(c.t)) { UI.toast('A organização não liberou os certificados.', 'error'); return; }
    return generate(pick(sel.value));
  }

  let last = null; // { url, file, name, title }

  async function generate(list) {
    const c = ctx();
    if (!c || !list.length) { UI.toast('Ninguém para gerar.', 'error'); return; }
    const t = c.t;
    UI.modal('Certificado', `<p class="text-sm text-ink-600" id="cert-status">Gerando ${list.length > 1 ? list.length + ' certificados' : 'o certificado'}...</p>`, { noFocus: true });
    try {
      const { doc, fileName, count } = await Cert().createPdf(t, list);
      const blob = doc.output('blob');
      if (last) URL.revokeObjectURL(last.url);
      const file = typeof File === 'function' ? new File([blob], fileName, { type: 'application/pdf' }) : null;
      const title = (list.every((p) => p.kind === 'destaque') ? 'Certificado de destaque – ' : 'Certificado de participação – ') + (t.name || 'Evento');
      last = { url: URL.createObjectURL(blob), file, name: fileName, title };
      const canShare = !!(file && navigator.canShare && navigator.canShare({ files: [file] }));
      const who = count === 1 ? list[0].name : count + ' certificados';
      const text = title + (count === 1 ? ' – ' + list[0].name : '');
      UI.modal('Certificado pronto', `
        <div class="rounded-2xl bg-brand-50 px-4 py-3 text-sm text-navy-800"><b>${esc(fileName)}</b><span class="block text-xs text-ink-500">${esc(who)} · ${count} ${count === 1 ? 'página' : 'páginas'}</span></div>
        <div class="mt-4 flex flex-wrap gap-2">
          <a class="btn-primary" href="${esc(last.url)}" download="${esc(fileName)}">Baixar PDF</a>
          <a class="btn-outline" href="${esc(last.url)}" target="_blank" rel="noopener">Abrir</a>
          ${canShare ? '<button class="btn-outline" data-action="certShare">Enviar (WhatsApp, e-mail...)</button>' : ''}
        </div>
        <div class="mt-3 flex flex-wrap gap-2">
          <a class="btn-xs" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(text)}">Abrir o WhatsApp</a>
          <a class="btn-xs" href="mailto:?subject=${encodeURIComponent(text)}&body=${encodeURIComponent('Segue em anexo o ' + title.charAt(0).toLowerCase() + title.slice(1) + '.')}">Abrir o e-mail</a>
        </div>
        <p class="mt-3 text-xs text-ink-500">${canShare ? 'No celular, toque em Enviar e escolha WhatsApp ou e-mail: o PDF vai anexado. ' : ''}No computador, baixe o PDF e anexe na conversa do WhatsApp ou no e-mail.</p>`, { noFocus: true });
    } catch (err) {
      const box = document.getElementById('cert-status');
      if (box) { box.className = 'text-sm text-red-600'; box.textContent = err.message || 'Não deu para gerar o certificado.'; }
      else UI.toast(err.message || 'Não deu para gerar o certificado.', 'error');
    }
  }

  // Envia o PDF pelo menu do celular (WhatsApp, e-mail, Arquivos...).
  async function share() {
    if (!last || !last.file) return;
    try {
      await navigator.share({ files: [last.file], title: last.title });
      UI.closeModal();
    } catch (err) {
      if (err && err.name !== 'AbortError') UI.toast('Não deu para enviar. Use Baixar PDF.', 'error');
    }
  }

  return { organizerTab, publicTab, saveSettings, generateOne, generateGroup, generatePublic, share };
})();
