#!/usr/bin/env bash
# Deploys Lumen LMS to Cloud Run on project gdp-event-xtjfg7.
#
# Run from the project root in Google Cloud Shell (gcloud is preinstalled there):
#   DATABASE_URL="libsql://…" DATABASE_AUTH_TOKEN="…" LUMEN_AI_API_KEY="…" bash scripts/deploy-cloud-run.sh
#
# The Dockerfile in the repo is used for the build, so nothing is needed locally.
set -euo pipefail

PROJECT="${GCP_PROJECT:-gdp-event-xtjfg7}"
REGION="${GCP_REGION:-asia-south1}"
SERVICE="${SERVICE:-lumen-lms}"

: "${DATABASE_URL:?Set DATABASE_URL to the libsql:// Turso URL}"
: "${DATABASE_AUTH_TOKEN:?Set DATABASE_AUTH_TOKEN to the Turso token}"

gcloud config set project "$PROJECT"
gcloud services enable run.googleapis.com cloudbuild.googleapis.com artifactregistry.googleapis.com

ENV_VARS="DATABASE_URL=${DATABASE_URL},DATABASE_AUTH_TOKEN=${DATABASE_AUTH_TOKEN}"
if [[ -n "${LUMEN_AI_API_KEY:-}" ]]; then
  ENV_VARS+=",LUMEN_AI_API_KEY=${LUMEN_AI_API_KEY}"
  ENV_VARS+=",LUMEN_AI_BASE_URL=${LUMEN_AI_BASE_URL:-https://api.openai.com/v1}"
  ENV_VARS+=",LUMEN_AI_MODEL=${LUMEN_AI_MODEL:-gpt-4o-mini}"
else
  echo "note: LUMEN_AI_API_KEY is empty — /mentor will show its 'AI not configured' state"
fi

gcloud run deploy "$SERVICE" \
  --source . \
  --region "$REGION" \
  --allow-unauthenticated \
  --memory 1Gi \
  --cpu 1 \
  --timeout 60 \
  --set-env-vars "$ENV_VARS" \
  --quiet

echo "Service URL: $(gcloud run services describe "$SERVICE" --region "$REGION" --format 'value(status.url)')"
