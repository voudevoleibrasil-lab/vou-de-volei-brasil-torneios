/*
 * Direitos: © Antero Consultoria e Registro de Marcas. Todos os direitos reservados.
 *
 * Configuração da plataforma.
 * apiUrl vazio = "": tudo fica guardado no próprio aparelho (bom para testar).
 * Com o endereço /exec do Apps Script = "modo online": organizadores com login, link público
 * dos torneios e cobrança controlada pelo servidor.
 */
const APP_CONFIG = Object.freeze({
  appName: 'Vou de Vôlei Brasil',
  appTagline: 'Torneios de todos os esportes',
  apiUrl: 'https://script.google.com/macros/s/AKfycbxAO4aSw7IqLDP-eVoP78QswKDNcR00acMhndRapLOrRLJ-GY-NUzl4qDtF5RFsmbYNvw/exec',
  requestTimeoutMs: 45000,
  storageKey: 'vdvb-torneios-v1',
  // Contato que aparece na tela de pagamento enquanto a cobrança automática não está ligada.
  billingContactWhatsapp: '+5585992550496',
  billingContactText: 'Para liberar o torneio, fale com a administração da plataforma.'
});
