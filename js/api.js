/*
 * Direitos: © Antero Consultoria e Registro de Marcas. Todos os direitos reservados.
 *
 * Conversa com o Apps Script. Mesmo cuidado do portal do time:
 * JSON enviado como text/plain (evita a verificação prévia que o Apps Script não responde)
 * e sem credenciais, para o redirecionamento do Google funcionar.
 */
class ApiError extends Error {
  constructor(message, code) {
    super(message);
    this.name = 'ApiError';
    this.code = code || 'REQUEST_FAILED';
  }
}

const Api = (() => {
  'use strict';

  async function request(method, params, body) {
    if (!APP_CONFIG.apiUrl) throw new ApiError('A plataforma está em modo local (sem servidor).', 'NO_SERVER');
    const url = new URL(APP_CONFIG.apiUrl);
    Object.entries(params || {}).forEach(([k, v]) => url.searchParams.set(k, v));
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), APP_CONFIG.requestTimeoutMs);
    let response;
    try {
      response = await fetch(url.toString(), {
        method, redirect: 'follow', credentials: 'omit', cache: 'no-store', signal: controller.signal,
        headers: body ? { 'Content-Type': 'text/plain;charset=utf-8' } : undefined,
        body: body ? JSON.stringify(body) : undefined
      });
    } catch (err) {
      if (err.name === 'AbortError') throw new ApiError('O servidor demorou para responder. Tente de novo.', 'TIMEOUT');
      throw new ApiError('Sem conexão com o servidor. Verifique sua internet.', 'NETWORK');
    } finally {
      clearTimeout(timer);
    }
    const text = await response.text();
    let payload;
    try { payload = JSON.parse(text); } catch (e) {
      throw new ApiError('Resposta inesperada do servidor. Confira se a implantação do Apps Script está com acesso "Qualquer pessoa".', 'INVALID_RESPONSE');
    }
    if (!payload || payload.ok !== true) {
      const err = new ApiError((payload && payload.error) || 'Não foi possível concluir.', (payload && payload.code) || 'REQUEST_FAILED');
      if (payload && payload.contas) err.contas = payload.contas;
      throw err;
    }
    return payload;
  }
  return {
    enabled: () => !!APP_CONFIG.apiUrl,
    get: (action, params) => request('GET', Object.assign({ action }, params || {})),
    post: (action, data) => request('POST', null, Object.assign({ action }, data || {}))
  };
})();
