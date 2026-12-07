import type { ReactNode } from "react";

import { LEAD_STATUS_LABELS } from "@/components/leads/labels";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { LEAD_STATUSES, type LeadStatus } from "@/lib/domain/lead-scoring";
import type { LeadActionResult } from "@/server/actions/leads";

/**
 * F2-AC4: the note, call and status forms. A pure view, so it can be tested without a
 * browser; LeadActionsPanel (lead-actions-panel.tsx) wires it to the Server Actions.
 */

export type LeadActionForm = {
  state: LeadActionResult | null;
  pending: boolean;
  action: (formData: FormData) => void;
};

export type LeadActionsViewProps = {
  leadId: string;
  status: LeadStatus;
  note: LeadActionForm;
  call: LeadActionForm;
  statusChange: LeadActionForm;
};

const NOTE_MAX_LENGTH = 2_000;

/** Native controls styled like the shadcn Input (dev has no shadcn Textarea or Select). */
const CONTROL =
  "w-full min-w-0 rounded-lg border border-input bg-transparent px-2.5 text-base transition-colors outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 md:text-sm dark:bg-input/30";
const TEXTAREA = `${CONTROL} py-2`;
const SELECT = `${CONTROL} h-8`;

const errorOf = (form: LeadActionForm) =>
  form.state !== null && !form.state.ok ? form.state.error : null;

export function LeadActionsView({
  leadId,
  status,
  note,
  call,
  statusChange,
}: LeadActionsViewProps) {
  const noteError = errorOf(note);
  const callError = errorOf(call);
  const statusError = errorOf(statusChange);
  return (
    <div className="flex flex-col gap-6">
      <form action={note.action} className="flex flex-col gap-2">
        <input type="hidden" name="leadId" value={leadId} />
        <Label htmlFor="note-body">Note</Label>
        <textarea
          id="note-body"
          name="body"
          rows={3}
          required
          maxLength={NOTE_MAX_LENGTH}
          aria-invalid={noteError !== null ? true : undefined}
          aria-describedby={noteError !== null ? "note-error" : undefined}
          className={TEXTAREA}
        />
        <FormMessage id="note-error" form={note} />
        <SubmitButton pending={note.pending}>Add note</SubmitButton>
      </form>

      <form action={call.action} className="flex flex-col gap-2">
        <input type="hidden" name="leadId" value={leadId} />
        <Label htmlFor="call-body">Call notes (optional)</Label>
        <textarea
          id="call-body"
          name="body"
          rows={2}
          maxLength={NOTE_MAX_LENGTH}
          aria-invalid={callError !== null ? true : undefined}
          aria-describedby={callError !== null ? "call-error" : undefined}
          className={TEXTAREA}
        />
        <FormMessage id="call-error" form={call} />
        <SubmitButton pending={call.pending}>Log call</SubmitButton>
      </form>

      <form action={statusChange.action} className="flex flex-col gap-2">
        <input type="hidden" name="leadId" value={leadId} />
        <Label htmlFor="lead-status">Status</Label>
        <select
          id="lead-status"
          name="status"
          defaultValue={status}
          aria-invalid={statusError !== null ? true : undefined}
          aria-describedby={statusError !== null ? "status-error" : undefined}
          className={SELECT}
        >
          {LEAD_STATUSES.map((option) => (
            <option key={option} value={option}>
              {LEAD_STATUS_LABELS[option]}
            </option>
          ))}
        </select>
        <FormMessage id="status-error" form={statusChange} />
        <SubmitButton pending={statusChange.pending}>
          Change status
        </SubmitButton>
      </form>
    </div>
  );
}

/** The inline error (linked to its field by id) or the saved confirmation. */
function FormMessage({ id, form }: { id: string; form: LeadActionForm }) {
  if (form.state === null) return null;
  if (!form.state.ok) {
    return (
      <p id={id} role="alert" className="text-sm text-destructive">
        {form.state.error}
      </p>
    );
  }
  return (
    <p role="status" className="text-sm text-muted-foreground">
      Saved.
    </p>
  );
}

function SubmitButton({
  pending,
  children,
}: {
  pending: boolean;
  children: ReactNode;
}) {
  return (
    <Button type="submit" disabled={pending} className="self-start">
      {pending ? "Saving…" : children}
    </Button>
  );
}
