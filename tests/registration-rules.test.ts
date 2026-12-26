import { describe, expect, it } from "vitest";
import { loginSchema, registrationSchema } from "@/lib/validation/auth";
import { checkEmailDomain } from "@/lib/email-domain";

const valid = {
  username: "ChessPlayer",
  email: "player@gmail.com",
  password: "TestPassword123!",
  confirmPassword: "TestPassword123!",
};

describe("registration rules", () => {
  it("normalizes valid names and emails", () => {
    const result = registrationSchema.parse({ ...valid, email: " PLAYER@GMAIL.COM " });
    expect(result.username).toBe("chessplayer");
    expect(result.email).toBe("player@gmail.com");
  });

  it.each(["abc", "abcdefghijklmnopq", "1234", "_name", "abc def", "a-bc"])(
    "rejects invalid username %s", username => {
      expect(registrationSchema.safeParse({ ...valid, username }).success).toBe(false);
    }
  );

  it.each(["no-at-sign", "player@fake", "player@example.com", "player@domain.invalid"])(
    "rejects invalid or reserved email %s", email => {
      expect(registrationSchema.safeParse({ ...valid, email }).success).toBe(false);
    }
  );

  it("preserves legacy login usernames", () => {
    expect(loginSchema.safeParse({ username: "abc", password: valid.password }).success).toBe(true);
    expect(loginSchema.safeParse({ username: "12345678901234567890", password: valid.password }).success).toBe(true);
  });

  it("rejects short passwords and mismatched confirmations", () => {
    expect(registrationSchema.safeParse({ ...valid, password: "short", confirmPassword: "short" }).success).toBe(false);
    expect(registrationSchema.safeParse({ ...valid, confirmPassword: "DifferentPassword" }).success).toBe(false);
  });
});

describe("registration email DNS checks (mocked)", () => {
  it("accepts a domain with mail routing", async () => {
    expect(await checkEmailDomain("player@gmail.com", async () => [{ exchange: "mx.google.com", priority: 10 }])).toBe("valid");
  });
  it("rejects missing MX and null MX", async () => {
    expect(await checkEmailDomain("player@nomail.org", async () => [])).toBe("invalid");
    expect(await checkEmailDomain("player@nomail.org", async () => [{ exchange: ".", priority: 0 }])).toBe("invalid");
  });
  it("rejects nonexistent domains", async () => {
    expect(await checkEmailDomain("player@nomail.org", async () => {
      throw Object.assign(new Error("DNS"), { code: "ENOTFOUND" });
    })).toBe("invalid");
  });
  it("returns a retryable error when DNS is unavailable", async () => {
    expect(await checkEmailDomain("player@gmail.com", async () => {
      throw Object.assign(new Error("DNS"), { code: "ETIMEOUT" });
    })).toBe("unavailable");
  });
});
