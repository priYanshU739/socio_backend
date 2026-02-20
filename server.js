// // server.js
// import "dotenv/config";
// import express from "express";
// import cors from "cors";
// import cookieParser from "cookie-parser";
// import mongoose from "mongoose";
// import jwt from "jsonwebtoken";

// import preferencesRouter from "./routes/preference.js";
// import authRouter from "./routes/auth.js";
// import { startSession } from "./sessionManager.js";

// const app = express();

// const PORT = process.env.PORT || 4000;
// const FRONTEND_ORIGIN = process.env.FRONTEND_ORIGIN || "http://localhost:5173";
// const JWT_SECRET = process.env.JWT_SECRET || "dev_only_change_me";

// app.use(cors({ origin: FRONTEND_ORIGIN, credentials: true }));
// app.use(express.json());
// app.use(cookieParser());

// // Health check
// app.get("/api/health", (_req, res) => res.json({ ok: true }));

// app.use("/api/preference", preferencesRouter);
// app.use("/api/auth", authRouter);

// // 🔐 Auth middleware
// function requireAuth(req, res, next) {
//   const token = req.cookies?.token;
//   if (!token) return res.status(401).json({ error: "Not authenticated" });

//   try {
//     req.user = jwt.verify(token, JWT_SECRET);
//     next();
//   } catch {
//     return res.status(401).json({ error: "Invalid session" });
//   }
// }

// // -----------------------------
// // 🎮 PIXEL STREAMING SESSIONS
// // -----------------------------

// app.post("/api/session/start", requireAuth, (req, res) => {
//   const userId = req.user.email;

//   const session = startSession(userId);

//   console.log(session.playerPort, "player port");

//   res.json({
//     streamUrl: `http://10.22.22.174:${session.playerPort}/player.html`,
//   });
// });

// // app.post("/api/session/stop", requireAuth, (req, res) => {
// //   const userId = req.user.email;
// //   stopSession(userId);
// //   res.json({ ok: true });
// // });

// // Example protected route
// app.get("/api/protected/data", requireAuth, (req, res) => {
//   res.json({ ok: true, user: req.user });
// });

// async function start() {
//   try {
//     if (process.env.MONGODB_URI) {
//       await mongoose.connect(process.env.MONGODB_URI);
//       console.log("✅ MongoDB connected");
//     } else {
//       console.warn("⚠️ No MongoDB — running without DB");
//     }

//     app.listen(PORT, () =>
//       console.log(`🚀 API running on http://localhost:${PORT}`)
//     );
//   } catch (err) {
//     console.error("Startup error:", err);
//     process.exit(1);
//   }
// }

// start();



// server.js
import "dotenv/config";
import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import mongoose from "mongoose";
import jwt from "jsonwebtoken";
import preferencesRouter from "./routes/preference.js";
import authRouter from "./routes/auth.js";
import { startSession, stopSession, getSession } from "./sessionManager.js";

const app = express();
const PORT = process.env.PORT || 4000;
// On Vercel, same origin; otherwise use env or default
const FRONTEND_ORIGIN = process.env.FRONTEND_ORIGIN
  || process.env.CLIENT_ORIGIN
  || (process.env.VERCEL_URL && `https://${process.env.VERCEL_URL}`)
  || "http://localhost:5173";
const JWT_SECRET = process.env.JWT_SECRET || "dev_only_change_me";
const IS_VERCEL = !!process.env.VERCEL;

// Dedicated server configuration
const DEDICATED_SERVER_IP = process.env.DEDICATED_SERVER_IP || "127.0.0.1";
const DEDICATED_SERVER_PORT = process.env.DEDICATED_SERVER_PORT || "7777";

app.use(cors({ origin: FRONTEND_ORIGIN, credentials: true }));
app.use(express.json());
app.use(cookieParser());

// Health check
app.get("/api/health", (_req, res) => res.json({ ok: true }));

app.use("/api/preference", preferencesRouter);
app.use("/api/auth", authRouter);

// 🔐 Auth middleware
function requireAuth(req, res, next) {
  const token = req.cookies?.token;
  if (!token) return res.status(401).json({ error: "Not authenticated" });

  try {
    req.user = jwt.verify(token, JWT_SECRET);
    next();
  } catch {
    return res.status(401).json({ error: "Invalid session" });
  }
}

// -----------------------------
// 🎮 PIXEL STREAMING SESSIONS
// -----------------------------

/**
 * Start a Pixel Streaming session for the authenticated user
 * All users connect to the SAME dedicated server
 */
app.post("/api/session/start", requireAuth, (req, res) => {
  try {
    const userId = req.user.email;
    const session = startSession(userId);

    if (session.stub) {
      return res.json({
        streamUrl: null,
        stub: true,
        message: "VR / Pixel Streaming is only available when running the backend locally (Unreal + Wilbur). This deployment is API-only."
      });
    }

    console.log(`[API] Session started for ${userId} on port ${session.httpPort}`);
    const streamUrl = `http://10.22.22.174:${session.httpPort}/player.html?userEmail=${encodeURIComponent(userId)}`;

    res.json({
      streamUrl,
      playerPort: session.httpPort,
      serverAddress: `${DEDICATED_SERVER_IP}:${DEDICATED_SERVER_PORT}`,
      message: "Session started. All users connect to the same dedicated server."
    });
  } catch (error) {
    console.error("[API] Error starting session:", error);
    res.status(500).json({ error: error.message || "Failed to start session" });
  }
});

/**
 * Stop a Pixel Streaming session for the authenticated user
 */
app.post("/api/session/stop", requireAuth, (req, res) => {
  try {
    const userId = req.user.email;
    stopSession(userId);
    console.log(`[API] Session stopped for ${userId}`);
    res.json({ ok: true, message: "Session stopped" });
  } catch (error) {
    console.error("[API] Error stopping session:", error);
    res.status(500).json({ error: error.message || "Failed to stop session" });
  }
});

/**
 * Get current session info for the authenticated user
 */
app.get("/api/session/info", requireAuth, (req, res) => {
  try {
    const userId = req.user.email;
    const session = getSession(userId);
    
    if (!session) {
      return res.json({ hasSession: false });
    }
    
    res.json({
      hasSession: true,
      playerPort: session.httpPort,
      serverAddress: `${DEDICATED_SERVER_IP}:${DEDICATED_SERVER_PORT}`,
      createdAt: session.createdAt,
      lastActivity: session.lastActivity
    });
  } catch (error) {
    console.error("[API] Error getting session info:", error);
    res.status(500).json({ error: error.message || "Failed to get session info" });
  }
});

// Example protected route
app.get("/api/protected/data", requireAuth, (req, res) => {
  res.json({ ok: true, user: req.user });
});

/** Connect MongoDB (idempotent). Used by Vercel serverless. */
export async function init() {
  if (mongoose.connection.readyState === 1) return;
  if (process.env.MONGODB_URI) {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log("✅ MongoDB connected");
  } else {
    console.warn("⚠️ No MongoDB — running without DB");
  }
}

async function start() {
  try {
    await init();
    app.listen(PORT, () => {
      console.log(`🚀 API running on http://localhost:${PORT}`);
      console.log(`📡 Dedicated server: ${DEDICATED_SERVER_IP}:${DEDICATED_SERVER_PORT}`);
      console.log(`🌐 Frontend origin: ${FRONTEND_ORIGIN}`);
    });
  } catch (err) {
    console.error("Startup error:", err);
    process.exit(1);
  }
}

// Only start HTTP server when not on Vercel (serverless handles requests there)
if (!IS_VERCEL) {
  start();
}

export { app };
