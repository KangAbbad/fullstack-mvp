import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { evaluateSwarmCall } from "../hooks/swarm-guard.mjs";

const MIXED_QUOTA = {
  ok: true,
  pools: [
    {
      key: "gemini",
      name: "Gemini Models",
      weeklyPct: 43,
      fiveHourPct: 72,
      fiveHourDisabled: false,
      available: true,
    },
    {
      key: "claude_gpt",
      name: "Claude and GPT models",
      weeklyPct: 0,
      fiveHourPct: 0,
      fiveHourDisabled: true,
      available: false,
    },
  ],
};

const ALL_HEALTHY_QUOTA = {
  ok: true,
  pools: [
    {
      key: "gemini",
      name: "Gemini Models",
      weeklyPct: 80,
      fiveHourPct: 90,
      fiveHourDisabled: false,
      available: true,
    },
    {
      key: "claude_gpt",
      name: "Claude and GPT models",
      weeklyPct: 75,
      fiveHourPct: 85,
      fiveHourDisabled: false,
      available: true,
    },
  ],
};

describe("hooks/swarm-guard.mjs", () => {
  it("denies swarm_wait unconditionally", () => {
    const res = evaluateSwarmCall("swarm_wait", { since: 0 });
    assert.equal(res.decision, "deny");
    assert.match(res.reason, /swarm_wait/i);
  });

  it("denies swarm add when explicit model is missing", () => {
    const res = evaluateSwarmCall("swarm", { action: "add", name: "monitor" });
    assert.equal(res.decision, "deny");
    assert.match(res.reason, /explicit `model`/i);
  });

  it("denies heavy models for monitor workers and allows Tier 1 Low/Medium", () => {
    const highRes = evaluateSwarmCall(
      "swarm",
      { action: "add", name: "monitor", model: "gemini-4-hydrogen-high" },
      { quotaSummary: ALL_HEALTHY_QUOTA },
    );
    assert.equal(highRes.decision, "deny");
    assert.match(highRes.reason, /monitor/i);

    const tier3Res = evaluateSwarmCall(
      "swarm",
      { action: "model", name: "monitor-1", model: "claude-opus-5-5" },
      { quotaSummary: ALL_HEALTHY_QUOTA },
    );
    assert.equal(tier3Res.decision, "deny");

    const lowRes = evaluateSwarmCall(
      "swarm",
      { action: "add", name: "monitor", model: "gemini-4-hydrogen-low" },
      { quotaSummary: ALL_HEALTHY_QUOTA },
    );
    assert.equal(lowRes.decision, "allow");
  });

  it("denies spawning or switching to an exhausted pool", () => {
    const res = evaluateSwarmCall(
      "swarm",
      { action: "add", name: "worker-1", model: "claude-sonnet-5-5" },
      { quotaSummary: MIXED_QUOTA },
    );
    assert.equal(res.decision, "deny");
    assert.match(res.reason, /Claude and GPT models/);
  });

  it("triggers force_ask for Tier 3 flagship models when pool is available", () => {
    const resGemini = evaluateSwarmCall(
      "swarm",
      { action: "add", name: "arch", model: "gemini-4-neon-medium" },
      { quotaSummary: ALL_HEALTHY_QUOTA },
    );
    assert.equal(resGemini.decision, "force_ask");

    const resClaude = evaluateSwarmCall(
      "swarm",
      { action: "model", name: "arch", model: "claude-opus-5-5" },
      { quotaSummary: ALL_HEALTHY_QUOTA },
    );
    assert.equal(resClaude.decision, "force_ask");
  });

  it("allows Tier 1 and Tier 2 models on an available pool", () => {
    const res = evaluateSwarmCall(
      "swarm",
      { action: "add", name: "worker", model: "gemini-4-hydrogen-medium" },
      { quotaSummary: MIXED_QUOTA },
    );
    assert.equal(res.decision, "allow");
  });

  it("fails open to allow for Tier 1/2 models when quotaSummary is unavailable", () => {
    const res = evaluateSwarmCall(
      "swarm",
      { action: "add", name: "worker", model: "gemini-4-hydrogen-low" },
      { quotaSummary: { ok: false, error: "agy not found" } },
    );
    assert.equal(res.decision, "allow");
  });
});
