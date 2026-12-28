// Recreates the icon artwork in this folder from the Janedore mark (needs Playwright).
const { chromium } = require('playwright');
const MARK = 'M600 0 V475 A125 125 0 0 1 475 600 H125 A125 125 0 0 1 0 475 V125 H125 V475 H475 V125 H350 V0 Z';
const OUT = '/tmp/claude-0/s/975716042769/scratchpad/app/mobile/assets/';
// size: share of the 1024 canvas the mark takes up; bg: background or none
const svg = (size, bg) => {
  const s = 1024 * size, o = (1024 - s) / 2, k = s / 600;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">${bg ? `<rect width="1024" height="1024" fill="${bg}"/>` : ''}<path fill="#fff" transform="translate(${o} ${o}) scale(${k})" d="${MARK}"/></svg>`;
};
(async () => {
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1024, height: 1024 } });
  const shot = async (html, file, transparent) => { await p.setContent(`<html><body style="margin:0;background:transparent">${html}</body></html>`); await p.screenshot({ path: OUT + file, omitBackground: transparent, clip: { x: 0, y: 0, width: 1024, height: 1024 } }); };
  await shot(svg(0.46, '#C3143B'), 'icon-only.png', false);           // older Android launchers
  await shot(svg(0.38, null), 'icon-foreground.png', true);            // adaptive icon: mark inside the safe zone
  await shot('<div style="width:1024px;height:1024px;background:#C3143B"></div>', 'icon-background.png', false);
  await b.close();
})();
