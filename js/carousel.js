/*
 * Direitos: © Antero Consultoria e Registro de Marcas. Todos os direitos reservados.
 *
 * Carrossel único da plataforma (eventos da página inicial e fotos do mural).
 *
 * Mesmo padrão do carrossel aprovado no site do escritório:
 *   - rolagem nativa com encaixe (scroll-snap): funciona com o dedo, o mouse e o teclado;
 *   - avança um cartão a cada 3 segundos e volta ao início no fim;
 *   - cada passagem desliza devagar (0,9 s, com aceleração suave), sem pulo "de supetão",
 *     inclusive em aparelhos com as animações do sistema desligadas;
 *   - para enquanto o mouse está em cima, enquanto a pessoa navega pelo teclado dentro dele
 *     e enquanto a aba está escondida; volta a andar 6 segundos depois de um toque ou de uma seta.
 *
 * Marcação esperada:
 *   <div data-evc>
 *     <button data-evc-prev>‹</button>          (opcional)
 *     <div data-evc-track> ...itens... </div>
 *     <button data-evc-next>›</button>          (opcional)
 *   </div>
 * Carousel.mountAll(escopo) liga todos os carrosséis do escopo; ligar duas vezes não duplica nada.
 * Quando a tela troca e o carrossel sai da página, o relógio dele para sozinho.
 */
const Carousel = (() => {
  'use strict';

  const INTERVALO = 3000;              // um cartão a cada 3 segundos
  const ESPERA_DEPOIS_DE_MEXER = 6000; // pausa depois de um toque, de uma seta ou da roda do mouse
  const DURACAO_DESLIZE = 900;         // milissegundos de cada passagem

  const suave = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const agora = () => (typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now());

  function mount(raiz) {
    if (!raiz || raiz.dataset.carrossel === 'ativo') return null;
    const trilho = raiz.querySelector('[data-evc-track]');
    if (!trilho) return null;
    const anterior = raiz.querySelector('[data-evc-prev]');
    const proxima = raiz.querySelector('[data-evc-next]');
    const cartoes = () => Array.from(trilho.children);

    // Posição de cada cartão no trilho; o destino é sempre o início exato de um cartão (ponto de encaixe).
    const inicio = (c) => c.offsetLeft - trilho.firstElementChild.offsetLeft;
    const atual = () => {
      const lista = cartoes();
      const x = trilho.scrollLeft;
      let melhor = 0;
      lista.forEach((c, n) => { if (Math.abs(inicio(c) - x) < Math.abs(inicio(lista[melhor]) - x)) melhor = n; });
      return melhor;
    };
    const noFim = () => trilho.scrollLeft + trilho.clientWidth >= trilho.scrollWidth - 4;

    // Deslize próprio (e não o "smooth" do navegador), para a passagem ter sempre a mesma duração.
    let animacao = null;
    const pararDeslize = () => {
      if (typeof cancelAnimationFrame === 'function') cancelAnimationFrame(animacao);
      trilho.style.scrollSnapType = '';
      trilho.style.scrollBehavior = '';
    };
    const deslizar = (alvo) => {
      if (typeof cancelAnimationFrame === 'function') cancelAnimationFrame(animacao);
      const de = trilho.scrollLeft;
      const distancia = alvo - de;
      if (Math.abs(distancia) < 1) return;
      if (typeof requestAnimationFrame !== 'function') { trilho.scrollLeft = alvo; return; }
      const t0 = agora();
      trilho.style.scrollSnapType = 'none';
      trilho.style.scrollBehavior = 'auto';
      const quadro = (instante) => {
        const t = Math.min(1, (instante - t0) / DURACAO_DESLIZE);
        trilho.scrollLeft = de + distancia * suave(t);
        if (t < 1) animacao = requestAnimationFrame(quadro);
        else { trilho.style.scrollSnapType = ''; trilho.style.scrollBehavior = ''; }
      };
      animacao = requestAnimationFrame(quadro);
    };
    const ir = (n) => {
      const lista = cartoes();
      if (!lista.length) return;
      const destino = n < 0 ? lista.length - 1 : n >= lista.length ? 0 : n;
      deslizar(inicio(lista[destino]));
    };
    const mover = (sentido) => {
      if (sentido > 0 && noFim()) ir(0);
      else if (sentido < 0 && trilho.scrollLeft <= 4) ir(cartoes().length - 1);
      else ir(atual() + sentido);
    };

    // Um único relógio, reiniciado a cada interação.
    let relogio = null;
    let mouseEmCima = false;
    let tecladoDentro = false;
    const agendar = (espera) => {
      clearTimeout(relogio);
      relogio = setTimeout(passar, espera || INTERVALO);
    };
    // Quando todos os cartões cabem (1 ou 2 eventos no computador, por exemplo), as setas somem
    // e o trilho ocupa a largura toda. A largura dos cartões não depende disso, então não oscila.
    const transborda = () => trilho.scrollWidth > trilho.clientWidth + 4;
    const ajustar = () => {
      if (!raiz.isConnected) return;
      raiz.classList.toggle('evc-cabe', !transborda());
    };
    const aoRedimensionar = () => {
      if (typeof requestAnimationFrame === 'function') requestAnimationFrame(ajustar); else ajustar();
    };
    function desligar() {
      clearTimeout(relogio);
      pararDeslize();
      document.removeEventListener('visibilitychange', aoVoltar);
      if (typeof window !== 'undefined') window.removeEventListener('resize', aoRedimensionar);
    }
    function passar() {
      if (!raiz.isConnected) { desligar(); return; } // a tela mudou: o carrossel saiu da página
      const pode = !mouseEmCima && !tecladoDentro && !document.hidden && transborda();
      if (pode) mover(1);
      agendar();
    }
    function aoVoltar() { if (!document.hidden) agendar(); }
    const mexeu = () => agendar(ESPERA_DEPOIS_DE_MEXER);

    if (anterior) anterior.addEventListener('click', (e) => { e.preventDefault(); mover(-1); mexeu(); });
    if (proxima) proxima.addEventListener('click', (e) => { e.preventDefault(); mover(1); mexeu(); });
    trilho.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight') { e.preventDefault(); mover(1); mexeu(); }
      if (e.key === 'ArrowLeft') { e.preventDefault(); mover(-1); mexeu(); }
    });
    // Só o mouse de verdade pausa por estar em cima; no celular o toque gera um "mouse" falso.
    raiz.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') mouseEmCima = true; });
    raiz.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') { mouseEmCima = false; agendar(); } });
    // Um toque no meio da passagem para o deslize na hora, para o dedo mandar.
    raiz.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') { pararDeslize(); mexeu(); } });
    trilho.addEventListener('touchmove', mexeu, { passive: true });
    trilho.addEventListener('wheel', mexeu, { passive: true });
    // O foco só pausa quando veio do teclado (Tab); depois de um clique, não trava o carrossel.
    const peloTeclado = (el) => { try { return el.matches(':focus-visible'); } catch (err) { return false; } };
    raiz.addEventListener('focusin', (e) => { tecladoDentro = peloTeclado(e.target); });
    raiz.addEventListener('focusout', (e) => { if (!raiz.contains(e.relatedTarget)) { tecladoDentro = false; agendar(); } });
    document.addEventListener('visibilitychange', aoVoltar);

    if (typeof window !== 'undefined') window.addEventListener('resize', aoRedimensionar);
    aoRedimensionar();

    raiz._carrossel = { mover, mexeu, desligar, ajustar };
    raiz.dataset.carrossel = 'ativo';
    agendar();
    return raiz._carrossel;
  }

  function mountAll(escopo) {
    (escopo || document).querySelectorAll('[data-evc]').forEach(mount);
  }

  // Passo manual a partir de um botão dentro do carrossel (usado pelas ações antigas do app).
  function step(dir, el) {
    const raiz = el && el.closest('[data-evc]');
    const c = raiz && (raiz._carrossel || mount(raiz));
    if (c) { c.mover(Number(dir) || 1); c.mexeu(); }
  }

  return { mount, mountAll, step, INTERVALO, ESPERA_DEPOIS_DE_MEXER, DURACAO_DESLIZE };
})();
