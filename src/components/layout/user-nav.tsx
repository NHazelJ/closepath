import Link from "next/link";

import { Button, buttonVariants } from "@/components/ui/button";
import type { Role } from "@/lib/domain/access";
import type { CurrentUser } from "@/server/auth";

/**
 * #11 the header's account area. Presentational: the site header loads the user with
 * getCurrentUser() inside <Suspense> (ADR-11) and passes it in.
 *
 * SHARED INTERFACE (orchestrator). Implemented by the frontend worktree (#11).
 *
 * Required behavior (see user-nav.test.tsx):
 * - user === null: links "Sign in" (href "/sign-in") and "Sign up" (href "/sign-up").
 * - signed in: the user's name, a role label ("Homebuyer" / "Agent" / "Broker"), and a
 *   <form action={signOut}> with a "Sign out" submit button. No email shown.
 * - Agents get a link to "/agent/leads", brokers to "/broker"; homebuyers to "/saved".
 *
 * `signOut` is a prop (the header passes signOutAction) so this file never imports the
 * server action module, which would pull Better Auth and the database into unit tests.
 */
export type UserNavProps = {
  user: Pick<CurrentUser, "name" | "role"> | null;
  signOut: () => void | Promise<void>;
};

const ROLE_LABEL: Record<Role, string> = {
  HOMEBUYER: "Homebuyer",
  AGENT: "Agent",
  BROKER: "Broker",
};

const ROLE_HOME: Record<Role, { href: string; label: string }> = {
  HOMEBUYER: { href: "/saved", label: "Saved homes" },
  AGENT: { href: "/agent/leads", label: "My leads" },
  BROKER: { href: "/broker", label: "Dashboard" },
};

export function UserNav({ user, signOut }: UserNavProps) {
  if (user === null) {
    return (
      <div className="flex items-center gap-2">
        <Link href="/sign-in" className={buttonVariants({ variant: "ghost" })}>
          Sign in
        </Link>
        <Link href="/sign-up" className={buttonVariants()}>
          Sign up
        </Link>
      </div>
    );
  }

  const home = ROLE_HOME[user.role];
  return (
    <div className="flex items-center gap-3">
      <Link href={home.href} className={buttonVariants({ variant: "ghost" })}>
        {home.label}
      </Link>
      <p className="flex max-w-40 flex-col text-right leading-tight">
        <span className="truncate text-sm font-medium">{user.name}</span>
        <span className="text-xs text-muted-foreground">
          {ROLE_LABEL[user.role]}
        </span>
      </p>
      <form action={signOut}>
        <Button type="submit" variant="outline">
          Sign out
        </Button>
      </form>
    </div>
  );
}
