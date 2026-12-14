import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { brokerAccessFallback } from "@/components/broker/broker-access-fallback";
import {
  BrokerDashboardSkeleton,
  BrokerDashboardView,
} from "@/components/broker/broker-dashboard";
import { buttonVariants } from "@/components/ui/button";
import type { BrokerDashboard } from "@/lib/domain/broker-dashboard";
import { getBrokerDashboard } from "@/server/broker";

export const metadata: Metadata = {
  title: "Dashboard | ClosePath",
};

/** F4-AC1 and F4-AC2: the broker's team dashboard. */
export default function BrokerPage() {
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-6 py-10">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-3xl font-semibold tracking-tight">Dashboard</h1>
        <Link
          href="/broker/routing"
          className={buttonVariants({ variant: "outline" })}
        >
          Routing rules
        </Link>
      </div>
      {/* Per-user data, read behind Suspense and never cached (ADR-11). */}
      <Suspense fallback={<BrokerDashboardSkeleton />}>
        <DashboardContent />
      </Suspense>
    </main>
  );
}

async function DashboardContent() {
  let dashboard: BrokerDashboard;
  try {
    dashboard = await getBrokerDashboard();
  } catch (error) {
    return brokerAccessFallback(
      error,
      "/broker",
      "Only the broker can open the dashboard.",
    );
  }
  return <BrokerDashboardView dashboard={dashboard} />;
}
