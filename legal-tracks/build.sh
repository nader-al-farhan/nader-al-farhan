#!/usr/bin/env bash
# يبني ملف HTML واحدًا مستقلًا من المصادر
set -euo pipefail
cd "$(dirname "$0")"
{
  cat src/head.html
  echo '<script>'
  echo '(() => {'
  cat src/core.js src/views1.js src/views2.js src/views3.js src/views4.js src/ai.js src/intel.js src/boot.js
  echo '})();'
  echo '</script>'
  echo '</body>'
  echo '</html>'
} > index.html
echo "built index.html ($(wc -c < index.html) bytes)"
