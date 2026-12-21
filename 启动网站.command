#!/bin/zsh
cd -- "${0:A:h}" || exit 1
export PATH="$PATH:/opt/homebrew/bin:/usr/local/bin:$HOME/.local/bin"
if ! command -v node >/dev/null; then
  echo "请安装 Node.js 22 或更新版本。"
  exit 1
fi
exec node scripts/local.mjs --open
