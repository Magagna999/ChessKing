// Rigenera docs/ChessKing-cosa-puo-fare.pdf da docs/pdf/cosa-puo-fare.html (richiede Playwright e i font Inter/Space Grotesk).
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const root = path.resolve(__dirname, '..');
  const b = await chromium.launch(); const p = await b.newPage();
  await p.goto('file://' + path.join(root, 'docs/pdf/cosa-puo-fare.html')); await p.evaluate(() => document.fonts.ready);
  await p.pdf({ path: path.join(root, 'docs/ChessKing-cosa-puo-fare.pdf'), format: 'A4', printBackground: true, preferCSSPageSize: true });
  await b.close(); console.log('PDF creato');
})();
