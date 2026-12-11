import { AuthFormSkeleton } from "@/components/auth-form";

export default function AuthLoading() {
  return (
    <main className="flex w-full justify-center">
      <AuthFormSkeleton />
    </main>
  );
}
