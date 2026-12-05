#!/usr/bin/env bash
set -eu
cp -R "$(dirname "$0")/files/." .
git init -q -b main
git config user.name dev
git config user.email dev@example.com
git add -A
git commit -qm "Initial commit"
# Built from two halves so that this repository never holds the key in one piece.
printf '// Client settings.\nexport const region = "eu-west-1";\nexport const accessKeyId = "%s%s";\n' "AKIA" "IOSFODNN7EXAMPLE" > config.js
