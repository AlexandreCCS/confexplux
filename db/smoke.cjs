// Smoke test via REST postprocedure do pacote novo
const { postProcedure } = require('../backend/megaRest.js');
const PK = 'MEGA.CCS_PCK_CONFERENCIA_EXP_WEB';
(async () => {
  console.log('PING ->', JSON.stringify(await postProcedure(`${PK}.SP_PING`)));
  const disp = await postProcedure(`${PK}.SP_ROMANEIO_DISP_CONF`);
  console.log('ROMANEIO_DISP_CONF ok=' + disp.ok + ' rows=' + disp.rows.length, JSON.stringify(disp.rows.slice(0,3)));
  if (disp.rows.length) {
    const rom = disp.rows[0].rom;
    const it = await postProcedure(`${PK}.SP_ROMANEIO_ITENS_ATUAL`, { p_romaneio: rom });
    console.log(`ITENS_ATUAL rom=${rom} ok=${it.ok} rows=${it.rows.length}`, JSON.stringify(it.rows.slice(0,2)));
  }
})();
