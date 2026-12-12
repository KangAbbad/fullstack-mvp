#!/usr/bin/env node

import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, realpathSync } from "node:fs";
import { pathToFileURL } from "node:url";

const CORE_ARCH_PATTERNS = [
  /(?:^|\/)apps\/api\/drizzle\/.*\.sql$/i,
  /(?:^|\/)apps\/api\/src\/db\/(?:schema|rls)\.ts$/i,
  /(?:^|\/)apps\/api\/src\/middleware\/auth\.ts$/i,
  /(?:^|\/)apps\/(?:api|web)\/wrangler\.jsonc$/i,
  /(?:^|\/)packages\/shared\/src\//i,
];

function readStdinJson() {
  try {
    const raw = readFileSync(0, "utf8").trim();
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function getChangedFiles(cwd) {
  if (!cwd) return [];
  try {
    const stdout = execFileSync("git", ["status", "--porcelain"], {
      cwd,
      encoding: "utf8",
      timeout: 3000,
      stdio: ["ignore", "pipe", "ignore"],
    });
    const files = [];
    for (const rawLine of stdout.split(/\r?\n/)) {
      if (!rawLine || rawLine.length < 4) continue;
      let filePath = rawLine.slice(3).trim();
      const renameIdx = filePath.indexOf(" -> ");
      if (renameIdx !== -1) {
        filePath = filePath.slice(renameIdx + 4).trim();
      }
      if (filePath.startsWith('"') && filePath.endsWith('"')) {
        filePath = filePath.slice(1, -1);
      }
      if (filePath) files.push(filePath.replace(/\\/g, "/"));
    }
    return files;
  } catch {
    return [];
  }
}

function extractTextFromEntry(entry) {
  if (!entry || typeof entry !== "object") return "";
  const role = String(
    entry.role ?? entry.author ?? entry.type ?? "",
  ).toLowerCase();
  const isModel =
    role === "assistant" ||
    role === "model" ||
    entry.isAssistant === true ||
    typeof entry.modelResponse === "string";

  if (!isModel && role && role !== "message") return "";

  for (const key of ["modelResponse", "response", "text", "content"]) {
    const val = entry[key];
    if (typeof val === "string" && val.trim()) return val;
    if (Array.isArray(val)) {
      const joined = val
        .map((part) =>
          typeof part === "string" ? part : (part?.text ?? part?.content ?? ""),
        )
        .filter(Boolean)
        .join("\n");
      if (joined.trim()) return joined;
    }
  }
  if (entry.message && typeof entry.message === "object") {
    return extractTextFromEntry(entry.message);
  }
  return "";
}

export function readLastAssistantText(transcriptPath) {
  if (!transcriptPath || !existsSync(transcriptPath)) return "";
  try {
    const lines = readFileSync(transcriptPath, "utf8").trim().split(/\r?\n/);
    for (let i = lines.length - 1; i >= 0; i -= 1) {
      const line = lines[i].trim();
      if (!line) continue;
      try {
        const entry = JSON.parse(line);
        const text = extractTextFromEntry(entry);
        if (text) return text;
      } catch {
        // Ignore malformed JSONL line.
      }
    }
    return "";
  } catch {
    return "";
  }
}

export function evaluateStop(
  input,
  { changedFiles = [], lastAssistantText = "" } = {},
) {
  if (input?.terminationReason && input.terminationReason !== "NO_TOOL_CALL") {
    return {};
  }
  if (input?.continuationActive === true) {
    return {};
  }
  if (!Array.isArray(changedFiles) || changedFiles.length === 0) {
    return {};
  }

  const normalizedFiles = changedFiles.map((f) =>
    String(f).replace(/\\/g, "/"),
  );
  const reasons = [];

  const uiFiles = normalizedFiles.filter(
    (f) =>
      /(?:^|\/)apps\/web\/src\//i.test(f) &&
      !/\.(?:test|spec)\.[cm]?[jt]sx?$/i.test(f),
  );
  if (uiFiles.length > 0) {
    const hasHeader =
      /\b(?:checklist|user acceptance|uat|langkah|cara uji|try it|verify|steps to test)\b/i.test(
        lastAssistantText,
      );
    const listLines = String(lastAssistantText)
      .split(/\r?\n/)
      .filter((l) => /^\s*(?:\d+[.)]|[-*])\s+\S+/.test(l));
    if (!(hasHeader && listLines.length >= 3)) {
      reasons.push(
        "UI files were modified (apps/web/src/). Before finishing, include a concise 3-5 step User Acceptance Checklist in plain end-user language so the user can verify the screen directly.",
      );
    }
  }

  const archFiles = normalizedFiles.filter(
    (f) =>
      CORE_ARCH_PATTERNS.some((re) => re.test(f)) &&
      !/\.(?:test|spec)\.[cm]?[jt]sx?$/i.test(f),
  );
  const hasAdrChange = normalizedFiles.some((f) =>
    /(?:^|\/)docs\/adr\/.+\.md$/i.test(f),
  );
  const mentionsAdr = /\bADR(?:\s*#?\d+)?\b|docs\/adr\//i.test(
    lastAssistantText,
  );
  if (archFiles.length > 0 && !hasAdrChange && !mentionsAdr) {
    reasons.push(
      `Core architecture files were modified (${archFiles.slice(0, 4).join(", ")}), with no ADR update under docs/adr/. Automatically evaluate ADR impact without waiting for the user: if this introduces a cross-cutting or hard-to-reverse decision, record a new ADR in docs/adr/NNNN-<slug>.md now; otherwise briefly state which existing ADR invariant it preserves.`,
    );
  }

  if (reasons.length > 0) {
    return {
      decision: "continue",
      reason: reasons.join("\n\n"),
    };
  }

  return {};
}

function main() {
  const payload = readStdinJson();
  const cwd =
    typeof payload?.cwd === "string" && payload.cwd.trim()
      ? payload.cwd
      : process.cwd();
  const changedFiles = getChangedFiles(cwd);
  const lastAssistantText = readLastAssistantText(payload?.transcriptPath);

  console.log(
    JSON.stringify(evaluateStop(payload, { changedFiles, lastAssistantText })),
  );
}

function isMainModule() {
  if (!process.argv[1]) return false;
  try {
    return (
      import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href
    );
  } catch {
    return import.meta.url === pathToFileURL(process.argv[1]).href;
  }
}

if (isMainModule()) {
  main();
}
