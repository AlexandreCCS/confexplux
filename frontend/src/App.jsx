// [26/06/2026 - Alexandre Carvalho] ConferenciaEXP Lux - tela unica de conferencia.
// Regras portadas do WinForms CCS (atalhos, comandos FECHACAIXA/ENCERRAR, saldo vermelho,
// itens lidos, encerrar) sobre o pacote MEGA.CCS_PCK_CONFERENCIA_EXP_WEB.
import React, { useCallback, useEffect, useRef, useState } from 'react';

const COMP = 'WEB-CONF';
const api = {
  async get(p) { const r = await fetch(`/api${p}`); if (!r.ok) throw new Error((await r.json()).error || r.statusText); return r.json(); },
  async post(p, b) { const r = await fetch(`/api${p}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(b || {}) }); if (!r.ok) throw new Error((await r.json()).error || r.statusText); return r.json(); },
};
const fmtData = (s) => (s ? String(s).slice(0, 10).split('-').reverse().join('/') : '');

export default function App() {
  const [aba, setAba] = useState('conf');           // conf | disp | confd
  const [disp, setDisp] = useState([]);
  const [confd, setConfd] = useState([]);
  const [romaneio, setRomaneio] = useState('');
  const [header, setHeader] = useState(null);
  const [itens, setItens] = useState([]);
  const [flash, setFlash] = useState(null);          // {ok, msg}
  const [busy, setBusy] = useState(false);
  const [caixaNova, setCaixaNova] = useState(false);
  const [modalLidos, setModalLidos] = useState(false);
  const [lidos, setLidos] = useState([]);
  const codRef = useRef(null);

  const focCod = () => setTimeout(() => codRef.current?.focus(), 30);
  const doFlash = (ok, msg) => { setFlash({ ok, msg }); setTimeout(() => setFlash(null), ok ? 900 : 2600); };

  // destrava ao montar
  useEffect(() => { api.post('/destrava', { comp: COMP }).catch(() => {}); }, []);

  const loadDisp = useCallback(() => api.get('/romaneios/disponiveis').then(setDisp).catch(() => {}), []);
  const loadConfd = useCallback(() => api.get('/romaneios/conferidos').then(setConfd).catch(() => {}), []);
  useEffect(() => { if (aba === 'disp') loadDisp(); if (aba === 'confd') loadConfd(); }, [aba, loadDisp, loadConfd]);

  const carregaRomaneio = useCallback(async (rom) => {
    if (!rom) { setHeader(null); setItens([]); return; }
    try {
      const rows = await api.get(`/romaneios/${rom}/itens`);
      if (!rows.length) { setHeader(null); setItens([]); doFlash(false, 'Romaneio sem itens / não encontrado.'); return; }
      setHeader(rows[0]); setItens(rows);
    } catch (e) { doFlash(false, e.message); }
  }, []);

  const selecionar = (rom) => { setRomaneio(String(rom)); setAba('conf'); carregaRomaneio(rom); focCod(); };

  // auto-refresh leve dos itens (como o tmrItens do app antigo)
  useEffect(() => {
    if (aba !== 'conf' || !romaneio) return;
    const id = setInterval(() => { if (document.activeElement !== codRef.current) {} carregaRomaneio(romaneio); }, 15000);
    return () => clearInterval(id);
  }, [aba, romaneio, carregaRomaneio]);

  const bip = async (cod) => {
    const code = (cod || '').trim();
    if (!code) return;
    if (code.toUpperCase() === 'ENCERRAR') return encerrar();
    if (code.toUpperCase() === 'FECHACAIXA') { setCaixaNova(true); doFlash(true, 'Próxima leitura abre nova caixa.'); return; }
    if (!header?.oe_atual) { doFlash(false, 'Selecione um romaneio.'); return; }
    setBusy(true);
    try {
      const r = await api.post('/leitura', { codbarra: code, oe: header.oe_atual, caixanova: caixaNova ? 'S' : 'N', comp: COMP });
      const row = r[0] || {};
      if (row.erro) { doFlash(false, row.erro); }
      else { doFlash(true, `OK${row.alternativo ? ' · ' + row.alternativo : ''}`); setCaixaNova(false); await carregaRomaneio(romaneio); }
    } catch (e) { doFlash(false, e.message); }
    finally { setBusy(false); focCod(); }
  };

  const encerrar = async () => {
    if (!romaneio) { doFlash(false, 'Nenhum romaneio selecionado.'); return; }
    if (!window.confirm(`Encerrar a conferência do romaneio ${romaneio}?`)) return;
    setBusy(true);
    try {
      const r = await api.post('/encerrar', { romaneio, comp: COMP, tipo: 'T' });
      const erro = (r[0] || {}).erro;
      if (erro && erro !== 'N') doFlash(false, erro);
      else { doFlash(true, 'Conferência encerrada com sucesso!'); await carregaRomaneio(romaneio); }
    } catch (e) { doFlash(false, e.message); }
    finally { setBusy(false); focCod(); }
  };

  const abrirLidos = async () => {
    if (!romaneio) { doFlash(false, 'Selecione um romaneio.'); return; }
    try { setLidos(await api.get(`/oe/${romaneio}/leituras`)); setModalLidos(true); } catch (e) { doFlash(false, e.message); }
  };
  const excluirLeitura = async (id) => {
    if (!window.confirm('Excluir esta leitura?')) return;
    try {
      const r = await api.post(`/leitura/${id}/excluir`, {});
      if ((r[0] || {}).status === 'OK') { setLidos(await api.get(`/oe/${romaneio}/leituras`)); await carregaRomaneio(romaneio); }
      else doFlash(false, (r[0] || {}).msg || 'Falha ao excluir.');
    } catch (e) { doFlash(false, e.message); }
  };

  // atalhos de teclado (F2 disp, F3 confd, F5 limpa, F9 lidos, F10 encerra)
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'F2') { e.preventDefault(); setAba('disp'); }
      else if (e.key === 'F3') { e.preventDefault(); setAba('confd'); }
      else if (e.key === 'F5') { e.preventDefault(); setRomaneio(''); setHeader(null); setItens([]); focCod(); }
      else if (e.key === 'F9') { e.preventDefault(); abrirLidos(); }
      else if (e.key === 'F10') { e.preventDefault(); encerrar(); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const encerrado = header?.rom_encerrado === 'S';

  return (
    <div className="app">
      <header className="top">
        <img src="/brand/ccs-tecno-horizontal-color.png" alt="CCS Tecno" className="logo" />
        <div className="title">Conferência de Expedição <span>· Lux</span></div>
        <div className="band" />
      </header>

      <nav className="tabs">
        <button className={aba === 'conf' ? 'on' : ''} onClick={() => setAba('conf')}>Conferência</button>
        <button className={aba === 'disp' ? 'on' : ''} onClick={() => setAba('disp')}>Disponíveis <kbd>F2</kbd></button>
        <button className={aba === 'confd' ? 'on' : ''} onClick={() => setAba('confd')}>Conferidos <kbd>F3</kbd></button>
      </nav>

      {aba === 'conf' && (
        <main className="conf">
          <section className="barra">
            <label>Romaneio
              <input value={romaneio} onChange={(e) => setRomaneio(e.target.value.replace(/\D/g, ''))}
                onKeyDown={(e) => e.key === 'Enter' && carregaRomaneio(romaneio)} placeholder="nº" className="rom" />
            </label>
            <button onClick={() => carregaRomaneio(romaneio)}>Carregar</button>
            <button onClick={() => setAba('disp')}>Buscar…</button>
            <div className="spacer" />
            {encerrado
              ? <span className="badge enc">ENCERRADO</span>
              : <button className="prim" disabled={!romaneio || busy} onClick={encerrar}>Encerrar <kbd>F10</kbd></button>}
            <button disabled={!romaneio} onClick={abrirLidos}>Itens lidos <kbd>F9</kbd></button>
          </section>

          {header && (
            <section className="info">
              <div><b>Cliente</b><span>{header.cli_atual || '—'}</span></div>
              <div><b>Pedido</b><span>{header.ped_atual || '—'}</span></div>
              <div><b>OE atual</b><span>{header.oe_atual || '—'}</span></div>
              <div><b>Seq.</b><span>{header.seq_atual ?? '—'}</span></div>
              <div><b>Descrição</b><span>{header.descricao || '—'}</span></div>
              <div className="kpi"><b>Peças</b><span>{header.pecas_lidas ?? 0}/{header.pecas_romaneio ?? 0}</span></div>
            </section>
          )}

          <section className={`scan ${flash ? (flash.ok ? 'ok' : 'err') : ''}`}>
            <input ref={codRef} autoFocus disabled={!header || encerrado || busy}
              placeholder={encerrado ? 'Romaneio encerrado' : 'Bipe o código de barras…'}
              onKeyDown={(e) => { if (e.key === 'Enter') { bip(e.currentTarget.value); e.currentTarget.value = ''; } }} />
            {flash && <div className="flashmsg">{flash.msg}</div>}
            {caixaNova && <div className="hint">Nova caixa armada</div>}
          </section>

          <section className="grid">
            <table>
              <thead><tr><th>Alternativo</th><th>Produto</th><th className="n">Qtd</th><th className="n">Lida</th><th className="n">Saldo</th></tr></thead>
              <tbody>
                {itens.map((it, i) => (
                  <tr key={i} className={Number(it.saldo) <= 0 ? 'done' : ''}>
                    <td>{it.alternativo}</td>
                    <td>{it.produto}</td>
                    <td className="n">{it.quantidade}</td>
                    <td className="n">{it.qtd_lida}</td>
                    <td className={`n ${Number(it.saldo) > 0 ? 'saldo' : 'zero'}`}>{it.saldo}</td>
                  </tr>
                ))}
                {!itens.length && <tr><td colSpan={5} className="vazio">Selecione um romaneio para iniciar.</td></tr>}
              </tbody>
            </table>
          </section>
        </main>
      )}

      {aba === 'disp' && (
        <Lista titulo="Romaneios disponíveis" rows={disp} onReload={loadDisp}
          cols={[['rom', 'Romaneio'], ['data_exp', 'Data Exp.', fmtData], ['descricao', 'Descrição'], ['sequencias', 'Seq.'], ['total_pecas', 'Peças']]}
          onPick={(r) => selecionar(r.rom)} />
      )}
      {aba === 'confd' && (
        <Lista titulo="Romaneios conferidos" rows={confd} onReload={loadConfd}
          cols={[['rom', 'Romaneio'], ['data_exp', 'Data Exp.', fmtData], ['descricao', 'Descrição'], ['total_pecas', 'Peças'], ['data_conf', 'Conferência', fmtData]]} />
      )}

      {modalLidos && (
        <div className="modal" onClick={() => setModalLidos(false)}>
          <div className="box" onClick={(e) => e.stopPropagation()}>
            <h3>Itens lidos · romaneio {romaneio}</h3>
            <div className="tbl">
              <table>
                <thead><tr><th>Caixa</th><th>Alternativo</th><th>Produto</th><th className="n">Qtd</th><th>Data</th><th></th></tr></thead>
                <tbody>
                  {lidos.map((l) => (
                    <tr key={l.itc_id}>
                      <td>{l.cus_in_caixa}</td><td>{l.alternativo}</td><td>{l.produto}</td>
                      <td className="n">{l.mvs_re_quantidade}</td><td>{l.data_leitura}</td>
                      <td><button className="del" onClick={() => excluirLeitura(l.itc_id)}>Excluir</button></td>
                    </tr>
                  ))}
                  {!lidos.length && <tr><td colSpan={6} className="vazio">Nenhuma leitura.</td></tr>}
                </tbody>
              </table>
            </div>
            <div className="foot"><button onClick={() => setModalLidos(false)}>Fechar</button></div>
          </div>
        </div>
      )}
    </div>
  );
}

function Lista({ titulo, rows, cols, onPick, onReload }) {
  return (
    <main className="lista">
      <div className="lh"><h2>{titulo}</h2><button onClick={onReload}>Atualizar</button></div>
      <div className="grid">
        <table>
          <thead><tr>{cols.map((c) => <th key={c[0]}>{c[1]}</th>)}{onPick && <th></th>}</tr></thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i} className={onPick ? 'click' : ''} onDoubleClick={() => onPick && onPick(r)}>
                {cols.map((c) => <td key={c[0]}>{c[2] ? c[2](r[c[0]]) : r[c[0]]}</td>)}
                {onPick && <td><button className="prim sm" onClick={() => onPick(r)}>Conferir</button></td>}
              </tr>
            ))}
            {!rows.length && <tr><td colSpan={cols.length + 1} className="vazio">Nada por aqui.</td></tr>}
          </tbody>
        </table>
      </div>
    </main>
  );
}
