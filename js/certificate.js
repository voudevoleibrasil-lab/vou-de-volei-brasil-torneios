/*
 * Direitos: © Antero Consultoria e Registro de Marcas. Todos os direitos reservados.
 *
 * Certificados de participação em PDF: atletas, comissão técnica das equipes e arbitragem
 * (árbitros, assistentes/bandeiras, mesários...). Um certificado por página; vários de uma vez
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
    arbitragem: { label: 'Arbitragem', one: 'Arbitragem' }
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

  function lowerFirst(v) {
    const s = String(v || '').trim();
    return s ? s.charAt(0).toLowerCase() + s.slice(1) : s;
  }

  // "da equipe", "do time", "da dupla"; em esportes individuais, nada.
  function teamPhrase(sport, teamName) {
    if (!teamName || sport.teamLabel === 'Atleta') return '';
    const label = String(sport.teamLabel || 'Equipe').toLowerCase();
    const article = label === 'time' ? 'do' : 'da';
    return ' ' + article + ' ' + label + ' ' + teamName;
  }

  function teamSubject(sport, teamName) {
    const label = String(sport.teamLabel || 'Equipe').toLowerCase();
    return (label === 'time' ? 'O time ' : 'A ' + label + ' ') + teamName;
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
    const event = '“' + String(t.name || 'Torneio').trim() + '”';
    const modality = sport.name + (category ? ' – ' + category : '');
    const held = (date ? ', realizado ' + date : '') + (t.location ? ', em ' + String(t.location).trim() : '');

    let body;
    if (person.kind === 'arbitragem') {
      body = 'atuou na arbitragem do evento esportivo ' + event + held + ', na modalidade ' + modality + ', na função de ' + lowerFirst(person.role || 'árbitro(a)') + '.';
    } else {
      const role = person.kind === 'comissao' ? lowerFirst(person.role || 'membro da comissão técnica') : 'atleta';
      body = 'participou do evento esportivo ' + event + held + ', na modalidade ' + modality + ', como ' + role + teamPhrase(sport, person.teamName) + '.';
    }
    if (cfg.workload) body = body.slice(0, -1) + ', com carga horária de ' + cfg.workload + '.';

    const achievements = [];
    let place = null;
    if ((t.matches || []).length && E.isFinished(t)) {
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
    return {
      kind: person.kind,
      name: person.name,
      intro: 'Certificamos que',
      body,
      achievements,
      place,
      signName: cfg.signName,
      signRole: cfg.signRole,
      issuedAt: fmtDate(toIsoLocal(now || new Date())),
      event: String(t.name || 'Torneio'),
      fileName: 'certificado-' + slugFn(person.name) + '-' + slugFn(t.name) + '.pdf'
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

  function drawLogo(doc, img, x, y, size) {
    if (!img) return;
    try { doc.addImage(img.data, img.format, x, y, size, size); } catch (e) { /* imagem inválida: segue sem ela */ }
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

  function drawCertificate(doc, m, images) {
    const lib = R();
    const C = lib.COLOR;
    const T = lib.pdfText;
    drawFrame(doc, C);
    drawLogo(doc, images.app, 60, 16, 24);
    drawLogo(doc, images.event, W - 84, 16, 24);

    doc.setTextColor.apply(doc, C.navy);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(30);
    centered(doc, 'CERTIFICADO', 38);
    doc.setTextColor.apply(doc, C.brand);
    doc.setFontSize(12);
    centered(doc, T('DE PARTICIPAÇÃO'), 46);

    doc.setTextColor.apply(doc, C.ink);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(12);
    centered(doc, T(m.intro), 62);

    doc.setTextColor.apply(doc, C.navy);
    doc.setFont('helvetica', 'bold');
    const name = T(m.name);
    fitName(doc, name, 220, 26);
    centered(doc, name, 76);
    doc.setDrawColor.apply(doc, C.sun);
    doc.setLineWidth(0.9);
    doc.line(W / 2 - 70, 80.5, W / 2 + 70, 80.5);

    doc.setTextColor.apply(doc, C.ink);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(13.5);
    let y = 94;
    doc.splitTextToSize(T(m.body), 220).slice(0, 5).forEach((line) => { centered(doc, line, y); y += 7.2; });
    if (m.achievements.length) {
      y += 2;
      doc.setTextColor.apply(doc, C.brand);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(12.5);
      m.achievements.forEach((a) => doc.splitTextToSize(T(a), 220).slice(0, 2).forEach((line) => { centered(doc, line, y); y += 6.8; }));
    }

    if (m.place) drawSeal(doc, C, m.place, 52, 166);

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

    doc.setFontSize(8);
    doc.text(T('Emitido em ' + m.issuedAt + ' · ' + lib.APP_NAME), 20, 190);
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
      app: await lib.imageData(lib.LOGO, 300),
      event: t.logo && t.logo.url && typeof Media !== 'undefined' ? await lib.imageData(Media.imageSrc(t.logo.url, 300), 300) : null
    };
    const doc = new pdf.jsPDF({ unit: 'mm', format: 'a4', orientation: 'landscape', compress: o.compress !== false });
    const models = list.map((p) => model(t, p, o.now));
    doc.setProperties({ title: lib.pdfText('Certificado – ' + (t.name || 'Torneio')), subject: 'Certificado de participação', author: 'Antero Consultoria e Registro de Marcas', creator: lib.APP_NAME });
    models.forEach((m, i) => {
      if (i) doc.addPage('a4', 'landscape');
      drawCertificate(doc, m, images);
    });
    const fileName = o.fileName || (models.length === 1 ? models[0].fileName : 'certificados-' + lib.slug(t.name) + '.pdf');
    return { doc, fileName, count: models.length, models };
  }

  const api = { KINDS, STAFF_ROLES, REFEREE_ROLES, people, settings, athletesCanRequest, model, createPdf };
  root.TournamentCertificate = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
