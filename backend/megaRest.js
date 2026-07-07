// [25/06/2026 - Alexandre Carvalho] Helper REST postprocedure - Lux Senior Cloud (OCPDB1027).
// Canonico de REST_PostProcedure_Lux.md. Runtime do backend = 100% REST (DDL e via db/deploy.mjs/SOAP).
const http = require('node:http');

const REST = {
  hostname: 'dev4luxesquadrias.seniorcloud.com.br',
  port: 5964,
  path: '/coreapi/api/bi/postprocedure',
};

function postProcedure(procedure, params = {}) {
  const payload = JSON.stringify({ procedure, ...(params || {}) });
  return new Promise((resolve) => {
    const req = http.request({
      hostname: REST.hostname, port: REST.port, path: REST.path,
      method: 'POST', timeout: 60_000,
      headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(payload) },
    }, (res) => {
      const chunks = []; const status = res.statusCode || 0;
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => {
        const raw = Buffer.concat(chunks).toString('utf8');
        let parsed = null;
        try { parsed = JSON.parse(raw); } catch { /* keep raw */ }
        if (Array.isArray(parsed)) {
          const rows = parsed.map((r) => {
            const out = {}; for (const k of Object.keys(r)) out[k.toLowerCase()] = r[k]; return out;
          });
          resolve({ ok: true, rows }); return;
        }
        if (parsed && typeof parsed === 'object' && 'message' in parsed) {
          const msg = String(parsed.message);
          const cursorVazio = status === 404 || /nenhum dado encontrado/i.test(msg);
          if (cursorVazio) resolve({ ok: true, rows: [] });
          else resolve({ ok: false, rows: [], erro: msg });
          return;
        }
        resolve({ ok: false, rows: [], erro: `Resposta inesperada (status ${status})`, raw });
      });
    });
    req.on('error', (e) => resolve({ ok: false, rows: [], erro: e.message }));
    req.on('timeout', () => { req.destroy(); resolve({ ok: false, rows: [], erro: 'TIMEOUT' }); });
    req.write(payload); req.end();
  });
}

module.exports = { postProcedure, REST };
