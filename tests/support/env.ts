import 'dotenv/config';

export const BASE_URL = process.env.M12_BASE_URL ?? 'https://test.2012mahindians.org';

export type Role = 'admin' | 'standard' | 'premium';
export type Viewer = Role | 'anonymous';

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Missing environment variable ${name}. Copy .env.example to .env and fill it in.`);
  return value;
}

export const USERS: Record<Role, { email: string; password: string }> = {
  admin: { email: required('M12_ADMIN_EMAIL'), password: required('M12_ADMIN_PASSWORD') },
  standard: { email: required('M12_STANDARD_EMAIL'), password: required('M12_STANDARD_PASSWORD') },
  premium: { email: required('M12_PREMIUM_EMAIL'), password: required('M12_PREMIUM_PASSWORD') },
};

export const authFile = (role: Role) => `.auth/${role}.json`;

/** Unique per `npx playwright test` run (set in playwright.config.ts). */
export const RUN_ID = process.env.M12_RUN_ID ?? 'local';

/** Every record the suite creates starts with this prefix. */
export const PREFIX = 'M12 TEST';

/** Name for a record created by this run, e.g. "M12 TEST Members Ticket mhz3k1". */
export const testName = (name: string) => `${PREFIX} ${name} ${RUN_ID}`;

/** Gmail plus-alias for the temporary registration user (M12-T018). */
export const registrationEmail = () =>
  (process.env.M12_REG_EMAIL_TEMPLATE ?? 'garliccollective2+m12reg-{run}@gmail.com').replace('{run}', RUN_ID);
