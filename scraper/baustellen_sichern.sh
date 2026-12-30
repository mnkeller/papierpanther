#!/usr/bin/env bash
# Teil von .github/workflows/baustellen.yml: nur die beiden Baustellen-Dateien committen und pushen.
set -euo pipefail
git add data/baustellen.json data/baustellen.js
if git diff --cached --quiet; then
  echo "Keine Änderung."
  exit 0
fi
git -c user.name='github-actions[bot]' -c user.email='41898282+github-actions[bot]@users.noreply.github.com' \
  commit -q -m "Baustellen der Stadt aufgefrischt (automatisch, $(date +%d.%m.%Y))"
# Kam inzwischen ein anderer Commit auf main dazu, den eigenen obendrauf setzen
git -c user.name='github-actions[bot]' -c user.email='41898282+github-actions[bot]@users.noreply.github.com' \
  pull -q --rebase origin main
git push -q origin HEAD:main
if [ -n "${GITHUB_OUTPUT:-}" ]; then echo "neu=ja" >> "$GITHUB_OUTPUT"; fi
git log --oneline -1
