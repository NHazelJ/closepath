import { RoutingSkeleton } from "@/components/broker/routing-rules";

export default function RoutingLoading() {
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-6 py-10">
      <h1 className="text-3xl font-semibold tracking-tight">Routing rules</h1>
      <RoutingSkeleton />
    </main>
  );
}
