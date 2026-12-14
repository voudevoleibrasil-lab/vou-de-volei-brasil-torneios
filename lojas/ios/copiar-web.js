/*
 * Direitos: © Antero Consultoria e Registro de Marcas. Todos os direitos reservados.
 *
 * Copia os arquivos do app (index.html, css, js, imagens) para a pasta www, que o Capacitor
 * coloca dentro do app do iPhone. Rode com: npm run copiar-web
 * A Apple recusa apps que só abrem um site; por isso o app vai inteiro dentro do pacote.
 */
'use strict';

const fs = require('fs');
const path = require('path');

const ORIGEM = path.resolve(__dirname, '..', '..');
const DESTINO = path.resolve(__dirname, 'www');
const ITENS = ['index.html', 'manifest.webmanifest', 'css', 'js', 'assets'];

function copiar(origem, destino) {
  const info = fs.statSync(origem);
  if (info.isDirectory()) {
    fs.mkdirSync(destino, { recursive: true });
    for (const nome of fs.readdirSync(origem)) copiar(path.join(origem, nome), path.join(destino, nome));
  } else {
    fs.copyFileSync(origem, destino);
  }
}

fs.rmSync(DESTINO, { recursive: true, force: true });
fs.mkdirSync(DESTINO, { recursive: true });
for (const item of ITENS) {
  const origem = path.join(ORIGEM, item);
  if (!fs.existsSync(origem)) throw new Error('Arquivo não encontrado: ' + item + ' (rode este script dentro de lojas/ios do pacote).');
  copiar(origem, path.join(DESTINO, item));
}
console.log('Pronto: app copiado para ' + DESTINO);
