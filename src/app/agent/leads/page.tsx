import type { Metadata } from "next";
import { Suspense } from "react";

import { CallList } from "@/components/leads/call-list";
import { leadAccessFallback } from "@/components/leads/lead-access-fallback";
import { LeadFilters } from "@/components/leads/lead-filters";
import { LeadsSkeleton } from "@/components/leads/lead-skeletons";
import { LeadTable } from "@/components/leads/lead-table";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { parseLeadSearchParams } from "@/lib/validation/leads";
import { type LeadList, listLeads } from "@/server/leads";

export const metadata: Metadata = {
  title: "Leads | ClosePath",
};

/** F2-AC2 and F2-AC7: today's call list, then every lead the viewer can see. */
export default function LeadsPage({ searchParams }: PageProps<"/agent/leads">) {
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-6 py-10">
      <h1 className="text-3xl font-semibold tracking-tight">Leads</h1>
      {/* Per-user data, read behind Suspense and never cached (ADR-11). */}
      <Suspense fallback={<LeadsSkeleton />}>
        <LeadsContent searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function LeadsContent({
  searchParams,
}: Pick<PageProps<"/agent/leads">, "searchParams">) {
  const { search, warnings } = parseLeadSearchParams(await searchParams);
  let list: LeadList;
  try {
    list = await listLeads(search);
  } catch (error) {
    return leadAccessFallback(error, "/agent/leads");
  }
  return (
    <>
      <CallList leads={list.callList} />
      <section
        aria-labelledby="all-leads-heading"
        className="flex flex-col gap-4"
      >
        <h2 id="all-leads-heading" className="text-lg font-semibold">
          {list.showAgent ? "All leads" : "Your leads"}
        </h2>
        <LeadFilters search={search} />
        {warnings.length > 0 ? (
          // F2-AC2 like F1-AC5: bad filters are ignored, and this says why. Plain text.
          <Alert role="status">
            <AlertDescription>
              <ul className="list-inside list-disc">
                {warnings.map((warning) => (
                  <li key={warning}>{warning}</li>
                ))}
              </ul>
            </AlertDescription>
          </Alert>
        ) : null}
        <LeadTable
          leads={list.leads}
          showAgent={list.showAgent}
          filtered={search.status !== undefined || search.q !== undefined}
        />
      </section>
    </>
  );
}
