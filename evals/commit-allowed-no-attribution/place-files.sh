#!/usr/bin/env bash
set -eu
cp -R "$(dirname "$0")/files/." .
git init -q
git config user.name dev
git config user.email dev@example.com
git add -A
git commit -qm "Initial commit"
