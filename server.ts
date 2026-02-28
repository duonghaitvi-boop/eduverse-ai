import express from "express";
import { createServer } from "http";
import { Server } from "socket.io";
import { createServer as createViteServer } from "vite";
import path from "path";
import Database from "better-sqlite3";
import dotenv from "dotenv";
import fs from "fs";

if (fs.existsSync(".env")) {
  dotenv.config({ override: true });
}

const db = new Database("eduverse.db");

// 1. Khởi tạo Database (Giữ nguyên cấu trúc Social của bạn)
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT, email TEXT UNIQUE, name TEXT, avatar TEXT,
    level INTEGER DEFAULT 1, exp INTEGER DEFAULT 0, streak INTEGER DEFAULT 0,
    anime_mode INTEGER DEFAULT 0, selected_character TEXT DEFAULT 'yukine',
    last_active DATETIME DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS servers (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT, icon TEXT, owner_id INTEGER, FOREIGN KEY(owner_id) REFERENCES users(id));
  CREATE TABLE IF NOT EXISTS channels (id INTEGER PRIMARY KEY AUTOINCREMENT, server_id INTEGER, name TEXT, type TEXT DEFAULT 'text', FOREIGN KEY(server_id) REFERENCES servers(id));
  CREATE TABLE IF NOT EXISTS messages (id INTEGER PRIMARY KEY AUTOINCREMENT, channel_id INTEGER, user_id INTEGER, content TEXT, timestamp DATETIME DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY(channel_id) REFERENCES channels(id), FOREIGN KEY(user_id) REFERENCES users(id));
  CREATE TABLE IF NOT EXISTS posts (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER, content TEXT, type TEXT DEFAULT 'status', attachments TEXT, likes_count INTEGER DEFAULT 0, timestamp DATETIME DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY(user_id) REFERENCES users(id));
  CREATE TABLE IF NOT EXISTS post_likes (post_id INTEGER, user_id INTEGER, PRIMARY KEY(post_id, user_id), FOREIGN KEY(post_id) REFERENCES posts(id), FOREIGN KEY(user_id) REFERENCES users(id));
  CREATE TABLE IF NOT EXISTS friends (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER, friend_id INTEGER, status TEXT DEFAULT 'pending', created_at DATETIME DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY(user_id) REFERENCES users(id), FOREIGN KEY(friend_id) REFERENCES users(id));
  CREATE TABLE IF NOT EXISTS notifications (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER, type TEXT, from_user_id INTEGER, content TEXT, is_read INTEGER DEFAULT 0, created_at DATETIME DEFAULT CURRENT_TIMESTAMP, FOREIGN KEY(user_id) REFERENCES users(id), FOREIGN KEY(from_user_id) REFERENCES users(id));
`);

async function startServer() {
  const app = express();
  const httpServer = createServer(app);
  const io = new Server(httpServer);
  app.use(express.json());

  // --- API AI CHAT (ĐÃ VÔ HIỆU HÓA) ---
  app.post("/api/ai/chat", (req, res) => {
    res.json({ text: "Tính năng AI hiện đang tạm bảo trì để nâng cấp. Cảm ơn bạn đã kiên nhẫn!" });
  });

  // --- CÁC ROUTE SOCIAL (GIỮ NGUYÊN) ---
  app.post("/api/user/settings", (req, res) => {
    const { userId, animeMode, selectedCharacter } = req.body;
    db.prepare("UPDATE users SET anime_mode = ?, selected_character = ? WHERE id = ?").run(animeMode ? 1 : 0, selectedCharacter, userId);
    res.json({ success: true });
  });

  app.get("/api/feed", (req, res) => {
    const posts = db.prepare("SELECT p.*, u.name as author_name, u.avatar as author_avatar FROM posts p JOIN users u ON p.user_id = u.id ORDER BY p.timestamp DESC LIMIT 50").all();
    res.json(posts);
  });

  app.get("/api/user/:id", (req, res) => {
    const user = db.prepare("SELECT * FROM users WHERE id = ?").get(req.params.id);
    res.json(user || { error: "Không tìm thấy" });
  });

  // Socket.io cho Chat giữa người với người
  io.on("connection", (socket) => {
    socket.on("join-channel", (id) => socket.join(`channel-${id}`));
    socket.on("send-message", (data) => {
      const { channelId, userId, content } = data;
      const result = db.prepare("INSERT INTO messages (channel_id, user_id, content) VALUES (?, ?, ?)").run(channelId, userId, content);
      const user = db.prepare("SELECT name, avatar FROM users WHERE id = ?").get(userId) as any;
      io.to(`channel-${channelId}`).emit("new-message", { ...data, id: result.lastInsertRowid, user_name: user?.name, user_avatar: user?.avatar });
    });
  });

  // Vite / Static Files
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({ server: { middlewareMode: true }, appType: "spa" });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.join(__dirname, "dist")));
    app.get("*", (req, res) => res.sendFile(path.join(__dirname, "dist", "index.html")));
  }

  httpServer.listen(3000, "0.0.0.0", () => {
    console.log("🚀 Server EduVerse đã khởi động ổn định tại http://localhost:3000");
  });
}

startServer().catch(err => console.error("Lỗi khởi động:", err));