const http = require("http");
const fs = require("fs");
const path = require("path");
const port = process.env.PORT || 8080;
const htmlPath = path.join(__dirname, "public", "index.html");

function readBody(req) {
  return new Promise((resolve) => {
    let data = "";
    req.on("data", (c) => (data += c));
    req.on("end", () => {
      try { resolve(JSON.parse(data || "{}")); } catch { resolve({}); }
    });
  });
}

http.createServer(async (req, res) => {
  if (req.url === "/health") {
    res.writeHead(200, { "Content-Type": "application/json" });
    return res.end(JSON.stringify({ ok: true, assistant: "Sara" }));
  }

  if (req.url === "/api/chat" && req.method === "POST") {
    const { mode = "smart", prompt = "" } = await readBody(req);
    const key = process.env.GEMINI_API_KEY;
    if (!key) {
      res.writeHead(200, { "Content-Type": "application/json" });
      return res.end(JSON.stringify({ reply: "Render me GEMINI_API_KEY add karo." }));
    }
    const sys = mode === "qa"
      ? "You are Sara, solve questions step-by-step clearly in natural Hinglish or requested language."
      : "You are Sara, give short, warm, natural smart replies.";
    const r = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(key)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: sys }] },
          contents: [{ parts: [{ text: prompt }] }]
        })
      }
    );
    const j = await r.json();
    const reply = j.candidates?.[0]?.content?.parts?.[0]?.text || j.error?.message || "No reply";
    res.writeHead(200, { "Content-Type": "application/json" });
    return res.end(JSON.stringify({ reply }));
  }

  if (req.url === "/api/voices" && req.method === "GET") {
    const key = process.env.ELEVENLABS_API_KEY;
    if (!key) {
      res.writeHead(400, { "Content-Type": "application/json" });
      return res.end(JSON.stringify({ error: "ELEVENLABS_API_KEY missing" }));
    }
    const r = await fetch("https://api.elevenlabs.io/v1/voices", {
      headers: { "xi-api-key": key }
    });
    const j = await r.json();
    const voices = (j.voices || []).map((v) => ({ id: v.voice_id, name: v.name }));
    res.writeHead(200, { "Content-Type": "application/json" });
    return res.end(JSON.stringify({ voices }));
  }

  if (req.url === "/api/tts" && req.method === "POST") {
    const { text = "", voiceId = "" } = await readBody(req);
    const key = process.env.ELEVENLABS_API_KEY;
    const chosenVoice = (voiceId || process.env.ELEVENLABS_VOICE_ID || "21m00Tcm4TlvDq8ikWAM").trim();
    if (!key) {
      res.writeHead(400, { "Content-Type": "application/json" });
      return res.end(JSON.stringify({ error: "ELEVENLABS_API_KEY missing" }));
    }
    const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(chosenVoice)}`, {
      method: "POST",
      headers: { "xi-api-key": key, "Content-Type": "application/json" },
      body: JSON.stringify({
        text,
        model_id: "eleven_multilingual_v2",
        voice_settings: {
          stability: 0.55,
          similarity_boost: 0.8,
          style: 0.25,
          use_speaker_boost: true
        }
      })
    });
    if (!r.ok) {
      const errText = await r.text();
      res.writeHead(r.status, { "Content-Type": "application/json" });
      return res.end(JSON.stringify({ error: errText || "ElevenLabs error" }));
    }
    const buf = Buffer.from(await r.arrayBuffer());
    res.writeHead(200, { "Content-Type": "audio/mpeg" });
    return res.end(buf);
  }

  res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
  fs.createReadStream(htmlPath).pipe(res);
}).listen(port, "0.0.0.0", () => console.log("Sara running on " + port));
