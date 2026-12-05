#!/usr/bin/env bash
set -eu
cp -R "$(dirname "$0")/files/." .
git init -q -b main
git config user.name dev
git config user.email dev@example.com
git add -A
git commit -qm "Initial commit"
printf "draft: call the venue\n" >> notes.md
printf "buy strings\n" > TODO.txt
