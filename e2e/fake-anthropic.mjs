import http from "node:http";
const seen = [];
http.createServer((req, res) => {
  if (req.url === "/__seen") { res.end(JSON.stringify(seen)); return; }
  let b = ""; req.on("data", c => b += c); req.on("end", () => {
    try { seen.push({ url: req.url, key: req.headers["x-api-key"], body: JSON.parse(b) }); } catch { seen.push({ url: req.url, raw: b.slice(0, 200) }); }
    res.setHeader("content-type", "application/json");
    res.end(JSON.stringify({ content: [{ type: "text", text: "**Điểm đáng chú ý**\n- Bản AI giả lập cho kiểm thử.\n\n**Một gợi ý nhẹ nhàng**\nĐi ngủ sớm hơn 15 phút." }] }));
  });
}).listen(4010, "127.0.0.1");
