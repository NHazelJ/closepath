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
