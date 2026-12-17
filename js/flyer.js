/*
 * Direitos: © Antero Consultoria e Registro de Marcas. Todos os direitos reservados.
 *
 * Arquivo do evento: um cartaz em PDF (A4 em pé, uma página) para o organizador mandar às equipes
 * logo depois de criar o torneio. Traz o que os times precisam saber para participar: data, local,
 * inscrição, quem paga a arbitragem (ou se já está inclusa), formato, contatos da organização e o
 * aviso de levar documento oficial com foto.
 *
 * Duas camadas, como o relatório e o certificado:
 *   model(t)          texto do cartaz (função pura, sem tela; fácil de testar);
 *   createPdf(t)      desenha o PDF com jsPDF (o mesmo carregado pelo relatório).
 *
 * O valor da arbitragem não aparece na página pública do torneio: chega às equipes por este arquivo.
 * Privacidade (LGPD): nenhum dado de atleta entra no cartaz.
 */
(function (root) {
  'use strict';

  const E = root.TournamentEngine;
  const Rules = root.SportsRules;
  const R = () => root.TournamentReport; // carregado antes deste arquivo; usado só na hora de gerar

  const DOCUMENT_NOTICE = 'Todos os atletas devem levar documento oficial com foto (RG, CNH ou outro documento oficial) para confirmar a titularidade no evento.';

  // ------------------------------------------------------------------ textos (sem tela)

  const money = (v) => 'R$ ' + Number(v || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  const fmtDate = (iso) => R().fmtDate(iso);

  function pageLink(t, href) {
    const base = href || (typeof location !== 'undefined' && /^https?:/.test(location.protocol) ? location.origin + location.pathname : 'https://' + R().siteAddress() + '/');
    return base + '#/p/' + t.id;
  }

  /*
   * Frase sobre a arbitragem para as equipes. Sempre diz quem paga: as equipes (com o valor)
   * ou que já está inclusa. Sem taxa informada, avisa que a organização confirma.
   */
  function refereeText(t, teamLabel) {
    const choice = E.refereeChoice(t);
    if (choice === 'nao') return { title: 'Sem arbitragem', text: 'Este evento não terá arbitragem. Os jogos seguem as regras combinadas com a organização.' };
    const rf = E.refereeFee(t);
    if (!rf && choice === 'sim') return { title: 'Com arbitragem', text: 'O evento terá arbitragem. Não há taxa de arbitragem informada para as ' + teamLabel + 's.' };
    if (!rf) return { title: 'A confirmar', text: 'A organização informa a arbitragem antes do evento.' };
    const note = rf.note ? ' ' + rf.note.replace(/\.?$/, '.') : '';
    if (rf.paidBy === 'equipes') {
      return {
        title: 'Paga pelas ' + teamLabel + 's',
        text: money(rf.perMatch) + ' por jogo, divididos entre as duas ' + teamLabel + 's: ' + money(rf.perTeam) + ' para cada ' + teamLabel + ' por jogo.' + note
      };
    }
    if (rf.paidBy === 'inscricao') return { title: 'Já inclusa', text: 'A arbitragem já está incluída no valor da inscrição.' + note };
    return { title: 'Já inclusa', text: 'A arbitragem é paga pela organização do evento. As ' + teamLabel + 's não pagam nada à parte.' + note };
  }

  // Como é cada jogo: sets e pontos, ou tempo de jogo.
  function gameRule(t, sport) {
    const st = t.settings || {};
    if (sport.scoring === 'goals') return st.matchDuration ? 'Tempo de jogo: ' + st.matchDuration : '';
    const bestOf = Number(st.bestOf) || 0;
    const pts = Number(st.pointsPerSet) || 0;
    const unit = sport.sets && sport.sets.unit === 'games' ? 'games' : 'pontos';
    if (!bestOf) return '';
    let text = bestOf === 1 ? 'Set único' : 'Melhor de ' + bestOf + ' sets';
    if (pts) text += ' de ' + pts + ' ' + unit;
    if (bestOf > 1 && Number(st.tieBreakPoints)) text += ' (desempate de ' + Number(st.tieBreakPoints) + ')';
    return text;
  }

  function model(t, options) {
    const o = options || {};
    const sport = Rules.forTournament(t);
    const cat = Rules.categoryOf(t);
    const teamLabel = sport.teamLabel.toLowerCase();
    const r = t.responsible || {};
    const reg = t.registration || {};
    const fee = Number(reg.fee || t.entryFee) || 0;
    const dates = E.dateRange(t, fmtDate) || 'A definir';
    const format = (Rules.FORMATS[t.format] || {}).name || '';
    const contacts = [
      r.name ? ['Responsável', r.name] : null,
      r.whatsapp ? ['WhatsApp', r.whatsapp] : null,
      r.phone && r.phone !== r.whatsapp ? ['Telefone', r.phone] : null,
      r.email ? ['E-mail', r.email] : null,
      t.contact ? ['Contato', t.contact] : null
    ].filter(Boolean);
    return {
      fileName: 'arquivo-do-evento-' + R().slug(t.name) + '.pdf',
      name: t.name || 'Torneio',
      subtitle: [(E.eventType(t) || {}).label, sport.name + (sport.formation ? ' · ' + sport.formation.label : ''), Rules.categoryLabel(cat.gender, cat.ageGroup)].filter(Boolean).join(' · '),
      dates,
      location: t.location || 'A definir',
      mapsUrl: /^https:\/\//i.test(t.mapsUrl || '') ? t.mapsUrl : '',
      registration: fee ? money(fee) + ' por ' + teamLabel : 'Gratuita',
      deadline: reg.deadline ? 'Inscrições até ' + fmtDate(reg.deadline) : '',
      referee: refereeText(t, teamLabel),
      format: [format, gameRule(t, sport)].filter(Boolean).join(' · '),
      notice: DOCUMENT_NOTICE,
      description: String(t.description || '').trim(),
      instructions: String(reg.instructions || '').trim(),
      regulation: !!(t.regulation && t.regulation.url),
      contacts,
      link: pageLink(t, o.href),
      site: R().siteAddress(o.href)
    };
  }

  // ------------------------------------------------------------------ desenho do PDF

  const W = 210; // A4 em pé, em milímetros
  const H = 297;
  const M = 16;

  // Bloco com rótulo pequeno em cima e texto embaixo. Devolve a altura usada.
  function block(doc, lib, x, y, width, label, text, opts) {
    const C = lib.COLOR;
    const o = opts || {};
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor.apply(doc, o.labelColor || C.brand);
    doc.text(lib.pdfText(label.toUpperCase()), x, y);
    doc.setFont('helvetica', o.bold ? 'bold' : 'normal');
    doc.setFontSize(o.size || 11);
    doc.setTextColor.apply(doc, o.color || C.ink);
    const lines = doc.splitTextToSize(lib.pdfText(text), width).slice(0, o.maxLines || 4);
    const step = (o.size || 11) * 0.45;
    lines.forEach((line, i) => doc.text(line, x, y + 5.5 + i * step));
    return 5.5 + lines.length * step + 3;
  }

  // Medidas da imagem (largura e altura em pixels); sem medidas, trata como quadrada.
  function imageSize(doc, img) {
    try {
      const p = doc.getImageProperties(img.data);
      if (p && p.width && p.height) return { w: p.width, h: p.height };
    } catch (e) { /* imagem sem medidas */ }
    return { w: 1, h: 1 };
  }

  // Desenha a imagem inteira dentro do retângulo, sem cortar nem esticar, centralizada.
  function fitRect(doc, img, x, y, bw, bh) {
    if (!img) return false;
    const sz = imageSize(doc, img);
    const k = Math.min(bw / sz.w, bh / sz.h);
    const w = sz.w * k;
    const h = sz.h * k;
    try { doc.addImage(img.data, img.format, x + (bw - w) / 2, y + (bh - h) / 2, w, h); return true; } catch (e) { return false; }
  }

  /*
   * Topo do cartaz. A imagem do evento é a principal da página:
   *   com banner  o banner ocupa a largura toda (até 10 cm de altura) e a logo, se houver,
   *               fica num selo branco no canto, com o nome do evento ao lado;
   *   só a logo   a logo assume o lugar do banner, grande, num quadro branco no centro;
   *   sem imagem  faixa azul com o nome, como antes.
   * Devolve a altura usada (onde o resto da página começa).
   */
  function drawHeader(doc, lib, m, images) {
    const C = lib.COLOR;
    const banner = images.banner || null;
    const logo = images.event || null;
    const hero = banner || logo;

    if (!hero) {
      const band = 62;
      doc.setFillColor.apply(doc, C.navy);
      doc.rect(0, 0, W, band, 'F');
      doc.setFillColor.apply(doc, C.sun);
      doc.rect(0, band, W, 3, 'F');
      titleBlock(doc, lib, m, { x: W / 2, y: 30, width: W - 2 * M, align: 'center', color: C.white, subColor: C.sun });
      return band + 3;
    }

    let heroH;
    doc.setFillColor.apply(doc, C.navy);
    if (banner) {
      const sz = imageSize(doc, banner);
      heroH = Math.max(62, Math.min(100, W * sz.h / sz.w));
      doc.rect(0, 0, W, heroH, 'F');
      fitRect(doc, banner, 0, 0, W, heroH);
    } else {
      heroH = 104;
      doc.rect(0, 0, W, heroH, 'F');
      doc.setFillColor.apply(doc, C.white);
      doc.roundedRect(W / 2 - 46, 7, 92, 90, 6, 6, 'F');
      fitRect(doc, logo, W / 2 - 42, 11, 84, 82);
    }
    doc.setFillColor.apply(doc, C.sun);
    doc.rect(0, heroH, W, 3, 'F');

    // Nome e modalidade logo abaixo da imagem.
    let top = heroH + 3;
    if (banner && logo) {
      const badge = 34;
      doc.setFillColor.apply(doc, C.white);
      doc.setDrawColor.apply(doc, C.line);
      doc.setLineWidth(0.4);
      doc.roundedRect(M, heroH - 16, badge, badge, 5, 5, 'FD');
      fitRect(doc, logo, M + 2.5, heroH - 13.5, badge - 5, badge - 5);
      const end = titleBlock(doc, lib, m, { x: M + badge + 6, y: top + 10, width: W - 2 * M - badge - 6, align: 'left', color: C.navy, subColor: C.brand });
      return Math.max(end, heroH + badge - 16 + 3) + 2;
    }
    return titleBlock(doc, lib, m, { x: W / 2, y: top + 10, width: W - 2 * M, align: 'center', color: C.navy, subColor: C.brand }) + 2;
  }

  // Nome do evento (até 2 linhas, diminui se for longo) e a linha de tipo, esporte e categoria.
  function titleBlock(doc, lib, m, o) {
    const T = lib.pdfText;
    doc.setTextColor.apply(doc, o.color);
    doc.setFont('helvetica', 'bold');
    const name = T(m.name);
    let size = 24;
    doc.setFontSize(size);
    while (size > 15 && doc.getTextWidth(name) > o.width) { size -= 1; doc.setFontSize(size); }
    const lines = doc.splitTextToSize(name, o.width).slice(0, 2);
    let y = o.y;
    lines.forEach((line) => { doc.text(line, o.x, y, { align: o.align }); y += size * 0.42; });
    if (m.subtitle) {
      doc.setTextColor.apply(doc, o.subColor);
      doc.setFontSize(11.5);
      doc.text(T(m.subtitle), o.x, y + 1.5, { align: o.align });
      y += 5;
    }
    return y;
  }

  function drawFlyer(doc, m, images) {
    const lib = R();
    const C = lib.COLOR;
    const T = lib.pdfText;

    // Cabeçalho: a imagem do evento ocupa o alto da página (o banner; sem banner, a logo).
    let y = drawHeader(doc, lib, m, images);
    const band = y;

    // Data e local em dois cartões grandes.
    y = band + 8;
    const colW = (W - 2 * M - 6) / 2;
    [['Data', m.dates], ['Local', m.location]].forEach(([label, text], i) => {
      const x = M + i * (colW + 6);
      doc.setFillColor.apply(doc, C.navyLight);
      doc.roundedRect(x, y, colW, 24, 3, 3, 'F');
      block(doc, lib, x + 5, y + 7, colW - 10, label, text, { bold: true, size: 13, color: C.navy, maxLines: 2 });
    });
    if (m.mapsUrl) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor.apply(doc, C.brand);
      doc.textWithLink(T('Abrir o local no mapa'), M + colW + 6 + 5, y + 21.5, { url: m.mapsUrl });
    }

    // Inscrição e arbitragem lado a lado: o que cada equipe paga.
    y = band + 39;
    const leftH = block(doc, lib, M, y, colW, 'Inscrição', m.registration + (m.deadline ? '. ' + m.deadline + '.' : ''), { bold: true, size: 12, color: C.navy });
    const refH = block(doc, lib, M + colW + 6, y, colW, 'Arbitragem: ' + m.referee.title, m.referee.text, { size: 10.5, maxLines: 5 });
    y += Math.max(leftH, refH) + 2;
    if (m.format) y += block(doc, lib, M, y, W - 2 * M, 'Formato', m.format, { size: 10.5, maxLines: 2 });

    // Aviso do documento com foto, sempre em destaque.
    const noticeLines = doc.splitTextToSize(T(m.notice), W - 2 * M - 14);
    const boxH = 12 + noticeLines.length * 5.2;
    doc.setFillColor.apply(doc, C.sunLight);
    doc.setDrawColor.apply(doc, C.sun);
    doc.setLineWidth(0.8);
    doc.roundedRect(M, y, W - 2 * M, boxH, 3, 3, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.setTextColor.apply(doc, C.navy);
    doc.text(T('IMPORTANTE: LEVE DOCUMENTO OFICIAL COM FOTO'), M + 7, y + 7);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(10.5);
    doc.setTextColor.apply(doc, C.ink);
    noticeLines.forEach((line, i) => doc.text(line, M + 7, y + 13 + i * 5.2));
    y += boxH + 6;

    // Informações do evento e instruções da organização (o que couber na página).
    const limit = H - 58;
    if (m.description && y < limit) y += block(doc, lib, M, y, W - 2 * M, 'Informações do evento', m.description, { size: 10, maxLines: Math.max(1, Math.min(6, Math.floor((limit - y) / 4.5) - 1)) });
    if (m.instructions && y < limit) y += block(doc, lib, M, y, W - 2 * M, 'Instruções para as equipes', m.instructions, { size: 10, maxLines: Math.max(1, Math.min(4, Math.floor((limit - y) / 4.5) - 1)) });

    // Contatos da organização e página do torneio.
    y = Math.max(y, H - 56);
    doc.setDrawColor.apply(doc, C.line);
    doc.setLineWidth(0.3);
    doc.line(M, y - 4, W - M, y - 4);
    const contactText = m.contacts.map(([k, v]) => k + ': ' + v).join('   ·   ') || 'Fale com a organização do evento.';
    const used = block(doc, lib, M, y, W - 2 * M, 'Organização', contactText, { size: 10, maxLines: 3 });
    y += used;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor.apply(doc, C.ink);
    const pageText = (m.regulation ? 'Regulamento, tabela e jogos: ' : 'Tabela e jogos: ');
    doc.text(T(pageText), M, y + 1);
    doc.setTextColor.apply(doc, C.brand);
    doc.textWithLink(T(m.link), M + doc.getTextWidth(T(pageText)) + 1.5, y + 1, { url: m.link });

    // Rodapé: marca pequena da plataforma e direitos.
    const foot = H - 14;
    lib.withOpacity(doc, 0.7, () => lib.fitImage(doc, images.app, M, foot - 6, 8));
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor.apply(doc, C.muted);
    doc.text(T(lib.APP_NAME), M + 10, foot - 2.5);
    doc.setFont('helvetica', 'normal');
    doc.text(T(m.site), M + 10, foot + 0.8);
    doc.setFontSize(6.8);
    doc.text(T(lib.RIGHTS), W / 2, H - 6, { align: 'center' });
  }

  /*
   * Gera o PDF do cartaz. options: { images: { app, banner, event }, href } (event = logo do evento)
   */
  async function createPdf(t, options) {
    const o = options || {};
    const lib = R();
    if (!lib) throw new Error('O gerador de PDF não abriu neste aparelho.');
    const pdf = await lib.ensureLibs();
    const images = o.images || {
      app: await lib.imageData(lib.LOGO, 200),
      // Banner em boa resolução (é a imagem principal do cartaz); a logo também, porque pode assumir o lugar dele.
      banner: t.banner && t.banner.url && typeof Media !== 'undefined' ? await lib.imageData(Media.imageSrc(t.banner.url, 1600), 1600) : null,
      event: t.logo && t.logo.url && typeof Media !== 'undefined' ? await lib.imageData(Media.imageSrc(t.logo.url, 900), 900) : null
    };
    const m = model(t, o);
    const doc = new pdf.jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait', compress: o.compress !== false });
    doc.setProperties({ title: lib.pdfText('Arquivo do evento – ' + m.name), subject: 'Informações do evento para as equipes', author: 'Antero Consultoria e Registro de Marcas', creator: lib.APP_NAME });
    drawFlyer(doc, m, images);
    return { doc, fileName: m.fileName, model: m };
  }

  const api = { DOCUMENT_NOTICE, model, refereeText, createPdf };
  root.TournamentFlyer = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
