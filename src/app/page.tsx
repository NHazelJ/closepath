import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center gap-6 px-6 py-24">
      <h1 className="text-4xl font-semibold tracking-tight">ClosePath</h1>
      <p className="text-lg leading-8 text-muted-foreground">
        The front-office app for our real estate brokerage. Homebuyers search
        listings and ask about a home, agents work a scored lead list, and the
        broker routes leads and watches team stats.
      </p>
      <div className="flex flex-wrap gap-3">
        <Link href="/listings" className={buttonVariants({ size: "lg" })}>
          Browse listings
        </Link>
        <Link
          href="/sign-in"
          className={buttonVariants({ variant: "outline", size: "lg" })}
        >
          Sign in
        </Link>
      </div>
    </main>
  );
}
