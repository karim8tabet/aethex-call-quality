import { describe, expect, it } from "vitest";
import { MAX_WAV_BYTES, recordingPath, uploadSchema } from "./upload";

const wav = (name = "caller.wav", bytes = 10) => new File([new Uint8Array(bytes)], name);
const validInput = {
  agentVersionId: "00000000-0000-4000-8000-0000000000b1",
  testScriptId: null,
  recordedAt: "2026-11-30T12:07",
  caller: wav("caller.wav"),
  agent: wav("agent.wav"),
};

function firstError(input: object) {
  const result = uploadSchema.safeParse(input);
  return result.success ? null : result.error.issues[0].message;
}

describe("uploadSchema", () => {
  it("accepts two wav files, an agent version and a time", () => {
    expect(uploadSchema.safeParse(validInput).success).toBe(true);
  });

  it("rejects a non-wav file", () => {
    expect(firstError({ ...validInput, agent: wav("agent.mp3") })).toBe("Must be a .wav file.");
  });

  it("rejects an empty file", () => {
    expect(firstError({ ...validInput, caller: wav("caller.wav", 0) })).toBe("File is empty.");
  });

  it("rejects a file over the bucket limit", () => {
    const tooBig = wav("caller.wav", MAX_WAV_BYTES + 1);
    expect(firstError({ ...validInput, caller: tooBig })).toBe("File is larger than 50 MB.");
  });

  it("rejects a missing agent version", () => {
    expect(firstError({ ...validInput, agentVersionId: "" })).toBe("Pick an agent.");
  });

  it("rejects a missing file", () => {
    expect(firstError({ ...validInput, agent: null })).toBe("Choose a file.");
  });
});

describe("recordingPath", () => {
  it("puts the org first so storage RLS can check it", () => {
    expect(recordingPath("org-1", "call-1", "agent")).toBe("org-1/call-1/agent.wav");
  });
});
