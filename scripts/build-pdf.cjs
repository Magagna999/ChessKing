// Rigenera i PDF di docs/ dai sorgenti in docs/pdf/ (richiede Playwright e i font Inter/Space Grotesk).
//   node scripts/build-pdf.cjs            → entrambi
//   node scripts/build-pdf.cjs guida      → solo la guida alla pubblicazione
const { chromium } = require('playwright');
const path = require('path');
const root = path.resolve(__dirname, '..');
const DOCS = { cosa: ['cosa-puo-fare.html', 'ChessKing-cosa-puo-fare.pdf'], guida: ['guida-pubblicazione.html', 'ChessKing-guida-pubblicazione.pdf'] };
(async () => {
  const which = process.argv[2] ? [process.argv[2]] : Object.keys(DOCS);
  const b = await chromium.launch();
  for (const k of which) {
    const [src, out] = DOCS[k] || (() => { throw new Error('Documento sconosciuto: ' + k); })();
    const p = await b.newPage();
    await p.goto('file://' + path.join(root, 'docs/pdf', src)); await p.evaluate(() => document.fonts.ready);
    await p.pdf({ path: path.join(root, 'docs', out), format: 'A4', printBackground: true, preferCSSPageSize: true });
    console.log('PDF creato:', out);
  }
  await b.close();
})();
