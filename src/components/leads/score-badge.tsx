import { SCORE_BAND_LABELS } from "@/components/leads/labels";
import { Badge } from "@/components/ui/badge";
import type { ScoreBand } from "@/lib/domain/lead-scoring";

/** Band colors on top of the shadcn Badge; the theme has no hot, warm or cold tokens. */
const BAND_CLASSES: Record<ScoreBand, string> = {
  HOT: "bg-red-100 text-red-900 dark:bg-red-950 dark:text-red-100",
  WARM: "bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-100",
  COLD: "bg-sky-100 text-sky-900 dark:bg-sky-950 dark:text-sky-100",
};

/** F2-AC6: the band in words, with color only as a hint. */
export function BandBadge({ band }: { band: ScoreBand }) {
  return (
    <Badge className={BAND_CLASSES[band]}>{SCORE_BAND_LABELS[band]}</Badge>
  );
}

/** F2-AC5 and F2-AC6: the score next to its band. */
export function ScoreWithBand({
  score,
  band,
}: {
  score: number;
  band: ScoreBand;
}) {
  return (
    <span className="inline-flex items-center gap-2">
      <span className="font-semibold tabular-nums">{score}</span>
      <BandBadge band={band} />
    </span>
  );
}
