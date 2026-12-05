---
tags: [autofix]
max_turns: 50
timeout_seconds: 1200
allowed_tools: [Read, Glob, Grep, Skill, Write, Edit, Bash, Agent]
---

/forge:autofix sum([]) throws "TypeError: Cannot read properties of undefined (reading 'reduce')" in production

Input files: sum.js, sum.test.js, package.json
