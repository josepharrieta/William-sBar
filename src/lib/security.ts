export const SESSION_IDLE_MS = 30 * 60 * 1000;
export const APP_CHECK_ERROR = "La aplicación no pudo verificarse. Recargue e intente de nuevo.";

const localHostPort = /^(localhost|127\.0\.0\.1|\[::1\]):[1-9]\d{0,4}$/;
export function isLocalEmulatorHost(host?: string) {
  return !!host && localHostPort.test(host) && Number(host.split(":").at(-1)) <= 65535;
}

export function isDemoEmulator(project?: string, auth?: string, firestore?: string) {
  return !!project?.startsWith("demo-") && isLocalEmulatorHost(auth) && isLocalEmulatorHost(firestore);
}
