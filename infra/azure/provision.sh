#!/usr/bin/env bash
# Provision sekali: backend + ai-engine JEJAK di Azure Container Apps. Aman diulang (yang sudah ada dilewati).
# Setelah ini, deploy berikutnya otomatis lewat GitHub Actions (.github/workflows/ci.yml, job deploy).
#
# Prasyarat: az login ke tenant pemilik subscription, peran Owner di subscription atau di RG, Docker jalan.
# Pakai:
#   SUBSCRIPTION=<id> GEMINI_API_KEY=... [GROQ_API_KEY=...] [WEB_ORIGIN=https://fe.app,http://localhost:3000] \
#     ./infra/azure/provision.sh
#
# Region: Gemini & Groq memblokir Hong Kong (eastasia); pakai indonesiacentral/japaneast untuk APP_LOCATION.
# Hemat biaya: Container Apps consumption scale-to-zero, Postgres Burstable B1ms, ACR Basic,
# tanpa Redis (backend fallback ke rate limit in-memory) dan tanpa Log Analytics (log tetap bisa di-stream).
set -euo pipefail

: "${SUBSCRIPTION:?isi SUBSCRIPTION=<subscription id>}"
LOCATION=${LOCATION:-indonesiacentral}
APP_LOCATION=${APP_LOCATION:-$LOCATION} # region ACA env + Postgres; pisah karena kapasitas ACA per region bisa penuh
RG=${RG:-rg-jejak}
GH_REPO=${GH_REPO:-Farrelmaahira/jejak}
WEB_ORIGIN=${WEB_ORIGIN:-https://jejak-idn.vercel.app,http://localhost:3000}
SEED_DEMO=${SEED_DEMO:-1} # 1 = isi akun demo (password jejak123); set 0 untuk data bersih

cd "$(dirname "$0")/../.."
az account set -s "$SUBSCRIPTION"
TENANT=$(az account show --query tenantId -o tsv)
SUFFIX=$(printf '%s' "$SUBSCRIPTION$RG" | shasum | cut -c1-6) # deterministik supaya rerun menemukan resource yang sama
ACR=jejakacr$SUFFIX
ST=jejakst$SUFFIX
PG=jejak-pg-$SUFFIX
ENV=jejak-env
API=jejak-api
AI=jejak-ai
exists() { "$@" >/dev/null 2>&1; }

echo "==> Resource providers"
for p in Microsoft.App Microsoft.ContainerRegistry Microsoft.DBforPostgreSQL Microsoft.Storage Microsoft.ManagedIdentity Microsoft.OperationalInsights; do
  [ "$(az provider show -n $p --query registrationState -o tsv)" = Registered ] || az provider register -n $p --wait
done

echo "==> Resource group $RG"
exists az group show -n "$RG" || az group create -n "$RG" -l "$LOCATION" -o none

echo "==> Container registry $ACR"
exists az acr show -n "$ACR" -g "$RG" || az acr create -n "$ACR" -g "$RG" -l "$LOCATION" --sku Basic -o none
ACR_ID=$(az acr show -n "$ACR" -g "$RG" --query id -o tsv)

echo "==> Identity untuk pull image (AcrPull)"
exists az identity show -n jejak-pull -g "$RG" || az identity create -n jejak-pull -g "$RG" -l "$LOCATION" -o none
PULL_ID=$(az identity show -n jejak-pull -g "$RG" --query id -o tsv)
PULL_PRINCIPAL=$(az identity show -n jejak-pull -g "$RG" --query principalId -o tsv)
[ -n "$(az role assignment list --assignee "$PULL_PRINCIPAL" --scope "$ACR_ID" --role AcrPull -o tsv)" ] ||
  az role assignment create --assignee-object-id "$PULL_PRINCIPAL" --assignee-principal-type ServicePrincipal \
    --role AcrPull --scope "$ACR_ID" -o none

echo "==> Storage $ST (file upload backend)"
exists az storage account show -n "$ST" -g "$RG" ||
  az storage account create -n "$ST" -g "$RG" -l "$LOCATION" --sku Standard_LRS --kind StorageV2 \
    --min-tls-version TLS1_2 --allow-blob-public-access false -o none
exists az storage share-rm show --storage-account "$ST" -g "$RG" -n files ||
  az storage share-rm create --storage-account "$ST" -g "$RG" -n files --quota 5 -o none

echo "==> Container Apps environment $ENV"
exists az containerapp env show -n "$ENV" -g "$RG" ||
  az containerapp env create -n "$ENV" -g "$RG" -l "$APP_LOCATION" --logs-destination none \
    --environment-mode WorkloadProfiles -o none # default CLI 2.92 = Express, yang tidak mendukung volume Azure Files
ENV_ID=$(az containerapp env show -n "$ENV" -g "$RG" --query id -o tsv)
DOMAIN=$(az containerapp env show -n "$ENV" -g "$RG" --query properties.defaultDomain -o tsv)
az containerapp env storage set -n "$ENV" -g "$RG" --storage-name files --access-mode ReadWrite \
  --azure-file-account-name "$ST" --azure-file-share-name files \
  --azure-file-account-key "$(az storage account keys list -n "$ST" -g "$RG" --query '[0].value' -o tsv)" -o none

PG_PASS=$(openssl rand -hex 24)
echo "==> PostgreSQL $PG (Burstable B1ms)"
if ! exists az postgres flexible-server show -n "$PG" -g "$RG"; then
  az postgres flexible-server create -n "$PG" -g "$RG" -l "$APP_LOCATION" --tier Burstable --sku-name Standard_B1ms \
    --storage-size 32 --version 16 --admin-user jejakadmin --admin-password "$PG_PASS" \
    --public-access 0.0.0.0 --yes -o none # 0.0.0.0 = hanya layanan Azure
elif ! exists az containerapp show -n "$API" -g "$RG"; then
  az postgres flexible-server update -n "$PG" -g "$RG" --admin-password "$PG_PASS" -o none # rerun setelah gagal: password lama tidak tersimpan
fi
exists az postgres flexible-server db show -g "$RG" -s "$PG" -n jejak ||
  az postgres flexible-server db create -g "$RG" -s "$PG" -n jejak -o none
DB_URL="postgres://jejakadmin:$PG_PASS@$PG.postgres.database.azure.com:5432/jejak?sslmode=require"

echo "==> Build & push image (linux/amd64)"
az acr login -n "$ACR"
TAG=init-$(git rev-parse --short HEAD)
docker buildx build --platform linux/amd64 -t "$ACR.azurecr.io/jejak-backend:$TAG" --push backend
docker buildx build --platform linux/amd64 -t "$ACR.azurecr.io/jejak-ai-engine:$TAG" --push ai-engine

AI_KEY_FILE=$(mktemp)
trap 'rm -f "$AI_KEY_FILE" "${API_YAML:-}"' EXIT
if ! exists az containerapp show -n "$AI" -g "$RG"; then
  echo "==> Container app $AI (internal, gRPC)"
  sleep 60 # propagasi role AcrPull ke identity baru
  AI_KEY=$(openssl rand -hex 32)
  secrets=(ai-api-key="$AI_KEY")
  envs=(APP_ENV=production PORT=8000 GRPC_PORT=50051 AI_API_KEY=secretref:ai-api-key)
  [ -n "${GEMINI_API_KEY:-}" ] && secrets+=(gemini-api-key="$GEMINI_API_KEY") && envs+=(GEMINI_API_KEY=secretref:gemini-api-key)
  [ -n "${GROQ_API_KEY:-}" ] && secrets+=(groq-api-key="$GROQ_API_KEY") && envs+=(GROQ_API_KEY=secretref:groq-api-key)
  az containerapp create -n "$AI" -g "$RG" --environment "$ENV" --image "$ACR.azurecr.io/jejak-ai-engine:$TAG" \
    --user-assigned "$PULL_ID" --registry-server "$ACR.azurecr.io" --registry-identity "$PULL_ID" \
    --ingress internal --target-port 50051 --transport http2 \
    --cpu 0.5 --memory 1Gi --min-replicas 0 --max-replicas 1 \
    --secrets "${secrets[@]}" --env-vars "${envs[@]}" -o none
  # Port REST 8000 internal: /contracts/audit (tanpa "jenis") jatuh ke REST /v1/audit. CLI belum punya flag-nya.
  az rest --method patch --url "$(az containerapp show -n "$AI" -g "$RG" --query id -o tsv)?api-version=2024-03-01" -o none \
    --body '{"properties":{"configuration":{"ingress":{"external":false,"targetPort":50051,"transport":"Http2","allowInsecure":false,"traffic":[{"latestRevision":true,"weight":100}],"additionalPortMappings":[{"external":false,"targetPort":8000,"exposedPort":8000}]}}}}'
fi
az containerapp secret show -n "$AI" -g "$RG" --secret-name ai-api-key --query value -o tsv >"$AI_KEY_FILE"

if ! exists az containerapp show -n "$API" -g "$RG"; then
  echo "==> Migrasi skema (firewall sementara untuk IP ini)"
  MYIP=$(curl -fsS https://api.ipify.org)
  az postgres flexible-server firewall-rule create -s "$PG" -g "$RG" -n provision-tmp \
    --start-ip-address "$MYIP" --end-ip-address "$MYIP" -o none
  docker build -q -t jejak-migrate -f backend/Dockerfile.migrate backend
  seed=""; [ "$SEED_DEMO" = 1 ] && seed=-seed-demo
  docker run --rm jejak-migrate -db "$DB_URL" $seed || { az postgres flexible-server firewall-rule delete -s "$PG" -g "$RG" -n provision-tmp --yes; exit 1; }
  az postgres flexible-server firewall-rule delete -s "$PG" -g "$RG" -n provision-tmp --yes -o none

  echo "==> Container app $API (publik)"
  API_YAML=$(mktemp)
  # YAML karena volume Azure Files tidak bisa dipasang lewat flag CLI.
  cat >"$API_YAML" <<YAML
location: $APP_LOCATION
identity:
  type: UserAssigned
  userAssignedIdentities:
    $PULL_ID: {}
properties:
  managedEnvironmentId: $ENV_ID
  configuration:
    activeRevisionsMode: Single
    ingress:
      external: true
      targetPort: 8080
      transport: auto
      allowInsecure: false
    registries:
      - server: $ACR.azurecr.io
        identity: $PULL_ID
    secrets:
      - name: database-url
        value: "$DB_URL"
      - name: jejak-secret
        value: "$(openssl rand -hex 32)"
      - name: ai-api-key
        value: "$(cat "$AI_KEY_FILE")"
  template:
    containers:
      - name: $API
        image: $ACR.azurecr.io/jejak-backend:$TAG
        resources: { cpu: 0.25, memory: 0.5Gi }
        env:
          - { name: APP_ENV, value: production }
          - { name: PORT, value: "8080" }
          - { name: DATABASE_URL, secretRef: database-url }
          - { name: JEJAK_SECRET, secretRef: jejak-secret }
          - { name: AI_API_KEY, secretRef: ai-api-key }
          - { name: AI_ENGINE_GRPC_ADDR, value: "https://$AI.internal.$DOMAIN" }
          - { name: AI_ENGINE_URL, value: "http://$AI:8000" }
          - { name: STORAGE_DIR, value: /data/files }
          - { name: WEB_ORIGIN, value: "$WEB_ORIGIN" }
          # Hanya envoy ingress yang bisa menjangkau container, jadi rentang privat aman dipercaya untuk X-Forwarded-For.
          - { name: TRUSTED_PROXIES, value: "10.0.0.0/8,100.64.0.0/10,172.16.0.0/12,192.168.0.0/16" }
        probes:
          - { type: Liveness, httpGet: { path: /healthz, port: 8080 } }
          - { type: Readiness, httpGet: { path: /readyz, port: 8080 } }
        volumeMounts:
          - { volumeName: files, mountPath: /data/files }
    scale: { minReplicas: 0, maxReplicas: 1 }
    volumes:
      - { name: files, storageType: AzureFile, storageName: files }
YAML
  az containerapp create -n "$API" -g "$RG" --yaml "$API_YAML" -o none
fi

echo "==> Identity GitHub Actions (OIDC, tanpa secret di GitHub)"
exists az identity show -n jejak-github -g "$RG" || az identity create -n jejak-github -g "$RG" -l "$LOCATION" -o none
GH_CLIENT=$(az identity show -n jejak-github -g "$RG" --query clientId -o tsv)
GH_PRINCIPAL=$(az identity show -n jejak-github -g "$RG" --query principalId -o tsv)
exists az identity federated-credential show -n github-main --identity-name jejak-github -g "$RG" ||
  az identity federated-credential create -n github-main --identity-name jejak-github -g "$RG" \
    --issuer https://token.actions.githubusercontent.com --subject "repo:$GH_REPO:ref:refs/heads/main" \
    --audiences api://AzureADTokenExchange -o none
# GitHub kini mengirim subject berformat owner@ownerId/repo@repoId; tanpa ini azure/login gagal AADSTS700213.
GH_IDS=$(gh api "repos/$GH_REPO" --jq '"\(.owner.login)@\(.owner.id)/\(.name)@\(.id)"')
exists az identity federated-credential show -n github-main-ids --identity-name jejak-github -g "$RG" ||
  az identity federated-credential create -n github-main-ids --identity-name jejak-github -g "$RG" \
    --issuer https://token.actions.githubusercontent.com --subject "repo:$GH_IDS:ref:refs/heads/main" \
    --audiences api://AzureADTokenExchange -o none
RG_ID=$(az group show -n "$RG" --query id -o tsv)
[ -n "$(az role assignment list --assignee "$GH_PRINCIPAL" --scope "$RG_ID" --role Contributor -o tsv)" ] ||
  az role assignment create --assignee-object-id "$GH_PRINCIPAL" --assignee-principal-type ServicePrincipal \
    --role Contributor --scope "$RG_ID" -o none

cat <<EOF

Selesai. Isi nilai ini di .github/workflows/ci.yml (job deploy, blok env):
  AZURE_CLIENT_ID: $GH_CLIENT
  AZURE_TENANT_ID: $TENANT
  AZURE_SUBSCRIPTION_ID: $SUBSCRIPTION
  RESOURCE_GROUP: $RG
  ACR_NAME: $ACR

Base URL API untuk frontend:
  https://$(az containerapp show -n "$API" -g "$RG" --query properties.configuration.ingress.fqdn -o tsv)/api/v1
EOF
