#!/usr/bin/env node

import { existsSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { runAgyUsage } from "../scripts/check-swarm-quota.mjs";

function readStdinJson() {
  try {
    const raw = readFileSync(0, "utf8").trim();
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function mapModelToPoolKey(model) {
  if (/claude|opus|sonnet|gpt|^o[134]/i.test(model)) return "claude_gpt";
  if (/gemini|orchestrator/i.test(model)) return "gemini";
  return null;
}

function isTier3Model(model) {
  return (
    /\b(?:opus|neon|pro)\b/i.test(model) ||
    /(?:opus|neon|pro)[^a-z0-9]*xhigh|xhigh[^a-z0-9]*(?:opus|neon|pro)/i.test(
      model,
    )
  );
}

function isMonitorWorker(name) {
  return /^monitor(?:-\d+)?$/i.test(String(name ?? "").trim());
}

function isHeavyModelForMonitor(model) {
  return (
    isTier3Model(model) || /(?:^|[-_\s])(?:xhigh|high)(?:$|[-_\s])/i.test(model)
  );
}

export function evaluateSwarmCall(toolName, args, { quotaSummary } = {}) {
  if (toolName === "swarm_wait") {
    return {
      decision: "deny",
      reason:
        "Blocked by swarm-guard hook: reactive delegation forbids calling `swarm_wait`. End your turn so the system wakes you automatically.",
    };
  }

  if (toolName !== "swarm") {
    return { decision: "allow" };
  }

  const action = args?.action ?? "";
  const model = String(args?.model ?? "").trim();
  if (action === "add" && model.length === 0) {
    return {
      decision: "deny",
      reason:
        'Blocked by swarm-guard hook: `swarm{action:"add"}` requires an explicit `model` mapped by task weight (Tier 1/2/3). Run `swarm{action:"models", all:true}` and follow `fullstack-mvp-kit` `skills/swarm/SKILL.md` instead of inheriting the coordinator model.',
    };
  }
  if ((action !== "add" && action !== "model") || model.length === 0) {
    return { decision: "allow" };
  }

  if (isMonitorWorker(args?.name) && isHeavyModelForMonitor(model)) {
    return {
      decision: "deny",
      reason: `Blocked by swarm-guard hook: worker "${args.name}" is a lightweight stall monitor and must use a Tier 1 Low/Medium model, not "${model}".`,
    };
  }

  const poolKey = mapModelToPoolKey(model);
  if (poolKey && quotaSummary?.ok && Array.isArray(quotaSummary.pools)) {
    const pool = quotaSummary.pools.find((p) => p.key === poolKey);
    if (pool && pool.available === false) {
      const fiveHourLabel = pool.fiveHourDisabled
        ? "disabled"
        : `${pool.fiveHourPct}%`;
      return {
        decision: "deny",
        reason: `Blocked by swarm-guard hook: model "${model}" belongs to ${pool.name}, which is currently exhausted (weekly: ${pool.weeklyPct}%, 5h: ${fiveHourLabel}). Use an available pool or pause until reset.`,
      };
    }
  }

  if (isTier3Model(model)) {
    return {
      decision: "force_ask",
      reason: `Strict Tier 3 Policy: model "${model}" is a flagship Tier 3 model. Confirm explicit user approval before spawning or switching to it.`,
    };
  }

  return { decision: "allow" };
}

export function loadCachedQuotaSummary({
  cacheFile = join(
    process.env.PLUGIN_DATA || tmpdir(),
    "fullstack-mvp-swarm-quota-cache.json",
  ),
  ttlMs = 60000,
  runAgyUsageImpl = runAgyUsage,
} = {}) {
  try {
    if (existsSync(cacheFile)) {
      const cached = JSON.parse(readFileSync(cacheFile, "utf8"));
      if (
        cached &&
        typeof cached.fetchedAt === "number" &&
        Date.now() - cached.fetchedAt < ttlMs &&
        cached.summary?.ok
      ) {
        return cached.summary;
      }
    }
  } catch {
    // Ignore malformed cache and refresh below.
  }

  const summary = runAgyUsageImpl();
  if (summary?.ok) {
    try {
      writeFileSync(
        cacheFile,
        JSON.stringify({ fetchedAt: Date.now(), summary }),
        "utf8",
      );
    } catch {
      // Cache write is best-effort.
    }
  }
  return summary;
}

function main() {
  const payload = readStdinJson();
  const toolName = payload?.toolCall?.name ?? "";
  const args = payload?.toolCall?.args ?? {};
  const action = args?.action ?? "";
  const model = String(args?.model ?? "").trim();

  const needsQuota =
    toolName === "swarm" &&
    (action === "add" || action === "model") &&
    model.length > 0;
  const quotaSummary = needsQuota ? loadCachedQuotaSummary() : undefined;

  console.log(
    JSON.stringify(evaluateSwarmCall(toolName, args, { quotaSummary })),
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
