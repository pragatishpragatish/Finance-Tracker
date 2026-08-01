const LOCAL_ORIGIN = "http://localhost:3000";

function stripTrailingSlash(url: string) {
  return url.replace(/\/$/, "");
}

/** Canonical app URL for server-side auth (Better Auth callbacks, cookies) */
export function resolveServerAppUrl(): string {
  if (process.env.BETTER_AUTH_URL) {
    return stripTrailingSlash(process.env.BETTER_AUTH_URL);
  }
  if (process.env.NEXT_PUBLIC_APP_URL) {
    return stripTrailingSlash(process.env.NEXT_PUBLIC_APP_URL);
  }
  if (process.env.VERCEL_URL) {
    return `https://${process.env.VERCEL_URL}`;
  }
  return LOCAL_ORIGIN;
}

/** Origins allowed for CSRF / OAuth callbacks (supports Vercel preview URLs) */
export function getTrustedOrigins(): string[] {
  const origins = new Set<string>([
    LOCAL_ORIGIN,
    "https://*.vercel.app",
    "http://localhost:3000",
  ]);

  const candidates = [
    process.env.BETTER_AUTH_URL,
    process.env.NEXT_PUBLIC_APP_URL,
    process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : undefined,
    process.env.VERCEL_BRANCH_URL
      ? `https://${process.env.VERCEL_BRANCH_URL}`
      : undefined,
  ];

  for (const value of candidates) {
    if (!value) continue;
    try {
      origins.add(new URL(value).origin);
    } catch {
      origins.add(stripTrailingSlash(value));
    }
  }

  return [...origins];
}

export function getAuthAllowedHosts(): string[] {
  const hosts = new Set<string>(["localhost:3000", "*.vercel.app"]);

  const url = process.env.BETTER_AUTH_URL ?? process.env.NEXT_PUBLIC_APP_URL;
  if (url) {
    try {
      hosts.add(new URL(url).host);
    } catch {
      // ignore invalid URL
    }
  }

  return [...hosts];
}
