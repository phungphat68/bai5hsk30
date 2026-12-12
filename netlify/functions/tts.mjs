export default async function handler(req) {
  const headers = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
  };
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers });
  if (req.method !== "POST") return Response.json({ error: "Method not allowed" }, { status: 405, headers });

  const rawKey = process.env.GEMINI_API_KEY || "";
  const match = rawKey.match(/AIzaSy[A-Za-z0-9_-]+/);
  const apiKey = match ? match[0] : rawKey.trim();

  if (!apiKey) {
    return Response.json({ error: "Missing GEMINI_API_KEY" }, { status: 503, headers });
  }

  const { text = "", pace = "normal", voiceName = "Kore" } = await req.json();
  const cleanText = String(text).trim();
  if (!cleanText || cleanText.length > 350) {
    return Response.json({ error: "Invalid text" }, { status: 400, headers });
  }

  const style = pace === "slow"
    ? "Standard Beijing Mandarin teacher speaking slowly and clearly for beginners."
    : "Standard Beijing Mandarin native speaker with crisp, natural tones.";

  const resp = await fetch(
    "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash-lite-tts:generateContent",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "User-Agent": "aistudio-build",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: cleanText, speechMetadata: { style } }] }],
        generationConfig: {
          responseModalities: ["AUDIO"],
          speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName } } },
        },
      }),
    }
  );

  const data = await resp.json();
  const audioBase64 = data?.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
  if (!audioBase64) {
    return Response.json({ error: data?.error?.message || "TTS failed" }, { status: 502, headers });
  }
  return Response.json({ audioBase64, mimeType: "audio/wav" }, { status: 200, headers });
}
