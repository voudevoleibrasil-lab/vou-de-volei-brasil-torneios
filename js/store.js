/*
 * Direitos: © Antero Consultoria e Registro de Marcas. Todos os direitos reservados.
 *
 * Onde os dados ficam.
 * Modo local: tudo no aparelho (localStorage).
 * Modo online: cópia no aparelho + envio ao servidor a cada alteração (com pequena espera para juntar mudanças).
 */
const Store = (() => {
  'use strict';

  const KEY = APP_CONFIG.storageKey;
  let state = load();
  const pending = {};
  let syncStatus = 'ok';
  const listeners = [];

  function load() {
    try {
      const raw = JSON.parse(localStorage.getItem(KEY) || '{}');
      return { tournaments: raw.tournaments || {}, athletes: raw.athletes || {}, pricing: raw.pricing || null, session: raw.session || null };
    } catch (e) {
      return { tournaments: {}, athletes: {}, pricing: null, session: null };
    }
  }

  function persist() {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
    } catch (e) {
      UI.toast('O armazenamento do aparelho está cheio. Exporte um backup e apague eventos antigos.', 'error');
    }
  }

  function setSync(status) {
    syncStatus = status;
    listeners.forEach((fn) => fn(status));
  }

  const isRemote = () => Api.enabled();
  const session = () => state.session;
  const isLogged = () => !isRemote() || !!(state.session && state.session.token);
  // Administração só com uma conta de administração logada no servidor. No modo local (sem servidor) não há administração.
  const isAdmin = () => isRemote() && !!(state.session && state.session.organizer && state.session.organizer.role === 'admin');
  // Cada pessoa da equipe da administração só vê e usa as áreas que recebeu. O servidor confere de novo.
  const can = (perm) => isAdmin() && ((state.session.organizer.permissoes || []).indexOf(perm) >= 0);

  function list() {
    return Object.values(state.tournaments).sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')));
  }

  // Guarda a data e a hora em que a tabela de jogos mudou (sorteio, placar, agenda), para o PDF e a página pública.
  function stampTable(t, previous) {
    const E = typeof TournamentEngine !== 'undefined' ? TournamentEngine : null;
    if (!E || !E.tableSignature) return;
    const sig = E.tableSignature(t);
    if (sig === (t.tableSig || '')) return;
    // Evento que já existia antes desta versão: a tabela é de quando ele foi gravado da última vez.
    const old = t.tableSig === undefined && previous && (!t.drawnAt || t.drawnAt <= previous);
    t.tableUpdatedAt = sig ? (old ? previous : t.updatedAt) : '';
    t.tableSig = sig;
  }

  function get(id) {
    return state.tournaments[id] || null;
  }

  function save(t, options) {
    const previous = t.updatedAt;
    t.updatedAt = new Date().toISOString();
    stampTable(t, previous);
    // Conta sem uso grátis (CPF/CNPJ que já tinha cadastro): o servidor confere de novo ao salvar.
    const org = state.session && state.session.organizer;
    if (isRemote() && org && org.semGratis) t.noFree = true;
    if (!t.createdAt) t.createdAt = t.updatedAt;
    attachSummary(t);
    state.tournaments[t.id] = t;
    persist();
    if (isRemote() && !(options && options.localOnly)) schedulePush(t.id);
    return t;
  }

  /*
   * Resultado do torneio encerrado que vai para o histórico público (pódio, melhores atletas e destaques).
   * Guarda a data em que o torneio acabou na primeira vez; some se um jogo for reaberto.
   */
  function attachSummary(t) {
    const summary = TournamentEngine.publicSummary(t);
    if (!summary) { delete t.summary; return; }
    summary.finishedAt = (t.summary && t.summary.finishedAt) || new Date().toISOString();
    t.summary = summary;
  }

  function schedulePush(id) {
    clearTimeout(pending[id]);
    setSync('saving');
    pending[id] = setTimeout(() => push(id), 1200);
  }

  async function push(id) {
    const t = state.tournaments[id];
    if (!t) return;
    try {
      const res = await Api.post('saveTournament', { token: state.session && state.session.token, tournament: t });
      if (res.billing) { t.billing = res.billing; persist(); }
      setSync(Object.keys(pending).some((k) => k !== id && pending[k]) ? 'saving' : 'ok');
    } catch (err) {
      setSync('error');
      if (err.code === 'AUTH') { UI.toast('Sua sessão expirou. Entre de novo para salvar no servidor.', 'error'); }
      else UI.toast('Não consegui salvar no servidor: ' + err.message + ' Seus dados continuam neste aparelho.', 'error');
    } finally {
      delete pending[id];
    }
  }

  async function remove(id) {
    if (isRemote()) await Api.post('deleteTournament', { token: state.session.token, id });
    delete state.tournaments[id];
    persist();
  }

  // ---------------- atletas (cadastro único, usado para a ficha de evolução)

  function athletes() {
    return Object.values(state.athletes).sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
  }

  function athlete(id) {
    return state.athletes[id] || null;
  }

  function saveAthlete(a) {
    state.athletes[a.id] = a;
    persist();
    if (isRemote()) {
      clearTimeout(pending.__athletes);
      pending.__athletes = setTimeout(async () => {
        try { await Api.post('saveAthletes', { token: state.session.token, athletes: state.athletes }); } catch (e) { /* tenta de novo na próxima alteração */ }
        delete pending.__athletes;
      }, 1500);
    }
    return a;
  }

  // Encontra ou cria o atleta pelo nome (sem diferenciar maiúsculas e acentos).
  function athleteByName(name) {
    const norm = UI.normalize(name);
    if (!norm) return null;
    const found = Object.values(state.athletes).find((a) => UI.normalize(a.name) === norm);
    if (found) return found;
    return saveAthlete({ id: TournamentEngine.uid('a'), name: String(name).trim(), createdAt: new Date().toISOString() });
  }

  // ---------------- preços

  function pricing() {
    return PricingEngine.merge(state.pricing);
  }

  async function savePricing(p) {
    if (isRemote()) await Api.post('adminSetPricing', { token: state.session.token, pricing: p });
    state.pricing = p;
    persist();
  }

  // ---------------- conta (modo online)

  async function boot() {
    if (!isRemote()) return;
    try {
      const res = await Api.get('pricing');
      if (res.pricing) { state.pricing = res.pricing; persist(); }
    } catch (e) { /* segue com a tabela guardada */ }
    if (state.session && state.session.token) {
      try { await refreshMine(); } catch (e) {
        if (e.code === 'AUTH') { state.session = null; persist(); }
      }
    }
  }

  async function refreshMine() {
    const res = await Api.post('listMine', { token: state.session.token });
    const fresh = {};
    (res.tournaments || []).forEach((t) => { fresh[t.id] = t; });
    // Guarda alterações feitas aqui que ainda não subiram.
    Object.keys(pending).forEach((id) => { if (state.tournaments[id]) fresh[id] = state.tournaments[id]; });
    state.tournaments = fresh;
    if (res.athletes) state.athletes = res.athletes;
    if (res.organizer && state.session) state.session.organizer = res.organizer;
    persist();
  }

  async function login(email, password) {
    const res = await Api.post('login', { email, senha: password });
    state.session = { token: res.token, organizer: res.organizer };
    persist();
    await refreshMine();
  }

  async function register(data) {
    const res = await Api.post('register', data);
    state.session = { token: res.token, organizer: res.organizer };
    state.tournaments = {};
    state.athletes = {};
    persist();
  }

  async function deleteAccount(senha) {
    await Api.post('deleteAccount', { token: state.session.token, senha });
    state.session = null;
    state.tournaments = {};
    state.athletes = {};
    persist();
  }

  async function adminListTeam() {
    return Api.post('adminListTeam', { token: state.session.token });
  }

  async function adminSetTeamMember(email, permissoes, remove) {
    return Api.post('adminSetTeamMember', { token: state.session.token, email, permissoes, remove: !!remove });
  }

  // Cadastro: o CPF/CNPJ já tem conta? Devolve só o começo dos e-mails.
  async function checkDocument(documento) {
    if (!isRemote()) return { existe: false, contas: [] };
    return Api.post('checkDocument', { documento });
  }

  // Contas antigas: informa o CPF/CNPJ do responsável uma vez.
  async function setDocument(documento) {
    const res = await Api.post('setDocument', { token: state.session.token, documento });
    if (res.organizer && state.session) state.session.organizer = res.organizer;
    persist();
  }

  function logout() {
    if (isRemote() && state.session) Api.post('logout', { token: state.session.token }).catch(() => {});
    state.session = null;
    state.tournaments = {};
    state.athletes = {};
    persist();
  }

  // ---------------- torneios públicos

  // Modo local: mostra a página pública com a mesma regra do servidor (o modo local libera tudo).
  function localPublic(t) {
    const pub = PricingEngine.publicView(Object.assign({}, t, { billing: { status: 'isento' } }));
    if (!pub.summary) attachSummary(pub);
    return pub;
  }

  // Recursos extras (fotos e vídeos, árbitros, inscrição pelo app) liberados para este torneio?
  function premium(t) {
    if (!isRemote()) return true;
    if (t && t.billing && PricingEngine.isPremium(t.billing)) return true;
    const o = state.session && state.session.organizer;
    if (o && o.role === 'admin') return true;
    if (!(o && o.testeAtivo) || !t) return false;
    // No teste, tudo liberado só em eventos pequenos.
    return PricingEngine.withinTrial(PricingEngine.quote(t, pricing()), pricing());
  }

  async function publicList() {
    if (!isRemote()) return list().filter((t) => t.public).map(localPublic);
    const res = await Api.get('publicList');
    if (Array.isArray(res.mural)) state.mural = res.mural;
    return res.tournaments || [];
  }

  // Mural da plataforma: fotos e vídeos que a administração publica (vêm junto com a lista pública).
  const MURAL_LIMIT = 100;
  const platformMural = () => (state.mural || []).slice();

  async function adminSetMural(items) {
    const res = await Api.post('adminSetMural', { token: state.session.token, items: items.slice(-MURAL_LIMIT) });
    state.mural = res.mural || [];
    return state.mural;
  }

  async function publicGet(id) {
    if (!isRemote()) { const t = get(id); return t ? localPublic(t) : null; }
    const res = await Api.get('publicGet', { id });
    return res.tournament;
  }

  // Administração: o torneio completo de qualquer organizador, para ver tudo, gerar o relatório e os certificados.
  async function adminGet(id) {
    if (!can('eventos')) throw new Error('Esta área é da administração (permissão Eventos).');
    const res = await Api.post('adminGet', { token: state.session.token, id });
    return res.tournament;
  }

  // Todos os torneios conhecidos (meus + públicos) para ranking e ficha de atleta.
  async function allForRanking() {
    const mine = list();
    if (!isRemote()) return mine;
    try {
      const pub = await Api.get('publicFull');
      const map = {};
      (pub.tournaments || []).forEach((t) => { map[t.id] = t; });
      mine.forEach((t) => { map[t.id] = t; });
      return Object.values(map);
    } catch (e) {
      return mine;
    }
  }

  // ---------------- inscrições pelo app

  function normName(v) { return String(v || '').trim().toLowerCase().replace(/\s+/g, ' '); }

  async function publicRegister(tid, data) {
    if (isRemote()) return Api.post('publicRegister', Object.assign({ tournamentId: tid }, data));
    const t = get(tid);
    if (!t || !t.public) throw new Error('Este evento não está publicado.');
    const st = RegViews.status(localPublic(t));
    if (!st.open) throw new Error(st.reason);
    const active = (t.registrations || []).filter((r) => r.status !== 'recusada');
    if (active.some((r) => normName(r.teamName) === normName(data.teamName))) throw new Error('Já existe uma inscrição com este nome de equipe.');
    const reg = {
      id: TournamentEngine.uid('in'), createdAt: new Date().toISOString(), status: 'pendente', teamName: data.teamName,
      captain: { name: data.captainName, phone: data.captainPhone, email: data.captainEmail }, players: data.players || [],
      logo: data.logo ? { url: data.logo } : null,
      receipt: data.receipt ? { url: data.receipt, name: data.receiptName || 'comprovante', type: data.receiptType || '' } : null,
      consent: true, consentAt: new Date().toISOString(),
      amount: Number((t.registration || {}).fee) || Number(t.entryFee) || 0, payment: 'aguardando'
    };
    t.registrations = (t.registrations || []).concat(reg);
    save(t);
    return { ok: true, id: reg.id };
  }

  function localRegistrationView(r) {
    return Object.assign({}, r, { hasReceipt: !!r.receipt, receipt: undefined });
  }

  async function registrations(t) {
    if (!isRemote()) return ((get(t.id) || t).registrations || []).map(localRegistrationView);
    const res = await Api.post('listRegistrations', { token: state.session.token, tournamentId: t.id });
    return res.registrations || [];
  }

  async function setRegistration(t, regId, status) {
    if (isRemote()) { await Api.post('setRegistration', { token: state.session.token, tournamentId: t.id, id: regId, status }); return; }
    const local = get(t.id) || t;
    const r = (local.registrations || []).find((x) => x.id === regId);
    if (r) r.status = status;
    if (local !== t) t.registrations = local.registrations;
    save(local);
  }

  // Pagamento recebido no Pix da plataforma: só a administração confirma.
  async function confirmPayment(t, regId, confirmed) {
    if (isRemote()) { await Api.post('adminConfirmPayment', { token: state.session.token, id: regId, confirmed: confirmed !== false }); return; }
    const local = get(t.id) || t;
    const r = (local.registrations || []).find((x) => x.id === regId);
    if (r) r.payment = confirmed === false ? 'aguardando' : 'confirmado';
    if (local !== t) t.registrations = local.registrations;
    save(local);
  }

  async function adminSettlements() {
    const res = await Api.post('adminSettlements', { token: state.session.token });
    return res.settlements || [];
  }

  async function adminPayout(tournamentId, valor, nota) {
    return Api.post('adminPayout', { token: state.session.token, tournamentId, valor, nota });
  }

  async function registrationReceipt(t, regId) {
    if (!isRemote()) {
      const r = ((get(t.id) || t).registrations || []).find((x) => x.id === regId);
      return r && r.receipt;
    }
    const res = await Api.post('registrationReceipt', { token: state.session.token, tournamentId: t.id, id: regId });
    return { url: res.dataUrl, name: res.name, type: res.type };
  }

  // ---------------- backup

  function exportJson() {
    return JSON.stringify({ exportedAt: new Date().toISOString(), tournaments: state.tournaments, athletes: state.athletes }, null, 2);
  }

  function importJson(text) {
    const data = JSON.parse(text);
    if (!data || typeof data.tournaments !== 'object') throw new Error('Arquivo de backup inválido.');
    Object.values(data.tournaments).forEach((t) => save(t));
    Object.values(data.athletes || {}).forEach((a) => saveAthlete(a));
    return Object.keys(data.tournaments).length;
  }

  return {
    isRemote, isLogged, isAdmin, can, deleteAccount, adminListTeam, adminSetTeamMember, session, list, get, save, remove, athletes, athlete, saveAthlete, athleteByName,
    MURAL_LIMIT, platformMural, adminSetMural,
    pricing, savePricing, boot, refreshMine, login, register, setDocument, checkDocument, logout, publicList, publicGet, adminGet, allForRanking, premium,
    publicRegister, registrations, setRegistration, registrationReceipt, confirmPayment, adminSettlements, adminPayout,
    exportJson, importJson, onSync: (fn) => listeners.push(fn), syncStatus: () => syncStatus
  };
})();
