export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center gap-6 px-6 py-24">
      <h1 className="text-4xl font-semibold tracking-tight">ClosePath</h1>
      <p className="text-lg leading-8 text-zinc-600 dark:text-zinc-400">
        The front-office app for our real estate brokerage. Homebuyers search
        listings and request showings, agents work a scored lead list with
        automated follow-up, and the broker routes leads and watches team
        stats.
      </p>
    </main>
  );
}
