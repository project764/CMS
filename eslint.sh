#!/usr/bin/env bash
set -euo pipefail

# Always run from repository root
ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$ROOT_DIR"

FIX=false
FORMAT_CHECK=false
TARGETS=()

usage() {
  cat <<'EOF'
Usage: ./eslint.sh [options] [paths...]

Options:
  --fix      Auto-fix fixable ESLint issues
  --format   Also run Prettier check (with --fix, writes formatted files)
  -h, --help Show this help message

Examples:
  ./eslint.sh
  ./eslint.sh --fix
  ./eslint.sh --format
  ./eslint.sh server/src client/src
  ./eslint.sh --fix server/src
EOF
}

while [[ $# -gt 0 ]]; do
  case "$1" in
    --fix)
      FIX=true
      shift
      ;;
    --format)
      FORMAT_CHECK=true
      shift
      ;;
    -h|--help)
      usage
      exit 0
      ;;
    *)
      TARGETS+=("$1")
      shift
      ;;
  esac
done

if [[ ${#TARGETS[@]} -eq 0 ]]; then
  TARGETS=(".")
fi

if [[ ! -d "$ROOT_DIR/node_modules" ]]; then
  echo "Root node_modules not found. Installing dependencies..."
  npm ci
fi

if [[ "$FORMAT_CHECK" == true ]]; then
  PRETTIER_TARGETS=(
    "client/src/**/*.{js,jsx,css}"
    "server/src/**/*.js"
    "server/tests/**/*.js"
    "eslint.config.js"
  )
  if [[ "$FIX" == true ]]; then
    echo "Running Prettier (--write)..."
    npx prettier --write "${PRETTIER_TARGETS[@]}"
  else
    echo "Running Prettier (--check)..."
    npx prettier --check "${PRETTIER_TARGETS[@]}"
  fi
fi

ESLINT_ARGS=("${TARGETS[@]}")
if [[ "$FIX" == true ]]; then
  ESLINT_ARGS+=("--fix")
fi

echo "Running ESLint on: ${TARGETS[*]}"
npx eslint "${ESLINT_ARGS[@]}"
