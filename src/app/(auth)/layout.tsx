/** #11 centers the sign-in and sign-up cards. Static, so it stays in the prerendered shell. */
export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <main className="flex flex-1 items-center justify-center px-4 py-12">
      {children}
    </main>
  );
}
