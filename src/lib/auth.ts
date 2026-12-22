import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getUserFromToken, SESSION_COOKIE, type SessionUser } from "./auth-core";

export async function getCurrentUser(): Promise<SessionUser | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  return getUserFromToken(token);
}

export async function requireUser(from?: string): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) redirect(from ? `/login?next=${encodeURIComponent(from)}` : "/login");
  return user;
}
