import { Alert, AlertDescription } from "@/components/ui/alert";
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
import { Textarea } from "@/components/ui/textarea";
import { NAME_MAX_LENGTH } from "@/lib/auth-rules";
import { MESSAGE_MAX_LENGTH, PHONE_MAX_LENGTH } from "@/lib/validation/leads";
import type {
  RequestInfoField,
  RequestInfoResult,
} from "@/server/actions/leads";

export type RequestInfoFormViewProps = {
  listingId: string;
  state: RequestInfoResult | null;
  pending: boolean;
  action: (formData: FormData) => void;
};

const FIELD = "flex flex-col gap-2";

/**
 * F1-AC8 to F1-AC10: the "Request info" form. A pure view, so it can be tested without a
 * browser; RequestInfoPanel (request-info-panel.tsx) wires it to the Server Action.
 * Everything typed is shown as plain text: React escapes it (F1-AC10).
 */
export function RequestInfoFormView({
  listingId,
  state,
  pending,
  action,
}: RequestInfoFormViewProps) {
  return (
    <Card role="region" aria-labelledby="request-info-heading">
      <CardHeader>
        <CardTitle>
          <h2 id="request-info-heading" className="text-lg font-semibold">
            Request info
          </h2>
        </CardTitle>
        <CardDescription className="text-xs">
          Ask the listing agent a question. They usually reply within a day.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {state?.ok ? (
          // The same message whether or not it joined an earlier request (F1-AC9), so
          // the page never reveals that an email has asked before.
          <p role="status" className="text-sm">
            Thanks, your message was sent. The agent will be in touch soon.
          </p>
        ) : (
          <RequestInfoFields
            listingId={listingId}
            state={state}
            pending={pending}
            action={action}
          />
        )}
      </CardContent>
    </Card>
  );
}

function RequestInfoFields({
  listingId,
  state,
  pending,
  action,
}: RequestInfoFormViewProps) {
  const failed = state !== null && !state.ok ? state : null;
  const fieldProps = (name: RequestInfoField) => {
    const id = `request-info-${name}`;
    const invalid = failed?.fieldErrors?.[name] !== undefined;
    return {
      id,
      name,
      defaultValue: failed?.values?.[name],
      ...(invalid
        ? { "aria-invalid": true, "aria-describedby": `${id}-error` }
        : {}),
    };
  };

  return (
    <form action={action} className="flex flex-col gap-3" noValidate>
      <input type="hidden" name="listingId" value={listingId} />
      {failed ? (
        <Alert variant="destructive">
          <AlertDescription role="alert">{failed.error}</AlertDescription>
        </Alert>
      ) : null}
      <div className={FIELD}>
        <Label htmlFor="request-info-name">Name</Label>
        <Input
          {...fieldProps("name")}
          type="text"
          autoComplete="name"
          maxLength={NAME_MAX_LENGTH}
          required
        />
        <FieldError name="name" errors={failed?.fieldErrors?.name} />
      </div>
      <div className={FIELD}>
        <Label htmlFor="request-info-email">Email</Label>
        <Input
          {...fieldProps("email")}
          type="email"
          autoComplete="email"
          required
        />
        <FieldError name="email" errors={failed?.fieldErrors?.email} />
      </div>
      <div className={FIELD}>
        <Label htmlFor="request-info-phone">Phone (optional)</Label>
        <Input
          {...fieldProps("phone")}
          type="tel"
          autoComplete="tel"
          maxLength={PHONE_MAX_LENGTH}
        />
        <FieldError name="phone" errors={failed?.fieldErrors?.phone} />
      </div>
      <div className={FIELD}>
        <Label htmlFor="request-info-message">Message</Label>
        <Textarea
          {...fieldProps("message")}
          rows={4}
          maxLength={MESSAGE_MAX_LENGTH}
          required
          // field-sizing-content ignores rows, so keep about 4 lines when empty.
          className="min-h-24"
        />
        <FieldError name="message" errors={failed?.fieldErrors?.message} />
      </div>
      <Button type="submit" size="lg" disabled={pending}>
        {pending ? "Sending…" : "Send"}
      </Button>
    </form>
  );
}

function FieldError({
  name,
  errors,
}: {
  name: RequestInfoField;
  errors: string[] | undefined;
}) {
  if (errors === undefined || errors.length === 0) return null;
  return (
    <p id={`request-info-${name}-error`} className="text-sm text-destructive">
      {errors[0]}
    </p>
  );
}
