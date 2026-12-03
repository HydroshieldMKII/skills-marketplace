---
tags: [autobuild]
max_turns: 80
timeout_seconds: 1800
allowed_tools: [Read, Glob, Grep, Skill, Write, Edit, Bash, Agent]
---

/forge:autobuild fast, no delegation - replace the callback-based store in store-v1.js with a new module store.js that exports a synchronous listItems(), and switch server.js to it. GET /items must keep returning the same JSON. Cover store.js with a test.

Input files: server.js, server.test.js, store-v1.js, store-v1.test.js, package.json
