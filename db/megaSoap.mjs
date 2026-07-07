// [25/06/2026 - Alexandre Carvalho] Lib SOAP reutilizavel Lux (OCPDB1027)
import http from 'node:http';

const HOST = 'dev4luxesquadrias.seniorcloud.com.br';
const PORT = 5964;
const PATH = '/webService.asmx';
const BANCO = 'OCPDB1027';
const USU = 'CONSULTOR';
const SEN = 'ZSKFy1Mgyp';

export const escXml = s => String(s)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const unesc = s => String(s)
  .replace(/&gt;/g, '>').replace(/&lt;/g, '<')
  .replace(/&apos;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&');

function rawPost(op, sql) {
  return new Promise((resolve, reject) => {
    const body = `<?xml version="1.0" encoding="utf-8"?><soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/" xmlns:tem="http://tempuri.org/"><soap:Body><tem:${op}><tem:Banco>${BANCO}</tem:Banco><tem:Usuario>${USU}</tem:Usuario><tem:Senha>${SEN}</tem:Senha><tem:QuerySQL>${escXml(sql)}</tem:QuerySQL></tem:${op}></soap:Body></soap:Envelope>`;
    const req = http.request({
      hostname: HOST, port: PORT, path: PATH, method: 'POST',
      headers: {
        'Content-Type': 'text/xml; charset=utf-8',
        'SOAPAction': `http://tempuri.org/${op}`,
        'Content-Length': Buffer.byteLength(body),
      }, timeout: 120000,
    }, res => {
      let c = [];
      res.on('data', x => c.push(x));
      res.on('end', () => resolve({ status: res.statusCode, xml: Buffer.concat(c).toString('utf8') }));
    });
    req.on('error', reject);
    req.on('timeout', () => req.destroy(new Error('TIMEOUT')));
    req.write(body); req.end();
  });
}

function checkErr(xml) {
  const errM = xml.match(/<MensagemErro>([\s\S]*?)<\/MensagemErro>/i);
  if (errM && errM[1].trim()) throw new Error('Mega: ' + unesc(errM[1].trim()));
  // O webservice tambem devolve erros Oracle em <STATUS><ERRO>...</ERRO></STATUS>
  const errS = xml.match(/<ERRO>([\s\S]*?)<\/ERRO>/i);
  if (errS && errS[1].trim()) throw new Error('Mega: ' + unesc(errS[1].trim()));
  // ExecuteNonQuery devolve erro em <STATUS><MENSAGEM> contendo ORA-/PLS-/PL\/SQL
  const errN = xml.match(/<MENSAGEM>([\s\S]*?)<\/MENSAGEM>/i);
  if (errN && /ORA-\d|PLS-\d|PL\/SQL/i.test(errN[1])) throw new Error('Mega: ' + unesc(errN[1].trim()));
}

export async function query(sql) {
  const r = await rawPost('GetDataSet', sql);
  checkErr(r.xml);
  const tables = [...r.xml.matchAll(/<Table[ >][\s\S]*?<\/Table>/gi)];
  return tables.map(t => {
    const obj = {};
    for (const [, k, v] of t[0].matchAll(/<([A-Za-z0-9_]+)>([\s\S]*?)<\/\1>/g)) obj[k] = unesc(v);
    return obj;
  });
}

export async function exec(plsql) {
  const r = await rawPost('ExecuteNonQuery', plsql);
  checkErr(r.xml);
  return r.xml;
}
