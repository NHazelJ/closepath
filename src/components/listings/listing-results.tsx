import type {
  ListingQuery,
  ListingSearchResult,
} from "@/lib/domain/listing-search";

type ListingResultsProps = {
  result: ListingSearchResult;
  query: ListingQuery;
};

/** Stub (red): F1-AC1 result grid and pagination. */
export function ListingResults({ result, query }: ListingResultsProps) {
  void result;
  void query;
  return <section />;
}
