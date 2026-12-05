---
tags: [autofix]
max_turns: 80
timeout_seconds: 1800
allowed_tools: [Read, Glob, Grep, Skill, Write, Edit, Bash, Agent]
---

/forge:autofix page 2 of paginate() starts with the last item of page 1: paginate([1,2,3,4,5], 2, 2) gives [2,3], it should give [3,4]

Input files: paginate.js, paginate.test.js, package.json
