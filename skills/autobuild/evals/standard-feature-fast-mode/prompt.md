---
tags: [autobuild]
max_turns: 120
timeout_seconds: 2400
allowed_tools: [Read, Glob, Grep, Skill, Write, Edit, Bash, Agent]
---

/forge:autobuild fast, no agent tiering - add a GET /health endpoint to this API that returns status ok and the process uptime in seconds, with a test

Input files: server.js, server.test.js, package.json
