const http = require("http");
const fs = require("fs");
const path = require("path");
const port = process.env.PORT || 8080;
const htmlPath = path.join(__dirname, "public", "index.html");
http.createServer((req, res) => {
  if (req.url === "/health") {
    res.writeHead(200, { "Content-Type": "application/json" });
    return res.end(JSON.stringify({ ok: true, assistant: "Sara" }));
  }
  res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
  fs.createReadStream(htmlPath).pipe(res);
}).listen(port, "0.0.0.0", () => console.log("Sara running on " + port));
