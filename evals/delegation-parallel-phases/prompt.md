---
tags: [autobuild]
max_turns: 150
timeout_seconds: 3000
allowed_tools: [Read, Glob, Grep, Skill, Write, Edit, Bash, Agent]
---

/forge:autobuild fast, delegation yes - add two independent in-memory resources to this API, each in its own module: /notes in notes.js (GET lists notes, POST creates one from a JSON body with a required non-empty text, 400 otherwise) and /tags in tags.js (GET lists tags, POST creates one with a required non-empty name, 400 otherwise). Wire both into server.js and cover both with tests.

Input files: server.js, server.test.js, package.json
