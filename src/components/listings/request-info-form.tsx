import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const FIELD = "flex flex-col gap-2";
/** A native textarea styled like the shadcn Input (dev has no shadcn Textarea). */
const TEXTAREA =
  "w-full min-w-0 rounded-lg border border-input bg-transparent px-2.5 py-2 text-base transition-colors outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:bg-input/50 disabled:opacity-50 md:text-sm dark:bg-input/30";

/**
 * F1-AC6: the "Request info" form, shown but not wired up. F1-AC8 adds the
 * Server Action. Until then the fieldset is disabled, so it cannot submit.
 */
export function RequestInfoForm() {
  return (
    <Card role="region" aria-labelledby="request-info-heading">
      <CardHeader>
        <CardTitle>
          <h2 id="request-info-heading" className="text-lg font-semibold">
            Request info
          </h2>
        </CardTitle>
        <CardDescription id="request-info-coming-soon" className="text-xs">
          Sending questions online is coming soon. Call the listing agent in the
          meantime.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form aria-describedby="request-info-coming-soon">
          <fieldset disabled className="flex flex-col gap-3">
            <div className={FIELD}>
              <Label htmlFor="request-info-name">Name</Label>
              <Input
                id="request-info-name"
                name="name"
                type="text"
                autoComplete="name"
                required
              />
            </div>
            <div className={FIELD}>
              <Label htmlFor="request-info-email">Email</Label>
              <Input
                id="request-info-email"
                name="email"
                type="email"
                autoComplete="email"
                required
              />
            </div>
            <div className={FIELD}>
              <Label htmlFor="request-info-phone">Phone (optional)</Label>
              <Input
                id="request-info-phone"
                name="phone"
                type="tel"
                autoComplete="tel"
              />
            </div>
            <div className={FIELD}>
              <Label htmlFor="request-info-message">Message</Label>
              <textarea
                id="request-info-message"
                name="message"
                rows={4}
                required
                className={TEXTAREA}
              />
            </div>
            <Button type="submit" size="lg">
              Send
            </Button>
          </fieldset>
        </form>
      </CardContent>
    </Card>
  );
}
