import superjson from "superjson";
import type { User } from "../../../app/helpers/User";
export const postEstablishSession = async ({ tempToken }: { tempToken: string }): Promise<{ user: User } | { error: string }> => {
  if (tempToken === "mala") return { error: "Invalid token" };
  await fetch("/__entrar");
  return superjson.parse(await (await fetch("/_api/auth/session")).text());
};
