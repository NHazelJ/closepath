import { LeadDetailSkeleton } from "@/components/leads/lead-skeletons";

export default function LeadLoading() {
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-col gap-6 px-6 py-10">
      <LeadDetailSkeleton />
    </main>
  );
}
