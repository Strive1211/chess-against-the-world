import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import { prisma } from "@/lib/prisma";
import { loginSchema } from "@/lib/validation/auth";
import { verifyPassword } from "@/lib/password";
import { getClientIP } from "@/lib/request";
import {
  loginIPLimiter,
  loginUsernameLimiter,
  globalLoginLimiter,
} from "@/lib/ratelimit";

const DUMMY_PASSWORD_HASH = "$argon2id$v=19$m=19456,t=2,p=1$HBjUsw5o+eQGuuygqQgMgA$pvVXnzDGXRlZ3cPwv7SiR87VtoUWnEVpOBEkhBkQgRY";

export const { handlers, signIn, signOut, auth } = NextAuth({
  session: {
    strategy: "jwt",
    maxAge: 7 * 24 * 60 * 60,
  },

  pages: {
    signIn: "/",
  },

  providers: [
    Credentials({
      credentials: {
        username: {
          label: "Username",
          type: "text",
        },
        password: {
          label: "Password",
          type: "password",
        },
      },

      async authorize(credentials, request) {
        try {
          // 1. Check IP rate limit
          const ip = getClientIP(request);
          const ipLimit = await loginIPLimiter.limit(ip);

          if (!ipLimit.success) {
            return null;
          }

          // 2. Validate login credentials
          const validation = loginSchema.safeParse(credentials);

          if (!validation.success) {
            return null;
          }

          const { username, password } = validation.data;

          // 3. Check username rate limit
          const usernameLimit =
            await loginUsernameLimiter.limit(username);

          if (!usernameLimit.success) {
            return null;
          }

          // 4. Check global rate limit
          const globalLimit =
            await globalLoginLimiter.limit("global");

          if (!globalLimit.success) {
            return null;
          }

          // 5. Retrieve the user
          const user = await prisma.user.findUnique({
            where: { username },
            select: {
              id: true,
              username: true,
              passwordHash: true,
            },
          });

          // 6. Verify password
          const passwordMatches = await verifyPassword(
            password,
            user?.passwordHash ?? DUMMY_PASSWORD_HASH
          );

          if (!user || !passwordMatches) {
            return null;
          }

          // 7. Return authenticated user
          return {
            id: user.id,
            name: user.username,
          };
        } catch {
          console.error("[AUTH] Login operation failed.");
          return null;
        }
      },
    }),
  ],

  callbacks: {
    async jwt({ token, user }) {
      if (user?.id) {
        token.sub = user.id;
      }

      return token;
    },

    async session({ session, token }) {
      if (session.user && token.sub) {
        session.user.id = token.sub;
      }

      return session;
    },
  },
});