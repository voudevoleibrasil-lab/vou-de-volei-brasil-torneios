/*
 * Direitos: © Antero Consultoria e Registro de Marcas. Todos os direitos reservados.
 *
 * Onde o app está rodando: navegador comum ou app instalado pelas lojas.
 *  - Google Play: Trusted Web Activity (o Chrome abre o site dentro do app). O Android avisa pelo
 *    "referrer" android-app:// na primeira página; guardamos isso na sessão.
 *  - App Store: Capacitor (os arquivos do app vão dentro do pacote, sem depender do site).
 * Nos apps das lojas, o pagamento da taxa da plataforma não é mostrado dentro do app,
 * porque as regras da Apple e do Google podem exigir o sistema de pagamento delas.
 */
const Platform = (() => {
  'use strict';

  const SESSION_FLAG = 'vdvb-store-app';

  function capacitorPlatform() {
    const cap = window.Capacitor;
    if (!cap || typeof cap.isNativePlatform !== 'function' || !cap.isNativePlatform()) return '';
    return typeof cap.getPlatform === 'function' ? cap.getPlatform() : 'ios';
  }

  function detect() {
    try {
      const native = capacitorPlatform();
      if (native) return { store: native, bundled: true };
      const remembered = sessionStorage.getItem(SESSION_FLAG);
      if (remembered) return { store: remembered, bundled: false };
      if (String(document.referrer || '').indexOf('android-app://') === 0) {
        sessionStorage.setItem(SESSION_FLAG, 'android');
        return { store: 'android', bundled: false };
      }
    } catch (err) { /* navegador sem sessionStorage: segue como site */ }
    return { store: '', bundled: false };
  }

  const current = detect();

  return {
    /** 'android', 'ios' ou '' (navegador comum). */
    store: () => current.store,
    inStoreApp: () => current.store !== '',
    /** Arquivos dentro do pacote do app (Capacitor): não precisa de service worker. */
    isBundled: () => current.bundled,
    showsPayments: () => current.store === ''
  };
})();
