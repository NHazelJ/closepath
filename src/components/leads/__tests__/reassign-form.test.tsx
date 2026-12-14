import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import {
  ReassignFormView,
  type ReassignFormViewProps,
} from "@/components/leads/reassign-form";

function render(overrides: Partial<ReassignFormViewProps> = {}): string {
  return renderToStaticMarkup(
    <ReassignFormView
      leadId="lead-1"
      agents={[
        { id: "a", name: "Avery Agent" },
        { id: "b", name: "Blake Agent" },
      ]}
      state={null}
      pending={false}
      action={() => {}}
      {...overrides}
    />,
  );
}

describe("ReassignFormView", () => {
  it("F4-AC6 has a labeled, required agent choice and the lead id", () => {
    const html = render();

    expect(html).toMatch(
      /<label[^>]*for="reassign-agent"[^>]*>Reassign to<\/label>/,
    );
    expect(html).toMatch(/<select[^>]*id="reassign-agent"[^>]*>/);
    expect(html).toMatch(/<select[^>]*name="agentId"[^>]*required/);
    expect(html).toMatch(
      /<input type="hidden" name="leadId" value="lead-1"\/>/,
    );
    expect(html).toContain('<option value="b">Blake Agent</option>');
    expect(html).toContain(">Reassign</button>");
  });

  it("F4-AC6 shows the error inline, linked to the field", () => {
    const html = render({ state: { ok: false, error: "Choose an agent." } });

    expect(html).toMatch(/<select[^>]*aria-describedby="reassign-error"/);
    expect(html).toMatch(
      /<p id="reassign-error" role="alert"[^>]*>Choose an agent.<\/p>/,
    );
  });

  it("F4-AC6 confirms the reassignment", () => {
    const html = render({ state: { ok: true, data: { activityId: "x" } } });

    expect(html).toMatch(/role="status"[^>]*>Lead reassigned.<\/p>/);
  });

  it("F4-AC6 disables the button while saving", () => {
    expect(render({ pending: true })).toMatch(
      /<button[^>]*disabled[^>]*>Saving…<\/button>/,
    );
  });
});
