#!/usr/bin/env bash
# Frontend on AWS: private S3 bucket + CloudFront (HTTPS, security headers).
# CloudFront also routes /api/* to the backend, so the browser sees a single
# origin (no CORS) and every request is HTTPS.
#
#   ./deploy/aws/frontend.sh setup    # once: bucket, OAC, headers policy, distribution
#   ./deploy/aws/frontend.sh deploy   # build, upload and invalidate the cache
#
# Requires: AWS CLI v2 with credentials, Node.js. Run from the repository root.
set -euo pipefail

API_DOMAIN="${API_DOMAIN:-fastpay-api.drojas400.com}"
STATE_FILE="deploy/aws/.state"            # created IDs (git-ignored)
ENV_FILE="deploy/.env.production"         # used only to read the payment API origin

# Managed CloudFront policies (AWS-provided IDs)
CACHING_OPTIMIZED="658327ea-f89d-4fab-a63d-7e88639e58f6"
CACHING_DISABLED="4135ea2d-6df8-44a3-9df3-4b5a84be39ad"
ALL_VIEWER_EXCEPT_HOST="b689b0a8-53d0-40ab-baf2-68738e2966ac"

log() { printf '\n==> %s\n' "$*"; }
state_get() { [ -f "$STATE_FILE" ] && grep -E "^$1=" "$STATE_FILE" | cut -d= -f2- || true; }
state_set() { touch "$STATE_FILE"; grep -v -E "^$1=" "$STATE_FILE" > "$STATE_FILE.tmp" || true; echo "$1=$2" >> "$STATE_FILE.tmp"; mv "$STATE_FILE.tmp" "$STATE_FILE"; }

payment_origin() {
  # The browser tokenizes the card directly with the payment provider, so the
  # CSP must allow it. Read from the (git-ignored) production env file.
  local url
  url=$(grep -E '^PAYMENT_API_URL=' "$ENV_FILE" | cut -d= -f2-)
  [ -n "$url" ] || { echo "PAYMENT_API_URL not found in $ENV_FILE" >&2; exit 1; }
  python3 -c 'import sys,urllib.parse as u; p=u.urlparse(sys.argv[1]); print(f"{p.scheme}://{p.netloc}")' "$url"
}

setup() {
  local account bucket oac_id headers_id dist_id dist_arn domain
  account=$(aws sts get-caller-identity --query Account --output text)
  bucket="fastpay-checkout-${account}"

  log "S3 bucket $bucket (private, encrypted, no public access)"
  if ! aws s3api head-bucket --bucket "$bucket" 2>/dev/null; then
    aws s3api create-bucket --bucket "$bucket" --region us-east-1 >/dev/null
  fi
  aws s3api put-public-access-block --bucket "$bucket" --public-access-block-configuration \
    BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true
  aws s3api put-bucket-ownership-controls --bucket "$bucket" \
    --ownership-controls 'Rules=[{ObjectOwnership=BucketOwnerEnforced}]'
  aws s3api put-bucket-encryption --bucket "$bucket" --server-side-encryption-configuration \
    '{"Rules":[{"ApplyServerSideEncryptionByDefault":{"SSEAlgorithm":"AES256"}}]}'
  state_set BUCKET "$bucket"

  log "Origin Access Control (only CloudFront can read the bucket)"
  oac_id=$(aws cloudfront list-origin-access-controls \
    --query "OriginAccessControlList.Items[?Name=='fastpay-oac'].Id | [0]" --output text)
  if [ "$oac_id" = "None" ] || [ -z "$oac_id" ]; then
    oac_id=$(aws cloudfront create-origin-access-control --origin-access-control-config \
      'Name=fastpay-oac,SigningProtocol=sigv4,SigningBehavior=always,OriginAccessControlOriginType=s3' \
      --query OriginAccessControl.Id --output text)
  fi
  state_set OAC_ID "$oac_id"

  log "Security headers policy (HSTS, CSP, frame, nosniff, referrer)"
  local csp
  csp="default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; font-src 'self'; connect-src 'self' $(payment_origin); frame-ancestors 'none'; form-action 'self'; base-uri 'self'; object-src 'none'; upgrade-insecure-requests"
  cat > /tmp/fastpay-headers.json <<JSON
{
  "Name": "fastpay-security-headers",
  "Comment": "Security headers for the FastPay frontend",
  "SecurityHeadersConfig": {
    "StrictTransportSecurity": { "Override": true, "AccessControlMaxAgeSec": 31536000, "IncludeSubdomains": true, "Preload": false },
    "ContentTypeOptions": { "Override": true },
    "FrameOptions": { "Override": true, "FrameOption": "DENY" },
    "ReferrerPolicy": { "Override": true, "ReferrerPolicy": "strict-origin-when-cross-origin" },
    "ContentSecurityPolicy": { "Override": true, "ContentSecurityPolicy": "$csp" }
  },
  "CustomHeadersConfig": {
    "Quantity": 1,
    "Items": [{ "Header": "Permissions-Policy", "Value": "camera=(), microphone=(), geolocation=(), payment=()", "Override": true }]
  }
}
JSON
  headers_id=$(aws cloudfront list-response-headers-policies --type custom \
    --query "ResponseHeadersPolicyList.Items[?ResponseHeadersPolicy.ResponseHeadersPolicyConfig.Name=='fastpay-security-headers'].ResponseHeadersPolicy.Id | [0]" \
    --output text)
  if [ "$headers_id" = "None" ] || [ -z "$headers_id" ]; then
    headers_id=$(aws cloudfront create-response-headers-policy \
      --response-headers-policy-config file:///tmp/fastpay-headers.json \
      --query ResponseHeadersPolicy.Id --output text)
  fi
  state_set HEADERS_ID "$headers_id"

  dist_id=$(state_get DIST_ID)
  if [ -z "$dist_id" ]; then
    log "CloudFront distribution (S3 for the app, $API_DOMAIN for /api/*)"
    cat > /tmp/fastpay-dist.json <<JSON
{
  "CallerReference": "fastpay-$(date +%s)",
  "Comment": "FastPay checkout",
  "Enabled": true,
  "DefaultRootObject": "index.html",
  "PriceClass": "PriceClass_100",
  "HttpVersion": "http2and3",
  "IsIPV6Enabled": true,
  "Origins": { "Quantity": 2, "Items": [
    {
      "Id": "app-s3",
      "DomainName": "${bucket}.s3.us-east-1.amazonaws.com",
      "OriginAccessControlId": "${oac_id}",
      "S3OriginConfig": { "OriginAccessIdentity": "" }
    },
    {
      "Id": "api",
      "DomainName": "${API_DOMAIN}",
      "CustomOriginConfig": {
        "HTTPPort": 80, "HTTPSPort": 443, "OriginProtocolPolicy": "https-only",
        "OriginSslProtocols": { "Quantity": 1, "Items": ["TLSv1.2"] },
        "OriginReadTimeout": 30, "OriginKeepaliveTimeout": 5
      }
    }
  ]},
  "DefaultCacheBehavior": {
    "TargetOriginId": "app-s3",
    "ViewerProtocolPolicy": "redirect-to-https",
    "Compress": true,
    "CachePolicyId": "${CACHING_OPTIMIZED}",
    "ResponseHeadersPolicyId": "${headers_id}",
    "AllowedMethods": { "Quantity": 2, "Items": ["GET", "HEAD"], "CachedMethods": { "Quantity": 2, "Items": ["GET", "HEAD"] } }
  },
  "CacheBehaviors": { "Quantity": 1, "Items": [
    {
      "PathPattern": "/api/*",
      "TargetOriginId": "api",
      "ViewerProtocolPolicy": "https-only",
      "Compress": true,
      "CachePolicyId": "${CACHING_DISABLED}",
      "OriginRequestPolicyId": "${ALL_VIEWER_EXCEPT_HOST}",
      "AllowedMethods": { "Quantity": 7, "Items": ["GET", "HEAD", "OPTIONS", "PUT", "POST", "PATCH", "DELETE"],
        "CachedMethods": { "Quantity": 2, "Items": ["GET", "HEAD"] } }
    }
  ]}
}
JSON
    read -r dist_id dist_arn domain < <(aws cloudfront create-distribution \
      --distribution-config file:///tmp/fastpay-dist.json \
      --query 'Distribution.[Id,ARN,DomainName]' --output text)
    state_set DIST_ID "$dist_id"
    state_set DIST_ARN "$dist_arn"
    state_set DOMAIN "$domain"
  fi
  dist_arn=$(state_get DIST_ARN)

  log "Bucket policy: allow reads only from this distribution"
  cat > /tmp/fastpay-bucket-policy.json <<JSON
{
  "Version": "2012-10-17",
  "Statement": [{
    "Sid": "AllowCloudFrontOnly",
    "Effect": "Allow",
    "Principal": { "Service": "cloudfront.amazonaws.com" },
    "Action": "s3:GetObject",
    "Resource": "arn:aws:s3:::${bucket}/*",
    "Condition": { "StringEquals": { "AWS:SourceArn": "${dist_arn}" } }
  }]
}
JSON
  aws s3api put-bucket-policy --bucket "$bucket" --policy file:///tmp/fastpay-bucket-policy.json
  rm -f /tmp/fastpay-*.json

  log "Done. App URL: https://$(state_get DOMAIN) (the distribution takes a few minutes to deploy)"
}

deploy() {
  local bucket dist_id
  bucket=$(state_get BUCKET); dist_id=$(state_get DIST_ID)
  [ -n "$bucket" ] && [ -n "$dist_id" ] || { echo "Run '$0 setup' first." >&2; exit 1; }

  log "Building the frontend"
  (cd frontend && npm ci && VITE_API_URL=/api/v1 npm run build)

  log "Uploading: hashed assets cached for 1 year, index.html never cached"
  aws s3 sync frontend/dist "s3://$bucket" --delete \
    --exclude index.html --cache-control "public, max-age=31536000, immutable"
  aws s3 cp frontend/dist/index.html "s3://$bucket/index.html" \
    --cache-control "no-cache" --content-type "text/html; charset=utf-8"

  log "Invalidating the CloudFront cache"
  aws cloudfront create-invalidation --distribution-id "$dist_id" --paths "/index.html" "/" \
    --query Invalidation.Id --output text

  log "Deployed: https://$(state_get DOMAIN)"
}

case "${1:-}" in
  setup) setup ;;
  deploy) deploy ;;
  *) echo "Usage: $0 setup|deploy" >&2; exit 1 ;;
esac
