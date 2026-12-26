"use client";

import { useState, type FormEvent } from "react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";

export default function AuthForm() {
  const router = useRouter();

  const [mode, setMode] = useState<"register" | "login">(
    "register"
  );

  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");

  const isRegistering = mode === "register";

  function switchMode() {
    setMode(isRegistering ? "login" : "register");
    setError("");
    setPassword("");
    setConfirmPassword("");
    setShowPassword(false);
  }

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (isLoading) return;

    setError("");
    setIsLoading(true);

    try {
      if (isRegistering) {
        if (password !== confirmPassword) {
          setError("Passwords do not match.");
          return;
        }

        const response = await fetch("/api/auth/register", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            username,
            email,
            password,
            confirmPassword,
          }),
        });

        const data = await response.json();

        if (!response.ok) {
          setError(
            data.issues?.[0]?.message ||
              data.error ||
              "Registration failed."
          );
          return;
        }
      }

      const result = await signIn("credentials", {
        username,
        password,
        redirect: false,
        redirectTo: "/play",
      });

      if (!result || result.error || !result.ok) {
        if (isRegistering) {
          setMode("login");
          setError(
            "Account created. Please log in to continue."
          );
        } else {
          setError(
            "Unable to log in. Check your credentials or try again later."
          );
        }

        return;
      }

      router.replace("/play");
      router.refresh();
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setIsLoading(false);
    }
  }

  const inputStyle =
    "w-full rounded-sm border border-[#36577e] " +
    "bg-[#08111f] px-4 py-3 text-white " +
    "placeholder:text-[#8299b5] outline-none " +
    "focus:border-[#4eaaff] focus:ring-1 focus:ring-[#4eaaff]";

  return (
    <div className="w-full max-w-md rounded-sm border
      border-[#36577e] bg-[#101d30] p-5 sm:p-8 shadow-xl">

      <h2 className="text-xl font-bold uppercase tracking-wide text-[#d5e5f5] sm:text-2xl">
        {isRegistering ? "Create your account" : "Welcome back"}
      </h2>

      <p className="mt-2 text-sm text-[#a0b6d0]">
        {isRegistering
          ? "Join the challenge and take on the World."
          : "Log in to continue your challenge."}
      </p>

      <form onSubmit={handleSubmit} className="mt-6 space-y-4">

        <div>
          <label htmlFor="username"
            className="mb-1 block text-sm text-[#c4d9f4]">
            Username
          </label>

          <input
            id="username"
            type="text"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="Choose a username"
            autoComplete="username"
            minLength={3}
            maxLength={20}
            pattern="[a-zA-Z0-9_]+"
            required
            disabled={isLoading}
            className={inputStyle}
          />
        </div>

        {isRegistering && (
          <div>
            <label htmlFor="email"
              className="mb-1 block text-sm text-[#c4d9f4]">
              Email address
            </label>

            <input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              autoComplete="email"
              maxLength={254}
              required
              disabled={isLoading}
              className={inputStyle}
            />
          </div>
        )}

        <div>
          <label htmlFor="password"
            className="mb-1 block text-sm text-[#c4d9f4]">
            Password
          </label>

          <div className="relative">
            <input
              id="password"
              type={showPassword ? "text" : "password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={
                isRegistering
                  ? "At least 12 characters"
                  : "Enter your password"
              }
              autoComplete={
                isRegistering
                  ? "new-password"
                  : "current-password"
              }
              minLength={isRegistering ? 12 : 1}
              maxLength={128}
              required
              disabled={isLoading}
              className={`${inputStyle} pr-16`}
            />

            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              aria-pressed={showPassword}
              className="absolute right-4 top-1/2
                -translate-y-1/2 text-sm text-[#a0b6d0]
                hover:text-white"
            >
              {showPassword ? "Hide" : "Show"}
            </button>
          </div>
        </div>

        {isRegistering && (
          <div>
            <label htmlFor="confirmPassword"
              className="mb-1 block text-sm text-[#c4d9f4]">
              Confirm password
            </label>

            <input
              id="confirmPassword"
              type={showPassword ? "text" : "password"}
              value={confirmPassword}
              onChange={(e) =>
                setConfirmPassword(e.target.value)
              }
              placeholder="Repeat your password"
              autoComplete="new-password"
              maxLength={128}
              required
              disabled={isLoading}
              className={inputStyle}
            />
          </div>
        )}

        {error && (
          <p role="alert" className="rounded-sm border
            border-red-900 bg-red-950/50 p-3
            text-sm text-red-300">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={isLoading}
          className="w-full rounded-sm border border-[#4f8dd2] bg-[#174375]
            px-4 py-3 font-semibold text-white
            transition hover:bg-[#255a93]
            disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isLoading
            ? "Please wait..."
            : isRegistering
              ? "Create account"
              : "Log in"}
        </button>
      </form>

      <p className="mt-6 text-center text-sm text-[#a0b6d0]">
        {isRegistering
          ? "Already have an account? "
          : "Don't have an account? "}

        <button
          type="button"
          onClick={switchMode}
          disabled={isLoading}
          className="font-medium text-[#83bfff]
            hover:text-[#d5e5f5]"
        >
          {isRegistering ? "Log in" : "Register"}
        </button>
      </p>
    </div>
  );
}
