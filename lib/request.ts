export function getClientIP(request: Request): string {
  if (process.env.VERCEL === "1") {
    return (
      request.headers
        .get("x-vercel-forwarded-for")
        ?.split(",")[0]
        .trim() || "unknown"
    );
  }

  return "local";
}