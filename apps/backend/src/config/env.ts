import dotenv from 'dotenv';
import path from 'node:path';

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const parsePort = (rawPort: string | undefined): number => {
  const parsed = Number(rawPort ?? 4000);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : 4000;
};

export const env = {
  port: parsePort(process.env.PORT),
  mongodbUri: process.env.MONGODB_URI?.trim() || '',
  jwtSecret: process.env.JWT_SECRET?.trim() || '',
  jwtExpiresIn: '7d',
  adminApiKey: process.env.ADMIN_API_KEY?.trim() || '',
  geoapifyApiKey: process.env.GEOAPIFY_API_KEY?.trim() || '',
  geminiApiKey: process.env.GEMINI_API_KEY?.trim() || '',
  geminiModel: process.env.GEMINI_MODEL?.trim() || 'gemini-3.5-flash-lite',
} as const;

export function requireJwtSecret(): string {
  if (!env.jwtSecret) {
    throw new Error('JWT_SECRET non configurato in apps/backend/.env');
  }
  return env.jwtSecret;
}
