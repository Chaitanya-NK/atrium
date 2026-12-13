import 'server-only';
import postgres from 'postgres';
import { env } from '@/config/env';

export const db = postgres(env.APP_DATABASE_URL, { max: 5 });
