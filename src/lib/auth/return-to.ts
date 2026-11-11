const LOCAL_ORIGIN = "https://habitapp.invalid";

/** Accept only same-origin admin paths for post-authentication redirects. */
export function safeAdminReturnTo(value: string | null | undefined): string | undefined {
  if (!value || !value.startsWith("/") || value.startsWith("//") || value.includes("\\")) return undefined;
  try {
    const destination = new URL(value, LOCAL_ORIGIN);
    if (destination.origin !== LOCAL_ORIGIN || !/^\/admin(?:\/|$)/.test(destination.pathname)) return undefined;
    return `${destination.pathname}${destination.search}${destination.hash}`;
  } catch {
    return undefined;
  }
}
