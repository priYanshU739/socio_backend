// routes/preference.js
import express from "express";
import mongoose from "mongoose";
import User from "../models/User.js";

const router = express.Router();

// --- helpers ---
async function getUserById(id) {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return { error: { status: 400, message: "Invalid userId (must be a MongoDB ObjectId)." } };
  }
  const user = await User.findById(id).lean();
  if (!user) {
    return { error: { status: 404, message: "User not found for the supplied userId." } };
  }
  return { user };
}

async function upsertPreferences(req, res, next) {
  try {
    const uid = req.body.userId; // no auth required; take from body
    if (!uid) return res.status(400).json({ error: "userId is required in request body." });

    const { error } = await getUserById(uid);
    if (error) return res.status(error.status).json({ error: error.message });

    const {
      interests,
      meetFrequency,
      availability,
      purposeVibe,
      groupSize,
      privacy,
      completedAt,
    } = req.body;

    const updated = await User.findByIdAndUpdate(
      uid,
      {
        $set: {
          preferences: {
            interests,
            meetFrequency,
            availability,
            purposeVibe,
            groupSize,
            privacy,
            completedAt: completedAt ? new Date(completedAt) : new Date(),
          },
        },
      },
      { new: true }
    ).lean();

    return res.json(updated.preferences || {});
  } catch (err) {
    next(err);
  }
}

// --- routes mounted under /api/preference ---
router.put("/", upsertPreferences);
router.post("/", upsertPreferences);

// GET /api/preference      -> read full preferences (requires ?userId=)
router.get("/", async (req, res, next) => {
  try {
    const uid = req.query.userId;
    if (!uid) return res.status(400).json({ error: "userId query param is required." });

    const { error, user } = await getUserById(uid);
    if (error) return res.status(error.status).json({ error: error.message });

    return res.json(user.preferences || {});
  } catch (err) {
    next(err);
  }
});

// GET /api/preference/check -> boolean check (requires ?userId=)
router.get("/check", async (req, res, next) => {
  try {
    const uid = req.query.userId;
    if (!uid) return res.status(400).json({ error: "userId query param is required." });

    const { error, user } = await getUserById(uid);
    if (error) return res.status(error.status).json({ error: error.message });

    const prefs = user.preferences || {};
    const keys = Object.keys(prefs);
    const isFilled =
      keys.length > 0 &&
      keys.some((k) => {
        const v = prefs[k];
        if (Array.isArray(v)) return v.length > 0;
        return v !== null && v !== undefined && String(v).trim() !== "";
      });

    return res.json({ userId: uid, isFilled, preferences: prefs });
  } catch (err) {
    next(err);
  }
});

export default router;
