// models/User.js
import mongoose from "mongoose";

const PreferenceSchema = new mongoose.Schema(
  {
    interests:     { type: [String], default: [], validate: v => Array.isArray(v) },
    meetFrequency: { type: String, enum: ["Once a week","Twice a week","Thrice a week","Daily","Weekends only"] },
    availability:  { type: [String], default: [], enum: ["Weekdays","Weekends","Mornings","Afternoons","Evenings","Late night"] },
    purposeVibe:   { type: [String], default: [] }, // merged page options
    groupSize:     { type: String, enum: ["1 : 1","Small (3-5)","Medium (6-12)","Large (13+)"] },
    privacy:       { type: String, enum: ["Private (invite only)","Friends of friends","Open to all"] },
    completedAt:   { type: Date }
  },
  { _id: false, timestamps: false }
);

const UserSchema = new mongoose.Schema(
  {
    googleId: { type: String, index: true, unique: true, sparse: true },

    // ⚠️ Names are rarely unique in real life; remove `unique: true`
    name:     { type: String, required: true, trim: true },

    // Keep email unique + normalized
    email:    { type: String, required: true, lowercase: true, trim: true, unique: true },

    picture:  { type: String },

    // Embedded preferences
    preferences: { type: PreferenceSchema, default: {} },
  },
  { timestamps: true }
);

// Normalize name
UserSchema.pre("save", function (next) {
  if (this.name) this.name = this.name.trim();
  next();
});

export default mongoose.model("User", UserSchema);
