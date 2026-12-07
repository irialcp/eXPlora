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
} as const;
