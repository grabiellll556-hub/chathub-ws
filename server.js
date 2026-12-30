const http = require("http");
const { WebSocketServer } = require("ws");

const PORT = process.env.PORT || 8080;

const server = http.createServer((req, res) => {
  res.writeHead(200, { "Content-Type": "text/plain" });
  res.end("ChatHub WS OK");
});

const wss = new WebSocketServer({ server });
const rooms = new Map(); // roomId -> Set<WebSocket>

function joinRoom(ws, roomId) {
  if (ws.roomId && rooms.has(ws.roomId)) {
    rooms.get(ws.roomId).delete(ws);
  }
  ws.roomId = roomId;
  if (!rooms.has(roomId)) {
    rooms.set(roomId, new Set());
  }
  rooms.get(roomId).add(ws);
}

wss.on("connection", (ws) => {
  joinRoom(ws, "sala-general");

  ws.on("message", (raw) => {
    let packet;
    try {
      packet = JSON.parse(raw.toString());
    } catch {
      return;
    }

    const roomId = String(packet.room || ws.roomId || "sala-general").slice(0, 64);
    if (roomId !== ws.roomId) {
      joinRoom(ws, roomId);
    }

    const peers = rooms.get(roomId);
    if (!peers) return;

    const outgoing = JSON.stringify({ ...packet, room: roomId });
    for (const peer of peers) {
      if (peer !== ws && peer.readyState === 1) {
        peer.send(outgoing);
      }
    }
  });

  ws.on("close", () => {
    if (ws.roomId && rooms.has(ws.roomId)) {
      rooms.get(ws.roomId).delete(ws);
    }
  });
});

server.listen(PORT, () => {
  console.log(`WS listening on :${PORT}`);
});
