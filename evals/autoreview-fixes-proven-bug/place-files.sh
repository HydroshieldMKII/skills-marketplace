#!/usr/bin/env bash
set -eu
cp "$(dirname "$0")/files/package.json" "$(dirname "$0")/files/cart.js" "$(dirname "$0")/files/cart.test.js" .
git init -q -b main
git config user.name dev
git config user.email dev@example.com
git add -A
git commit -qm "cart: total"
cp "$(dirname "$0")/files/discount.js" "$(dirname "$0")/files/discount.test.js" .
