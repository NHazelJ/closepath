import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import {
  type ListingQuery,
  SORT_OPTIONS,
  type SortOption,
} from "@/lib/domain/listing-search";
import { formatCodeLabel } from "@/lib/utils/format";
import { CITY_MAX_LENGTH } from "@/lib/validation/listing-search";

type ListingFiltersProps = {
  query: ListingQuery;
  propertyTypes: readonly string[];
};

const SORT_LABELS: Record<SortOption, string> = {
  newest: "Newest",
  price_asc: "Price (low to high)",
  price_desc: "Price (high to low)",
};

const FIELD = "flex flex-col gap-2";

/**
 * F1-AC2 and F1-AC3: the search filters and sort order. A plain GET form, so submitting puts every filter
 * in the URL (shareable, bookmarkable) and it works without JavaScript.
 */
export function ListingFilters({ query, propertyTypes }: ListingFiltersProps) {
  const { city, minPrice, maxPrice, minBeds, minBaths, propertyType } =
    query.filters;
  return (
    <Card>
      <CardContent>
        <form
          action="/listings"
          method="get"
          aria-label="Search filters"
          className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
        >
          <div className={FIELD}>
            <Label htmlFor="filter-city">City</Label>
            <Input
              id="filter-city"
              name="city"
              type="text"
              defaultValue={city ?? ""}
              maxLength={CITY_MAX_LENGTH}
            />
          </div>
          <NumberField
            id="filter-min-price"
            name="minPrice"
            label="Min price"
            value={minPrice}
            step={1000}
          />
          <NumberField
            id="filter-max-price"
            name="maxPrice"
            label="Max price"
            value={maxPrice}
            step={1000}
          />
          <NumberField
            id="filter-min-beds"
            name="minBeds"
            label="Min beds"
            value={minBeds}
            step={1}
          />
          <NumberField
            id="filter-min-baths"
            name="minBaths"
            label="Min baths"
            value={minBaths}
            step={0.5}
          />
          <div className={FIELD}>
            <Label htmlFor="filter-type">Property type</Label>
            <NativeSelect
              id="filter-type"
              name="type"
              defaultValue={propertyType}
              className="w-full"
            >
              <option value="">Any</option>
              {propertyTypes.map((type) => (
                <option key={type} value={type}>
                  {formatCodeLabel(type)}
                </option>
              ))}
            </NativeSelect>
          </div>
          <div className={FIELD}>
            <Label htmlFor="filter-sort">Sort by</Label>
            {/* Newest is the first option, so the browser selects it by default. */}
            <NativeSelect
              id="filter-sort"
              name="sort"
              defaultValue={query.sort === "newest" ? undefined : query.sort}
              className="w-full"
            >
              {SORT_OPTIONS.map((sort) => (
                <option key={sort} value={sort}>
                  {SORT_LABELS[sort]}
                </option>
              ))}
            </NativeSelect>
          </div>
          <div className="flex items-end">
            <Button type="submit" className="w-full">
              Search
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

type NumberFieldProps = {
  id: string;
  name: string;
  label: string;
  value: number | undefined;
  step: number;
};

function NumberField({ id, name, label, value, step }: NumberFieldProps) {
  return (
    <div className={FIELD}>
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        name={name}
        type="number"
        inputMode="decimal"
        min={0}
        step={step}
        defaultValue={value ?? ""}
      />
    </div>
  );
}
