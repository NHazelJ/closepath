import { formatDateTime } from "@/lib/utils/format";

/** A timestamp shown in Los Angeles time, with the exact UTC value for machines. */
export function LocalTime({ date }: { date: Date }) {
  return <time dateTime={date.toISOString()}>{formatDateTime(date)}</time>;
}
