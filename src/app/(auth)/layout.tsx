/**
 * #11 centers the sign-in and sign-up card, its loading state and its error page. A div,
 * not <main>: each of those renders its own <main>.
 */
export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex flex-1 items-center justify-center px-4 py-12">
      {children}
    </div>
  );
}
