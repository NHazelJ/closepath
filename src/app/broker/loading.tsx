import { BrokerDashboardSkeleton } from "@/components/broker/broker-dashboard";

export default function BrokerLoading() {
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-6 py-10">
      <h1 className="text-3xl font-semibold tracking-tight">Dashboard</h1>
      <BrokerDashboardSkeleton />
    </main>
  );
}
