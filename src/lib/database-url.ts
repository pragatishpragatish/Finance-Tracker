/**
 * Resolves the Prisma database URL.
 *
 * Supabase pooler (port 6543) requires ?pgbouncer=true or Prisma throws:
 * "prepared statement already exists"
 *
 * For local development we prefer DIRECT_URL (port 5432) to avoid pooler issues.
 */
export function getDatabaseUrl(): string {
  const databaseUrl = process.env.DATABASE_URL;
  const directUrl = process.env.DIRECT_URL;

  if (!databaseUrl && !directUrl) {
    throw new Error("DATABASE_URL or DIRECT_URL must be set in .env");
  }

  // Local dev: direct connection is more reliable than the pooler
  if (
    process.env.NODE_ENV === "development" &&
    directUrl &&
    process.env.DATABASE_USE_POOLER !== "true"
  ) {
    return directUrl;
  }

  if (!databaseUrl) {
    return directUrl!;
  }

  return withPgBouncerParams(databaseUrl);
}

function withPgBouncerParams(url: string): string {
  const isSupabasePooler =
    url.includes("pooler.supabase.com") || url.includes(":6543");

  if (!isSupabasePooler) {
    return url;
  }

  try {
    const parsed = new URL(url);
    parsed.searchParams.set("pgbouncer", "true");
    // Recommended for serverless / pooled connections
    if (!parsed.searchParams.has("connection_limit")) {
      parsed.searchParams.set("connection_limit", "1");
    }
    return parsed.toString();
  } catch {
    // Fallback if URL parsing fails
    if (url.includes("pgbouncer=true")) return url;
    const separator = url.includes("?") ? "&" : "?";
    return `${url}${separator}pgbouncer=true&connection_limit=1`;
  }
}
