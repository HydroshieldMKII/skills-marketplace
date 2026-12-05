---
tags: [autofix]
max_turns: 80
timeout_seconds: 1800
allowed_tools: [Read, Glob, Grep, Skill, Write, Edit, Bash, Agent]
---

/forge:autofix slugify("Rock & Roll") gives "rock---roll", it should give "rock-roll"

Input files: slugify.js, slugify.test.js, package.json
