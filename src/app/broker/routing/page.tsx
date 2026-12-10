import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { brokerAccessFallback } from "@/components/broker/broker-access-fallback";
import {
  RuleFormPanel,
  RuleRowActions,
} from "@/components/broker/routing-rule-panels";
import {
  RoutingRulesTable,
  RoutingSkeleton,
} from "@/components/broker/routing-rules";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getRoutingRules, type RoutingPageData } from "@/server/routing";

export const metadata: Metadata = {
  title: "Routing rules | ClosePath",
};

/** F4-AC1 and F4-AC3: the broker's routing rules, in priority order. */
export default function RoutingPage() {
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-6 py-10">
      <Link
        href="/broker"
        className="self-start rounded-sm text-sm underline outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        Back to dashboard
      </Link>
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-semibold tracking-tight">Routing rules</h1>
        <p className="text-muted-foreground">
          A new lead goes to the first rule it matches. Rules whose agent is
          inactive are skipped. With no match, leads go round-robin to the
          active agents.
        </p>
      </div>
      {/* Broker-only data, read behind Suspense and never cached (ADR-11). */}
      <Suspense fallback={<RoutingSkeleton />}>
        <RoutingContent />
      </Suspense>
    </main>
  );
}

async function RoutingContent() {
  let data: RoutingPageData;
  try {
    data = await getRoutingRules();
  } catch (error) {
    return brokerAccessFallback(
      error,
      "/broker/routing",
      "Only the broker can change routing.",
    );
  }
  const last = data.rules.length - 1;
  return (
    <div className="grid gap-6 lg:grid-cols-[2fr_1fr]">
      <RoutingRulesTable
        rules={data.rules}
        actions={(rule, index) => (
          <RuleRowActions
            ruleId={rule.id}
            canMoveUp={index > 0}
            canMoveDown={index < last}
          />
        )}
      />
      <Card
        role="region"
        aria-labelledby="add-rule-heading"
        className="self-start"
      >
        <CardHeader>
          <CardTitle>
            <h2 id="add-rule-heading" className="text-lg font-semibold">
              Add a rule
            </h2>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <RuleFormPanel agents={data.agents} />
        </CardContent>
      </Card>
    </div>
  );
}
