#!/usr/bin/env node
// Notestrata の分析用ファイルを、PCに入れたCodexで処理して結果ファイルを作る。
// APIキーは使わず、Codexの「ChatGPTでログイン」で動かす（ChatGPTプランの利用枠を使う）。
//
// 使い方:  node notestrata-codex.mjs [分析用ファイル.json]
//   ファイル名を省くと、このフォルダと「ダウンロード」から一番新しい notestrata-job*.json を使う。
//   途中で止まっても、もう一度同じように実行すれば残りだけを処理する。
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const PARALLEL = 2;
const quit = (msg) => { console.error(`\n${msg}`); process.exit(1); };
// APIキーの環境変数があると従量課金になりうるので、Codexには渡さない
const env = { ...process.env };
for (const k of Object.keys(env)) if (/^(OPENAI_API_KEY|CODEX_API_KEY)$/i.test(k)) delete env[k];

function run(args, { input = "", cwd } = {}) {
  return new Promise((ok) => {
    // Windowsでは codex.cmd を動かすためにシェルを通す（引数は下で決めた固定の語だけ）
    const p = spawn("codex", args, { cwd, env, shell: process.platform === "win32", windowsHide: true });
    let out = "";
    p.stdout.on("data", (d) => { out += d; }); p.stderr.on("data", (d) => { out += d; });
    p.on("error", (e) => ok({ code: -1, out: e.message })); p.on("close", (code) => ok({ code, out }));
    p.stdin.on("error", () => {}); p.stdin.end(input);
  });
}
function findJob() {
  const dirs = [process.cwd(), dirname(fileURLToPath(import.meta.url)), join(homedir(), "Downloads")];
  const files = [...new Set(dirs)].filter(existsSync).flatMap((d) => readdirSync(d).filter((f) => /^notestrata-job.*\.json$/.test(f)).map((f) => join(d, f)));
  return files.sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs)[0];
}
const readJson = (f) => { try { return JSON.parse(readFileSync(f, "utf8")); } catch { return null; } };

const jobFile = process.argv[2] ? resolve(process.argv[2]) : findJob();
if (!jobFile || !existsSync(jobFile)) quit("分析用ファイル（notestrata-job….json）が見つかりません。Notestrataの「AI分析」で保存してください。");
const job = readJson(jobFile);
if (job?.format !== "notestrata-job" || job.v !== 1 || !Array.isArray(job.inputs) || !/^[\w.-]+$/.test(job.model)) quit(`読めない分析用ファイルです：${jobFile}`);

const login = await run(["login", "status"]);
if (/not recognized|認識されていません|ENOENT|not found/i.test(login.out)) quit("Codexが見つかりません。先に「npm install -g @openai/codex」で入れてください。");
if (login.code !== 0) quit("Codexにログインしていません。先に「codex login」を実行し、ChatGPTでログインしてください。");
if (!/ChatGPT/i.test(login.out)) quit(`CodexがChatGPTのログインになっていないため、止めました（APIの料金がかからないようにするためです）。\n「codex logout」のあと「codex login」で、ChatGPTを選んでください。\n今の状態：${login.out.trim()}`);

const outFile = join(dirname(jobFile), basename(jobFile).replace("notestrata-job", "notestrata-result"));
const old = readJson(outFile), same = old?.format === "notestrata-result" && old.sig === job.sig && old.parts?.length === job.inputs.length;
const result = same ? old : { format: "notestrata-result", v: 1, id: job.id, sig: job.sig, model: job.model, title: job.title, parts: job.inputs.map(() => null), whole: null };
const save = () => writeFileSync(outFile, JSON.stringify(result));
const work = mkdtempSync(join(tmpdir(), "notestrata-")), total = job.inputs.length + (job.inputs.length > 1 ? 1 : 0);
const done = () => result.parts.filter(Boolean).length + (result.whole ? 1 : 0);
let seq = 0, limit = "";

async function ask(system, input, schema, isGood) {
  let why = "";
  for (let n = 0; n < 2 && !limit; n += 1) {
    const k = (seq += 1);
    writeFileSync(join(work, `schema${k}.json`), JSON.stringify(schema));
    const r = await run(["exec", "--skip-git-repo-check", "--ephemeral", "--ignore-user-config", "--ignore-rules", "--no-subagents", "--web-search", "disabled",
      "--sandbox", "read-only", "--color", "never", "--effort", "medium", "--model", job.model, "--output-schema", `schema${k}.json`, "--output-last-message", `out${k}.json`, "-"],
    { cwd: work, input: `${system}\n\nコマンドやファイルは使わず、次の入力だけを読んで答えてください。\n\n${input}` });
    const got = readJson(join(work, `out${k}.json`));
    if (r.code === 0 && isGood(got)) return got;
    why = r.out.trim().split("\n").slice(-4).join("\n");
    if (r.code !== 0 && /usage limit|rate limit|limit reached/i.test(why)) limit = why;
  }
  throw new Error(why || "返事を読み取れませんでした。");
}

console.log(`「${job.title}」を ${job.model} で分析します。題名と本文が、Codexを通してOpenAIに送られます。\n全${total}回${done() ? `のうち${done()}回は処理済みです` : ""}。終わるまでこの画面を閉じないでください。`);
const todo = result.parts.map((p, k) => (p ? -1 : k)).filter((k) => k >= 0), errors = [];
try {
  await Promise.all(Array.from({ length: PARALLEL }, async () => {
    while (todo.length && !limit) {
      const k = todo.shift();
      try { result.parts[k] = await ask(job.system, job.inputs[k], job.schema, (r) => Array.isArray(r?.nodes) && Array.isArray(r.links) && Array.isArray(r.checks)); save(); console.log(`  ${done()}/${total} 完了`); }
      catch (e) { errors.push(`${k + 1}番目：${e.message}`); }
    }
  }));
  // 仕上げ：著者自身の主張と根拠だけを並べて、離れた場所どうしのつながりを見る
  if (!errors.length && !limit && job.inputs.length > 1 && !result.whole) {
    const idx = new Set();
    result.parts.forEach((r, k) => { const [a, b] = job.chunks[k]; for (const n of r.nodes) if (!n.quoted && (n.role === "CL" || n.role === "DA") && n.i >= a && n.i < b) idx.add(n.i); });
    const input = `題名：${job.title}\n\n${[...idx].sort((x, y) => x - y).map((i) => `[${i}] ${job.lines[i]}`).join("\n")}`;
    try { result.whole = idx.size ? await ask(job.systemWhole, input, job.schemaWhole, (r) => Array.isArray(r?.main) && Array.isArray(r.links)) : { main: [], links: [] }; save(); console.log(`  ${done()}/${total} 完了`); }
    catch (e) { errors.push(`仕上げ：${e.message}`); }
  }
} finally { rmSync(work, { recursive: true, force: true }); }

if (done()) console.log(`\n結果ファイル：${outFile}\nNotestrataの「AI分析」→「結果を読み込む」で開いてください。`);
if (limit) quit(`ChatGPTプランの利用枠に達したので止めました。枠が戻ってから、もう一度実行すると続きから処理します。\n${limit}`);
if (errors.length) quit(`処理できなかった部分があります。もう一度実行すると、残りだけを処理します。\n${errors.join("\n")}`);
