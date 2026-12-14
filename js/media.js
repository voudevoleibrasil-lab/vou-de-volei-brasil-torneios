/*
 * Direitos: © Antero Consultoria e Registro de Marcas. Todos os direitos reservados.
 *
 * Fotos, logos, banners, PDFs e vídeos.
 * Modo local: o arquivo fica no próprio aparelho (imagens reduzidas para caber).
 * Modo online: o arquivo vai para uma pasta do Google Drive da plataforma e o app guarda só o link.
 * Também gera o "Pix copia e cola" (padrão do Banco Central) com o valor da inscrição.
 */
const Media = (() => {
  'use strict';

  const LOCAL_MAX_BYTES = 1.2 * 1024 * 1024;   // modo local: cada arquivo até ~1,2 MB
  const REMOTE_MAX_BYTES = 10 * 1024 * 1024;   // modo online: até 10 MB por arquivo (vídeos maiores: use link do YouTube/Drive)
  const DRIVE_ID = /(?:\/d\/|[?&]id=|googleusercontent\.com\/d\/)([a-zA-Z0-9_-]{20,})/;
  const YOUTUBE_ID = /(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/|live\/))([a-zA-Z0-9_-]{11})/;

  function readAsDataUrl(file) {
    return new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onload = () => resolve(r.result);
      r.onerror = () => reject(new Error('Não consegui ler o arquivo.'));
      r.readAsDataURL(file);
    });
  }

  // Reduz a foto (lado maior até `max` px) e devolve JPEG, para economizar espaço e dados móveis.
  async function compressImage(file, max, quality) {
    const dataUrl = await readAsDataUrl(file);
    if (typeof document === 'undefined' || !/^image\/(jpeg|png|webp)/.test(file.type)) return dataUrl;
    const img = await new Promise((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = () => reject(new Error('Imagem inválida.'));
      i.src = dataUrl;
    }).catch(() => null);
    if (!img || !img.width) return dataUrl;
    const scale = Math.min(1, max / Math.max(img.width, img.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(img.width * scale);
    canvas.height = Math.round(img.height * scale);
    const c = canvas.getContext('2d');
    if (!c) return dataUrl;
    const keepPng = file.type === 'image/png' && max <= 600; // logos com fundo transparente
    if (!keepPng) { c.fillStyle = '#fff'; c.fillRect(0, 0, canvas.width, canvas.height); }
    c.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL(keepPng ? 'image/png' : 'image/jpeg', quality || 0.82);
  }

  function bytesOf(dataUrl) {
    const i = String(dataUrl).indexOf(',');
    return Math.floor((String(dataUrl).length - i - 1) * 3 / 4);
  }

  const PRESETS = {
    logo: { max: 512, quality: 0.85 },
    banner: { max: 1600, quality: 0.8 },
    photo: { max: 1600, quality: 0.8 },
    avatar: { max: 600, quality: 0.82 }
  };

  /*
   * Prepara e guarda um arquivo escolhido pelo organizador.
   * kind: logo | banner | photo | avatar | pdf | video
   * Devolve { url, downloadUrl, name, type }.
   */
  async function store(file, kind, tournamentId) {
    if (!file) throw new Error('Escolha um arquivo.');
    let dataUrl;
    if (PRESETS[kind]) {
      if (!/^image\//.test(file.type)) throw new Error('Escolha uma imagem (JPG ou PNG).');
      dataUrl = await compressImage(file, PRESETS[kind].max, PRESETS[kind].quality);
    } else if (kind === 'pdf') {
      if (file.type !== 'application/pdf' && !/\.pdf$/i.test(file.name)) throw new Error('O regulamento precisa ser um PDF.');
      dataUrl = await readAsDataUrl(file);
    } else if (kind === 'video') {
      if (!/^video\//.test(file.type)) throw new Error('Escolha um arquivo de vídeo.');
      dataUrl = await readAsDataUrl(file);
    } else throw new Error('Tipo de arquivo não aceito.');

    const size = bytesOf(dataUrl);
    if (!Store.isRemote()) {
      if (size > LOCAL_MAX_BYTES) {
        throw new Error(kind === 'video'
          ? 'No modo local, vídeos não cabem no aparelho. Cole o link do YouTube ou do Google Drive.'
          : 'Arquivo grande demais para o modo local (até 1,2 MB). Ligue o servidor ou envie um arquivo menor.');
      }
      return { url: dataUrl, downloadUrl: dataUrl, name: file.name, type: file.type };
    }
    if (size > REMOTE_MAX_BYTES) {
      throw new Error(kind === 'video' ? 'Vídeo acima de 10 MB. Envie pelo YouTube ou Google Drive e cole o link.' : 'Arquivo acima de 10 MB.');
    }
    const res = await Api.post('upload', { token: Store.session().token, tournamentId: tournamentId || '', kind, name: file.name, dataUrl });
    return { url: res.url, downloadUrl: res.downloadUrl || res.url, name: file.name, type: file.type, fileId: res.fileId };
  }

  // ---------------- exibição

  function driveId(url) {
    const s = String(url || '');
    if (!/google(usercontent)?\.com/.test(s)) return '';
    const m = s.match(DRIVE_ID);
    return m ? m[1] : '';
  }

  function safeUrl(url) {
    const s = String(url || '').trim();
    if (/^data:(image|application\/pdf|video)\//.test(s)) return s;
    if (/^https:\/\//i.test(s)) return s;
    return '';
  }

  // Fotos do Drive abrem pelo endereço público do Google (funciona no Safari e em janela anônima).
  function imageSrc(url, width) {
    const id = driveId(url);
    if (id) return 'https://lh3.googleusercontent.com/d/' + id + '=w' + (width || 1600);
    return safeUrl(url);
  }

  function img(url, alt, cls, width) {
    const src = imageSrc(url, width);
    if (!src) return '';
    const id = driveId(url);
    const fallback = id ? ` data-fallback="https://drive.google.com/thumbnail?id=${id}&sz=w${width || 1600}"` : '';
    return `<img src="${UI.esc(src)}" alt="${UI.esc(alt || '')}" class="${UI.esc(cls || '')}" loading="lazy" referrerpolicy="no-referrer"${fallback} />`;
  }

  function downloadUrl(item) {
    if (!item) return '';
    const id = driveId(item.downloadUrl || item.url);
    if (id) return 'https://drive.google.com/uc?export=download&id=' + id;
    return safeUrl(item.downloadUrl || item.url);
  }

  function pdfViewUrl(item) {
    if (!item) return '';
    const id = driveId(item.url);
    if (id) return 'https://drive.google.com/file/d/' + id + '/view';
    return safeUrl(item.url);
  }

  function video(url) {
    const yt = String(url || '').match(YOUTUBE_ID);
    if (yt) return { kind: 'embed', embed: 'https://www.youtube-nocookie.com/embed/' + yt[1] + '?rel=0', thumb: 'https://img.youtube.com/vi/' + yt[1] + '/hqdefault.jpg', provider: 'YouTube' };
    const id = driveId(url);
    if (id) return { kind: 'embed', embed: 'https://drive.google.com/file/d/' + id + '/preview', thumb: 'https://drive.google.com/thumbnail?id=' + id + '&sz=w800', provider: 'Google Drive' };
    const direct = safeUrl(url);
    return { kind: direct ? 'file' : 'none', src: direct, thumb: '', provider: '' };
  }

  function videoPlayer(url) {
    const v = video(url);
    if (v.kind === 'embed') return `<iframe src="${UI.esc(v.embed)}" class="w-full aspect-video rounded-2xl border-0 bg-black" allow="encrypted-media; picture-in-picture; fullscreen" allowfullscreen loading="lazy" referrerpolicy="strict-origin-when-cross-origin"></iframe>`;
    if (v.kind === 'file') return `<video src="${UI.esc(v.src)}" controls playsinline preload="metadata" class="w-full aspect-video rounded-2xl bg-black"></video>`;
    return '<p class="text-sm text-ink-400">Vídeo indisponível.</p>';
  }

  // Troca para o endereço reserva quando a imagem do Drive não carrega.
  if (typeof document !== 'undefined') {
    document.addEventListener('error', (e) => {
      const el = e.target;
      if (el && el.tagName === 'IMG' && el.dataset && el.dataset.fallback) {
        const next = el.dataset.fallback;
        delete el.dataset.fallback;
        el.src = next;
      }
    }, true);
  }

  // ---------------- Pix copia e cola (BR Code estático)

  function plain(text, max) {
    return String(text || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9 .\-@+_/]/g, '').toUpperCase().trim().slice(0, max);
  }

  function field(id, value) {
    const v = String(value);
    return id + String(v.length).padStart(2, '0') + v;
  }

  function crc16(text) {
    let crc = 0xffff;
    for (let i = 0; i < text.length; i++) {
      crc ^= text.charCodeAt(i) << 8;
      for (let j = 0; j < 8; j++) crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
    }
    return crc.toString(16).toUpperCase().padStart(4, '0');
  }

  /*
   * key: chave Pix de quem recebe; name/city: nome e cidade do titular; amount: valor; txid: identificador (até 25 letras/números).
   */
  function pixCode(opts) {
    const key = String(opts.key || '').trim();
    if (!key) return '';
    const account = field('00', 'br.gov.bcb.pix') + field('01', key.slice(0, 77));
    const txid = String(opts.txid || '***').replace(/[^A-Za-z0-9]/g, '').slice(0, 25) || '***';
    let payload = field('00', '01')
      + field('26', account)
      + field('52', '0000')
      + field('53', '986')
      + (Number(opts.amount) > 0 ? field('54', Number(opts.amount).toFixed(2)) : '')
      + field('58', 'BR')
      + field('59', plain(opts.name, 25) || 'ORGANIZADOR')
      + field('60', plain(opts.city, 15) || 'BRASIL')
      + field('62', field('05', txid));
    payload += '6304';
    return payload + crc16(payload);
  }

  // Desenha o QR Code do Pix (biblioteca carregada só quando precisa).
  function loadQrLib() {
    if (window.QRCode) return Promise.resolve();
    return new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = 'https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js';
      s.onload = resolve;
      s.onerror = () => reject(new Error('Sem internet para desenhar o QR Code. Use o copia e cola.'));
      document.head.appendChild(s);
    });
  }

  async function drawQr(el, text) {
    if (!el || !text) return;
    try {
      await loadQrLib();
      el.innerHTML = '';
      new window.QRCode(el, { text, width: 200, height: 200, correctLevel: window.QRCode.CorrectLevel.M });
    } catch (err) {
      el.innerHTML = `<p class="text-xs text-ink-400">${UI.esc(err.message)}</p>`;
    }
  }

  // Abre para ver ou baixa. Arquivos guardados no aparelho viram um link temporário,
  // porque o navegador não abre "data:" direto numa aba nova.
  function open(item, download) {
    if (!item) return;
    const raw = String(item.url || '');
    if (/^data:/.test(raw)) {
      const parts = raw.split(',');
      const mime = (parts[0].match(/^data:([^;]+)/) || [])[1] || 'application/octet-stream';
      const bin = atob(parts[1] || '');
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      const href = URL.createObjectURL(new Blob([bytes], { type: mime }));
      const a = document.createElement('a');
      a.href = href; a.rel = 'noopener';
      if (download) a.download = item.name || 'arquivo'; else a.target = '_blank';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(href), 60000);
      return;
    }
    const url = download ? downloadUrl(item) : (/pdf/.test(item.type || '') || /\.pdf$/i.test(item.name || '') ? pdfViewUrl(item) : safeUrl(item.url));
    if (url) window.open(url, '_blank', 'noopener');
  }

  return { store, open, readAsDataUrl, compressImage, bytesOf, driveId, safeUrl, imageSrc, img, downloadUrl, pdfViewUrl, video, videoPlayer, pixCode, crc16, drawQr };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = Media;
