import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { registrationSchema } from "@/lib/validation/auth";
import { hashPassword } from "@/lib/password";
import {
  registrationLimiter,
  globalRegistrationLimiter,
} from "@/lib/ratelimit";
import { getClientIP } from "@/lib/request";
import { checkEmailDomain } from "@/lib/email-domain";

export async function POST(request: Request) {
  const ip = getClientIP(request);

  // 1. Apply registration rate limits
  try {
    const individualLimit = await registrationLimiter.limit(ip);

    if (!individualLimit.success) {
      return NextResponse.json(
        { error: "Too many registration attempts. Try again later." },
        { status: 429 }
      );
    }

    const globalLimit =
      await globalRegistrationLimiter.limit("global");

    if (!globalLimit.success) {
      return NextResponse.json(
        { error: "Registration is temporarily busy. Try again later." },
        { status: 429 }
      );
    }
  } catch (error) {
    console.error("[REGISTRATION RATE LIMIT ERROR]", error);

    return NextResponse.json(
      { error: "Registration is temporarily unavailable." },
      { status: 503 }
    );
  }

  // 2. Parse the request
  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid request body." },
      { status: 400 }
    );
  }

  // 3. Validate registration details
  const validation = registrationSchema.safeParse(body);

  if (!validation.success) {
    return NextResponse.json(
      {
        error: "Invalid registration details.",
        issues: validation.error.issues.map((issue) => ({
          field: issue.path.join("."),
          message: issue.message,
        })),
      },
      { status: 400 }
    );
  }

  const { username, email, password } = validation.data;

  try {
    // 4. Check for existing accounts
    const existingUser = await prisma.user.findFirst({
      where: {
        OR: [{ username }, { email }],
      },
      select: {
        id: true,
      },
    });

    if (existingUser) {
      return NextResponse.json(
        { error: "Username or email is already registered." },
        { status: 409 }
      );
    }

    // Validate mail routing before hashing or creating an account.
    const domainStatus = await checkEmailDomain(email);

    if (domainStatus === "invalid") {
      return NextResponse.json(
        { error: "Enter an email address from a domain that accepts email." },
        { status: 400 }
      );
    }

    if (domainStatus === "unavailable") {
      console.warn("[REGISTRATION EMAIL DNS UNAVAILABLE]");
      return NextResponse.json(
        { error: "Email domain check is temporarily unavailable. Please try again." },
        { status: 503 }
      );
    }

    // 5. Securely hash the password
    const passwordHash = await hashPassword(password);

    // 6. Create the user
    const user = await prisma.user.create({
      data: {
        username,
        email,
        passwordHash,
      },
      select: {
        id: true,
        username: true,
        createdAt: true,
      },
    });

    // 7. Return safe account information
    return NextResponse.json(
      {
        message: "Account created successfully.",
        user,
      },
      { status: 201 }
    );
  } catch (error) {
    // Handle simultaneous duplicate registration attempts
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "P2002"
    ) {
      return NextResponse.json(
        { error: "Username or email is already registered." },
        { status: 409 }
      );
    }

    console.error("[REGISTRATION ERROR]", error);

    return NextResponse.json(
      { error: "Unable to create account. Try again later." },
      { status: 500 }
    );
  }
}
