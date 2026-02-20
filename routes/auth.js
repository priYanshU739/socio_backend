// routes/auth.js
import express from "express";
import jwt from "jsonwebtoken";
import { OAuth2Client } from "google-auth-library";
import User from "../models/User.js";

const router = express.Router();

const {
  GOOGLE_CLIENT_ID = "",
  JWT_SECRET = "dev_jwt_secret_change_me",
  NODE_ENV = "development",

  // Cookie controls (override via .env if needed)
  COOKIE_NAME = "token",
  COOKIE_SAMESITE = NODE_ENV === "production" ? "none" : "lax", // 'lax' for same-origin dev (via proxy)
  COOKIE_SECURE = NODE_ENV === "production" ? "true" : "false", // 'true' requires HTTPS
  COOKIE_DOMAIN, // optional (omit for localhost)
} = process.env;

const googleClient = new OAuth2Client(GOOGLE_CLIENT_ID);

async function verifyGoogleCredential(credential) {
  const ticket = await googleClient.verifyIdToken({
    idToken: credential,
    audience: GOOGLE_CLIENT_ID,
  });
  const p = ticket.getPayload();
  return {
    googleId: p.sub,
    name: p.name,
    email: p.email,
    picture: p.picture,
    emailVerified: p.email_verified,
  };
}

function setSessionCookie(res, user) {
  const token = jwt.sign(
    { uid: user._id, gid: user.googleId, name: user.name, email: user.email },
    JWT_SECRET,
    { expiresIn: "7d" }
  );

  const cookieOptions = {
    httpOnly: true,
    sameSite: COOKIE_SAMESITE,           // 'lax' is OK with proxy (same-origin)
    secure: COOKIE_SECURE === "true",    // must be true if SameSite=None over HTTPS
    path: "/",
    maxAge: 7 * 24 * 60 * 60 * 1000,
    ...(COOKIE_DOMAIN ? { domain: COOKIE_DOMAIN } : {}),
  };

  res.cookie(COOKIE_NAME, token, cookieOptions);
}

router.post("/logout", (req, res) => {
  const clearOptions = {
    httpOnly: true,
    sameSite: COOKIE_SAMESITE,
    secure: COOKIE_SECURE === "true",
    path: "/",
    ...(COOKIE_DOMAIN ? { domain: COOKIE_DOMAIN } : {}),
  };
  res.clearCookie(COOKIE_NAME, clearOptions);
  res.json({ ok: true });
});

router.post("/google", async (req, res) => {
  try {
    const { credential } = req.body || {};
    if (!credential) return res.status(400).json({ error: "Missing credential" });

    let g;
    try {
      g = await verifyGoogleCredential(credential);
    } catch {
      return res.status(401).json({ error: "Google token verification failed" });
    }

    if (!g.emailVerified) {
      return res.status(401).json({ error: "Email not verified by Google" });
    }

    // Use googleId OR email (not name) to identify
    let user = await User.findOne({ $or: [{ googleId: g.googleId }, { email: g.email }] });

    if (!user) {
      user = await User.create({
        googleId: g.googleId,
        name: g.name,
        email: g.email,
        picture: g.picture,
      });
    } else {
      const updates = {};
      if (user.name !== g.name) updates.name = g.name;
      if (user.email !== g.email) updates.email = g.email;
      if (user.picture !== g.picture) updates.picture = g.picture;
      if (Object.keys(updates).length) {
        await User.updateOne({ _id: user._id }, { $set: updates });
        user = await User.findById(user._id);
      }
    }

    setSessionCookie(res, user);
    return res.json({
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        picture: user.picture,
        googleId: user.googleId,
      },
    });
  } catch (err) {
    if (err?.code === 11000) {
      return res.status(409).json({ error: "User already exists" });
    }
    return res.status(500).json({ error: "Authentication failed" });
  }
});

router.get("/me", async (req, res) => {
  try {
    const token = req.cookies?.[COOKIE_NAME];
    if (!token) return res.status(401).json({ error: "Not signed in" });

    const payload = jwt.verify(token, JWT_SECRET);
    const user = await User.findById(payload.uid).lean();
    if (!user) return res.status(401).json({ error: "Invalid session" });

    res.json({
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        picture: user.picture,
        googleId: user.googleId,
      },
    });
  } catch {
    return res.status(401).json({ error: "Invalid or expired session" });
  }
});

export default router;
