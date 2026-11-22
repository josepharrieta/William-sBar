import { NextResponse } from "next/server";
import { createUserSchema } from "@/lib/user-schemas";
import { parseBody } from "@/server/http";
import { route } from "@/server/route";
import { createUser, listUsers } from "@/server/users";

export const GET = route(["admin"], async () => ({ users: await listUsers() }));

export const POST = route(["admin"], async ({ actor, req }) => {
  const input = await parseBody(req, createUserSchema);
  return NextResponse.json({ user: await createUser(input, actor.uid) }, { status: 201 });
});
