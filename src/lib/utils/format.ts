const USD = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

const NUMBER = new Intl.NumberFormat("en-US");

/** Whole-dollar price, such as $884,000. */
export const formatPrice = (price: number) => USD.format(price);

/** Thousands separators, such as 1,221. */
export const formatNumber = (value: number) => NUMBER.format(value);

/** "1 bed" / "3 beds", "1 bath" / "2.5 baths". */
export function pluralize(count: number, singular: string, plural: string) {
  return `${count} ${count === 1 ? singular : plural}`;
}

/** A data-driven property type for display, such as MULTI_FAMILY → Multi-family. */
export function formatPropertyType(type: string) {
  const words = type.toLowerCase().replaceAll("_", "-");
  return words.charAt(0).toUpperCase() + words.slice(1);
}

const DATE = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/Los_Angeles",
  month: "short",
  day: "numeric",
  year: "numeric",
});

/** A calendar date in the brokerage time zone, such as Nov 1, 2026. */
export const formatDate = (date: Date) => DATE.format(date);
