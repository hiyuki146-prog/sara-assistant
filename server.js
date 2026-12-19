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
    const key = process.env.OPENAI_API_KEY;
    if (!key) {
      res.writeHead(200, { "Content-Type": "application/json" });
      return res.end(JSON.stringify({ reply: `[${mode}] Render me OPENAI_API_KEY add karo. Input: ${prompt}` }));
    }
    const sys = mode === "qa"
      ? "You are Sara, solve questions step-by-step clearly."
      : mode === "smart"
      ? "You are Sara, give sharp natural smart replies."
      : "You are Sara, a helpful conversational AI assistant.";
    const r = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: { "Authorization": `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ model: "gpt-4.1-mini", instructions: sys, input: prompt })
    });
    const j = await r.json();
    const reply = j.output_text || j.error?.message || "No reply";
    res.writeHead(200, { "Content-Type": "application/json" });
    return res.end(JSON.stringify({ reply }));
  }

  if (req.url === "/api/image" && req.method === "POST") {
    const { prompt = "" } = await readBody(req);
    const key = process.env.OPENAI_API_KEY;
    if (!key) {
      res.writeHead(400, { "Content-Type": "application/json" });
      return res.end(JSON.stringify({ error: "Render me OPENAI_API_KEY add karo" }));
    }
    const r = await fetch("https://api.openai.com/v1/images/generations", {
      method: "POST",
      headers: { "Authorization": `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ model: "gpt-image-1", prompt, size: "1024x1024" })
    });
    const j = await r.json();
    const b64 = j.data?.[0]?.b64_json;
    res.writeHead(b64 ? 200 : 400, { "Content-Type": "application/json" });
    return res.end(JSON.stringify(b64 ? { b64 } : { error: j.error?.message || "Image failed" }));
  }

  if (req.url === "/api/tts" && req.method === "POST") {
    const { text = "" } = await readBody(req);
    const key = process.env.ELEVENLABS_API_KEY;
    const voiceId = process.env.ELEVENLABS_VOICE_ID || "21m00Tcm4TlvDq8ikWAM";
    if (!key) {
      res.writeHead(400, { "Content-Type": "application/json" });
      return res.end(JSON.stringify({ error: "ELEVENLABS_API_KEY missing" }));
    }
    const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voiceId}`, {
      method: "POST",
      headers: { "xi-api-key": key, "Content-Type": "application/json" },
      body: JSON.stringify({ text, model_id: "eleven_multilingual_v2" })
    });
    if (!r.ok) {
      res.writeHead(r.status, { "Content-Type": "application/json" });
      return res.end(JSON.stringify({ error: "ElevenLabs error" }));
    }
    const buf = Buffer.from(await r.arrayBuffer());
    res.writeHead(200, { "Content-Type": "audio/mpeg" });
    return res.end(buf);
  }

  res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
  fs.createReadStream(htmlPath).pipe(res);
}).listen(port, "0.0.0.0", () => console.log("Sara running on " + port));
