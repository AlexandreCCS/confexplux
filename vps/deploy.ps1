# [26/06/2026 - Alexandre Carvalho] Deploy ConferenciaEXP -> VPS srv-ccs (tar+scp+docker compose)
# Rode no PowerShell (NAO no Git Bash - NTFS quebra a chave). Pre: ssh-add da chave carregada.
$ErrorActionPreference = "Stop"
$KEY  = "$env:USERPROFILE\.ssh\id_ed25519"
$HOSTV = "ccs@76.13.171.138"
$ROOT = "C:\dev\ConferenciaEXP-Lux"
$PKG  = "$env:TEMP\conferenciaexp-deploy.tar.gz"
$APP  = "/home/ccs/conferenciaexp"

Write-Host "== 1) empacotando =="
tar --exclude=node_modules --exclude=dist --exclude=.git --exclude="*.tar.gz" -czf $PKG -C $ROOT .

Write-Host "== 2) enviando =="
ssh -i $KEY $HOSTV "mkdir -p $APP"
scp -i $KEY $PKG "${HOSTV}:$APP/pkg.tar.gz"

Write-Host "== 3) extrair + build + up =="
ssh -i $KEY $HOSTV "cd $APP && tar xzf pkg.tar.gz && docker compose build && docker compose up -d && docker compose ps"

Write-Host "== 4) adicionar bloco no Caddy (idempotente) + reload =="
$caddyAdd = @'
DOMAIN="confexplux.ccstecno.com.br"
if ! grep -q "$DOMAIN" /etc/caddy/Caddyfile; then
  printf '\n%s {\n    reverse_proxy 127.0.0.1:3073\n}\n' "$DOMAIN" | sudo tee -a /etc/caddy/Caddyfile >/dev/null
  echo "bloco adicionado"
else
  echo "bloco ja existia"
fi
sudo systemctl reload caddy && echo "caddy recarregado"
'@
$tmp = "$env:TEMP\caddy_conf.sh"
[System.IO.File]::WriteAllText($tmp, ($caddyAdd -replace "`r`n","`n"), (New-Object System.Text.UTF8Encoding($false)))
scp -i $KEY $tmp "${HOSTV}:/tmp/caddy_conf.sh"
ssh -i $KEY $HOSTV "bash /tmp/caddy_conf.sh && rm /tmp/caddy_conf.sh"

Write-Host "== 5) smoke test =="
ssh -i $KEY $HOSTV "curl -s -m 30 http://127.0.0.1:3073/api/ping || echo FALHOU"
Write-Host "`nOK. Acesse https://confexplux.ccstecno.com.br"
