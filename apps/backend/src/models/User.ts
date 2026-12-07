import { Schema, model, type Document } from 'mongoose';
import { EVENT_CATEGORIES, type UserPreferences } from '@explora/shared';

export interface UserDocument extends Document {
  email: string;
  passwordHash: string;
  points: number;
  preferences: UserPreferences;
  createdAt: Date;
  updatedAt: Date;
}

const userPreferencesSchema = new Schema<UserPreferences>(
  {
    categories: {
      type: [String],
      enum: EVENT_CATEGORIES,
      default: [],
    },
    onboardingCompleted: {
      type: Boolean,
      default: false,
    },
  },
  { _id: false }
);

const userSchema = new Schema<UserDocument>(
  {
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    passwordHash: {
      type: String,
      required: true,
    },
    points: {
      type: Number,
      default: 0,
      min: 0,
    },
    preferences: {
      type: userPreferencesSchema,
      default: () => ({ categories: [], onboardingCompleted: false }),
    },
  },
  {
    timestamps: true,
  }
);

export const UserModel = model<UserDocument>('User', userSchema);
