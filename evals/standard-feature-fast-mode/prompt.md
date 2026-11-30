---
tags: [autobuild]
max_turns: 120
timeout_seconds: 2400
allowed_tools: [Read, Glob, Grep, Skill, Write, Edit, Bash, Agent]
---

/forge:autobuild fast, no agent tiering - add an in-memory todos resource to this API: GET /todos lists them, POST /todos creates one from a JSON body with a required non-empty title (400 otherwise), DELETE /todos/:id removes one (404 if missing). Cover it with tests.

Input files: server.js, server.test.js, package.json
