import { route } from "@/server/route";

// Cualquier usuario activo: la pantalla la usa para saber quién es y para detectar que le cerraron la sesión.
export const GET = route(["admin", "empleado"], async ({ actor }) => actor);
