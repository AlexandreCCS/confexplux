# ConferenciaEXP — Lux (React + Node)

Reescreve o app WinForms CCS **`ConferenciaEXP`** para web (React 19 + Vite no front, Node/Express no back),
consumindo o MEGA Lux (`OCPDB1027`) via **REST `postprocedure`**.

As regras de negócio foram **portadas do pacote CCS `CCS.CCS_PCK_CONFERENCIA_OE`** (base CCS legada) para um
pacote novo no MEGA Lux: **`MEGA.CCS_PCK_CONFERENCIA_EXP_WEB`**, que acessa as tabelas da base CCS via o
dblink público **`@CCS_LUX2`** (mesma estratégia do Entrada de Embalado). Nenhuma regra foi reescrita do zero —
os SELECTs/DML são os mesmos do pacote original, apenas qualificados para o dblink e no padrão REST.

## Estrutura
```
db/        pacote Oracle (spec+body) + deploy.mjs (SOAP, CLOB chunked) + smoke.cjs (REST)
backend/   Express + megaRest.js  -> :5191  (REST postprocedure)
frontend/  React 19 + Vite        -> :5193  (proxy /api -> :5191)
```

## Rodar local (Vite)
```bash
# 1) backend
cd backend && npm install && npm run dev          # :5191

# 2) frontend (outro terminal)
cd frontend && npm install && npm run dev          # http://localhost:5193
```
O Vite faz proxy de `/api` para o backend, que fala REST com o MEGA Lux.

## (Re)deploy do pacote Oracle
```bash
cd db && node deploy.mjs       # CREATE OR REPLACE spec+body via SOAP, mostra STATUS/erros
node smoke.cjs                 # smoke test via REST (PING, romaneios, itens)
```

## Procedures do pacote (todas com `pRESULT` por último, padrão REST)
| Proc | Uso |
|---|---|
| `SP_PING` | health + confere dblink (`ccs_remoto`) |
| `SP_ROMANEIO_DISP_CONF` | romaneios disponíveis para conferência |
| `SP_ROMANEIO_CONFERIDAS` | romaneios já conferidos |
| `SP_ROMANEIO_ITENS_ATUAL(p_romaneio)` | cabeçalho da OE atual + itens + saldo |
| `SP_OE_DISP_CONF` / `SP_OE_CONFERIDAS(p_amxe)` / `SP_OE_ITENS_ATUAL(p_ordem)` | visão por OE |
| `SP_LEITURA(p_codbarra,p_caixanova,p_comp,p_usuario,p_romaneio,p_localizacao)` | bipagem (grava leitura), retry ORA-03150 |
| `SP_ENCERRA_CONF(p_romaneio,p_comp,p_usuario,p_tipo)` | encerra + baixa estoque WMS CCS |
| `SP_EXCLUIR_LEITURA(p_id)` | remove leitura |
| `SP_OE_LEITURAS(p_romaneio)` | itens lidos |
| `SP_DESTRAVA(p_comp,p_usuario)` | libera trava da estação |

## ⚠️ Notas
- A versão alcançável do `CCS_PCK_CONFERENCIA_OE` (via `CCS_LUX2`, 27/02/2026) **não** tem as procs de
  **operadores** (`P_CRUD_OPERADOR`/`P_GET_OPERADORES`), **volume** (`P_ENCERRAR_VOLUME`) nem
  `P_GET_INFO_OE`/`P_VALIDA_USUARIO_MEGA` que o WinForms mais novo usa. O núcleo da conferência (bipagem,
  itens, encerramento, exclusão) está completo. Operadores/volume podem ser adicionados depois.
- Usuário fixo `USU=1`, estação `WEB-CONF` (sem login) — igual ao piloto do Entrada de Embalado.
- `SP_ENCERRA_CONF` **baixa estoque real** (`CCS_MOV_MATERIAIS` TPM 17) na base CCS. Testar com cuidado.
- O dblink `CCS_LUX2` pode cair (`ORA-03150`) — `SP_LEITURA` tem retry 3×.
