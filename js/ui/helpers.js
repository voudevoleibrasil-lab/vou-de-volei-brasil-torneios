/*
 * Direitos: © Antero Consultoria e Registro de Marcas. Todos os direitos reservados.
 *
 * Utilidades de tela: texto seguro, dinheiro, datas, avisos, janelas e pequenos componentes visuais.
 */
const UI = (() => {
  'use strict';

  const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const normalize = (v) => String(v || '').normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase().replace(/\s+/g, ' ');
  const money = (v) => Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const num = (v, d) => Number(v || 0).toLocaleString('pt-BR', { maximumFractionDigits: d == null ? 1 : d });

  function date(iso) {
    if (!iso) return '';
    const [y, m, d] = String(iso).slice(0, 10).split('-');
    return d && m && y ? d + '/' + m + '/' + y : iso;
  }

  function toast(message, type) {
    const box = document.getElementById('toasts');
    if (!box) return;
    const item = document.createElement('div');
    const tone = type === 'error' ? 'bg-red-600' : type === 'ok' ? 'bg-brand-600' : 'bg-navy-800';
    item.className = 'toast ' + tone + ' text-white text-sm font-medium px-4 py-3 rounded-xl shadow-pop max-w-sm';
    item.textContent = message;
    box.appendChild(item);
    setTimeout(() => item.classList.add('toast-out'), 4200);
    setTimeout(() => item.remove(), 4700);
  }

  function modal(title, bodyHtml, options) {
    const opts = options || {};
    const root = document.getElementById('modal-root');
    root.innerHTML = `
      <div class="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-navy-950/50 backdrop-blur-sm p-0 sm:p-4" data-modal-backdrop>
        <div class="bg-white w-full ${opts.wide ? 'sm:max-w-3xl' : 'sm:max-w-lg'} max-h-[92vh] overflow-y-auto rounded-t-3xl sm:rounded-3xl shadow-pop">
          <div class="sticky top-0 bg-white/95 backdrop-blur px-5 sm:px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-3 z-10">
            <h3 class="font-display text-lg font-bold text-navy-800">${esc(title)}</h3>
            <button type="button" class="w-9 h-9 rounded-full hover:bg-slate-100 text-ink-500 text-xl leading-none" data-action="closeModal" aria-label="Fechar">×</button>
          </div>
          <div class="px-5 sm:px-6 py-5">${bodyHtml}</div>
        </div>
      </div>`;
    document.body.classList.add('overflow-hidden');
    const first = root.querySelector('input, select, textarea');
    if (first && !opts.noFocus) setTimeout(() => first.focus(), 50);
  }

  function closeModal() {
    document.getElementById('modal-root').innerHTML = '';
    document.body.classList.remove('overflow-hidden');
  }

  function confirmBox(message, onYes, label) {
    modal('Confirmar', `
      <p class="text-ink-700 leading-relaxed">${esc(message)}</p>
      <div class="mt-6 flex gap-3 justify-end">
        <button class="btn-ghost" data-action="closeModal">Cancelar</button>
        <button class="btn-primary" id="confirm-yes">${esc(label || 'Confirmar')}</button>
      </div>`, { noFocus: true });
    document.getElementById('confirm-yes').addEventListener('click', () => { closeModal(); onYes(); });
  }

  function formData(form) {
    const data = {};
    new FormData(form).forEach((v, k) => { data[k] = typeof v === 'string' ? v.trim() : v; });
    form.querySelectorAll('input[type=checkbox]').forEach((c) => { data[c.name] = c.checked; });
    return data;
  }

  const sport = (id) => SportsRules.getSport(id);
  // Esporte ajustado à formação do torneio (dupla, trio, quarteto...).
  const sportOf = (t) => SportsRules.forTournament(t);
  const sportChip = (id) => {
    const s = sport(id);
    return `<span class="chip">${s.emoji} ${esc(s.name)}</span>`;
  };

  function teamOf(t, id) {
    return (t.teams || []).find((tm) => tm.id === id) || null;
  }

  function teamBadge(t, id, options) {
    const tm = teamOf(t, id);
    if (!tm) return `<span class="text-ink-400 italic">${esc((options && options.placeholder) || 'A definir')}</span>`;
    const initials = esc((tm.shortName || tm.name || '?').slice(0, 3).toUpperCase());
    const logo = tm.logo && tm.logo.url && typeof Media !== 'undefined' ? Media.img(tm.logo.url, '', 'w-full h-full object-cover', 96) : '';
    return `<span class="inline-flex items-center gap-2 min-w-0"><span class="team-dot ${logo ? 'overflow-hidden bg-white' : ''}" style="${logo ? '' : 'background:' + esc(tm.color || '#063b74')}">${logo || initials}</span><span class="truncate font-semibold">${esc(tm.name)}</span></span>`;
  }

  function sourceLabel(t, src) {
    if (!src) return 'A definir';
    if (src.t === 'group') {
      const g = (t.groups || []).find((x) => x.id === src.g);
      return src.pos + 'º do ' + (g ? g.name : src.g);
    }
    if (src.t === 'win' || src.t === 'lose') {
      const m = (t.matches || []).find((x) => x.id === src.m);
      const word = src.t === 'win' ? 'Vencedor' : 'Perdedor';
      return m ? word + ' do jogo ' + matchNumber(t, m) : word;
    }
    if (src.t === 'bye') return 'Folga (avança direto)';
    return 'A definir';
  }

  function matchNumber(t, m) {
    return (t.matches || []).indexOf(m) + 1;
  }

  const statusLabel = {
    rascunho: ['Rascunho', 'bg-slate-100 text-ink-600'],
    inscricoes: ['Inscrições abertas', 'bg-sun-100 text-navy-800'],
    andamento: ['Em andamento', 'bg-brand-50 text-brand-700'],
    encerrado: ['Encerrado', 'bg-navy-50 text-navy-800']
  };

  function statusChip(status) {
    const [label, cls] = statusLabel[status] || statusLabel.rascunho;
    return `<span class="text-[11px] font-bold uppercase tracking-wide px-2.5 py-1 rounded-full ${cls}">${label}</span>`;
  }

  // Gráfico de linha simples em SVG para a evolução do atleta.
  function sparkline(values, options) {
    const w = (options && options.width) || 320;
    const h = (options && options.height) || 90;
    if (!values.length) return '<p class="text-sm text-ink-400">Sem jogos com estatística ainda.</p>';
    const max = Math.max.apply(null, values.concat([1]));
    const min = Math.min.apply(null, values.concat([0]));
    const span = max - min || 1;
    const step = values.length > 1 ? (w - 16) / (values.length - 1) : 0;
    const pts = values.map((v, i) => [8 + i * step, h - 10 - ((v - min) / span) * (h - 20)]);
    const path = pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ');
    const area = path + ` L ${pts[pts.length - 1][0].toFixed(1)} ${h - 4} L ${pts[0][0].toFixed(1)} ${h - 4} Z`;
    return `<svg viewBox="0 0 ${w} ${h}" class="w-full h-auto" role="img" aria-label="Evolução jogo a jogo">
      <path d="${area}" fill="rgba(31,174,88,.12)"></path>
      <path d="${path}" fill="none" stroke="#16954a" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"></path>
      ${pts.map((p, i) => `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="3.5" fill="#fff" stroke="#063b74" stroke-width="2"><title>Jogo ${i + 1}: ${values[i]}</title></circle>`).join('')}
    </svg>`;
  }

  function empty(title, text, actionHtml) {
    return `<div class="card text-center py-10 px-6">
      <div class="mx-auto w-14 h-14 rounded-2xl bg-brand-50 flex items-center justify-center text-2xl">🏆</div>
      <h3 class="mt-4 font-display text-lg font-bold text-navy-800">${esc(title)}</h3>
      <p class="mt-1 text-sm text-ink-500 max-w-md mx-auto">${esc(text)}</p>
      ${actionHtml ? '<div class="mt-5">' + actionHtml + '</div>' : ''}
    </div>`;
  }

  const placeMedal = (place) => (place === 1 ? '🥇' : place === 2 ? '🥈' : place === 3 ? '🥉' : place ? place + 'º' : '–');

  /*
   * Barra de abas que passa para o lado quando não cabe na tela.
   *   - com o dedo: arrasta (rolagem nativa);
   *   - no computador: setas ‹ › nas pontas e a roda do mouse;
   *   - as pontas ficam esmaecidas e as setas só aparecem quando há mais abas daquele lado;
   *   - a aba aberta vem para o meio da barra ao abrir a página.
   * Marcação: [data-tabs] > [data-tabs-prev], [data-tabs-track], [data-tabs-next].
   */
  function tabScroller(root) {
    if (!root || root.dataset.tabsReady) return;
    const track = root.querySelector('[data-tabs-track]');
    const prev = root.querySelector('[data-tabs-prev]');
    const next = root.querySelector('[data-tabs-next]');
    if (!track) return;
    root.dataset.tabsReady = '1';
    const update = () => {
      const max = track.scrollWidth - track.clientWidth;
      const atStart = track.scrollLeft <= 4;
      const atEnd = track.scrollLeft >= max - 4;
      const overflow = max > 4;
      if (prev) prev.hidden = !overflow || atStart;
      if (next) next.hidden = !overflow || atEnd;
      root.classList.toggle('has-more-left', overflow && !atStart);
      root.classList.toggle('has-more-right', overflow && !atEnd);
    };
    const go = (dir) => {
      const by = Math.max(120, track.clientWidth * 0.7) * dir;
      if (track.scrollBy) track.scrollBy({ left: by, behavior: 'smooth' }); else track.scrollLeft += by;
      setTimeout(update, 400);
    };
    if (prev) prev.addEventListener('click', () => go(-1));
    if (next) next.addEventListener('click', () => go(1));
    track.addEventListener('scroll', update, { passive: true });
    // Roda do mouse para cima e para baixo passa as abas para o lado (só quando elas não cabem).
    track.addEventListener('wheel', (e) => {
      if (Math.abs(e.deltaY) <= Math.abs(e.deltaX) || track.scrollWidth <= track.clientWidth + 4) return;
      e.preventDefault();
      track.scrollLeft += e.deltaY;
    }, { passive: false });
    if (typeof window !== 'undefined') window.addEventListener('resize', update, { passive: true });
    // A aba aberta fica à vista, no meio da barra.
    const active = track.querySelector('.active');
    if (active && track.scrollWidth > track.clientWidth) {
      track.scrollLeft = Math.max(0, active.offsetLeft - track.offsetLeft - (track.clientWidth - active.offsetWidth) / 2);
    }
    update();
  }

  return { tabScroller, esc, normalize, money, num, date, toast, modal, closeModal, confirmBox, formData, sport, sportOf, sportChip, teamOf, teamBadge, sourceLabel, matchNumber, statusChip, sparkline, empty, placeMedal };
})();
