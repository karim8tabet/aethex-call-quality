import { z } from "zod";

// Must match the "recordings" bucket's file_size_limit in the database migration.
export const MAX_WAV_BYTES = 50 * 1024 * 1024;

const wavFile = z
  .instanceof(File, { message: "Choose a file." })
  .refine((file) => file.name.toLowerCase().endsWith(".wav"), "Must be a .wav file.")
  .refine((file) => file.size > 0, "File is empty.")
  .refine((file) => file.size <= MAX_WAV_BYTES, "File is larger than 50 MB.");

export const uploadSchema = z.object({
  agentVersionId: z.uuid("Pick an agent."),
  testScriptId: z.uuid().nullable(),
  recordedAt: z.coerce.date({ message: "Enter when the call was recorded." }),
  caller: wavFile,
  agent: wavFile,
});

export type UploadInput = z.infer<typeof uploadSchema>;

// Files live at <org_id>/<call_id>/<speaker>.wav. The first folder is the org, which is
// what the storage row-level security policy checks.
export function recordingPath(orgId: string, callId: string, speaker: "caller" | "agent") {
  return `${orgId}/${callId}/${speaker}.wav`;
}
