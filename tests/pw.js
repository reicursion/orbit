// Loads Playwright from PLAYWRIGHT_PATH, standard node_modules, or the legacy global path.
for (const p of [process.env.PLAYWRIGHT_PATH, 'playwright', '/opt/node22/lib/node_modules/playwright'].filter(Boolean)) {
  try { module.exports = require(p); return; } catch {}
}
throw new Error('Playwright not found. Install it (`npm i playwright`) or set PLAYWRIGHT_PATH.');
