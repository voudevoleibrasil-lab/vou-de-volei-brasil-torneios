/**
 * Direitos: © Antero Consultoria e Registro de Marcas. Todos os direitos reservados.
 *
 * Plataforma de Torneios — servidor (Google Planilhas).
 *
 * Implantação: Implantar > Nova implantação > App da Web
 *   Executar como: "Eu"  |  Quem pode acessar: "Qualquer pessoa"
 * Depois cole o endereço /exec em js/config.js (apiUrl).
 *
 * Este projeto precisa de 2 arquivos no Apps Script: Code.gs (este) e Pricing.gs (cópia de js/pricing.js).
 */
// E-mail da administração da plataforma: quem criar conta com este e-mail vira administrador
// (pode mudar preços e marcar torneios como pagos). Preencha antes de implantar.
const PLATFORM_ADMIN_EMAIL = 'voudevoleibrasil@gmail.com';

const SESSION_TTL_SECONDS = 6 * 60 * 60;
const LOGIN_MAX_ATTEMPTS = 5;
const LOGIN_LOCK_SECONDS = 10 * 60;
const PASSWORD_HASH_ROUNDS = 100;
const CHUNK_SIZE = 45000;           // uma célula da planilha aceita até 50 mil caracteres
const MAX_TOURNAMENT_CHUNKS = 20;   // ~900 mil caracteres por torneio
const MAX_ATHLETE_CHUNKS = 10;
const LOCK_TIMEOUT_MS = 20000;
const TERMS_VERSION = '2026-12-14.2';  // mude quando revisar o texto de privacidade (LGPD) do app
const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
const DRIVE_FOLDER_NAME = 'Vou de Vôlei Brasil - Torneios (arquivos)';
const RECEIPTS_FOLDER_NAME = 'Comprovantes (privado)';

const SHEETS = {
  organizers: { name: 'Organizadores', headers: ['id', 'nome', 'email', 'telefone', 'salt', 'hash', 'papel', 'criadoEm', 'consentimento', 'consentimentoEm', 'termosVersao', 'testeAte', 'ativo', 'documento', 'semGratis', 'permissoes'] },
  tournaments: { name: 'Torneios', headers: ['id', 'ownerId', 'nome', 'esporte', 'categoria', 'status', 'publico', 'unidades', 'valor', 'valorPago', 'pagamento', 'atualizadoEm', 'partes'].concat(chunkHeaders(MAX_TOURNAMENT_CHUNKS), ['taxaRetida']) },
  athletes: { name: 'Atletas', headers: ['ownerId', 'atualizadoEm', 'partes'].concat(chunkHeaders(MAX_ATHLETE_CHUNKS)) },
  config: { name: 'Config', headers: ['chave', 'valor'] },
  registrations: { name: 'Inscricoes', headers: ['id', 'torneioId', 'ownerId', 'criadoEm', 'status', 'equipe', 'responsavel', 'telefone', 'email', 'jogadores', 'logoUrl', 'comprovanteId', 'comprovanteNome', 'comprovanteTipo', 'consentimento', 'consentimentoEm', 'termosVersao', 'valor', 'pagamento'] },
  payouts: { name: 'Repasses', headers: ['id', 'torneioId', 'criadoEm', 'valor', 'taxaRetida', 'nota', 'adminId'] }
};

function chunkHeaders(n) {
  const out = [];
  for (let i = 1; i <= n; i++) out.push('json' + i);
  return out;
}

// ------------------------------------------------------------------ entrada

function doGet(e) {
  return handle(function () {
    const p = (e && e.parameter) || {};
    switch (p.action) {
      case 'ping': return { ok: true, time: new Date().toISOString() };
      case 'pricing': return { ok: true, pricing: getPricing() };
      case 'publicList': return { ok: true, tournaments: publicTournaments(false), mural: getMural() };
      case 'publicFull': return { ok: true, tournaments: publicTournaments(true) };
      case 'publicGet': return { ok: true, tournament: publicGet(String(p.id || '')) };
      default: throw apiError('Ação desconhecida.', 'BAD_REQUEST');
    }
  });
}

function doPost(e) {
  return handle(function () {
    let body;
    try { body = JSON.parse((e && e.postData && e.postData.contents) || '{}'); } catch (err) { throw apiError('Pedido inválido.', 'BAD_REQUEST'); }
    switch (body.action) {
      case 'register': return register(body);
      case 'login': return login(body);
      case 'logout': CacheService.getScriptCache().remove('sess_' + body.token); return { ok: true };
      case 'listMine': return listMine(requireUser(body.token));
      case 'setDocument': return setDocument(requireUser(body.token), body);
      case 'checkDocument': return checkDocument(body);
      case 'deleteAccount': return deleteAccount(requireUser(body.token), body);
      case 'saveTournament': return saveTournament(requireUser(body.token), body.tournament);
      case 'deleteTournament': return deleteTournament(requireUser(body.token), String(body.id || ''));
      case 'saveAthletes': return saveAthletes(requireUser(body.token), body.athletes);
      case 'adminList': return adminList(requireAdmin(body.token, 'eventos'));
      case 'adminGet': return adminGet(requireAdmin(body.token, 'eventos'), String(body.id || ''));
      case 'adminSetBilling': return adminSetBilling(requireAdmin(body.token, 'eventos'), String(body.id || ''), String(body.status || ''));
      case 'adminSetPricing': return adminSetPricing(requireAdmin(body.token, 'precos'), body.pricing);
      case 'adminListOrganizers': return adminListOrganizers(requireAdmin(body.token, 'organizadores'));
      case 'adminSetOrganizer': return adminSetOrganizer(requireAdmin(body.token, 'organizadores'), body);
      case 'upload': return upload(requireUser(body.token), body);
      case 'publicRegister': return publicRegister(body);
      case 'listRegistrations': return listRegistrations(requireUser(body.token), body);
      case 'setRegistration': return setRegistration(requireUser(body.token), body);
      case 'registrationReceipt': return registrationReceipt(requireUser(body.token), body);
      case 'adminConfirmPayment': return adminConfirmPayment(requireAdmin(body.token, 'repasses'), body);
      case 'adminSettlements': return adminSettlements(requireAdmin(body.token, 'repasses'));
      case 'adminPayout': return adminPayout(requireAdmin(body.token, 'repasses'), body);
      case 'adminSetMural': return adminSetMural(requireAdmin(body.token, 'mural'), body.items);
      case 'adminListTeam': return adminListTeam(requireAdmin(body.token, 'equipe'));
      case 'adminSetTeamMember': return adminSetTeamMember(requireAdmin(body.token, 'equipe'), body);
      default: throw apiError('Ação desconhecida.', 'BAD_REQUEST');
    }
  });
}

function handle(fn) {
  let result;
  try {
    result = fn();
  } catch (err) {
    result = { ok: false, error: err.apiMessage || 'Erro no servidor. Tente de novo.', code: err.apiCode || 'SERVER' };
    if (err.contas) result.contas = err.contas;
    if (!err.apiMessage) console.error(err && err.stack || err);
  }
  return ContentService.createTextOutput(JSON.stringify(result)).setMimeType(ContentService.MimeType.JSON);
}

function apiError(message, code) {
  const err = new Error(message);
  err.apiMessage = message;
  err.apiCode = code || 'BAD_REQUEST';
  return err;
}

function withLock(fn) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(LOCK_TIMEOUT_MS)) throw apiError('O servidor está ocupado. Tente de novo em alguns segundos.', 'BUSY');
  try { return fn(); } finally { lock.releaseLock(); }
}

// ------------------------------------------------------------------ planilha

function sheet(key) {
  const def = SHEETS[key];
  const ss = SpreadsheetApp.getActiveSpreadsheet() || SpreadsheetApp.openById(PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID'));
  let sh = ss.getSheetByName(def.name);
  if (!sh) {
    sh = ss.insertSheet(def.name);
    sh.getRange(1, 1, 1, def.headers.length).setValues([def.headers]).setFontWeight('bold');
    sh.setFrozenRows(1);
  } else if (sh.getLastColumn() < def.headers.length) {
    // Versão nova com mais colunas: completa o cabeçalho sem mexer nos dados.
    sh.getRange(1, 1, 1, def.headers.length).setValues([def.headers]).setFontWeight('bold');
  }
  return sh;
}

function readRows(key) {
  const sh = sheet(key);
  const last = sh.getLastRow();
  if (last < 2) return [];
  const headers = SHEETS[key].headers;
  return sh.getRange(2, 1, last - 1, headers.length).getValues().map(function (vals, i) {
    const row = { _row: i + 2 };
    headers.forEach(function (h, j) { row[h] = vals[j]; });
    return row;
  });
}

function writeRow(key, row, rowNumber) {
  const sh = sheet(key);
  const headers = SHEETS[key].headers;
  const values = [headers.map(function (h) { return row[h] === undefined ? '' : row[h]; })];
  if (rowNumber) sh.getRange(rowNumber, 1, 1, headers.length).setValues(values);
  else sh.appendRow(values[0]);
}

function splitJson(text, max) {
  const parts = Math.ceil(text.length / CHUNK_SIZE) || 1;
  if (parts > max) throw apiError('Este evento ficou grande demais para guardar. Fale com a administração.', 'TOO_LARGE');
  const out = { partes: parts };
  for (let i = 0; i < max; i++) out['json' + (i + 1)] = i < parts ? text.slice(i * CHUNK_SIZE, (i + 1) * CHUNK_SIZE) : '';
  return out;
}

function joinJson(row) {
  let text = '';
  const parts = Number(row.partes) || 1;
  for (let i = 1; i <= parts; i++) text += String(row['json' + i] || '');
  try { return JSON.parse(text); } catch (e) { return null; }
}

// ------------------------------------------------------------------ contas

function hashPassword(password, salt) {
  let value = salt + '|' + password;
  for (let i = 0; i < PASSWORD_HASH_ROUNDS; i++) {
    value = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, value, Utilities.Charset.UTF_8)
      .map(function (b) { return ('0' + (b & 0xff).toString(16)).slice(-2); }).join('');
  }
  return value;
}

function publicOrganizer(o) {
  const trial = PricingEngine.trialInfo(o, getPricing());
  return { id: o.id, nome: o.nome, email: o.email, telefone: o.telefone, role: permissionsOf(o).length ? 'admin' : 'organizador', permissoes: permissionsOf(o), principal: isMainAdmin(o),
    documento: PricingEngine.formatDocument(o.documento), semGratis: String(o.semGratis) === 'sim',
    criadoEm: o.criadoEm instanceof Date ? o.criadoEm.toISOString() : String(o.criadoEm || ''), testeAte: trial.until, testeAtivo: trial.active, diasDeTeste: trial.daysLeft };
}

function startSession(o) {
  const token = Utilities.getUuid() + Utilities.getUuid().replace(/-/g, '');
  CacheService.getScriptCache().put('sess_' + token, o.id, SESSION_TTL_SECONDS);
  return { ok: true, token: token, organizer: publicOrganizer(o) };
}

function register(body) {
  const nome = String(body.nome || '').trim().slice(0, 120);
  const email = String(body.email || '').trim().toLowerCase().slice(0, 160);
  const telefone = String(body.telefone || '').trim().slice(0, 40);
  const senha = String(body.senha || '');
  if (!nome) throw apiError('Informe seu nome.');
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw apiError('E-mail inválido.');
  if (senha.length < 6) throw apiError('A senha precisa de pelo menos 6 caracteres.');
  const documento = PricingEngine.documentDigits(body.documento);
  if (!documento) throw apiError('Informe um CPF ou CNPJ válido do responsável pelos eventos.', 'DOCUMENT');
  if (body.consentimento !== true) throw apiError('Para criar a conta, confirme a autorização de imagens e o tratamento de dados (LGPD).');
  return withLock(function () {
    const all = readRows('organizers');
    if (all.some(function (o) { return String(o.email).toLowerCase() === email; })) throw apiError('Já existe uma conta com este e-mail. Use Entrar.');
    const sameDoc = accountsWithDocument(all, documento);
    if (sameDoc.length && body.semGratisAceito !== true) {
      const e = apiError('Este CPF/CNPJ já tem cadastro. Entre na conta existente ou confirme a criação de outra conta, sem teste e sem eventos grátis.', 'DOCUMENT_IN_USE');
      e.contas = sameDoc.map(function (x) { return PricingEngine.maskEmail(x.email); }).filter(Boolean);
      throw e;
    }
    const salt = Utilities.getUuid();
    const isAdmin = PLATFORM_ADMIN_EMAIL && email === PLATFORM_ADMIN_EMAIL.trim().toLowerCase();
    const o = { id: 'o_' + Utilities.getUuid().slice(0, 13), nome: nome, email: email, telefone: telefone, salt: salt, hash: hashPassword(senha, salt), papel: isAdmin ? 'admin' : 'organizador', criadoEm: new Date().toISOString(),
      consentimento: 'sim', consentimentoEm: new Date().toISOString(), termosVersao: TERMS_VERSION,
      testeAte: new Date(Date.now() + getPricing().trialDays * 86400000).toISOString(), ativo: 'sim', documento: PricingEngine.formatDocument(documento) }; // formatado, para a planilha não tirar o zero da frente
    if (sameDoc.length) { o.testeAte = new Date().toISOString(); o.semGratis = 'sim'; }
    writeRow('organizers', o);
    return startSession(o);
  });
}

// O uso grátis (teste e eventos pequenos grátis) é um só por CPF/CNPJ.
// Uma conta nova com um documento que já tem cadastro pode ser criada, mas sem nada grátis.
function accountsWithDocument(all, documento, exceptId) {
  const hashed = documentHash(documento);
  return all.filter(function (x) {
    return x.id !== exceptId && (PricingEngine.documentDigits(x.documento) === documento || String(x.documento) === hashed);
  });
}

// Conta excluída guarda só um código (hash) do CPF/CNPJ, para o uso grátis não voltar com um cadastro novo.
function documentHash(digits) {
  return 'h:' + Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, 'doc|' + digits, Utilities.Charset.UTF_8)
    .map(function (b) { return ('0' + (b & 0xff).toString(16)).slice(-2); }).join('');
}

/*
 * Excluir a própria conta (LGPD e exigência das lojas de apps). Pede a senha de novo.
 * Apaga torneios, inscrições recebidas e atletas da conta. Os dados pessoais da linha
 * do organizador são apagados; fica só o código do documento e a data.
 */
function deleteAccount(user, body) {
  if (hashPassword(String(body.senha || ''), user.salt) !== user.hash) throw apiError('Senha incorreta.', 'AUTH_FAILED');
  if (isMainAdmin(user)) throw apiError('A conta do administrador principal não pode ser excluída pelo app.', 'FORBIDDEN');
  return withLock(function () {
    const mine = readRows('tournaments').filter(function (r) { return r.ownerId === user.id; }).map(function (r) { return r.id; });
    readRows('registrations').filter(function (r) { return mine.indexOf(r.torneioId) >= 0; }).reverse()
      .forEach(function (r) { sheet('registrations').deleteRow(r._row); });
    readRows('tournaments').filter(function (r) { return r.ownerId === user.id; }).reverse()
      .forEach(function (r) { sheet('tournaments').deleteRow(r._row); });
    readRows('athletes').filter(function (r) { return r.ownerId === user.id; }).reverse()
      .forEach(function (r) { sheet('athletes').deleteRow(r._row); });
    const o = readRows('organizers').filter(function (x) { return x.id === user.id; })[0];
    const digits = PricingEngine.documentDigits(o.documento);
    writeRow('organizers', {
      id: o.id, nome: 'Conta excluída', email: '', telefone: '', salt: '', hash: '', papel: 'excluida',
      criadoEm: o.criadoEm, testeAte: new Date().toISOString(), ativo: 'nao',
      documento: digits ? documentHash(digits) : '', semGratis: 'sim', permissoes: '', consentimentoEm: new Date().toISOString(), termosVersao: 'excluida'
    }, o._row);
    CacheService.getScriptCache().remove('sess_' + body.token);
    return { ok: true };
  });
}

// Na tela de cadastro: avisa se o CPF/CNPJ já tem conta, mostrando só o começo do e-mail.
function checkDocument(body) {
  const documento = PricingEngine.documentDigits(body.documento);
  if (!documento) throw apiError('Informe um CPF ou CNPJ válido.', 'DOCUMENT');
  const cache = CacheService.getScriptCache();
  const minute = 'docq_' + Math.floor(Date.now() / 60000);
  const n = Number(cache.get(minute) || 0);
  if (n >= 60) throw apiError('Muitas consultas agora. Tente de novo em um minuto.', 'RATE');
  cache.put(minute, String(n + 1), 120);
  const same = accountsWithDocument(readRows('organizers'), documento);
  return { ok: true, existe: same.length > 0, contas: same.map(function (x) { return PricingEngine.maskEmail(x.email); }).filter(Boolean) };
}

// Contas antigas sem documento: o organizador informa o CPF/CNPJ uma vez. Depois, só a administração muda.
function setDocument(user, body) {
  const documento = PricingEngine.documentDigits(body.documento);
  if (!documento) throw apiError('Informe um CPF ou CNPJ válido.', 'DOCUMENT');
  return withLock(function () {
    const all = readRows('organizers');
    const o = all.filter(function (x) { return x.id === user.id; })[0];
    if (!o) throw apiError('Conta não encontrada.', 'AUTH');
    if (o.documento && PricingEngine.documentDigits(o.documento) !== documento) throw apiError('O CPF/CNPJ desta conta já foi informado. Para trocar, fale com a administração.');
    o.documento = PricingEngine.formatDocument(documento);
    if (accountsWithDocument(all, documento, o.id).length) { o.testeAte = new Date().toISOString(); o.semGratis = 'sim'; }
    writeRow('organizers', o, o._row);
    return { ok: true, organizer: publicOrganizer(o) };
  });
}

function login(body) {
  const email = String(body.email || '').trim().toLowerCase();
  const cache = CacheService.getScriptCache();
  const key = 'login_' + email;
  const attempts = Number(cache.get(key) || 0);
  if (attempts >= LOGIN_MAX_ATTEMPTS) throw apiError('Muitas tentativas. Espere 10 minutos e tente de novo.', 'LOCKED');
  const o = readRows('organizers').filter(function (x) { return String(x.email).toLowerCase() === email; })[0];
  if (!o || hashPassword(String(body.senha || ''), o.salt) !== o.hash) {
    cache.put(key, String(attempts + 1), LOGIN_LOCK_SECONDS);
    throw apiError('E-mail ou senha incorretos.', 'AUTH_FAILED');
  }
  cache.remove(key);
  return startSession(o);
}

function requireUser(token) {
  const id = token && CacheService.getScriptCache().get('sess_' + token);
  if (!id) throw apiError('Sessão expirada. Entre de novo.', 'AUTH');
  const o = readRows('organizers').filter(function (x) { return x.id === id; })[0];
  if (!o) throw apiError('Conta não encontrada.', 'AUTH');
  if (String(o.ativo) === 'nao' && o.papel !== 'admin') throw apiError('Conta suspensa pela administração. Fale com o suporte.', 'AUTH');
  CacheService.getScriptCache().put('sess_' + token, id, SESSION_TTL_SECONDS);
  return o;
}

/*
 * Equipe da administração. O administrador principal é a conta com o e-mail de PLATFORM_ADMIN_EMAIL
 * e tem todas as permissões. Ele dá a outras contas (que criaram a própria senha no app) acesso só
 * às áreas que escolher. Toda ação da administração confere a permissão aqui no servidor.
 * Nenhuma senha fica no código: só o hash com sal, na planilha.
 */
const ADMIN_PERMISSIONS = ['organizadores', 'eventos', 'precos', 'repasses', 'mural', 'equipe'];

function isMainAdmin(o) {
  return !!(PLATFORM_ADMIN_EMAIL && o && String(o.email).toLowerCase() === PLATFORM_ADMIN_EMAIL.trim().toLowerCase());
}

function permissionsOf(o) {
  if (!o || o.papel !== 'admin') return [];
  if (isMainAdmin(o)) return ADMIN_PERMISSIONS.slice();
  return String(o.permissoes || '').split(',').map(function (x) { return x.trim(); })
    .filter(function (x) { return ADMIN_PERMISSIONS.indexOf(x) >= 0; });
}

function hasPermission(o, perm) {
  return permissionsOf(o).indexOf(perm) >= 0;
}

function requireAdmin(token, perm) {
  const o = requireUser(token);
  const perms = permissionsOf(o);
  if (!perms.length) throw apiError('Acesso só da administração.', 'FORBIDDEN');
  if (perm && perms.indexOf(perm) < 0) throw apiError('Você não tem permissão para esta área da administração.', 'FORBIDDEN');
  return o;
}

function adminListTeam(admin) {
  const list = readRows('organizers').filter(function (o) { return o.papel === 'admin'; }).map(function (o) {
    return { id: o.id, nome: o.nome, email: o.email, principal: isMainAdmin(o), permissoes: permissionsOf(o), ativo: String(o.ativo) !== 'nao' };
  });
  return { ok: true, team: list, permissions: ADMIN_PERMISSIONS };
}

// Dá, muda ou tira o acesso de uma conta. A pessoa precisa ter criado a conta dela no app (com a senha dela).
function adminSetTeamMember(admin, body) {
  const email = String(body.email || '').trim().toLowerCase();
  return withLock(function () {
    const o = readRows('organizers').filter(function (x) { return String(x.email).toLowerCase() === email; })[0];
    if (!o) throw apiError('Não há conta com este e-mail. A pessoa precisa criar a conta dela no app primeiro, com a senha dela.', 'NOT_FOUND');
    if (isMainAdmin(o)) throw apiError('O acesso do administrador principal não pode ser mudado.', 'FORBIDDEN');
    if (o.id === admin.id) throw apiError('Você não pode mudar o seu próprio acesso.', 'FORBIDDEN');
    if (body.remove === true) {
      o.papel = 'organizador';
      o.permissoes = '';
    } else {
      const perms = (body.permissoes || []).map(String).filter(function (x) { return ADMIN_PERMISSIONS.indexOf(x) >= 0; });
      if (!perms.length) throw apiError('Escolha pelo menos uma área.');
      // Só o administrador principal dá a permissão de cuidar da equipe.
      if (perms.indexOf('equipe') >= 0 && !isMainAdmin(admin)) throw apiError('Só o administrador principal pode dar acesso à equipe da administração.', 'FORBIDDEN');
      if (o.papel === 'admin' && hasPermission(o, 'equipe') && !isMainAdmin(admin)) throw apiError('Só o administrador principal pode mudar quem cuida da equipe.', 'FORBIDDEN');
      o.papel = 'admin';
      o.permissoes = perms.join(',');
    }
    writeRow('organizers', o, o._row);
    return { ok: true };
  });
}

// ------------------------------------------------------------------ preços e cobrança

let PRICING_CACHE = null;
function getPricing() {
  if (PRICING_CACHE) return PRICING_CACHE;
  const row = readRows('config').filter(function (r) { return r.chave === 'pricing'; })[0];
  let custom = null;
  if (row) { try { custom = JSON.parse(row.valor); } catch (e) { custom = null; } }
  PRICING_CACHE = PricingEngine.merge(custom);
  return PRICING_CACHE;
}

function adminSetPricing(admin, pricing) {
  if (!pricing || typeof pricing !== 'object') throw apiError('Tabela de preços inválida.');
  const clean = {};
  PricingEngine.NUMERIC_KEYS.forEach(function (k) {
    const v = Number(pricing[k]);
    if (!isNaN(v) && v >= 0) clean[k] = v;
  });
  clean.appRegEnabled = pricing.appRegEnabled ? 1 : 0;
  PricingEngine.TEXT_KEYS.forEach(function (k) { clean[k] = String(pricing[k] || '').trim().slice(0, PricingEngine.TEXT_LIMITS[k]); });
  if (clean.appRegEnabled && !clean.adminPixKey) throw apiError('Para ligar a inscrição pelo app, informe a chave Pix da plataforma.');
  clean.volumeDiscounts = (pricing.volumeDiscounts || []).filter(function (d) { return d && Number(d.from) > 0 && Number(d.pct) >= 0 && Number(d.pct) <= 100; })
    .map(function (d) { return { from: Number(d.from), pct: Number(d.pct) }; });
  return withLock(function () {
    const row = readRows('config').filter(function (r) { return r.chave === 'pricing'; })[0];
    writeRow('config', { chave: 'pricing', valor: JSON.stringify(clean) }, row ? row._row : null);
    PRICING_CACHE = null;
    return { ok: true, pricing: PricingEngine.merge(clean) };
  });
}

/*
 * Situação do pagamento: gratis | isento | pago | teste | pendente.
 * "teste": o organizador está nos dias de teste, então o evento fica liberado sem pagar.
 * "pendente" também quando o evento cresceu depois de pago.
 */
function billingFor(row, quote, owner) {
  // Pago = o que o organizador pagou direto + a taxa que a plataforma reteve no repasse das inscrições.
  const paid = (Number(row.valorPago) || 0) + (Number(row.taxaRetida) || 0);
  const pricing = getPricing();
  const trialAccount = owner ? PricingEngine.trialInfo(owner, pricing).active : false;
  // O teste libera tudo só em eventos pequenos; acima do limite, o evento paga como qualquer outro.
  const trial = trialAccount && PricingEngine.withinTrial(quote, pricing);
  let status = String(row.pagamento || 'pendente');
  if (status === 'isento') status = 'isento';
  else if (quote.free) status = 'gratis';
  else if (paid >= quote.total) status = 'pago';
  else status = trial ? 'teste' : 'pendente';
  const billing = { status: status, paidAmount: paid, total: quote.total, units: quote.count, trial: trial, trialAccount: trialAccount };
  billing.premium = PricingEngine.isPremium(billing);
  return billing;
}

function isReleased(billing) {
  return PricingEngine.isReleased(billing);
}

function ownersById() {
  const map = {};
  readRows('organizers').forEach(function (o) { map[o.id] = o; });
  return map;
}

// ------------------------------------------------------------------ torneios

function validTournament(t) {
  if (!t || typeof t !== 'object') throw apiError('Evento inválido.');
  if (!/^[\w-]{3,60}$/.test(String(t.id || ''))) throw apiError('Código do evento inválido.');
  if (!PricingEngine.SPORT_KIND[t.sport]) throw apiError('Esporte inválido.');
  t.name = String(t.name || '').slice(0, 140);
  return t;
}

function saveTournament(user, t) {
  validTournament(t);
  if (!permissionsOf(user).length && !PricingEngine.documentDigits(user.documento)) throw apiError('Informe o CPF ou CNPJ do responsável no seu painel antes de salvar eventos.', 'DOCUMENT');
  return withLock(function () {
    const rows = readRows('tournaments');
    const existing = rows.filter(function (r) { return r.id === t.id; })[0];
    if (existing && existing.ownerId !== user.id) throw apiError('Este evento pertence a outra conta.', 'FORBIDDEN');
    // Quem decide se o evento pode ser grátis é o servidor, pela conta, e não o que veio do app.
    if (String(user.semGratis) === 'sim') t.noFree = true; else delete t.noFree;
    const quote = PricingEngine.quote(t, getPricing());
    const row = existing || { id: t.id, ownerId: user.id, valorPago: 0, pagamento: 'pendente' };
    const billing = billingFor(row, quote, user);
    t.billing = billing;
    t.ownerId = user.id;
    const record = Object.assign(row, {
      nome: t.name, esporte: t.sport, categoria: String(t.category || ''), status: String(t.status || ''), publico: !!t.public,
      unidades: quote.count, valor: quote.total, pagamento: billing.status, atualizadoEm: new Date().toISOString()
    }, splitJson(JSON.stringify(t), MAX_TOURNAMENT_CHUNKS));
    writeRow('tournaments', record, existing ? existing._row : null);
    return { ok: true, billing: billing };
  });
}

function deleteTournament(user, id) {
  return withLock(function () {
    const row = readRows('tournaments').filter(function (r) { return r.id === id; })[0];
    if (!row) return { ok: true };
    if (row.ownerId !== user.id && !hasPermission(user, 'eventos')) throw apiError('Este evento pertence a outra conta.', 'FORBIDDEN');
    sheet('tournaments').deleteRow(row._row);
    // LGPD: apaga também as inscrições recebidas pelo app (de baixo para cima, para não trocar as linhas).
    readRows('registrations').filter(function (r) { return r.torneioId === id; }).reverse()
      .forEach(function (r) { sheet('registrations').deleteRow(r._row); });
    return { ok: true };
  });
}

function withBilling(row, owners) {
  const t = joinJson(row);
  if (!t) return null;
  const quote = PricingEngine.quote(t, getPricing());
  const owner = (owners || ownersById())[row.ownerId];
  t.billing = billingFor(row, quote, owner);
  return t;
}

function listMine(user) {
  const owners = {}; owners[user.id] = user;
  const list = readRows('tournaments').filter(function (r) { return r.ownerId === user.id; }).map(function (r) { return withBilling(r, owners); }).filter(Boolean);
  const athleteRow = readRows('athletes').filter(function (r) { return r.ownerId === user.id; })[0];
  return { ok: true, tournaments: list, athletes: athleteRow ? joinJson(athleteRow) || {} : {}, organizer: publicOrganizer(user) };
}

function saveAthletes(user, athletes) {
  if (!athletes || typeof athletes !== 'object') throw apiError('Lista de atletas inválida.');
  return withLock(function () {
    const row = readRows('athletes').filter(function (r) { return r.ownerId === user.id; })[0];
    const record = Object.assign({ ownerId: user.id, atualizadoEm: new Date().toISOString() }, splitJson(JSON.stringify(athletes), MAX_ATHLETE_CHUNKS));
    writeRow('athletes', record, row ? row._row : null);
    return { ok: true };
  });
}

// O que é público fica em PricingEngine.publicView (mesma regra do app).
function stripPrivate(t) {
  return PricingEngine.publicView(t);
}

function publicTournaments(full) {
  const rows = readRows('tournaments').filter(function (r) { return r.publico === true || r.publico === 'TRUE'; })
    .sort(function (a, b) { return String(b.atualizadoEm).localeCompare(String(a.atualizadoEm)); })
    .slice(0, full ? 200 : 100);
  const out = [];
  const owners = ownersById();
  // Inscrições ativas por evento, lidas uma vez só (o carrossel da página inicial mostra as vagas).
  const appReg = !!Number(getPricing().appRegEnabled);
  const takenById = {};
  if (appReg) readRows('registrations').forEach(function (g) { if (g.status !== 'recusada') takenById[g.torneioId] = (takenById[g.torneioId] || 0) + 1; });
  rows.forEach(function (r) {
    const full0 = withBilling(r, owners);
    if (!full0 || !isReleased(full0.billing)) return;
    if (full0.registration && full0.registration.enabled) {
      if (appReg) full0.registration.taken = takenById[full0.id] || 0;
      else full0.registration = { enabled: false };
    }
    const t = stripPrivate(full0);
    if (full) { out.push(t); return; }
    const photos = (t.media || []).filter(function (m) { return m.type === 'photo'; }).slice(-8)
      .map(function (m) { return { url: m.url, caption: m.caption || '', addedAt: m.addedAt || '' }; });
    out.push({ id: t.id, name: t.name, eventType: t.eventType || '', eventTypeOther: t.eventTypeOther || '', sport: t.sport, formation: t.formation, teamSize: t.teamSize, category: t.category, format: t.format, status: t.status, startDate: t.startDate, location: t.location,
      banner: t.banner ? { url: t.banner.url } : null, logo: t.logo ? { url: t.logo.url } : null, photos: photos,
      teams: (t.teams || []).map(function (tm) { return { id: tm.id, name: tm.name }; }),
      summary: t.summary || null,
      // Para o carrossel da página inicial: datas, valor e situação da inscrição e o contato público.
      startTime: t.startTime || '', endDate: t.endDate || '', entryFee: t.entryFee || '',
      registration: lightRegistration(t.registration),
      responsible: lightResponsible(t.responsible) });
  });
  return out;
}

// Só o que a página inicial precisa saber da inscrição pelo app (nada de Pix ou instruções internas).
function lightRegistration(reg) {
  if (!reg || !reg.enabled) return { enabled: false };
  return { enabled: true, fee: reg.fee || '', deadline: reg.deadline || '', maxTeams: reg.maxTeams || '', taken: Number(reg.taken) || 0 };
}

// Contato do responsável só quando ele marcou "Mostrar estes contatos na página pública".
function lightResponsible(r) {
  if (!r) return null;
  if (r.showPublic === false) return { name: r.name || '', showPublic: false };
  return { name: r.name || '', whatsapp: r.whatsapp || '', phone: r.phone || '', showPublic: true };
}

function publicGet(id) {
  const row = readRows('tournaments').filter(function (r) { return r.id === id; })[0];
  const t = row && withBilling(row);
  if (!t || !(row.publico === true || row.publico === 'TRUE')) throw apiError('Este evento não está publicado.', 'NOT_FOUND');
  if (!isReleased(t.billing)) throw apiError('Este evento ainda não foi liberado pela organização.', 'NOT_RELEASED');
  if (t.registration && t.registration.enabled) {
    if (Number(getPricing().appRegEnabled)) t.registration.taken = activeRegistrations(id).length;
    else t.registration = { enabled: false };
  }
  return stripPrivate(t);
}

// ------------------------------------------------------------------ administração

function adminList(admin) {
  const organizers = ownersById();
  const pricing = getPricing();
  const list = readRows('tournaments').map(function (r) {
    const t = joinJson(r);
    const quote = t ? PricingEngine.quote(t, pricing) : { count: r.unidades, total: Number(r.valor) || 0, free: false };
    const billing = billingFor(r, quote, organizers[r.ownerId]);
    const o = organizers[r.ownerId] || {};
    return { id: r.id, nome: r.nome, esporte: r.esporte, categoria: r.categoria, unidades: quote.count, valor: quote.total, valorPago: billing.paidAmount, pagamento: billing.status, organizador: o.nome || '', contato: o.telefone || o.email || '', atualizadoEm: r.atualizadoEm };
  }).sort(function (a, b) { return String(b.atualizadoEm).localeCompare(String(a.atualizadoEm)); });
  return { ok: true, tournaments: list };
}

// Torneio completo de qualquer organizador, para a administração ver tudo, gerar o relatório e os certificados.
function adminGet(admin, id) {
  const row = readRows('tournaments').filter(function (r) { return r.id === id; })[0];
  const t = row && withBilling(row);
  if (!t) throw apiError('Evento não encontrado.', 'NOT_FOUND');
  return { ok: true, tournament: t };
}

function adminSetBilling(admin, id, status) {
  if (['pago', 'isento', 'pendente'].indexOf(status) < 0) throw apiError('Situação inválida.');
  return withLock(function () {
    const row = readRows('tournaments').filter(function (r) { return r.id === id; })[0];
    if (!row) throw apiError('Evento não encontrado.', 'NOT_FOUND');
    const t = joinJson(row);
    const quote = t ? PricingEngine.quote(t, getPricing()) : { total: Number(row.valor) || 0 };
    row.pagamento = status;
    row.valorPago = status === 'pago' ? quote.total : status === 'pendente' ? 0 : Number(row.valorPago) || 0;
    writeRow('tournaments', row, row._row);
    return { ok: true };
  });
}

// Organizadores: cadastro, aceite da LGPD, teste grátis e quantos eventos têm.
function adminListOrganizers(admin) {
  const counts = {};
  readRows('tournaments').forEach(function (r) { counts[r.ownerId] = (counts[r.ownerId] || 0) + 1; });
  const iso = function (v) { return v instanceof Date ? v.toISOString() : String(v || ''); };
  const all = readRows('organizers');
  const docs = {};
  const digits = function (o) { return PricingEngine.documentDigits(o.documento); };
  all.forEach(function (o) { const d = digits(o); if (d) docs[d] = (docs[d] || 0) + 1; });
  const list = all.filter(function (o) { return o.papel !== 'excluida'; }).map(function (o) {
    const trial = PricingEngine.trialInfo(o, getPricing());
    return { id: o.id, nome: o.nome, email: o.email, telefone: o.telefone, papel: o.papel, criadoEm: iso(o.criadoEm),
      consentimentoEm: iso(o.consentimentoEm), termosVersao: String(o.termosVersao || ''), testeAte: trial.until, testeAtivo: trial.active,
      diasDeTeste: trial.daysLeft, ativo: String(o.ativo) !== 'nao', eventos: counts[o.id] || 0,
      documento: PricingEngine.formatDocument(o.documento), contasMesmoDocumento: digits(o) ? docs[digits(o)] : 0, semGratis: String(o.semGratis) === 'sim' };
  }).sort(function (a, b) { return String(b.criadoEm).localeCompare(String(a.criadoEm)); });
  return { ok: true, organizers: list };
}

// Liberações por organizador: mais dias de teste, suspender ou reativar a conta.
function adminSetOrganizer(admin, body) {
  const id = String(body.id || '');
  return withLock(function () {
    const o = readRows('organizers').filter(function (x) { return x.id === id; })[0];
    if (!o) throw apiError('Organizador não encontrado.', 'NOT_FOUND');
    const days = Number(body.addDays) || 0;
    if (days) {
      const current = PricingEngine.trialInfo(o, getPricing());
      const base = current.active ? new Date(current.until).getTime() : Date.now();
      o.testeAte = new Date(base + Math.min(365, Math.max(-365, days)) * 86400000).toISOString();
    }
    if (body.endTrial === true) o.testeAte = new Date().toISOString();
    if (body.documento !== undefined) {
      const doc = PricingEngine.documentDigits(body.documento);
      if (!doc) throw apiError('CPF ou CNPJ inválido.', 'DOCUMENT');
      o.documento = PricingEngine.formatDocument(doc);
    }
    if (body.ativo === true || body.ativo === false) {
      if (o.papel === 'admin' && body.ativo === false) throw apiError('Tire o acesso à administração antes de suspender esta conta.');
      o.ativo = body.ativo ? 'sim' : 'nao';
    }
    writeRow('organizers', o, o._row);
    return { ok: true };
  });
}

// ------------------------------------------------------------------ arquivos (Google Drive)

// Fotos, logos, banners, PDF do regulamento e vídeos curtos de um organizador logado.
// ------------------------------------------------------------------ mural da plataforma
// Fotos e vídeos que a administração publica direto no mural (linha "mural" da aba Config).

const MURAL_LIMIT = 100;

function getMural() {
  const row = readRows('config').filter(function (r) { return r.chave === 'mural'; })[0];
  if (!row || !row.valor) return [];
  try { const list = JSON.parse(row.valor); return Array.isArray(list) ? list : []; } catch (e) { return []; }
}

function adminSetMural(admin, items) {
  if (!Array.isArray(items)) throw apiError('Lista do mural inválida.');
  const https = function (v) { v = String(v || '').trim(); return /^https:\/\/[^\s"'<>]+$/i.test(v) ? v.slice(0, 500) : ''; };
  const clean = items.slice(-MURAL_LIMIT).map(function (m) {
    return {
      id: String(m.id || '').replace(/[^\w-]/g, '').slice(0, 40) || Utilities.getUuid().slice(0, 12),
      type: m.type === 'video' ? 'video' : 'photo',
      url: https(m.url),
      downloadUrl: https(m.downloadUrl),
      caption: String(m.caption || '').trim().slice(0, 120),
      addedAt: String(m.addedAt || new Date().toISOString()).slice(0, 30)
    };
  }).filter(function (m) { return m.url; });
  return withLock(function () {
    const row = readRows('config').filter(function (r) { return r.chave === 'mural'; })[0];
    writeRow('config', { chave: 'mural', valor: JSON.stringify(clean) }, row ? row._row : null);
    return { ok: true, mural: clean };
  });
}

function upload(user, body) {
  const kinds = ['logo', 'banner', 'photo', 'avatar', 'pdf', 'video'];
  const kind = String(body.kind || '');
  if (kinds.indexOf(kind) < 0) throw apiError('Tipo de arquivo não aceito.');
  const tid = String(body.tournamentId || '');
  if (tid) {
    const row = readRows('tournaments').filter(function (r) { return r.id === tid; })[0];
    if (row && row.ownerId !== user.id && !hasPermission(user, 'eventos')) throw apiError('Este evento pertence a outra conta.', 'FORBIDDEN');
  }
  const dataUrl = String(body.dataUrl || '');
  const mime = (dataUrl.match(/^data:([^;,]+)/) || [])[1] || '';
  const okMime = kind === 'pdf' ? mime === 'application/pdf' : kind === 'video' ? mime.indexOf('video/') === 0 : mime.indexOf('image/') === 0;
  if (!okMime) throw apiError('Formato de arquivo não aceito para este campo.');
  const saved = saveDataUrlToDrive(dataUrl, (tid || 'geral') + '_' + kind + '_' + String(body.name || 'arquivo'), false);
  return { ok: true, url: saved.url, downloadUrl: saved.downloadUrl, fileId: saved.fileId };
}

// ------------------------------------------------------------------ inscrições pelo app
// Recurso escondido (ligado só pela administração). O valor da inscrição vai para o Pix da plataforma,
// que repassa ao organizador já sem a taxa (veja "repasses" mais abaixo).

const REG_LOGO_MAX_BYTES = 1.5 * 1024 * 1024;
const REG_RECEIPT_MAX_BYTES = 5 * 1024 * 1024;
const REG_STATUSES = ['pendente', 'aprovada', 'recusada'];

function activeRegistrations(tid) {
  return readRows('registrations').filter(function (r) { return r.torneioId === tid && r.status !== 'recusada'; });
}

function normName(v) { return String(v || '').trim().toLowerCase().replace(/\s+/g, ' '); }

function dataUrlInfo(dataUrl) {
  const m = String(dataUrl || '').match(/^data:([^;,]+);base64,(.*)$/);
  if (!m) return null;
  return { mime: m[1], bytes: Math.floor(m[2].length * 0.75) };
}

function todayLocal() {
  return Utilities.formatDate(new Date(), 'America/Fortaleza', 'yyyy-MM-dd');
}

function registrationCheck(t, tid) {
  const reg = t.registration || {};
  if (!Number(getPricing().appRegEnabled) || !t.billing || !t.billing.premium || !reg.enabled) throw apiError('Este evento não recebe inscrições pelo app.', 'CLOSED');
  if (reg.deadline && todayLocal() > String(reg.deadline)) throw apiError('As inscrições pelo app já terminaram.', 'CLOSED');
  const active = activeRegistrations(tid);
  const max = Number(reg.maxTeams) || 0;
  if (max && active.length >= max) throw apiError('As vagas pelo app acabaram.', 'FULL');
  return active;
}

function publicRegister(body) {
  const tid = String(body.tournamentId || '');
  const cache = CacheService.getScriptCache();
  const key = 'regrate_' + tid;
  const count = Number(cache.get(key) || 0);
  if (count >= 30) throw apiError('Muitas inscrições seguidas neste evento. Tente de novo em alguns minutos.', 'RATE');
  cache.put(key, String(count + 1), 600);

  const clean = function (v, n) { return String(v || '').trim().slice(0, n); };
  const team = clean(body.teamName, 80);
  const captain = clean(body.captainName, 80);
  const phone = clean(body.captainPhone, 20);
  const email = clean(body.captainEmail, 120).toLowerCase();
  const players = (Array.isArray(body.players) ? body.players : []).map(function (p) { return clean(p, 80); }).filter(Boolean).slice(0, 40);
  if (team.length < 2) throw apiError('Informe o nome da equipe.');
  if (!captain) throw apiError('Informe o nome do responsável.');
  if (phone.replace(/\D/g, '').length < 10) throw apiError('Informe um WhatsApp com DDD.');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw apiError('Informe um e-mail válido.');
  if (body.consentimento !== true) throw apiError('Para se inscrever, marque a autorização de uso de imagem e de dados (LGPD).', 'CONSENT');

  const row = readRows('tournaments').filter(function (r) { return r.id === tid; })[0];
  const t = row && withBilling(row);
  if (!t || !(row.publico === true || row.publico === 'TRUE') || !isReleased(t.billing)) throw apiError('Este evento não está publicado.', 'NOT_FOUND');
  const before = registrationCheck(t, tid);
  if (before.some(function (r) { return normName(r.equipe) === normName(team); })) throw apiError('Já existe uma inscrição com este nome de equipe.', 'DUPLICATE');

  // Arquivos antes da trava (o Drive é lento). A logo fica pública; o comprovante, na pasta privada.
  let logoUrl = '';
  if (body.logo) {
    const info = dataUrlInfo(body.logo);
    if (!info || info.mime.indexOf('image/') !== 0) throw apiError('A logo precisa ser uma imagem.');
    if (info.bytes > REG_LOGO_MAX_BYTES) throw apiError('Logo grande demais (até 1,5 MB).');
    logoUrl = saveDataUrlToDrive(body.logo, tid + '_logo_inscricao_' + team, false).url;
  }
  let receiptId = '';
  let receiptType = '';
  if (body.receipt) {
    const info = dataUrlInfo(body.receipt);
    if (!info || !(info.mime.indexOf('image/') === 0 || info.mime === 'application/pdf')) throw apiError('O comprovante precisa ser uma foto ou um PDF.');
    if (info.bytes > REG_RECEIPT_MAX_BYTES) throw apiError('Comprovante grande demais (até 5 MB).');
    receiptId = saveDataUrlToDrive(body.receipt, tid + '_comprovante_' + team, true).fileId;
    receiptType = info.mime;
  }

  return withLock(function () {
    const active = registrationCheck(t, tid);
    if (active.some(function (r) { return normName(r.equipe) === normName(team); })) throw apiError('Já existe uma inscrição com este nome de equipe.', 'DUPLICATE');
    const now = new Date().toISOString();
    const id = 'in_' + Utilities.getUuid().replace(/-/g, '').slice(0, 16);
    writeRow('registrations', {
      id: id, torneioId: tid, ownerId: row.ownerId, criadoEm: now, status: 'pendente', equipe: team, responsavel: captain, telefone: phone, email: email,
      jogadores: JSON.stringify(players), logoUrl: logoUrl, comprovanteId: receiptId, comprovanteNome: clean(body.receiptName, 120), comprovanteTipo: receiptType,
      consentimento: 'sim', consentimentoEm: now, termosVersao: TERMS_VERSION,
      valor: Number((t.registration || {}).fee) || Number(t.entryFee) || 0, pagamento: 'aguardando'
    });
    return { ok: true, id: id };
  });
}

function ownTournament(user, tid) {
  const row = readRows('tournaments').filter(function (r) { return r.id === tid; })[0];
  if (!row) throw apiError('Evento não encontrado.', 'NOT_FOUND');
  if (row.ownerId !== user.id && !hasPermission(user, 'eventos') && !hasPermission(user, 'repasses')) throw apiError('Este evento pertence a outra conta.', 'FORBIDDEN');
  return row;
}

function listRegistrations(user, body) {
  const tid = String(body.tournamentId || '');
  ownTournament(user, tid);
  const list = readRows('registrations').filter(function (r) { return r.torneioId === tid; }).map(function (r) {
    let players = [];
    try { players = JSON.parse(r.jogadores || '[]'); } catch (e) { players = []; }
    return {
      id: r.id, createdAt: r.criadoEm, status: r.status, teamName: r.equipe,
      captain: { name: r.responsavel, phone: String(r.telefone), email: r.email }, players: players,
      logo: r.logoUrl ? { url: r.logoUrl } : null, hasReceipt: !!r.comprovanteId, receiptName: r.comprovanteNome,
      consent: r.consentimento === 'sim', consentAt: r.consentimentoEm,
      amount: Number(r.valor) || 0, payment: r.pagamento === 'confirmado' ? 'confirmado' : 'aguardando'
    };
  });
  return { ok: true, registrations: list };
}

function setRegistration(user, body) {
  const tid = String(body.tournamentId || '');
  const status = String(body.status || '');
  if (REG_STATUSES.indexOf(status) < 0) throw apiError('Situação inválida.');
  ownTournament(user, tid);
  return withLock(function () {
    const r = readRows('registrations').filter(function (x) { return x.id === String(body.id || '') && x.torneioId === tid; })[0];
    if (!r) throw apiError('Inscrição não encontrada.', 'NOT_FOUND');
    r.status = status;
    writeRow('registrations', r, r._row);
    return { ok: true };
  });
}

function registrationReceipt(user, body) {
  const tid = String(body.tournamentId || '');
  ownTournament(user, tid);
  const r = readRows('registrations').filter(function (x) { return x.id === String(body.id || '') && x.torneioId === tid; })[0];
  if (!r || !r.comprovanteId) throw apiError('Esta inscrição não tem comprovante.', 'NOT_FOUND');
  const blob = DriveApp.getFileById(String(r.comprovanteId)).getBlob();
  const type = r.comprovanteTipo || blob.getContentType();
  return { ok: true, dataUrl: 'data:' + type + ';base64,' + Utilities.base64Encode(blob.getBytes()), name: r.comprovanteNome || 'comprovante', type: type };
}

// ------------------------------------------------------------------ repasses (inscrições pagas no Pix da plataforma)

function adminConfirmPayment(admin, body) {
  return withLock(function () {
    const r = readRows('registrations').filter(function (x) { return x.id === String(body.id || ''); })[0];
    if (!r) throw apiError('Inscrição não encontrada.', 'NOT_FOUND');
    r.pagamento = body.confirmed === false ? 'aguardando' : 'confirmado';
    writeRow('registrations', r, r._row);
    return { ok: true };
  });
}

// Conta de cada evento: arrecadado (pagamentos confirmados de inscrições não recusadas),
// taxa do evento ainda devida, já retido, já repassado e o líquido a repassar ao organizador.
function settlementFor(row, t, owners, regs, payouts) {
  const pricing = getPricing();
  const quote = PricingEngine.quote(t, pricing);
  const mine = regs.filter(function (r) { return r.torneioId === row.id; });
  const confirmed = mine.filter(function (r) { return r.pagamento === 'confirmado' && r.status !== 'recusada'; });
  const refunds = mine.filter(function (r) { return r.pagamento === 'confirmado' && r.status === 'recusada'; });
  const sum = function (list, k) { return list.reduce(function (a, x) { return a + (Number(x[k]) || 0); }, 0); };
  const pays = payouts.filter(function (p) { return p.torneioId === row.id; });
  const collected = sum(confirmed, 'valor');
  const withheld = sum(pays, 'taxaRetida');
  const paidOut = sum(pays, 'valor');
  // Evento isento ou coberto pelo teste grátis: só a taxa da inscrição pelo app é retida.
  const cover = String(row.pagamento) === 'isento' ? 'isento' : (billingFor(row, quote, owners[row.ownerId]).trial ? 'teste' : '');
  const feeTotal = quote.free ? 0 : (cover ? (Number(quote.onlineExtra) || 0) : quote.total);
  const feeOutstanding = Math.max(0, feeTotal - (cover ? 0 : (Number(row.valorPago) || 0)) - withheld);
  const available = Math.max(0, collected - withheld - paidOut);
  const withhold = Math.min(feeOutstanding, available);
  const o = owners[row.ownerId] || {};
  const reg = t.registration || {};
  return {
    id: row.id, nome: row.nome, organizador: o.nome || '', contato: o.telefone || o.email || '',
    pixRepasse: reg.pixKey || '', pixNome: reg.pixName || '',
    inscricoes: mine.length, confirmadas: confirmed.length, aguardando: mine.filter(function (r) { return r.pagamento !== 'confirmado' && r.status !== 'recusada'; }).length,
    arrecadado: Math.round(collected * 100) / 100, taxaEvento: feeTotal, cobertura: cover, taxaPendente: Math.round(feeOutstanding * 100) / 100,
    taxaRetida: Math.round(withheld * 100) / 100, repassado: Math.round(paidOut * 100) / 100,
    reterAgora: Math.round(withhold * 100) / 100, liquido: Math.round((available - withhold) * 100) / 100,
    devolver: refunds.map(function (r) { return { equipe: r.equipe, valor: Number(r.valor) || 0 }; }),
    registros: mine.map(function (r) { return { id: r.id, equipe: r.equipe, valor: Number(r.valor) || 0, pagamento: r.pagamento === 'confirmado' ? 'confirmado' : 'aguardando', status: r.status, comprovante: !!r.comprovanteId }; })
  };
}

function adminSettlements(admin) {
  const regs = readRows('registrations');
  const payouts = readRows('payouts');
  const owners = ownersById();
  const ids = {};
  regs.forEach(function (r) { ids[r.torneioId] = true; });
  const list = readRows('tournaments').filter(function (r) { return ids[r.id]; }).map(function (row) {
    const t = joinJson(row);
    return t ? settlementFor(row, t, owners, regs, payouts) : null;
  }).filter(Boolean);
  return { ok: true, settlements: list };
}

function adminPayout(admin, body) {
  const tid = String(body.tournamentId || '');
  return withLock(function () {
    const row = readRows('tournaments').filter(function (r) { return r.id === tid; })[0];
    const t = row && joinJson(row);
    if (!t) throw apiError('Evento não encontrado.', 'NOT_FOUND');
    const s = settlementFor(row, t, ownersById(), readRows('registrations'), readRows('payouts'));
    const value = Math.round((body.valor === undefined || body.valor === '' ? s.liquido : Number(body.valor)) * 100) / 100;
    if (isNaN(value) || value < 0) throw apiError('Valor inválido.');
    if (value > s.liquido + 0.009) throw apiError('O valor passa do líquido a repassar (' + s.liquido.toFixed(2) + ').');
    if (value === 0 && s.reterAgora === 0) throw apiError('Não há nada a repassar neste evento.');
    writeRow('payouts', {
      id: 'rp_' + Utilities.getUuid().replace(/-/g, '').slice(0, 12), torneioId: tid, criadoEm: new Date().toISOString(),
      valor: value, taxaRetida: s.reterAgora, nota: String(body.nota || '').slice(0, 200), adminId: admin.id
    });
    row.taxaRetida = Math.round(((Number(row.taxaRetida) || 0) + s.reterAgora) * 100) / 100;
    writeRow('tournaments', row, row._row);
    return { ok: true, repassado: value, taxaRetida: s.reterAgora };
  });
}

function saveDataUrlToDrive(dataUrl, fileName, isPrivate) {
  const match = String(dataUrl).match(/^data:([^;,]+)?(;base64)?,(.*)$/);
  if (!match || !match[2]) throw apiError('Arquivo em formato inválido.');
  const mimeType = match[1] || 'application/octet-stream';
  const bytes = Utilities.base64Decode(match[3]);
  if (bytes.length > MAX_UPLOAD_BYTES) throw apiError('Arquivo acima de 10 MB. Envie um arquivo menor.');
  const safeName = String(fileName || 'arquivo').replace(/[\\/:*?"<>|]+/g, '_').slice(0, 120) + '_' + Date.now();
  const blob = Utilities.newBlob(bytes, mimeType, safeName);
  let file;
  try {
    file = (isPrivate ? getReceiptsFolder() : getRootFolder()).createFile(blob);
  } catch (err) {
    createOwnRootFolder();
    file = (isPrivate ? getReceiptsFolder() : getRootFolder()).createFile(blob);
  }
  if (!isPrivate) shareByLink(file.getId());
  const id = file.getId();
  return { fileId: id, url: buildDriveUrl(id, mimeType), downloadUrl: 'https://drive.google.com/uc?export=download&id=' + id };
}

// DriveApp.setSharing é recusado em algumas contas; o serviço avançado "Drive API" faz o mesmo.
function shareByLink(fileId) {
  const errors = [];
  try { DriveApp.getFileById(fileId).setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW); return; } catch (e) { errors.push(e.message || String(e)); }
  try {
    if (typeof Drive === 'undefined') throw new Error('Serviço avançado Drive API não ativado.');
    if (Drive.Permissions.create) Drive.Permissions.create({ role: 'reader', type: 'anyone' }, fileId);
    else Drive.Permissions.insert({ role: 'reader', type: 'anyone', value: '', withLink: true }, fileId);
    return;
  } catch (e) { errors.push(e.message || String(e)); }
  throw apiError('O arquivo foi salvo no Drive, mas o Google não deixou compartilhar por link (' + errors.join(' | ') + '). Ative o serviço "Drive API" no editor do Apps Script e publique uma nova versão.', 'DRIVE_SHARING_BLOCKED');
}

function buildDriveUrl(fileId, mimeType) {
  if (mimeType.indexOf('image/') === 0) return 'https://lh3.googleusercontent.com/d/' + fileId;
  if (mimeType.indexOf('video/') === 0) return 'https://drive.google.com/file/d/' + fileId + '/preview';
  return 'https://drive.google.com/file/d/' + fileId + '/view';
}

function getRootFolder() {
  const props = PropertiesService.getScriptProperties();
  const savedId = props.getProperty('DRIVE_FOLDER_ID');
  if (savedId) {
    try { return DriveApp.getFolderById(savedId); } catch (e) { props.deleteProperty('DRIVE_FOLDER_ID'); }
  }
  const found = DriveApp.getFoldersByName(DRIVE_FOLDER_NAME);
  while (found.hasNext()) {
    const candidate = found.next();
    try {
      if (candidate.getOwner() && candidate.getOwner().getEmail() === Session.getEffectiveUser().getEmail()) {
        props.setProperty('DRIVE_FOLDER_ID', candidate.getId());
        return candidate;
      }
    } catch (e) { /* pasta de outra conta */ }
  }
  return createOwnRootFolder();
}

function createOwnRootFolder() {
  const folder = DriveApp.createFolder(DRIVE_FOLDER_NAME);
  PropertiesService.getScriptProperties().setProperty('DRIVE_FOLDER_ID', folder.getId());
  return folder;
}

// Comprovantes ficam numa subpasta sem compartilhamento: só a conta dona do script vê.
function getReceiptsFolder() {
  const root = getRootFolder();
  const found = root.getFoldersByName(RECEIPTS_FOLDER_NAME);
  return found.hasNext() ? found.next() : root.createFolder(RECEIPTS_FOLDER_NAME);
}

// Rode uma vez pelo editor para conferir se o Drive deixa compartilhar por link.
function testDriveSharing() {
  const file = getRootFolder().createFile(Utilities.newBlob('teste', 'text/plain', 'teste-compartilhamento'));
  try { shareByLink(file.getId()); return 'Compartilhamento por link funcionando.'; } finally { file.setTrashed(true); }
}

// Rode uma vez pelo editor para criar as abas da planilha.
function setup() {
  Object.keys(SHEETS).forEach(sheet);
  return 'Abas criadas.';
}
