export function buildCsp(nonce: string, { development, emulators = [] }: {
  development: boolean;
  emulators?: string[];
}) {
  const googleCaptcha = "https://www.google.com/recaptcha/";
  const staticCaptcha = "https://www.gstatic.com/recaptcha/";
  const script = [
    "'self'", "'nonce-" + nonce + "'", "'strict-dynamic'", googleCaptcha, staticCaptcha,
    ...(development ? ["'unsafe-eval'"] : []),
  ];
  const connections = [
    "'self'", "https://identitytoolkit.googleapis.com", "https://securetoken.googleapis.com",
    "https://firestore.googleapis.com", "https://content-firebaseappcheck.googleapis.com",
    googleCaptcha, staticCaptcha, ...emulators,
    ...(development ? ["ws://localhost:*", "ws://127.0.0.1:*"] : []),
  ];
  return [
    "default-src 'self'",
    "script-src " + script.join(" "),
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: " + staticCaptcha,
    "font-src 'self'",
    "connect-src " + connections.join(" "),
    "frame-src " + googleCaptcha + " https://recaptcha.google.com/recaptcha/",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    ...(!development && emulators.length === 0 ? ["upgrade-insecure-requests"] : []),
  ].join("; ");
}
