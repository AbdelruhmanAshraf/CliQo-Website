import "server-only";

export function publicStorageUrl(value?: string | null) {
  const publicBase = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!value || !publicBase) return null;

  try {
    const signedUrl = new URL(value);
    const publicUrl = new URL(publicBase);
    const allowedOrigins = new Set([process.env.SUPABASE_INTERNAL_URL, publicBase]
      .filter((origin): origin is string => Boolean(origin))
      .map((origin) => new URL(origin).origin));
    if (!allowedOrigins.has(signedUrl.origin)) return null;

    // Supabase may sign through its private Docker host; browsers need the public API origin.
    signedUrl.protocol = publicUrl.protocol;
    signedUrl.host = publicUrl.host;
    return signedUrl.toString();
  } catch {
    return null;
  }
}
