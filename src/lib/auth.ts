import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import prisma from "@/lib/db";
import {
  getAuthAllowedHosts,
  getTrustedOrigins,
  resolveServerAppUrl,
} from "@/lib/app-url";

const googleClientId = process.env.GOOGLE_CLIENT_ID;
const googleClientSecret = process.env.GOOGLE_CLIENT_SECRET;

if (!process.env.BETTER_AUTH_SECRET && process.env.NODE_ENV === "production") {
  console.error(
    "BETTER_AUTH_SECRET is not set. Authentication will fail in production."
  );
}

export const auth = betterAuth({
  database: prismaAdapter(prisma, {
    provider: "postgresql",
  }),
  secret: process.env.BETTER_AUTH_SECRET,
  baseURL: {
    allowedHosts: getAuthAllowedHosts(),
    protocol: process.env.NODE_ENV === "development" ? "http" : "https",
    fallback: resolveServerAppUrl(),
  },
  trustedOrigins: getTrustedOrigins(),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
  },
  ...(googleClientId && googleClientSecret
    ? {
        socialProviders: {
          google: {
            clientId: googleClientId,
            clientSecret: googleClientSecret,
          },
        },
      }
    : {}),
  session: {
    expiresIn: 60 * 60 * 24 * 30, // 30 days
    updateAge: 60 * 60 * 24, // 1 day
  },
  advanced: {
    useSecureCookies: process.env.NODE_ENV === "production",
  },
  user: {
    additionalFields: {
      currency: {
        type: "string",
        defaultValue: "INR",
        required: false,
      },
      language: {
        type: "string",
        defaultValue: "en",
        required: false,
      },
      theme: {
        type: "string",
        defaultValue: "system",
        required: false,
      },
    },
  },
});

export type Session = typeof auth.$Infer.Session;
