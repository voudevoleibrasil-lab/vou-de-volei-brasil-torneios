/*
 * Direitos: © Antero Consultoria e Registro de Marcas. Todos os direitos reservados.
 *
 * Botões flutuantes de contato (WhatsApp e Instagram) no canto da tela.
 * Os contatos ficam aqui, num só lugar. Quem quiser trocar sem mexer neste arquivo pode pôr
 * contactWhatsapp e contactInstagram no js/config.js, que têm prioridade.
 */
const SiteContact = (() => {
  'use strict';

  const DEFAULTS = Object.freeze({
    whatsapp: '5585996598793',          // DDI + DDD + número, só dígitos
    instagram: 'anteroconsultoria',     // perfil, sem o @
    whatsappMessage: 'Olá! Vim pelo site Vou de Vôlei Brasil e gostaria de mais informações.'
  });

  // Telas em que os botões atrapalhariam (placar ao vivo ocupa a tela toda).
  const HIDDEN_ON = [/^#\/aovivo\//];

  const ICONS = {
    whatsapp: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false"><path d="M17.47 14.38c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.64.07-.3-.15-1.26-.46-2.39-1.47-.88-.79-1.48-1.76-1.65-2.06-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.61-.92-2.21-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48s1.07 2.88 1.21 3.08c.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.69.63.71.23 1.36.2 1.87.12.57-.09 1.76-.72 2.01-1.41.25-.69.25-1.29.17-1.41-.07-.12-.27-.2-.57-.35zM12.05 21.5h-.01a9.4 9.4 0 01-4.8-1.31l-.34-.2-3.57.94.95-3.48-.22-.36a9.42 9.42 0 01-1.44-5.02c0-5.2 4.24-9.44 9.45-9.44a9.38 9.38 0 016.68 2.77 9.38 9.38 0 012.76 6.68c0 5.21-4.24 9.44-9.46 9.44zm8.04-17.48A11.3 11.3 0 0012.05.7C5.78.7.68 5.8.68 12.06c0 2 .52 3.96 1.52 5.68L.58 23.65l6.04-1.58a11.33 11.33 0 005.43 1.38h.01c6.26 0 11.36-5.1 11.37-11.36 0-3.03-1.18-5.89-3.34-8.04z"/></svg>',
    instagram: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true" focusable="false"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4.2"/><circle cx="17.4" cy="6.6" r="1.1" fill="currentColor" stroke="none"/></svg>'
  };

  function settings() {
    const cfg = typeof APP_CONFIG === 'object' && APP_CONFIG ? APP_CONFIG : {};
    return {
      whatsapp: String(cfg.contactWhatsapp || DEFAULTS.whatsapp).replace(/\D/g, ''),
      instagram: String(cfg.contactInstagram || DEFAULTS.instagram).trim().replace(/^@/, '').replace(/[^\w.]/g, ''),
      whatsappMessage: cfg.contactWhatsappMessage || DEFAULTS.whatsappMessage
    };
  }

  function links() {
    const s = settings();
    return {
      whatsapp: s.whatsapp ? `https://wa.me/${s.whatsapp}?text=${encodeURIComponent(s.whatsappMessage)}` : '',
      instagram: s.instagram ? `https://www.instagram.com/${s.instagram}/` : '',
      instagramHandle: s.instagram ? '@' + s.instagram : ''
    };
  }

  function button(kind, href, label) {
    return `<a class="floating-contact-btn floating-contact-${kind}" href="${href}" target="_blank" rel="noopener" aria-label="${label}" title="${label}" data-contact="${kind}">${ICONS[kind]}</a>`;
  }

  function mount(root = document.getElementById('floating-contact')) {
    if (!root) return;
    const l = links();
    root.innerHTML = [
      l.whatsapp ? button('whatsapp', l.whatsapp, 'Fale conosco no WhatsApp') : '',
      l.instagram ? button('instagram', l.instagram, `Siga ${l.instagramHandle} no Instagram`) : ''
    ].join('');
    root.classList.toggle('hidden', !root.innerHTML);
  }

  function update(path) {
    const root = document.getElementById('floating-contact');
    if (!root || !root.innerHTML) return;
    root.classList.toggle('hidden', HIDDEN_ON.some((re) => re.test(path || '')));
  }

  return { DEFAULTS, settings, links, mount, update };
})();
