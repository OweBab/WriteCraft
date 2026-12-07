/**
 * Environment variable schema.
 * Keep this as the single place where client-side env vars are read and validated.
 */
export interface AppEnv {
  appName: string;
  apiBaseUrl: string | undefined;
  enableRemoteTransform: boolean;
}

function readBoolean(value: string | undefined): boolean {
  return value === 'true' || value === '1';
}

export const env: AppEnv = {
  appName: import.meta.env.VITE_APP_NAME ?? 'WriteCraft',
  apiBaseUrl: import.meta.env.VITE_API_BASE_URL || undefined,
  enableRemoteTransform: readBoolean(import.meta.env.VITE_ENABLE_REMOTE_TRANSFORM),
};
