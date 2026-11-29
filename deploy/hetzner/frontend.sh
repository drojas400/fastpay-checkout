#!/usr/bin/env bash
# Builds the frontend and uploads it to the Hetzner server, together with the
# Nginx security headers snippet (its CSP is generated from the git-ignored
# deploy/.env.production, so the payment provider host is not in the repo).
#
#   ./deploy/hetzner/frontend.sh            # run from the repository root, on the Mac
#
# Then, on the server, follow the printed commands.
set -euo pipefail

SERVER="${SERVER:-drojas@5.75.128.241}"
ENV_FILE="deploy/.env.production"
OUT="deploy/hetzner/out"          # git-ignored build output

payment_url=$(grep -E '^PAYMENT_API_URL=' "$ENV_FILE" | cut -d= -f2-)
payment_origin=$(python3 -c 'import sys,urllib.parse as u; p=u.urlparse(sys.argv[1]); print(f"{p.scheme}://{p.netloc}")' "$payment_url")

echo "==> Building the frontend"
(cd frontend && npm ci && VITE_API_URL=/api/v1 npm run build)

echo "==> Generating the security headers snippet"
rm -rf "$OUT" && mkdir -p "$OUT"
cat > "$OUT/fastpay-security-headers.conf" <<CONF
add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;
add_header X-Content-Type-Options "nosniff" always;
add_header X-Frame-Options "DENY" always;
add_header Referrer-Policy "strict-origin-when-cross-origin" always;
add_header Permissions-Policy "camera=(), microphone=(), geolocation=(), payment=()" always;
add_header Content-Security-Policy "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'self' ${payment_origin}; frame-ancestors 'none'; form-action 'self'; base-uri 'self'; object-src 'none'; upgrade-insecure-requests" always;
CONF

echo "==> Uploading to $SERVER:~/apps/fastpay/web"
ssh "$SERVER" 'mkdir -p ~/apps/fastpay/web'
rsync -a --delete frontend/dist/ "$SERVER:~/apps/fastpay/web/dist/"
rsync -a "$OUT/fastpay-security-headers.conf" deploy/nginx/fastpay-app.conf "$SERVER:~/apps/fastpay/web/"

cat <<'NEXT'

==> Uploaded. Now, on the server:

  sudo mkdir -p /var/www/fastpay
  sudo rsync -a --delete ~/apps/fastpay/web/dist/ /var/www/fastpay/
  sudo cp ~/apps/fastpay/web/fastpay-security-headers.conf /etc/nginx/snippets/
  # first time only:
  sudo cp ~/apps/fastpay/web/fastpay-app.conf /etc/nginx/sites-available/fastpay-app.conf
  sudo ln -sf /etc/nginx/sites-available/fastpay-app.conf /etc/nginx/sites-enabled/fastpay-app.conf
  sudo nginx -t && sudo systemctl reload nginx
  sudo certbot --nginx -d fastpay.drojas400.com      # first time only
NEXT
