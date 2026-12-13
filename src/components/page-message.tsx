import type { ReactNode } from "react";

type PageMessageProps = {
  title: string;
  description: string;
  /** What to do next: a button or links. */
  children: ReactNode;
};

/** A whole page that is only a message, such as the error and not-found pages. */
export function PageMessage({
  title,
  description,
  children,
}: PageMessageProps) {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col items-start gap-4 px-6 py-16">
      <h1 className="text-2xl font-semibold">{title}</h1>
      <p className="text-muted-foreground">{description}</p>
      {children}
    </main>
  );
}
