#!/bin/sh
# Activa el hook versionado de DEL 27 (.githooks/pre-commit) en este clon.
set -eu

ROOT=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
cd "$ROOT"

chmod +x .githooks/pre-commit scripts/install-hooks.sh
git config core.hooksPath .githooks

if command -v gitleaks >/dev/null 2>&1; then
  echo "Gitleaks detectado: $(gitleaks version 2>/dev/null || echo instalado)"
else
  echo "Aviso: Gitleaks no está instalado todavía."
  echo "Instálalo antes de commitear, por ejemplo: sudo pacman -S gitleaks (Arch/Garuda)"
  echo "o descarga el binario desde https://github.com/gitleaks/gitleaks/releases"
fi

echo "Hook activado: cada commit ejecutará 'gitleaks protect --staged --redact --verbose'."
echo "Verificación: echo \"ghp_test123\" > test.txt && git add test.txt && git commit -m \"test\" (debe fallar)."
