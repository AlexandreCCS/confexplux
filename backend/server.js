// [26/06/2026 - Alexandre Carvalho] Backend ConferenciaEXP Lux (REST postprocedure).
// Reescreve o WinForms CCS "ConferenciaEXP" -> React/Node consumindo o pacote
// MEGA.CCS_PCK_CONFERENCIA_EXP_WEB (regras portadas do CCS.CCS_PCK_CONFERENCIA_OE via @CCS_LUX2).
const path = require('node:path');
const express = require('express');
const { postProcedure } = require('./megaRest.js');

const PK = 'MEGA.CCS_PCK_CONFERENCIA_EXP_WEB';
const app = express();
app.use(express.json());

// usuario/estacao fixos (igual ao app antigo: USU=1, COMP=nome da maquina).
// Em web usamos COMP enviado pelo front (ou 'WEB-CONF') e USU 1.
const USU_PADRAO = 1;

// helper: responde {ok, rows} ou erro 500
async function call(res, proc, params) {
  const r = await postProcedure(`${PK}.${proc}`, params);
  if (!r.ok) return res.status(500).json({ error: r.erro || 'Erro Oracle', raw: r.raw });
  return res.json(r.rows);
}

app.get('/api/ping', (req, res) => call(res, 'SP_PING'));

// ---- ROMANEIOS ----
app.get('/api/romaneios/disponiveis', (req, res) => call(res, 'SP_ROMANEIO_DISP_CONF'));
app.get('/api/romaneios/conferidos',  (req, res) => call(res, 'SP_ROMANEIO_CONFERIDAS'));
app.get('/api/romaneios/:rom/itens',  (req, res) =>
  call(res, 'SP_ROMANEIO_ITENS_ATUAL', { p_romaneio: Number(req.params.rom) }));

// ---- OE ----
app.get('/api/oe/disponiveis',  (req, res) => call(res, 'SP_OE_DISP_CONF'));
app.get('/api/oe/:rom/leituras', (req, res) =>
  call(res, 'SP_OE_LEITURAS', { p_romaneio: Number(req.params.rom) }));

// ---- BIPAGEM ----
app.post('/api/leitura', (req, res) => {
  const { codbarra, oe, romaneio, caixanova, comp, localizacao } = req.body || {};
  // p_romaneio do pacote = OE atual (o original usa EXP_IN_CODIGO da OE corrente)
  return call(res, 'SP_LEITURA', {
    p_codbarra: codbarra,
    p_caixanova: caixanova || 'N',
    p_comp: comp || 'WEB-CONF',
    p_usuario: USU_PADRAO,
    p_romaneio: Number(oe || romaneio),
    p_localizacao: localizacao || null,
  });
});

// ---- ENCERRAR ----
app.post('/api/encerrar', (req, res) => {
  const { romaneio, comp, tipo } = req.body || {};
  return call(res, 'SP_ENCERRA_CONF', {
    p_romaneio: Number(romaneio),
    p_comp: comp || 'WEB-CONF',
    p_usuario: USU_PADRAO,
    p_tipo: tipo || 'T',
  });
});

// ---- EXCLUIR LEITURA ----
app.post('/api/leitura/:id/excluir', (req, res) =>
  call(res, 'SP_EXCLUIR_LEITURA', { p_id: Number(req.params.id) }));

// ---- DESTRAVAR ----
app.post('/api/destrava', (req, res) => {
  const { comp } = req.body || {};
  return call(res, 'SP_DESTRAVA', { p_comp: comp || 'WEB-CONF', p_usuario: USU_PADRAO });
});

// servir build do front (produção: 1 container; o Dockerfile copia o build p/ ./public)
const dist = path.join(__dirname, 'public');
app.use(express.static(dist));
app.get('*', (req, res) => res.sendFile(path.join(dist, 'index.html')));

const PORT = process.env.PORT || 5191;
app.listen(PORT, () => console.log(`ConferenciaEXP API on :${PORT}`));
