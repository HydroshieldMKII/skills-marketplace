#!/usr/bin/env node
// Deterministic checks and repairs for the ship skill.
//
//   ship.mjs preflight [--session <id>] [--author "Name <email>"] [--base <ref>] [--accept <finding id>]…
//       Prints one JSON report: the repository's state, who the author is, the commits
//       that are not on a remote yet, and findings. Exit 0 when nothing blocks, 2 when
//       something does. With --session, a pass is recorded so the push hook lets this
//       HEAD through.
//   ship.mjs clean --author "Name <email>" [--base <ref>] [--allow-pushed]
//       Rewrites the commits that are not on a remote yet: an assistant author or
//       committer becomes the given author, and attribution lines leave the messages.
//       Commits that need neither are left as they are.
//
// Run both from inside the repository.
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { recordPreflight } from "../../autobuild/scripts/run-state.mjs";

const SELF = fileURLToPath(import.meta.url);
const MB = 1024 * 1024;
const MAX_COMMITS = 300;

// An identity that belongs to a coding assistant or a bot, not to a person.
const ASSISTANT = /claude|anthropic|copilot|openai|chatgpt|codex|cursoragent|devin-ai|aider|\[bot\]|(^|[^a-z])bot([^a-z]|$)/i;
export const isAssistant = ({ name = "", email = "" }) => ASSISTANT.test(`${name} <${email}>`);

// A line that credits an assistant. A plain mention of a product in a subject is not one.
const ATTRIBUTION = [
  /^\s*(co-authored-by|signed-off-by|authored-by|assisted-by|generated-by)\s*:.*(claude|anthropic|copilot|openai|chatgpt|codex|cursoragent|devin|aider|\[bot\])/i,
  /\bgenerated (with|by)\b.*\b(claude|ai|copilot|chatgpt|codex|cursor|assistant|llm)\b/i,
  /^\s*claude-session\s*:/i,
  /claude\.ai\/code\/session/i,
  /🤖/u,
];
export const attributionLines = (message) => message.split("\n").filter((line) => ATTRIBUTION.some((re) => re.test(line)));
export const stripAttribution = (message) =>
  message
    .split("\n")
    .filter((line) => !ATTRIBUTION.some((re) => re.test(line)))
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

// Specific credential formats block; the generic assignment only warns, because test
// fixtures match it all the time.
const SECRETS = [
  ["private key", /-----BEGIN (?:RSA |EC |DSA |OPENSSH |PGP )?PRIVATE KEY/],
  ["AWS access key", /\bAKIA[0-9A-Z]{16}\b/],
  ["GitHub token", /\b(?:gh[pousr]_[A-Za-z0-9]{36,}|github_pat_[A-Za-z0-9_]{60,})\b/],
  ["Slack token", /\bxox[baprs]-[A-Za-z0-9-]{10,}/],
  ["Stripe live key", /\b[sr]k_live_[A-Za-z0-9]{16,}/],
  ["API key", /\bsk-(?:ant-|proj-)?[A-Za-z0-9_-]{32,}\b/],
  ["Google API key", /\bAIza[0-9A-Za-z_-]{35}\b/],
];
const GENERIC_SECRET = /\b(?:password|passwd|secret|api[_-]?key|token)\b\s*[:=]\s*['"][^'"\s]{12,}['"]/i;
const SENSITIVE_FILE = [
  /(^|\/)\.env(\.[\w-]+)?$/,
  /\.(pem|p12|pfx|key|keystore|jks)$/i,
  /(^|\/)id_(rsa|dsa|ecdsa|ed25519)$/,
  /(^|\/)\.aws\/credentials$/,
  /(^|\/)credentials\.json$/i,
];
const HARMLESS_ENV = /\.env\.(example|sample|template|dist|defaults)$/i;
export const isSensitiveFile = (path) => !HARMLESS_ENV.test(path) && SENSITIVE_FILE.some((re) => re.test(path));

// Blockers the user may accept after looking at them. Everything else must be fixed.
const ACCEPTABLE = /^(secret|file|conflict):/;

const parseIdentity = (text) => {
  const match = /^\s*(.+?)\s*<([^<>\s]+)>\s*$/.exec(text || "");
  if (!match) throw new Error('ship: --author must look like "Name <email>"');
  return { name: match[1], email: match[2] };
};
const show = ({ name, email }) => `${name} <${email}>`;

function gitFor(cwd) {
  const git = (args, options = {}) =>
    execFileSync("git", args, {
      cwd,
      encoding: "utf8",
      stdio: ["pipe", "pipe", "pipe"],
      maxBuffer: 1 << 28,
      ...options,
      env: { ...process.env, ...options.env },
    }).replace(/\n$/, "");
  const tryGit = (args, options) => {
    try {
      return git(args, options);
    } catch {
      return undefined;
    }
  };
  return { git, tryGit };
}

// The commits a push would publish, newest first.
function unpushed({ git }, base) {
  const remotes = git(["remote"]).split("\n").filter(Boolean);
  if (base) return { shas: git(["rev-list", `${base}..HEAD`]).split("\n").filter(Boolean), remotes };
  if (!remotes.length) return { shas: [], remotes, note: "no remote: pass --base <commit> to check the commits made after it" };
  return { shas: git(["rev-list", "HEAD", "--not", "--remotes"]).split("\n").filter(Boolean), remotes };
}

function commitInfo({ git }, sha) {
  const [an, ae, cn, ce, date, parents, ...message] = git(["log", "-1", "--format=%an%x00%ae%x00%cn%x00%ce%x00%aI%x00%P%x00%B", sha]).split("\0");
  return {
    sha,
    author: { name: an, email: ae },
    committer: { name: cn, email: ce },
    date,
    parents: parents.split(" ").filter(Boolean),
    message: message.join("\0").trim(),
  };
}

const needsCleaning = (commit) => isAssistant(commit.author) || isAssistant(commit.committer) || attributionLines(commit.message).length > 0;

// Scans what a commit adds. Never returns the matching text: a report must not repeat a secret.
function scanCommit({ git, tryGit }, sha, add) {
  for (const line of git(["diff-tree", "-r", "--no-commit-id", "--root", "--diff-filter=AM", sha]).split("\n").filter(Boolean)) {
    const [meta, path] = line.split("\t");
    const [, , , blob, status] = meta.split(" ");
    if (status === "A" && isSensitiveFile(path)) add("blocker", `file:${path}`, `${path} looks like a credentials file`, "leave it out of the commit, or ask the user");
    const size = Number(tryGit(["cat-file", "-s", blob]) || 0);
    if (size >= 100 * MB) add("blocker", `large:${path}`, `${path} is ${Math.round(size / MB)} MB: most hosts reject files of 100 MB or more`, "remove it from the commit");
    else if (size >= 5 * MB) add("warning", `large:${path}`, `${path} is ${Math.round(size / MB)} MB`, "check that it belongs in the repository");
  }
  let path = "";
  let lineNumber = 0;
  for (const line of git(["show", "--format=", "--unified=0", "--no-color", "--no-ext-diff", sha]).split("\n")) {
    if (line.startsWith("+++ ")) path = line.slice(4).replace(/^b\//, "");
    else if (line.startsWith("@@")) lineNumber = Number(/\+(\d+)/.exec(line)?.[1] || 1) - 1;
    else if (line.startsWith("+") && path) {
      lineNumber += 1;
      const text = line.slice(1, 2001);
      const kind = SECRETS.find(([, re]) => re.test(text))?.[0];
      if (kind) add("blocker", `secret:${path}:${lineNumber}`, `possible ${kind} at ${path}:${lineNumber}`, "ask the user; if it is real it must be removed and rotated");
      else if (GENERIC_SECRET.test(text)) add("warning", `secret:${path}:${lineNumber}`, `a hard-coded credential may be at ${path}:${lineNumber}`, "look at it");
      if (/^(<{7}|>{7}) /.test(text)) add("blocker", `conflict:${path}:${lineNumber}`, `merge conflict marker at ${path}:${lineNumber}`, "resolve the conflict");
    }
  }
}

export function preflight(cwd, { session, author, base, accept = [] } = {}) {
  const top = gitFor(cwd).tryGit(["rev-parse", "--show-toplevel"]);
  if (!top) throw new Error("ship: not inside a git repository");
  const g = gitFor(top);
  const { git, tryGit } = g;

  const findings = [];
  const add = (level, id, message, fix) => {
    if (!findings.some((f) => f.id === id)) findings.push({ level, id, message, fix });
  };

  const head = tryGit(["rev-parse", "HEAD"]);
  const branch = tryGit(["symbolic-ref", "-q", "--short", "HEAD"]);
  const inProgress = [
    ["MERGE_HEAD", "merge"],
    ["rebase-merge", "rebase"],
    ["rebase-apply", "rebase"],
    ["CHERRY_PICK_HEAD", "cherry-pick"],
    ["REVERT_HEAD", "revert"],
    ["BISECT_LOG", "bisect"],
  ].find(([name]) => existsSync(resolve(top, git(["rev-parse", "--git-path", name]))))?.[1];
  if (inProgress) add("blocker", "in-progress", `a ${inProgress} is in progress`, "stop: finishing it is the user's call");
  if (head && !branch) add("blocker", "detached", "HEAD is detached: a commit here belongs to no branch", "stop and ask which branch the work belongs on");

  const upstream = tryGit(["rev-parse", "--abbrev-ref", "--symbolic-full-name", "@{u}"]);
  const hasRef = (ref) => tryGit(["rev-parse", "-q", "--verify", ref]) !== undefined;
  const defaultBranch =
    tryGit(["symbolic-ref", "-q", "--short", "refs/remotes/origin/HEAD"])?.replace(/^origin\//, "") ||
    ["main", "master"].find((b) => hasRef(`refs/remotes/origin/${b}`)) ||
    ["main", "master"].find((b) => hasRef(`refs/heads/${b}`));
  let ahead = 0;
  let behind = 0;
  if (upstream) [behind, ahead] = git(["rev-list", "--left-right", "--count", `${upstream}...HEAD`]).split(/\s+/).map(Number);
  if (behind) add("blocker", "behind", `${upstream} has ${behind} commit(s) this branch does not have`, "integrate them, re-run the checks, then preflight again");

  // Does this repository merge through pull requests? Judged from its default branch.
  const defaultRef = defaultBranch && (hasRef(`refs/remotes/origin/${defaultBranch}`) ? `origin/${defaultBranch}` : defaultBranch);
  const recent = defaultRef ? (tryGit(["log", "-20", "--first-parent", "--format=%P%x00%s", defaultRef]) || "").split("\n").filter(Boolean) : [];
  const viaPullRequest = recent.filter((line) => {
    const [parents, subject] = line.split("\0");
    return parents.includes(" ") || /\(#\d+\)$/.test(subject) || /^Merge pull request/.test(subject);
  }).length;
  const prFlow = viaPullRequest >= 5;

  const range = head ? unpushed(g, base) : { shas: [], remotes: [] };
  if (range.shas.length > MAX_COMMITS) throw new Error(`ship: ${range.shas.length} unpushed commits is more than preflight checks; pass --base`);
  const commits = range.shas.map((sha) => commitInfo(g, sha));

  // Who the author is: the request, then git config, then a history with one human in it.
  const configured = { name: tryGit(["config", "user.name"]) || "", email: tryGit(["config", "user.email"]) || "" };
  const counts = new Map();
  if (head)
    for (const line of git(["log", "-30", "--format=%an%x00%ae", "HEAD"]).split("\n").filter(Boolean)) {
      const [name, email] = line.split("\0");
      if (!isAssistant({ name, email })) counts.set(show({ name, email }), (counts.get(show({ name, email })) || 0) + 1);
    }
  const candidates = [...counts].map(([identity, commitCount]) => ({ identity, commits: commitCount })).sort((a, b) => b.commits - a.commits);
  let resolved;
  let source;
  if (author) [resolved, source] = [parseIdentity(author), "the request"];
  else if (configured.name && configured.email && !isAssistant(configured)) [resolved, source] = [configured, "git config"];
  else if (candidates.length === 1) [resolved, source] = [parseIdentity(candidates[0].identity), "the only human author in the last 30 commits"];
  else
    add(
      "blocker",
      "author-unknown",
      candidates.length
        ? `git config holds no human identity and the history has ${candidates.length} authors`
        : "git config holds no human identity and the history has no human author",
      'stop and ask the user who the author is, then pass --author "Name <email>"',
    );

  for (const commit of commits) {
    const short = commit.sha.slice(0, 7);
    if (isAssistant(commit.author)) add("blocker", `author:${short}`, `${short} is authored by ${show(commit.author)}`, "run clean");
    else if (resolved && commit.author.email !== resolved.email)
      add("warning", `other-author:${short}`, `${short} is authored by ${show(commit.author)}, not ${show(resolved)}`, "say so in the report");
    if (isAssistant(commit.committer)) add("blocker", `committer:${short}`, `${short} is committed by ${show(commit.committer)}`, "run clean");
    if (attributionLines(commit.message).length) add("blocker", `attribution:${short}`, `the message of ${short} credits an assistant`, "run clean");
    if (commit.parents.length < 2) scanCommit(g, commit.sha, add);
  }

  if (prFlow && branch && branch === defaultBranch && commits.length)
    add("warning", "direct-to-default", `this repository merges through pull requests, and this would push ${commits.length} commit(s) straight to ${branch}`, "push only if the request named this branch; otherwise stop after the commit");

  const status = git(["status", "--porcelain"]).split("\n").filter(Boolean);
  const blockers = findings.filter((f) => f.level === "blocker");
  const accepted = blockers.filter((f) => ACCEPTABLE.test(f.id) && accept.includes(f.id)).map((f) => f.id);
  const open = blockers.filter((f) => !accepted.includes(f.id));
  const ok = open.length === 0;
  const recorded = ok && session && head ? recordPreflight(session, head) : false;

  return {
    ok,
    repository: { root: top, branch: branch || null, head: head || null, upstream: upstream || null, remotes: range.remotes, defaultBranch: defaultBranch || null, ahead, behind, pullRequestFlow: prFlow },
    author: resolved ? { ...resolved, source } : null,
    gitConfig: { ...configured, assistant: isAssistant(configured) },
    authorsInHistory: candidates,
    unpushed: commits.map((c) => ({ sha: c.sha.slice(0, 7), subject: c.message.split("\n")[0], author: show(c.author), committer: show(c.committer) })),
    ...(range.note ? { note: range.note } : {}),
    uncommitted: status.length,
    findings: findings.map((f) => ({ ...f, ...(accepted.includes(f.id) ? { accepted: true } : {}) })),
    pushAllowedByHook: Boolean(recorded),
  };
}

const quote = (text) => `'${String(text).replace(/'/g, `'\\''`)}'`;

function cleanHead(cwd, user) {
  const g = gitFor(cwd);
  const commit = commitInfo(g, g.git(["rev-parse", "HEAD"]));
  if (!needsCleaning(commit)) return;
  const message = stripAttribution(commit.message);
  if (!message) throw new Error(`ship: ${commit.sha.slice(0, 7)} has no message left once the attribution is removed: write one first`);
  g.git(
    [
      "-c", `user.name=${user.name}`, "-c", `user.email=${user.email}`,
      "commit", "--amend", "--allow-empty", "--quiet", "-F", "-", `--date=${commit.date}`,
      ...(isAssistant(commit.author) ? [`--author=${show(user)}`] : []),
    ],
    { input: message + "\n", env: { GIT_COMMITTER_NAME: user.name, GIT_COMMITTER_EMAIL: user.email } },
  );
}

export function clean(cwd, { author, base, allowPushed } = {}) {
  const user = parseIdentity(author);
  if (isAssistant(user)) throw new Error("ship: --author is an assistant identity");
  const top = gitFor(cwd).tryGit(["rev-parse", "--show-toplevel"]);
  if (!top) throw new Error("ship: not inside a git repository");
  const g = gitFor(top);
  const range = unpushed(g, base);
  const dirty = range.shas.map((sha) => commitInfo(g, sha)).filter(needsCleaning);
  if (!dirty.length) return { rewritten: 0, note: range.note || "no unpushed commit needs cleaning" };
  if (!allowPushed) {
    const pushed = dirty.filter((c) => g.git(["branch", "-r", "--contains", c.sha]).trim());
    if (pushed.length)
      throw new Error(`ship: ${pushed.map((c) => c.sha.slice(0, 7)).join(", ")} is already on a remote. Rewriting it needs a force-push, which only the user can ask for (then pass --allow-pushed).`);
  }
  const oldest = dirty[dirty.length - 1];
  const onto = oldest.parents.length ? [`${oldest.sha}^`] : ["--root"];
  const exec = `${quote(process.execPath)} ${quote(SELF)} clean-head --author ${quote(show(user))}`;
  try {
    g.git(["-c", `user.name=${user.name}`, "-c", `user.email=${user.email}`, "rebase", "--autostash", "--rebase-merges", ...onto, "--exec", exec], {
      env: { GIT_COMMITTER_NAME: user.name, GIT_COMMITTER_EMAIL: user.email, GIT_EDITOR: "true", GIT_SEQUENCE_EDITOR: "true" },
    });
  } catch (error) {
    g.tryGit(["rebase", "--abort"]);
    throw new Error(`ship: the rewrite failed and was undone. ${String(error.stderr || error.message).trim()}`);
  }
  return { rewritten: dirty.length, author: show(user), head: g.git(["rev-parse", "HEAD"]) };
}

function options(argv) {
  const out = { accept: [] };
  for (let i = 0; i < argv.length; i += 1) {
    const flag = argv[i];
    if (flag === "--allow-pushed") out.allowPushed = true;
    else if (flag === "--accept") out.accept.push(argv[(i += 1)]);
    else if (["--session", "--author", "--base"].includes(flag)) out[flag.slice(2)] = argv[(i += 1)];
    else throw new Error(`ship: unknown option ${flag}`);
  }
  if (out.session?.includes("$")) throw new Error("ship: --session was not filled in");
  return out;
}

if (process.argv[1] === SELF) {
  try {
    const [command, ...rest] = process.argv.slice(2);
    const opts = options(rest);
    if (command === "preflight") {
      const report = preflight(process.cwd(), opts);
      console.log(JSON.stringify(report, null, 2));
      if (!report.ok) process.exitCode = 2;
    } else if (command === "clean") {
      console.log(JSON.stringify(clean(process.cwd(), opts), null, 2));
    } else if (command === "clean-head") {
      cleanHead(process.cwd(), parseIdentity(opts.author));
    } else {
      throw new Error('ship: usage: preflight [--session <id>] [--author "Name <email>"] [--base <ref>] [--accept <id>]… | clean --author "Name <email>" [--base <ref>] [--allow-pushed]');
    }
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
}
