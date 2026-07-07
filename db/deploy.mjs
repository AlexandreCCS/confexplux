// [26/06/2026 - Alexandre Carvalho] Deploy do pacote CCS_PCK_CONFERENCIA_EXP_WEB
// via SOAP ExecuteNonQuery (CLOB chunked, padrao REST_PostProcedure_Lux §6.6).
import { exec, query } from './megaSoap.mjs';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CHUNK = 3900;

async function deployFile(file) {
  const src = fs.readFileSync(path.join(__dirname, file), 'utf8').replace(/\s+$/,'');
  let pl = 'DECLARE V_CLOB CLOB; BEGIN DBMS_LOB.CREATETEMPORARY(V_CLOB, TRUE);';
  for (let p = 0; p < src.length; p += CHUNK) {
    const piece = src.slice(p, p + CHUNK).replace(/'/g, "''");
    pl += ` DBMS_LOB.WRITEAPPEND(V_CLOB, ${src.slice(p, p + CHUNK).length}, '${piece}');`;
  }
  pl += ' EXECUTE IMMEDIATE V_CLOB; DBMS_LOB.FREETEMPORARY(V_CLOB); END;';
  await exec(pl);
  console.log(`  deploy ${file}: enviado (${src.length} chars)`);
}

async function status() {
  const r = await query(`SELECT OBJECT_TYPE, STATUS FROM ALL_OBJECTS
     WHERE OWNER='MEGA' AND OBJECT_NAME='CCS_PCK_CONFERENCIA_EXP_WEB' ORDER BY OBJECT_TYPE`);
  console.log('  status:', JSON.stringify(r));
  const e = await query(`SELECT LINE, POSITION, TEXT FROM ALL_ERRORS
     WHERE OWNER='MEGA' AND NAME='CCS_PCK_CONFERENCIA_EXP_WEB' ORDER BY SEQUENCE`);
  if (e.length) { console.log('  ERROS DE COMPILACAO:'); e.forEach(x=>console.log(`   L${x.LINE}/${x.POSITION}: ${x.TEXT}`)); }
  else console.log('  0 erros de compilacao');
}

const safe = async (f) => { try { await deployFile(f); } catch(e){ console.log(`  aviso: ${e.message.split('\n')[0]}`); } };
console.log('== Deploy SPEC ==');   await safe('01_CCS_PCK_CONFERENCIA_EXP_WEB_SPEC.sql');
console.log('== Deploy BODY ==');   await safe('02_CCS_PCK_CONFERENCIA_EXP_WEB_BODY.sql');
console.log('== Status ==');        await status();
console.log('OK');
