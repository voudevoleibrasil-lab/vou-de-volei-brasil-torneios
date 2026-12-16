/*
 * Direitos: © Antero Consultoria e Registro de Marcas. Todos os direitos reservados.
 *
 * Cobrança por evento. Este mesmo arquivo vai para o Apps Script (Pricing.gs), para o servidor
 * calcular o valor sozinho, sem confiar no que o celular mandar.
 * Os valores abaixo são uma PROPOSTA: ajuste à vontade (ou pelo painel da administração).
 *
 * Modelo:
 *  - Eventos pequenos (até 4 equipes ou 8 atletas) são sempre grátis.
 *  - Evento pago: taxa mínima de R$ 100, que já inclui até 8 equipes (ou 16 atletas nas modalidades de 1 ou 2 atletas).
 *  - Acima disso, um valor fixo por equipe (ou por atleta) a mais, com desconto para eventos grandes.
 *  - Inscrição e pagamento das equipes pelo app (opcional): acréscimo de 5% sobre as inscrições,
 *    com mínimo de R$ 4 por equipe inscrita pelo app.
 */
var PricingEngine = (function () {
  'use strict';

  var DEFAULT_PRICING = {
    currency: 'BRL',
    // Taxa mínima de qualquer evento pago, e quantos participantes ela já inclui.
    minimumEvent: 100,
    includedTeams: 8,
    includedAthletes: 16,
    // Valor fixo por participante além dos incluídos.
    perExtraTeam: 8,
    perExtraAthlete: 3,
    // Sempre grátis: até este número de equipes (coletivo) ou atletas (1 ou 2 por time).
    freeTeams: 4,
    freeAthletes: 8,
    // Desconto sobre a parte variável (participantes a mais) em eventos grandes.
    volumeDiscounts: [
      { from: 33, pct: 10 },
      { from: 65, pct: 15 }
    ],
    // Inscrição e pagamento das equipes pelo app: % sobre as inscrições, com valor mínimo por equipe.
    onlineRegPct: 5,
    onlineRegMinPerTeam: 4,
    // Teste grátis de novas contas: tudo liberado por estes dias, só em eventos até este tamanho
    // (evita criar contas novas só para rodar eventos grandes de graça).
    trialDays: 10,
    trialTeams: 5,
    trialAthletes: 10,
    // Inscrição das equipes pelo app: recurso escondido, ligado só pela administração (0 = desligado).
    // Quando ligado, as equipes pagam no Pix da plataforma, que repassa ao organizador já sem a taxa do evento.
    appRegEnabled: 0,
    // Pix da plataforma: recebe a taxa dos torneios e, se ligada, as inscrições pelo app.
    // Nome do titular e cidade entram no QR Code do Pix.
    adminPixKey: 'voudevoleibrasil@gmail.com',
    adminPixName: 'Tiago Antero Batista',
    adminPixCity: 'Fortaleza',
    // Taxas médias de quem recebe o pagamento (referência para a simulação de lucro).
    paymentFeePix: 0.99,
    paymentFeeCard: 4.98,
    // Custo fixo mensal estimado da plataforma (servidor, domínio, lojas de aplicativo).
    monthlyFixedCost: 200
  };

  // Tipo padrão de cada esporte (quando o torneio não diz quantos atletas tem cada time).
  var SPORT_KIND = {
    futebol: 'coletivo', futsal: 'coletivo', volei_quadra: 'coletivo', carimba: 'coletivo', basquete: 'coletivo',
    volei_areia: 'dupla', futevolei: 'dupla', beach_tennis: 'dupla', tenis: 'dupla'
  };

  var NUMERIC_KEYS = ['minimumEvent', 'includedTeams', 'includedAthletes', 'perExtraTeam', 'perExtraAthlete', 'freeTeams', 'freeAthletes',
    'onlineRegPct', 'onlineRegMinPerTeam', 'trialDays', 'trialTeams', 'trialAthletes', 'paymentFeePix', 'paymentFeeCard', 'monthlyFixedCost'];

  var TEXT_KEYS = ['adminPixKey', 'adminPixName', 'adminPixCity'];
  var TEXT_LIMITS = { adminPixKey: 77, adminPixName: 25, adminPixCity: 15 };

  function round2(n) {
    return Math.round(n * 100) / 100;
  }

  function merge(custom) {
    var out = {};
    var key;
    for (key in DEFAULT_PRICING) out[key] = DEFAULT_PRICING[key];
    if (custom) for (key in custom) if (custom[key] !== undefined && custom[key] !== null && custom[key] !== '') out[key] = custom[key];
    return out;
  }

  // Formações de 1 ou 2 atletas pagam por atleta; trio em diante, por equipe.
  function kindOf(tournament) {
    var size = Number(tournament && tournament.teamSize);
    if (size > 0) return size <= 2 ? 'dupla' : 'coletivo';
    return SPORT_KIND[tournament && tournament.sport] || 'coletivo';
  }

  // Quantas unidades cobráveis o torneio tem: equipes (coletivo) ou atletas (1 ou 2 por time).
  function units(tournament) {
    var kind = kindOf(tournament);
    var teams = tournament.teams || [];
    if (kind === 'coletivo') return { kind: kind, count: teams.length, label: 'equipe(s)' };
    var size = Number(tournament.teamSize) || 2;
    var athletes = 0;
    for (var i = 0; i < teams.length; i++) athletes += Math.max(size, (teams[i].players || []).length);
    return { kind: kind, count: athletes, label: 'atleta(s)' };
  }

  /*
   * options.onlineTeams: equipes inscritas pelo app; options.entryFee: valor da inscrição por equipe.
   */
  function quoteFor(kind, count, customPricing, options) {
    var p = merge(customPricing);
    var o = options || {};
    var coletivo = kind === 'coletivo';
    var free = coletivo ? Number(p.freeTeams) : Number(p.freeAthletes);
    var included = coletivo ? Number(p.includedTeams) : Number(p.includedAthletes);
    var unitPrice = coletivo ? Number(p.perExtraTeam) : Number(p.perExtraAthlete);
    var q = {
      kind: kind, count: count, free: count <= free, freeLimit: free, minimum: Number(p.minimumEvent), included: included,
      unitPrice: unitPrice, extraUnits: 0, extras: 0, discountPct: 0, discount: 0, base: 0,
      onlineTeams: Number(o.onlineTeams) || 0, onlineExtra: 0, total: 0
    };
    if (q.free) return q;
    q.base = q.minimum;
    q.extraUnits = Math.max(0, count - included);
    q.extras = round2(q.extraUnits * unitPrice);
    var discounts = (p.volumeDiscounts || []).slice().sort(function (a, b) { return b.from - a.from; });
    for (var i = 0; i < discounts.length; i++) {
      if (count >= discounts[i].from) { q.discountPct = Number(discounts[i].pct); break; }
    }
    q.discount = round2(q.extras * q.discountPct / 100);
    if (q.onlineTeams > 0) {
      var byPct = (Number(o.entryFee) || 0) * q.onlineTeams * Number(p.onlineRegPct) / 100;
      var byMin = q.onlineTeams * Number(p.onlineRegMinPerTeam);
      q.onlineExtra = round2(Math.max(byPct, byMin));
    }
    q.total = round2(q.base + q.extras - q.discount + q.onlineExtra);
    return q;
  }

  /*
   * Inscrição pelo app: o organizador abre um número de vagas e paga por elas antes de o link ser liberado.
   * Se entrarem mais equipes do que as vagas, só a diferença fica pendente.
   */
  function onlineTeamsOf(tournament) {
    var reg = tournament.registration || {};
    if (!reg.enabled) return 0;
    var n = 0;
    var teams = tournament.teams || [];
    for (var i = 0; i < teams.length; i++) if (teams[i].viaApp) n++;
    return Math.max(n, Number(reg.maxTeams) || 0);
  }

  function quote(tournament, customPricing) {
    var u = units(tournament);
    var reg = tournament.registration || {};
    var online = Number(merge(customPricing).appRegEnabled) ? onlineTeamsOf(tournament) : 0;
    var count = u.count;
    if (online) {
      var perTeam = u.kind === 'coletivo' ? 1 : (Number(tournament.teamSize) || 2);
      var manual = 0;
      var teams = tournament.teams || [];
      for (var i = 0; i < teams.length; i++) if (!teams[i].viaApp) manual++;
      count = Math.max(u.count, (manual + online) * perTeam);
    }
    var q = quoteFor(u.kind, count, customPricing, { onlineTeams: online, entryFee: reg.fee || tournament.entryFee });
    // Inscrição pelo app é um recurso pago: mesmo um evento pequeno paga a taxa mínima.
    // noFree: conta criada com um CPF/CNPJ que já tinha cadastro não tem eventos grátis.
    if (q.free && (online || tournament.noFree)) {
      q = quoteFor(u.kind, q.freeLimit + 1, customPricing, { onlineTeams: online, entryFee: reg.fee || tournament.entryFee });
      q.count = count;
    }
    q.label = u.label;
    return q;
  }

  // Quanto sobra de um evento depois da taxa de quem recebe o pagamento.
  function net(total, method, customPricing) {
    var p = merge(customPricing);
    var feePct = method === 'cartao' ? Number(p.paymentFeeCard) : Number(p.paymentFeePix);
    var fee = round2(total * feePct / 100);
    return { total: total, fee: fee, net: round2(total - fee), feePct: feePct };
  }

  // Quantos eventos pagos por mês cobrem o custo fixo.
  function breakEven(avgEventTotal, customPricing) {
    var p = merge(customPricing);
    var perEvent = net(avgEventTotal, 'pix', p).net;
    return perEvent > 0 ? Math.ceil(Number(p.monthlyFixedCost) / perEvent) : null;
  }

  /*
   * Teste grátis: cada organizador tem alguns dias (trialDays) com tudo liberado,
   * contados do cadastro. Depois disso, só os eventos pequenos (até freeTeams equipes
   * ou freeAthletes atletas) ficam grátis, e só com os recursos básicos.
   */
  function trialInfo(organizer, customPricing, now) {
    const p = merge(customPricing);
    const o = organizer || {};
    const start = o.criadoEm || o.createdAt;
    let until = o.testeAte || o.trialUntil;
    if (!until && start) until = new Date(new Date(start).getTime() + p.trialDays * 86400000).toISOString();
    if (!until) return { active: false, until: '', daysLeft: 0 };
    const ms = new Date(until).getTime() - (now ? new Date(now).getTime() : Date.now());
    return { active: ms > 0, until: String(until), daysLeft: ms > 0 ? Math.ceil(ms / 86400000) : 0 };
  }

  // Recursos extras (fotos e vídeos, árbitros, inscrição pelo app): eventos pagos, isentos ou no teste.
  // O teste cobre só eventos pequenos: até trialTeams equipes ou trialAthletes atletas.
  function withinTrial(q, customPricing) {
    var p = merge(customPricing);
    if (!q) return false;
    return q.kind === 'coletivo' ? q.count <= Number(p.trialTeams) : q.count <= Number(p.trialAthletes);
  }
  function trialLimitText(kind, customPricing) {
    var p = merge(customPricing);
    return kind === 'coletivo' ? p.trialTeams + ' equipes' : p.trialAthletes + ' atletas';
  }
  function isPremium(billing) {
    return !!billing && (billing.status === 'pago' || billing.status === 'isento' || billing.status === 'teste' || billing.trial === true);
  }

  function isReleased(billing) {
    return !!billing && ['gratis', 'isento', 'pago', 'teste'].indexOf(billing.status) >= 0;
  }

  /*
   * O que qualquer pessoa vê na página do evento. Fica de fora o que é só do responsável:
   * contatos das equipes, inscrições e comprovantes, contatos do responsável (se ele escolheu
   * não mostrar) e, em eventos sem os recursos extras, a galeria, os árbitros e a inscrição pelo app.
   */
  function publicView(tournament) {
    const t = JSON.parse(JSON.stringify(tournament || {}));
    if (t.registration && Array.isArray(t.registrations)) {
      t.registration.taken = t.registrations.filter(function (r) { return r.status !== 'recusada'; }).length;
    }
    if (t.registration) { delete t.registration.pixKey; delete t.registration.pixName; delete t.registration.pixCity; }
    delete t.ownerId;
    delete t.contactPrivate;
    delete t.registrations;
    // A taxa de arbitragem é assunto das equipes: chega a elas pelo arquivo do evento, não pela página pública.
    delete t.refereeFee;
    // A comissão técnica (técnico, auxiliares...) fica só com o organizador e a administração.
    (t.teams || []).forEach(function (tm) { delete tm.contact; delete tm.registrationId; delete tm.staff; });
    if (t.responsible && t.responsible.showPublic === false) t.responsible = { name: t.responsible.name || '', showPublic: false };
    if (t.billing) t.billing = { status: t.billing.status, premium: isPremium(t.billing) };
    if (t.billing && !t.billing.premium) {
      t.media = [];
      t.referees = [];
      if (t.registration) t.registration = { enabled: false };
    }
    return t;
  }

  /*
   * CPF ou CNPJ do responsável pela conta. O teste grátis fica preso ao documento:
   * uma segunda conta com o mesmo CPF/CNPJ não ganha um novo teste.
   * Devolve só os dígitos quando o documento é válido, ou '' quando não é.
   */
  function documentDigits(value) {
    var d = String(value || '').replace(/\D/g, '');
    if (d.length === 11) return validCpf(d) ? d : '';
    if (d.length === 14) return validCnpj(d) ? d : '';
    return '';
  }
  function validCpf(d) {
    if (/^(\d)\1{10}$/.test(d)) return false;
    for (var t = 9; t < 11; t++) {
      var sum = 0;
      for (var i = 0; i < t; i++) sum += Number(d[i]) * (t + 1 - i);
      var dig = (sum * 10) % 11 % 10;
      if (dig !== Number(d[t])) return false;
    }
    return true;
  }
  function validCnpj(d) {
    if (/^(\d)\1{13}$/.test(d)) return false;
    var calc = function (len) {
      var sum = 0, pos = len - 7;
      for (var i = 0; i < len; i++) { sum += Number(d[i]) * pos--; if (pos < 2) pos = 9; }
      var r = sum % 11;
      return r < 2 ? 0 : 11 - r;
    };
    return calc(12) === Number(d[12]) && calc(13) === Number(d[13]);
  }
  // Mostra só o começo do e-mail de uma conta, para avisar sem expor o endereço (LGPD).
  function maskEmail(email) {
    var parts = String(email || '').split('@');
    if (parts.length !== 2) return '';
    var host = parts[1].split('.');
    var star = function (w) { return w ? w.charAt(0) + '***' : ''; };
    return star(parts[0]) + '@' + star(host[0]) + (host.length > 1 ? '.' + host.slice(1).join('.') : '');
  }
  function formatDocument(d) {
    d = String(d || '').replace(/\D/g, '');
    if (d.length === 11) return d.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4');
    if (d.length === 14) return d.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, '$1.$2.$3/$4-$5');
    return d;
  }

  return {
    documentDigits: documentDigits, formatDocument: formatDocument, maskEmail: maskEmail,
    DEFAULT_PRICING: DEFAULT_PRICING, SPORT_KIND: SPORT_KIND, NUMERIC_KEYS: NUMERIC_KEYS, TEXT_KEYS: TEXT_KEYS, TEXT_LIMITS: TEXT_LIMITS, merge: merge, kindOf: kindOf,
    units: units, quote: quote, quoteFor: quoteFor, onlineTeamsOf: onlineTeamsOf, net: net, breakEven: breakEven,
    trialInfo: trialInfo, withinTrial: withinTrial, trialLimitText: trialLimitText, isPremium: isPremium, isReleased: isReleased, publicView: publicView
  };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = PricingEngine;
if (typeof window !== 'undefined') window.PricingEngine = PricingEngine;
