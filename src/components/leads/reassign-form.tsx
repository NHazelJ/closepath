import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import type { ReassignActionResult } from "@/server/actions/broker";
import type { AgentOption } from "@/server/broker";

/**
 * F4-AC6: the broker's reassign form. A pure view, so it can be tested without a
 * browser; ReassignPanel (reassign-panel.tsx) wires it to the Server Action.
 */
export type ReassignFormViewProps = {
  leadId: string;
  agents: readonly AgentOption[];
  state: ReassignActionResult | null;
  pending: boolean;
  action: (formData: FormData) => void;
};

export function ReassignFormView({
  leadId,
  agents,
  state,
  pending,
  action,
}: ReassignFormViewProps) {
  const error = state !== null && !state.ok ? state.error : null;
  return (
    <form action={action} className="flex flex-col gap-2">
      <input type="hidden" name="leadId" value={leadId} />
      <Label htmlFor="reassign-agent">Reassign to</Label>
      <NativeSelect
        id="reassign-agent"
        name="agentId"
        required
        defaultValue=""
        aria-invalid={error !== null ? true : undefined}
        aria-describedby={error !== null ? "reassign-error" : undefined}
        className="w-full"
      >
        <option value="" disabled>
          Choose an agent
        </option>
        {agents.map((agent) => (
          <option key={agent.id} value={agent.id}>
            {agent.name}
          </option>
        ))}
      </NativeSelect>
      {error !== null ? (
        <p
          id="reassign-error"
          role="alert"
          className="text-sm text-destructive"
        >
          {error}
        </p>
      ) : null}
      {state?.ok === true ? (
        <p role="status" className="text-sm text-muted-foreground">
          Lead reassigned.
        </p>
      ) : null}
      <Button type="submit" disabled={pending} className="self-start">
        {pending ? "Saving…" : "Reassign"}
      </Button>
    </form>
  );
}
