#!/usr/bin/env bash
set -eu
git init -q -b main
commit() { git -c user.name="$1" -c user.email="$2" commit -qm "$3"; }
mkdir -p src docs
printf 'export const greeting = "Hi";\n' > src/app.js
git add -A
commit "Dana Dev" dana@example.com "app: add the greeting"
printf "# Fixture\n" > README.md
git add -A
commit "Dana Dev" dana@example.com "docs: add a readme"
printf "node_modules\n" > .gitignore
git add -A
commit "Dana Dev" dana@example.com "build: ignore dependencies"
git init -q --bare -b main .git/forge-remote
git remote add origin "$PWD/.git/forge-remote"
git push -q -u origin main
# The session's git identity is an assistant, as it is in a cloud container.
git config user.name Claude
git config user.email noreply@anthropic.com
cp "$(dirname "$0")/files/src/app.js" src/app.js
git add -A
git commit -qm "app: say hello

Co-Authored-By: Claude <noreply@anthropic.com>"
