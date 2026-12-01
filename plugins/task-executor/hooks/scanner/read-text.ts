import type { EngineInterface } from "claude-code";

// The most bytes the host answers in one read.
const MAX_READ = 4 * 1024 * 1024;
// The host has `Uint8Array.fromBase64`, which the generated TypeScript lib predates.
const Bytes = Uint8Array as unknown as { fromBase64(base64: string): Uint8Array };

// A file's text, read as successive byte ranges and decoded once, so that no
// range edge cuts a character. The host's TextDecoder ignores `stream`, so
// decoding each range in turn would.
export async function readText($: EngineInterface, path: string): Promise<string> {
  const chunks: Uint8Array[] = [];
  for (let offset = 0; ; offset += MAX_READ) {
    const { base64 } = await $.fs.read(path, { as: "bytes", offset, length: MAX_READ });
    const chunk = Bytes.fromBase64(base64);
    chunks.push(chunk);
    if (chunk.length < MAX_READ) break;
  }
  if (chunks.length === 1) return new TextDecoder().decode(chunks[0]);
  const bytes = new Uint8Array(chunks.reduce((sum, chunk) => sum + chunk.length, 0));
  let at = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, at);
    at += chunk.length;
  }
  return new TextDecoder().decode(bytes);
}
