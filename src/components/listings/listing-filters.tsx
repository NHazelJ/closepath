import type { ListingQuery } from "@/lib/domain/listing-search";
import { formatPropertyType } from "@/lib/utils/format";

type ListingFiltersProps = {
  query: ListingQuery;
  propertyTypes: readonly string[];
};

const FIELD = "flex flex-col gap-1 text-sm";
const CONTROL =
  "rounded-md border border-zinc-300 px-3 py-2 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-zinc-900";

/**
 * F1-AC2: the search filters. A plain GET form, so submitting puts every filter
 * in the URL (shareable, bookmarkable) and it works without JavaScript.
 */
export function ListingFilters({ query, propertyTypes }: ListingFiltersProps) {
  const { city, minPrice, maxPrice, minBeds, minBaths, propertyType } =
    query.filters;
  return (
    <form
      action="/listings"
      method="get"
      aria-label="Search filters"
      className="grid gap-4 rounded-lg border border-zinc-200 p-4 sm:grid-cols-2 lg:grid-cols-4"
    >
      <div className={FIELD}>
        <label htmlFor="filter-city">City</label>
        <input
          id="filter-city"
          name="city"
          type="text"
          defaultValue={city ?? ""}
          maxLength={100}
          className={CONTROL}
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
        <label htmlFor="filter-type">Property type</label>
        <select
          id="filter-type"
          name="type"
          defaultValue={propertyType}
          className={CONTROL}
        >
          <option value="">Any</option>
          {propertyTypes.map((type) => (
            <option key={type} value={type}>
              {formatPropertyType(type)}
            </option>
          ))}
        </select>
      </div>
      <div className="flex items-end">
        <button
          type="submit"
          className="w-full rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900"
        >
          Search
        </button>
      </div>
    </form>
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
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        name={name}
        type="number"
        inputMode="decimal"
        min={0}
        step={step}
        defaultValue={value ?? ""}
        className={CONTROL}
      />
    </div>
  );
}
