import "server-only";

// Google Gemini: the one engine here that watches real video (not just photos).
// Used only for checks that include a video clip. OpenAI stays the main engine
// for photo checks, and is the fallback if anything here fails.
//
// Flow: upload the clip to Gemini's File API (resumable upload, two requests),
// wait until Google has processed it, then ask for the same JSON report as the
// photo check, sending the video AND the labeled frames ("Frame 0", "Frame 1"...)
// so the AI can still point at problems on specific photos.

const API = "https://generativelanguage.googleapis.com";
// Tried in order: a model set in Vercel (GEMINI_MODEL), then current fast models. A model that doesn't exist is skipped.
const MODELS = [process.env.GEMINI_MODEL, "gemini-4-hydrogen", "gemini-3.8-flash"].filter(Boolean) as string[];

export const geminiReady = () => Boolean(process.env.GEMINI_API_KEY);
const key = () => process.env.GEMINI_API_KEY as string;

async function uploadVideo(bytes: ArrayBuffer, mime: string): Promise<{ uri: string; name: string }> {
  const start = await fetch(`${API}/upload/v1beta/files`, {
    method: "POST",
    headers: {
      "x-goog-api-key": key(),
      "X-Goog-Upload-Protocol": "resumable",
      "X-Goog-Upload-Command": "start",
      "X-Goog-Upload-Header-Content-Length": String(bytes.byteLength),
      "X-Goog-Upload-Header-Content-Type": mime,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ file: { display_name: "haircut-clip" } }),
  });
  const uploadUrl = start.headers.get("x-goog-upload-url");
  if (!start.ok || !uploadUrl) throw new Error(`Gemini upload start ${start.status}`);

  const done = await fetch(uploadUrl, {
    method: "POST",
    headers: { "Content-Length": String(bytes.byteLength), "X-Goog-Upload-Offset": "0", "X-Goog-Upload-Command": "upload, finalize" },
    body: bytes,
  });
  if (!done.ok) throw new Error(`Gemini upload ${done.status}`);
  const { file } = await done.json();
  return { uri: file.uri, name: file.name };
}

// Google processes the video before it can be used (usually a few seconds for a short clip).
async function waitUntilActive(name: string, maxMs = 90_000) {
  const until = Date.now() + maxMs;
  while (Date.now() < until) {
    const res = await fetch(`${API}/v1beta/${name}`, { headers: { "x-goog-api-key": key() } });
    const f = await res.json();
    if (f.state === "ACTIVE") return;
    if (f.state === "FAILED") throw new Error("Gemini couldn't process the video");
    await new Promise((r) => setTimeout(r, 2000));
  }
  throw new Error("Gemini took too long to process the video");
}

async function deleteFile(name: string) {
  await fetch(`${API}/v1beta/${name}`, { method: "DELETE", headers: { "x-goog-api-key": key() } }).catch(() => {});
}

// Send the clip + labeled frames + instructions; returns the model's JSON text.
export async function askGeminiWithVideo(system: string, prompt: string, video: { bytes: ArrayBuffer; mime: string }, frames: string[]) {
  const file = await uploadVideo(video.bytes, video.mime);
  try {
    await waitUntilActive(file.name);
    const parts = [
      { text: "THE VIDEO of the haircut (watch it to see the cut from every angle as the head turns):" },
      { file_data: { mime_type: video.mime, file_uri: file.uri } },
      ...frames.flatMap((url, i) => [
        { text: `Frame ${i}:` },
        { inline_data: { mime_type: "image/jpeg", data: url.slice(url.indexOf(",") + 1) } },
      ]),
      { text: prompt },
    ];
    let lastError = "Gemini error";
    for (const model of MODELS) {
      const res = await fetch(`${API}/v1beta/models/${model}:generateContent`, {
        method: "POST",
        headers: { "x-goog-api-key": key(), "Content-Type": "application/json" },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: system }] },
          contents: [{ role: "user", parts }],
          generationConfig: { responseMimeType: "application/json", temperature: 0.4 },
        }),
      });
      const data = await res.json();
      if (res.status === 404) { lastError = `Gemini model ${model} not found`; continue; }
      if (!res.ok) throw new Error(`Gemini ${res.status}: ${data?.error?.message ?? "error"}`.slice(0, 200));
      const text = (data.candidates?.[0]?.content?.parts ?? []).map((p: { text?: string }) => p.text ?? "").join("");
      if (!text) throw new Error("Gemini returned no answer");
      return text;
    }
    throw new Error(lastError);
  } finally {
    await deleteFile(file.name); // don't leave the client's video on Google's side
  }
}
