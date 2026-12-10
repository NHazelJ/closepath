import type { ReassignActionResult } from "@/server/actions/broker";
import type { AgentOption } from "@/server/broker";

/** F4-AC6: the broker's reassign form. */
export type ReassignFormViewProps = {
  leadId: string;
  agents: readonly AgentOption[];
  state: ReassignActionResult | null;
  pending: boolean;
  action: (formData: FormData) => void;
};

export const ReassignFormView: (props: ReassignFormViewProps) => null = () =>
  null;
