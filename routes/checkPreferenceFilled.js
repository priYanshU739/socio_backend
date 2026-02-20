// routes/preferenceCheck.js
import express from "express";
import mongoose from "mongoose";
import User from "../models/User.js";

const router = express.Router();

// Validate userId and fetch user
async function getUserById(id) {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return {
      error: {
        status: 400,
        message: "Invalid userId. Expected a MongoDB ObjectId.",
      },
    };
  }
  const user = await User.findById(id).lean();
  if (!user) {
    return {
      error: {
        status: 404,
        message: "User not found for the supplied userId.",
      },
    };
  }
  return { user };
}

// -------------------------------------------
// Route: GET /api/preference/check?userId=<ObjectId>
// -------------------------------------------
router.get("/checkPreference", async (req, res, next) => {
  try {
    const uid = req.query.userId;
    if (!uid)
      return res.status(400).json({ error: "Missing userId in query params." });

    const { error, user } = await getUserById(uid);
    if (error) return res.status(error.status).json({ error: error.message });

    // Check if user.preferences exists and has any filled keys
    const prefs = user.preferences || {};
    const filledKeys = Object.keys(prefs).filter(
      (k) => prefs[k] !== null && prefs[k] !== undefined && prefs[k].length !== 0
    );

    const isFilled = filledKeys.length > 0;

    return res.json({
      userId: uid,
      isFilled,
      filledKeys,
      preferences: prefs,
    });
  } catch (err) {
    next(err);
  }
});

export default router;
