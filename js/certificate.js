/*
 * Direitos: © Antero Consultoria e Registro de Marcas. Todos os direitos reservados.
 *
 * Certificados em PDF: participação de atletas, comissão técnica das equipes e arbitragem
 * (árbitros, assistentes/bandeiras, mesários...) e destaque dos melhores atletas do evento,
 * com os números das estatísticas do relatório. Um certificado por página; vários de uma vez
 * saem num PDF só.
 *
 * Duas camadas, como o relatório:
 *   model(t, person)            texto do certificado (função pura, sem tela; fácil de testar);
 *   createPdf(t, people)        desenha o PDF com jsPDF (o mesmo carregado pelo relatório).
 *
 * Privacidade (LGPD): o certificado leva só o nome, a função e o evento. Documento, data de
 * nascimento e foto nunca entram, porque o arquivo é enviado por WhatsApp e e-mail.
 */
(function (root) {
  'use strict';

  const E = root.TournamentEngine;
  const Rules = root.SportsRules;
  const R = () => root.TournamentReport; // carregado antes deste arquivo; usado só na hora de gerar

  const KINDS = {
    atleta: { label: 'Atletas', one: 'Atleta' },
    comissao: { label: 'Comissão técnica', one: 'Comissão técnica' },
    arbitragem: { label: 'Arbitragem', one: 'Arbitragem' },
    destaque: { label: 'Melhores atletas', one: 'Destaque' }
  };

  // Funções sugeridas nos cadastros (o organizador pode escrever outra).
  const STAFF_ROLES = ['Técnico(a)', 'Auxiliar técnico(a)', 'Preparador(a) físico(a)', 'Fisioterapeuta', 'Massagista', 'Médico(a)', 'Supervisor(a)', 'Dirigente', 'Roupeiro(a)'];
  const REFEREE_ROLES = ['Árbitro(a) principal', 'Segundo(a) árbitro(a)', 'Árbitro(a) assistente (bandeira)', 'Juiz(a) de linha', 'Mesário(a)', 'Apontador(a)', 'Cronometrista', 'Delegado(a) da partida'];

  const PLACE_TEXT = { 1: '1º lugar (campeão)', 2: '2º lugar (vice-campeão)', 3: '3º lugar' };

  // ------------------------------------------------------------------ quem pode receber

  /*
   * Todas as pessoas do torneio que podem receber certificado, na ordem das equipes.
   * Cada uma tem uma chave estável (key) para a tela marcar e gerar.
   */
  function people(t) {
    const out = [];
    (t.teams || []).forEach((tm) => {
      (tm.players || []).forEach((p) => {
        if (String(p.name || '').trim()) out.push({ key: 'a.' + p.id, kind: 'atleta', name: p.name.trim(), role: 'Atleta', teamId: tm.id, teamName: tm.name || '', playerId: p.id });
      });
      (tm.staff || []).forEach((p) => {
        if (String(p.name || '').trim()) out.push({ key: 's.' + p.id, kind: 'comissao', name: p.name.trim(), role: p.role || 'Comissão técnica', teamId: tm.id, teamName: tm.name || '' });
      });
    });
    (t.referees || []).forEach((r) => {
      if (String(r.name || '').trim()) out.push({ key: 'r.' + r.id, kind: 'arbitragem', name: r.name.trim(), role: r.role || 'Arbitragem' });
    });
    return out;
  }

  /*
   * Melhores atletas do evento: os vencedores de cada prêmio individual do relatório (craque,
   * melhor desempenho geral, maior pontuador, artilheiro...), com empate incluído. Só existe
   * depois que o último jogo termina, para os números não mudarem depois de impressos.
   */
  function bestAthletes(t) {
    if (!(t.matches || []).length || !E.isFinished(t)) return [];
    const out = [];
    E.awards(t).forEach((a) => {
      if (!a.winners.length) return;
      const top = a.winners[0].value;
      a.winners.filter((w) => w.value === top).forEach((w) => {
        const p = w.entry.player;
        if (!String(p.name || '').trim()) return;
        out.push({
          key: 'd.' + a.id + '.' + p.id, kind: 'destaque', name: p.name.trim(), role: a.label,
          teamId: p.teamId, teamName: p.teamName || '', playerId: p.id,
          award: { id: a.id, label: a.label, icon: a.icon, unit: String(a.unit || ''), value: w.value }
        });
      });
    });
    return out;
  }

  // Número das estatísticas no padrão brasileiro: 12, 8,5.
  function fmtValue(v) {
    const n = Number(v) || 0;
    return Number.isInteger(n) ? String(n) : n.toLocaleString('pt-BR', { maximumFractionDigits: 1 });
  }

  // Configuração do organizador, com os padrões preenchidos.
  function settings(t) {
    const c = t.certificates || {};
    const responsible = (t.responsible || {}).name || '';
    return {
      athletes: c.athletes === true,
      signName: String(c.signName || responsible || '').trim(),
      signRole: String(c.signRole || 'Organização do evento').trim(),
      workload: String(c.workload || '').trim()
    };
  }

  // Os atletas podem gerar o próprio certificado na página pública?
  function athletesCanRequest(t) {
    return settings(t).athletes && !!(t.matches || []).length && E.isFinished(t);
  }

  // ------------------------------------------------------------------ texto do certificado

  function fmtDate(iso) {
    if (!iso) return '';
    const [y, m, d] = String(iso).slice(0, 10).split('-');
    return d && m && y ? d + '/' + m + '/' + y : String(iso);
  }

  // Primeira letra minúscula para o meio da frase, menos em sigla ("MVP da partida" fica como está).
  function lowerFirst(v) {
    const s = String(v || '').trim();
    if (!s || /^[A-ZÀ-Ý]{2}/.test(s)) return s;
    return s.charAt(0).toLowerCase() + s.slice(1);
  }

  // "da equipe", "do time", "da dupla"; em esportes individuais, nada.
  function teamPhrase(sport, teamName) {
    if (!teamName || sport.teamLabel === 'Atleta') return '';
    const label = String(sport.teamLabel || 'Equipe').toLowerCase();
    return ' ' + Rules.teamArticles(label).do + ' ' + label + ' ' + teamName;
  }

  // ", atuando pela equipe X" / ", atuando pelo time X"; em esportes individuais, nada.
  function byTeam(sport, teamName) {
    if (!teamName || sport.teamLabel === 'Atleta') return '';
    const label = String(sport.teamLabel || 'Equipe').toLowerCase();
    return ', atuando ' + Rules.teamArticles(label).pelo + ' ' + label + ' ' + teamName;
  }

  function teamSubject(sport, teamName) {
    const label = String(sport.teamLabel || 'Equipe').toLowerCase();
    const o = Rules.teamArticles(label).o;
    return o.toUpperCase() + ' ' + label + ' ' + teamName;
  }

  function when(t) {
    if (!t.startDate) return '';
    const start = fmtDate(t.startDate);
    return t.endDate && t.endDate !== t.startDate ? 'de ' + start + ' a ' + fmtDate(t.endDate) : 'em ' + start;
  }

  /*
   * Monta o texto de um certificado. Conquistas (colocação da equipe e prêmios individuais)
   * só entram quando o torneio já acabou, para não sair nada que ainda possa mudar.
   */
  function model(t, person, now) {
    const sport = Rules.forTournament(t);
    const cat = Rules.categoryOf(t);
    const category = Rules.categoryLabel(cat.gender, cat.ageGroup);
    const cfg = settings(t);
    const date = when(t);
    const event = '“' + String(t.name || 'Evento').trim() + '”';
    const of = E.eventPhrase ? E.eventPhrase(t) : 'do evento esportivo';
    const modality = sport.name + (category ? ' – ' + category : '');
    const held = (date ? ', realizado ' + date : '') + (t.location ? ', em ' + String(t.location).trim() : '');

    let body;
    if (person.kind === 'destaque') {
      const aw = person.award || {};
      body = 'recebeu o prêmio “' + String(aw.label || person.role || 'Destaque').trim() + '” ' + of + ' ' + event + held + ', na modalidade ' + modality + byTeam(sport, person.teamName) + '.';
    } else if (person.kind === 'arbitragem') {
      body = 'atuou na arbitragem ' + of + ' ' + event + held + ', na modalidade ' + modality + ', na função de ' + lowerFirst(person.role || 'árbitro(a)') + '.';
    } else {
      const role = person.kind === 'comissao' ? lowerFirst(person.role || 'membro da comissão técnica') : 'atleta';
      body = 'participou ' + of + ' ' + event + held + ', na modalidade ' + modality + ', como ' + role + teamPhrase(sport, person.teamName) + '.';
    }
    if (cfg.workload) body = body.slice(0, -1) + ', com carga horária de ' + cfg.workload + '.';

    const achievements = [];
    let place = null;
    if (person.kind === 'destaque') {
      const aw = person.award || {};
      const unit = lowerFirst(aw.unit).replace('vez(es)', Number(aw.value) === 1 ? 'vez' : 'vezes');
      achievements.push('Estatística do evento: ' + fmtValue(aw.value) + ' ' + unit + '.');
    } else if ((t.matches || []).length && E.isFinished(t)) {
      if (person.teamId) {
        const pl = E.placements(t).find((p) => p.teamId === person.teamId);
        if (pl && PLACE_TEXT[pl.place]) {
          place = pl.place;
          achievements.push(sport.teamLabel === 'Atleta' ? 'Conquistou o ' + PLACE_TEXT[pl.place] + '.' : teamSubject(sport, person.teamName) + ' conquistou o ' + PLACE_TEXT[pl.place] + '.');
        }
      }
      if (person.playerId) {
        const won = E.awards(t).filter((a) => a.winners.length && a.winners[0].entry.player.id === person.playerId).map((a) => a.label);
        if (won.length) achievements.push((won.length > 1 ? 'Destaques individuais: ' : 'Destaque individual: ') + won.join('; ') + '.');
      }
    }

    const slugFn = R() ? R().slug : (v) => String(v || '').toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const best = person.kind === 'destaque';
    return {
      kind: person.kind,
      subtitle: best ? 'DE DESTAQUE' : 'DE PARTICIPAÇÃO',
      name: person.name,
      intro: 'Certificamos que',
      body,
      achievements,
      place,
      signName: cfg.signName,
      signRole: cfg.signRole,
      issuedAt: fmtDate(toIsoLocal(now || new Date())),
      event: String(t.name || 'Torneio'),
      fileName: 'certificado-' + (best ? 'destaque-' + slugFn((person.award || {}).label || 'destaque') + '-' : '') + slugFn(person.name) + '-' + slugFn(t.name) + '.pdf'
    };
  }

  // Data do aparelho (e não de Greenwich), para o "emitido em" não virar o dia seguinte à noite.
  function toIsoLocal(d) {
    const p = (n) => String(n).padStart(2, '0');
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
  }

  // ------------------------------------------------------------------ desenho do PDF

  const W = 297; // A4 deitado, em milímetros
  const H = 210;
  const MEDAL = { 1: [234, 179, 8], 2: [148, 163, 184], 3: [180, 83, 9] };

  function drawFrame(doc, C) {
    doc.setDrawColor.apply(doc, C.navy);
    doc.setLineWidth(1.6);
    doc.rect(8, 8, W - 16, H - 16);
    doc.setDrawColor.apply(doc, C.sun);
    doc.setLineWidth(0.6);
    doc.rect(11.5, 11.5, W - 23, H - 23);
    // Faixas nos cantos, nas cores do app.
    doc.setFillColor.apply(doc, C.navy);
    doc.triangle(8, 8, 46, 8, 8, 46, 'F');
    doc.triangle(W - 8, H - 8, W - 46, H - 8, W - 8, H - 46, 'F');
    doc.setFillColor.apply(doc, C.brand);
    doc.triangle(8, 46, 46, 8, 8, 54, 'F');
    doc.triangle(46, 8, 54, 8, 8, 54, 'F');
    doc.triangle(W - 8, H - 46, W - 46, H - 8, W - 8, H - 54, 'F');
    doc.triangle(W - 46, H - 8, W - 54, H - 8, W - 8, H - 54, 'F');
  }

  /*
   * Marcas d'água. A evidência é sempre do evento: a logo do evento fica grande e clara no centro
   * da página e pequena no topo; a plataforma aparece só numa marca pequena no rodapé (logo e site).
   */
  function drawEventWatermark(doc, lib, img) {
    if (!img) return;
    const size = 128;
    lib.withOpacity(doc, 0.09, () => lib.fitImage(doc, img, (W - size) / 2, (H - size) / 2 + 4, size));
  }

  function drawSiteMark(doc, lib, img, site, y) {
    const C = lib.COLOR;
    lib.withOpacity(doc, 0.55, () => lib.fitImage(doc, img, 20, y - 5.5, 7));
    doc.setTextColor.apply(doc, C.muted);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(6.5);
    doc.text(lib.pdfText(lib.APP_NAME), 29, y - 2.2);
    doc.setFont('helvetica', 'normal');
    doc.text(lib.pdfText(site), 29, y + 0.9);
  }

  function centered(doc, text, y) {
    doc.text(text, W / 2, y, { align: 'center' });
  }

  // Nome grande, diminuindo a letra quando o nome é comprido.
  function fitName(doc, text, maxWidth, size) {
    let s = size;
    doc.setFontSize(s);
    while (s > 14 && doc.getTextWidth(text) > maxWidth) { s -= 1; doc.setFontSize(s); }
    return s;
  }

  function drawSeal(doc, C, place, x, y) {
    const color = MEDAL[place];
    if (!color) return;
    doc.setFillColor.apply(doc, color);
    doc.circle(x, y, 13, 'F');
    doc.setDrawColor.apply(doc, C.white);
    doc.setLineWidth(0.8);
    doc.circle(x, y, 10.5);
    doc.setTextColor.apply(doc, C.white);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(15);
    doc.text(place + 'º', x, y + 1.2, { align: 'center' });
    doc.setFontSize(5.5);
    doc.text('LUGAR', x, y + 5.6, { align: 'center' });
  }

  // Selo do certificado de destaque: estrela dourada no lugar da medalha de colocação.
  function drawStar(doc, C, x, y) {
    doc.setFillColor.apply(doc, MEDAL[1]);
    doc.circle(x, y, 13, 'F');
    doc.setDrawColor.apply(doc, C.white);
    doc.setLineWidth(0.8);
    doc.circle(x, y, 10.5);
    const pts = [];
    for (let i = 0; i < 10; i++) {
      const r = i % 2 ? 3.2 : 7.5;
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      pts.push([x + r * Math.cos(a), y + r * Math.sin(a)]);
    }
    doc.setFillColor.apply(doc, C.white);
    for (let i = 0; i < 10; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % 10];
      doc.triangle(x, y, a[0], a[1], b[0], b[1], 'F');
    }
  }

  function drawCertificate(doc, m, images) {
    const lib = R();
    const C = lib.COLOR;
    const T = lib.pdfText;
    drawFrame(doc, C);
    drawEventWatermark(doc, lib, images.event);
    // Com logo do evento, ela abre o certificado no topo e o texto desce um pouco.
    const top = images.event && lib.fitImage(doc, images.event, (W - 26) / 2, 14, 26) ? 14 : 0;

    doc.setTextColor.apply(doc, C.navy);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(30);
    centered(doc, 'CERTIFICADO', 38 + top);
    doc.setTextColor.apply(doc, C.brand);
    doc.setFontSize(12);
    centered(doc, T(m.subtitle || 'DE PARTICIPAÇÃO'), 46 + top);

    doc.setTextColor.apply(doc, C.ink);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(12);
    centered(doc, T(m.intro), 60 + top);

    doc.setTextColor.apply(doc, C.navy);
    doc.setFont('helvetica', 'bold');
    const name = T(m.name);
    fitName(doc, name, 220, 26);
    centered(doc, name, 73 + top);
    doc.setDrawColor.apply(doc, C.sun);
    doc.setLineWidth(0.9);
    doc.line(W / 2 - 70, 77.5 + top, W / 2 + 70, 77.5 + top);

    doc.setTextColor.apply(doc, C.ink);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(13.5);
    let y = 90 + top;
    doc.splitTextToSize(T(m.body), 220).slice(0, top ? 4 : 5).forEach((line) => { centered(doc, line, y); y += 7.2; });
    if (m.achievements.length) {
      y += 2;
      doc.setTextColor.apply(doc, C.brand);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(12.5);
      m.achievements.forEach((a) => doc.splitTextToSize(T(a), 220).slice(0, 2).forEach((line) => { centered(doc, line, y); y += 6.8; }));
    }

    if (m.place) drawSeal(doc, C, m.place, 52, 166);
    else if (m.kind === 'destaque') drawStar(doc, C, 52, 166);

    // Assinatura: nome e função de quem responde pelo evento (o organizador assina à mão, se quiser).
    doc.setDrawColor.apply(doc, C.ink);
    doc.setLineWidth(0.3);
    doc.line(W / 2 - 42, 168, W / 2 + 42, 168);
    doc.setTextColor.apply(doc, C.navy);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    if (m.signName) centered(doc, T(m.signName), 173.5);
    doc.setTextColor.apply(doc, C.muted);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    if (m.signRole) centered(doc, T(m.signRole), m.signName ? 178.5 : 173.5);

    drawSiteMark(doc, lib, images.app, images.site || lib.siteAddress(), 186);
    doc.setTextColor.apply(doc, C.muted);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.text(T('Emitido em ' + m.issuedAt), 20, 193);
    doc.setFontSize(7);
    centered(doc, T(lib.RIGHTS), 195.5);
  }

  /*
   * Gera o PDF de uma ou várias pessoas (uma página para cada).
   * options: { now, images: { app, event }, fileName }
   */
  async function createPdf(t, list, options) {
    const o = options || {};
    const lib = R();
    if (!lib) throw new Error('O gerador de PDF não abriu neste aparelho.');
    if (!list || !list.length) throw new Error('Escolha pelo menos uma pessoa.');
    const pdf = await lib.ensureLibs();
    const images = o.images || {
      app: await lib.imageData(lib.LOGO, 200),
      event: t.logo && t.logo.url && typeof Media !== 'undefined' ? await lib.imageData(Media.imageSrc(t.logo.url, 600), 600) : null
    };
    const doc = new pdf.jsPDF({ unit: 'mm', format: 'a4', orientation: 'landscape', compress: o.compress !== false });
    const models = list.map((p) => model(t, p, o.now));
    const allBest = models.every((m) => m.kind === 'destaque');
    doc.setProperties({ title: lib.pdfText('Certificado – ' + (t.name || 'Evento')), subject: allBest ? 'Certificado de destaque' : 'Certificado de participação', author: 'Antero Consultoria e Registro de Marcas', creator: lib.APP_NAME });
    models.forEach((m, i) => {
      if (i) doc.addPage('a4', 'landscape');
      drawCertificate(doc, m, images);
    });
    const fileName = o.fileName || (models.length === 1 ? models[0].fileName : 'certificados-' + (allBest ? 'destaques-' : '') + lib.slug(t.name) + '.pdf');
    return { doc, fileName, count: models.length, models };
  }

  const api = { KINDS, STAFF_ROLES, REFEREE_ROLES, people, bestAthletes, settings, athletesCanRequest, model, createPdf };
  root.TournamentCertificate = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
