import { createAuthClient } from "better-auth/react";

/**
 * Omit baseURL so the client uses the current browser origin.
 * This avoids broken auth when NEXT_PUBLIC_APP_URL is unset on Vercel.
 */
export const authClient = createAuthClient();

export const { signIn, signUp, signOut, useSession } = authClient;
