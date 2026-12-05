import type { ListingQuery } from "@/lib/domain/listing-search";

type ListingFiltersProps = {
  query: ListingQuery;
  propertyTypes: readonly string[];
};

/** Stub (red): F1-AC2 filter form. */
export function ListingFilters({ query, propertyTypes }: ListingFiltersProps) {
  void query;
  void propertyTypes;
  return <form />;
}
