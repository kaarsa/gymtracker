/** A readable message from a Supabase error, an Error, or anything else thrown. */
export function errorMessage(error: unknown): string {
  const message =
    typeof error === "object" && error !== null && "message" in error ? String((error as { message: unknown }).message) : "";
  if (/failed to fetch|networkerror|load failed|fetch failed/i.test(message)) return "No connection. Try again when you're online.";
  return message || "Something went wrong. Try again.";
}
