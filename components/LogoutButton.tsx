"use client";

import { useState } from "react";
import { signOut } from "next-auth/react";

export default function LogoutButton() {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleLogout() {
    setIsLoading(true);
    setError("");

    try {
      await signOut({
        redirectTo: "/",
      });
    } catch {
      setError("Unable to log out. Please try again.");
      setIsLoading(false);
    }
  }

  return (
    <div>
      <button
        type="button"
        onClick={handleLogout}
        disabled={isLoading}
        className="rounded-sm border border-[#36577e]
          px-3 py-2 text-xs sm:text-sm font-medium
          transition hover:bg-[#174375]
          disabled:cursor-not-allowed disabled:opacity-50"
      >
        {isLoading ? "Logging out..." : "Log out"}
      </button>

      {error && (
        <p role="alert" className="mt-2 text-sm text-red-500">
          {error}
        </p>
      )}
    </div>
  );
}
