/*
 * Direitos: © Antero Consultoria e Registro de Marcas. Todos os direitos reservados.
 *
 * Navegação entre telas (pelo endereço #/...) e os toques e formulários de todo o app.
 */
(function () {
  'use strict';

  const view = () => document.getElementById('view');

  const routes = [
    [/^#?\/?$/, () => SiteViews.home(view())],
    [/^#\/torneios$/, (m, q) => SiteViews.publicTournaments(view(), q)],
    [/^#\/precos$/, () => SiteViews.pricingPage(view())],
    [/^#\/mural$/, () => MediaViews.mural(view())],
    [/^#\/privacidade$/, () => SiteViews.privacy(view())],
    [/^#\/entrar$/, () => SiteViews.login(view())],
    [/^#\/painel$/, () => SiteViews.dashboard(view())],
    [/^#\/atletas$/, () => SiteViews.athletesList(view())],
    [/^#\/atleta\/([\w-]+)$/, (m) => SiteViews.athlete(view(), m[1])],
    [/^#\/ranking$/, (m, q) => SiteViews.ranking(view(), q)],
    [/^#\/admin$/, () => SiteViews.admin(view())],
    [/^#\/novo$/, (m, q) => TournamentViews.form(view(), q)],
    [/^#\/editar\/([\w-]+)$/, (m) => TournamentViews.form(view(), '', m[1])],
    [/^#\/t\/([\w-]+)(?:\/(\w+))?$/, (m) => TournamentViews.show(view(), m[1], m[2], 'organizer')],
    [/^#\/p\/([\w-]+)(?:\/(\w+))?$/, (m) => TournamentViews.show(view(), m[1], m[2], 'public')],
    [/^#\/adm\/t\/([\w-]+)(?:\/(\w+))?$/, (m) => TournamentViews.show(view(), m[1], m[2], 'admin')],
    [/^#\/aovivo\/([\w-]+)\/([\w-]+)$/, (m) => LiveViews.show(view(), m[1], m[2])]
  ];

  function route() {
    UI.closeModal();
    const [path, query] = (location.hash || '#/').split('?');
    for (const [re, fn] of routes) {
      const m = path.match(re);
      if (m) {
        fn(m, query || '');
        markNav(path);
        SiteContact.update(path);
        window.scrollTo(0, 0);
        return;
      }
    }
    SiteViews.home(view());
    SiteContact.update(path);
  }

  // Quem tocou em ADM sem estar logado volta para a ADM depois de entrar.
  function afterLogin() {
    const fromAdm = sessionStorage.getItem('vdvb-adm-login') === '1';
    sessionStorage.removeItem('vdvb-adm-login');
    return fromAdm ? '#/admin' : '#/painel';
  }

  function markNav(path) {
    const showLogin = Store.isRemote() && !Store.isLogged();
    document.querySelectorAll('[data-auth-login]').forEach((a) => a.classList.toggle('hidden', !showLogin));
    document.querySelectorAll('[data-nav]').forEach((a) => {
      const target = a.getAttribute('data-nav');
      a.classList.toggle('active', target === '/' ? path === '#/' || path === '' || path === '#' : path.startsWith('#' + target));
    });
  }

  // ---------------- toques (data-action)

  const actions = {
    closeModal: () => UI.closeModal(),
    copyPix: () => RegViews.copyPix(),
    copyRegLink: (arg) => RegViews.copyLink(arg),
    regApprove: (arg) => RegViews.approve(arg),
    regReject: (arg) => RegViews.reject(arg),
    regReceipt: (arg) => RegViews.receipt(arg),
    regConfirmPay: (arg) => RegViews.confirmPay(arg),
    adminPayout: (arg) => SiteViews.adminPayout(arg),
    adminConfirmPay: (arg) => SiteViews.adminConfirmPay(arg),
    adminReceipt: (arg) => SiteViews.adminReceipt(arg),
    authTab: (arg, el) => {
      document.querySelectorAll('[data-action=authTab]').forEach((b) => b.classList.toggle('active', b === el));
      document.getElementById('form-login').classList.toggle('hidden', arg !== 'login');
      document.getElementById('form-register').classList.toggle('hidden', arg !== 'register');
    },
    adminTeamRemove: (arg) => SiteViews.adminTeamRemove(arg),
    logout: () => { Store.logout(); if (location.hash === '#/' || !location.hash) route(); else location.hash = '#/'; UI.toast('Você saiu.'); },
    exportBackup: () => {
      const blob = new Blob([Store.exportJson()], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'torneios-backup-' + new Date().toISOString().slice(0, 10) + '.json';
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    },
    adminBilling: async (arg) => {
      const [id, status] = arg.split('|');
      try {
        await Api.post('adminSetBilling', { token: Store.session().token, id, status });
        UI.toast('Situação atualizada.', 'ok');
        SiteViews.loadAdminList();
      } catch (err) { UI.toast(err.message, 'error'); }
    },
    adminOrg: async (arg) => {
      const [id, what, value] = arg.split('|');
      const body = { token: Store.session().token, id };
      if (what === 'dias') body.addDays = Number(value);
      if (what === 'fim') body.endTrial = true;
      if (what === 'ativo') body.ativo = value === '1';
      const go = async () => {
        try { await Api.post('adminSetOrganizer', body); UI.toast('Conta atualizada.', 'ok'); SiteViews.loadAdminOrganizers(); } catch (err) { UI.toast(err.message, 'error'); }
      };
      if (what === 'ativo' && value === '0') UI.confirmBox('Suspender esta conta? O organizador não consegue entrar até você reativar.', go, 'Suspender');
      else go();
    },
    editTeam: (arg) => TournamentViews.teamModal(arg),
    addPlayerRow: () => TournamentViews.addPlayerRow(),
    removeTeam: (arg) => TournamentViews.removeTeam(arg),
    bulkTeams: () => TournamentViews.bulkTeamsModal(),
    draw: () => TournamentViews.draw(),
    redraw: () => TournamentViews.redraw(),
    drawShow: () => TournamentViews.drawShow(),
    includeTeams: () => TournamentViews.includeTeams(),
    openMatch: (arg) => TournamentViews.openMatch(arg),
    openLive: (arg) => TournamentViews.openLive(arg),
    liveStart: () => LiveViews.start(),
    livePoint: (arg) => LiveViews.point(arg),
    livePlayer: (arg) => LiveViews.playerSheet(arg),
    liveStat: (arg) => LiveViews.stat(arg),
    liveUndo: () => LiveViews.undo(),
    liveNextSet: () => LiveViews.nextSet(),
    liveFinish: () => LiveViews.finish(),
    clearMatch: (arg) => TournamentViews.clearMatch(arg),
    playerCard: (arg) => TournamentViews.playerCard(arg),
    copyFeePix: () => TournamentViews.copyFeePix(),
    share: () => TournamentViews.share(),
    reportPdf: () => TournamentViews.reportPdf(),
    reportShare: () => TournamentViews.reportShare(),
    schedulePdf: () => TournamentViews.schedulePdf(),
    scheduleShare: () => TournamentViews.scheduleShare(),
    scoutMenu: (arg) => TournamentViews.scoutMenu(arg),
    scoutPdf: (arg) => TournamentViews.scoutPdf(arg),
    scoutShare: () => TournamentViews.scoutShare(),
    flyerPdf: () => TournamentViews.flyerPdf(),
    flyerShare: () => TournamentViews.flyerShare(),
    makePublic: () => TournamentViews.makePublic(),
    addStaffRow: () => TournamentViews.addStaffRow(),
    certOne: (arg) => CertViews.generateOne(arg),
    certGroup: (arg) => CertViews.generateGroup(arg),
    certPublic: () => CertViews.generatePublic(),
    certShare: () => CertViews.share(),
    pubSport: (arg) => SiteViews.filterPublicSport(arg),
    deleteTournament: () => TournamentViews.deleteTournament(),
    clearFile: (arg) => TournamentViews.clearFile(arg),
    openFile: (arg) => TournamentViews.openFile(arg),
    addVideo: () => MediaViews.videoModal(),
    addPlatformVideo: () => MediaViews.platformVideoModal(),
    removePlatformMedia: (arg) => MediaViews.removePlatformMedia(arg),
    viewPlatformMedia: (arg) => MediaViews.viewPlatformMedia(arg),
    downloadPlatformMedia: (arg) => MediaViews.downloadPlatformMedia(arg),
    viewMedia: (arg) => MediaViews.viewMedia(arg),
    downloadMedia: (arg) => MediaViews.downloadMedia(arg),
    removeMedia: (arg) => MediaViews.removeMedia(arg),
    editReferee: (arg) => MediaViews.refereeModal(arg),
    removeReferee: (arg) => MediaViews.removeReferee(arg),
    carousel: (arg, el) => MediaViews.carouselStep(arg, el),
    copyLink: async () => {
      const input = document.getElementById('share-url');
      try { await navigator.clipboard.writeText(input.value); } catch (e) { input.select(); document.execCommand('copy'); }
      UI.toast('Link copiado.', 'ok');
    },
    toggleMenu: () => document.getElementById('mobile-menu').classList.toggle('hidden')
  };

  document.addEventListener('click', (e) => {
    if (e.target.matches('[data-modal-backdrop]')) { UI.closeModal(); return; }
    const el = e.target.closest('[data-action]');
    if (!el) return;
    const fn = actions[el.getAttribute('data-action')];
    if (!fn) return;
    if (el.tagName !== 'A' || el.getAttribute('data-action') !== 'closeModal') e.preventDefault();
    if (el.tagName === 'A' && el.getAttribute('data-action') === 'closeModal') { UI.closeModal(); return; }
    fn(el.getAttribute('data-arg') || '', el);
  });

  // ---------------- formulários (data-form)

  const forms = {
    simulate: (f) => SiteViews.simulate(f),
    publicRegistration: (f) => RegViews.submit(f),
    profit: (f) => SiteViews.profit(f),
    rankingFilter: (f) => {
      const d = UI.formData(f);
      location.hash = '#/ranking?esporte=' + encodeURIComponent(d.esporte) + (d.naipe ? '&naipe=' + encodeURIComponent(d.naipe) : '') + (d.idade ? '&idade=' + encodeURIComponent(d.idade) : '');
    },
    login: async (f) => {
      const d = UI.formData(f);
      try { await Store.login(d.email, d.senha); location.hash = afterLogin(); } catch (err) { UI.toast(err.message, 'error'); }
    },
    register: async (f) => {
      const d = UI.formData(f);
      if (!PricingEngine.documentDigits(d.documento)) { UI.toast('Informe um CPF ou CNPJ válido do responsável pelos eventos.', 'error'); return; }
      d.semGratisAceito = !!d.semGratisAceito;
      try { await Store.register(d); location.hash = afterLogin(); UI.toast('Conta criada. Bem-vindo!', 'ok'); } catch (err) {
        if (err.code === 'DOCUMENT_IN_USE') SiteViews.showDocumentInUse(err.contas && err.contas.length ? err.contas : ['conta já excluída']);
        UI.toast(err.message, 'error');
      }
    },
    adminTeam: (f) => SiteViews.adminTeamSave(f),
    deleteAccount: async (f) => {
      const d = UI.formData(f);
      if (!d.confirmo) { UI.toast('Marque a confirmação.', 'error'); return; }
      try { await Store.deleteAccount(d.senha); location.hash = '#/'; UI.toast('Conta excluída.', 'ok'); } catch (err) { UI.toast(err.message, 'error'); }
    },
    setDocument: async (f) => {
      const d = UI.formData(f);
      if (!PricingEngine.documentDigits(d.documento)) { UI.toast('CPF ou CNPJ inválido. Confira os números.', 'error'); return; }
      try { await Store.setDocument(d.documento); UI.toast('CPF/CNPJ salvo.', 'ok'); route(); } catch (err) { UI.toast(err.message, 'error'); }
    },
    pricing: async (f) => {
      const d = UI.formData(f);
      const p = {};
      PricingEngine.NUMERIC_KEYS.forEach((k) => { p[k] = Number(d[k]) || 0; });
      p.appRegEnabled = d.appRegEnabled ? 1 : 0;
      PricingEngine.TEXT_KEYS.forEach((k) => { p[k] = String(d[k] || '').trim().slice(0, PricingEngine.TEXT_LIMITS[k]); });
      if (p.appRegEnabled && !p.adminPixKey) { UI.toast('Para ligar a inscrição pelo app, informe a chave Pix da plataforma.', 'error'); return; }
      p.volumeDiscounts = String(d.volumeDiscounts || '').split(',').map((x) => x.split(':').map((n) => Number(String(n).trim()))).filter((x) => x.length === 2 && x[0] > 0 && x[1] >= 0).map(([from, pct]) => ({ from, pct }));
      try { await Store.savePricing(p); UI.toast('Preços salvos.', 'ok'); } catch (err) { UI.toast(err.message, 'error'); }
    },
    tournament: (f) => TournamentViews.submitForm(f),
    video: (f) => MediaViews.saveVideo(f),
    platformVideo: (f) => MediaViews.savePlatformVideo(f),
    athleteData: (f) => SiteViews.saveAthleteData(f),
    referee: (f) => MediaViews.saveReferee(f),
    team: (f) => TournamentViews.saveTeam(f),
    certSettings: (f) => CertViews.saveSettings(f),
    bulkTeams: (f) => TournamentViews.saveBulkTeams(f),
    match: (f, submitter) => TournamentViews.saveMatch(f, submitter && submitter.value === 'schedule' ? 'schedule' : 'finish')
  };

  document.addEventListener('submit', (e) => {
    const f = e.target.closest('[data-form]');
    if (!f) return;
    e.preventDefault();
    const fn = forms[f.getAttribute('data-form')];
    if (fn) fn(f, e.submitter);
  });

  // ---------------- mudanças (data-change)

  const changes = {
    checkDocument: (el) => SiteViews.checkDocument(el),
    sportChanged: (el) => TournamentViews.sportChanged(el),
    setPreset: (el) => TournamentViews.setPreset(el),
    customPointsToggle: (el) => TournamentViews.customPointsToggle(el),
    regToggle: (el) => TournamentViews.regToggle(el),
    eventTypeChanged: (el) => TournamentViews.eventTypeChanged(el),
    refereeToggle: (el) => TournamentViews.refereeToggle(el),
    pickFile: (el) => TournamentViews.pickFile(el),
    addPhotos: (el) => MediaViews.addPhotos(el),
    addPlatformPhotos: (el) => MediaViews.addPlatformPhotos(el),
    togglePublic: (el) => TournamentViews.togglePublic(el),
    importBackup: (el) => {
      const file = el.files && el.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try { const n = Store.importJson(reader.result); UI.toast(n + ' evento(s) restaurado(s).', 'ok'); route(); } catch (err) { UI.toast(err.message, 'error'); }
      };
      reader.readAsText(file);
    }
  };

  document.addEventListener('change', (e) => {
    const el = e.target.closest('[data-change]');
    if (el && changes[el.getAttribute('data-change')]) changes[el.getAttribute('data-change')](el);
  });

  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') UI.closeModal(); });

  // ---------------- início

  function syncBadge(status) {
    const el = document.getElementById('sync-status');
    if (!el) return;
    el.textContent = status === 'saving' ? 'Salvando...' : status === 'error' ? 'Não salvo no servidor' : '';
    el.className = 'text-xs font-semibold ' + (status === 'error' ? 'text-red-600' : 'text-ink-400');
  }

  async function start() {
    document.querySelectorAll('[data-app-name]').forEach((el) => { el.textContent = APP_CONFIG.appName; });
    const yearEl = document.getElementById('copyright-year');
    if (yearEl) yearEl.textContent = String(new Date().getFullYear());
    SiteContact.mount();
    Store.onSync(syncBadge);
    window.addEventListener('hashchange', route);
    route();
    await Store.boot();
    if (Store.isRemote()) route();
    registerServiceWorker();
  }

  // Service worker: procura versão nova a cada abertura e recarrega uma vez quando ela assume.
  function registerServiceWorker() {
    if (!navigator.serviceWorker || location.protocol === 'file:' || Platform.isBundled()) return;
    const hadController = !!navigator.serviceWorker.controller;
    let reloaded = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadController || reloaded) return;
      reloaded = true;
      location.reload();
    });
    navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' })
      .then((reg) => reg.update())
      .catch(() => {});
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
