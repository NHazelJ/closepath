import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import {
  type LeadActionForm,
  LeadActionsView,
  type LeadActionsViewProps,
} from "@/components/leads/lead-actions";

const IDLE: LeadActionForm = { state: null, pending: false, action: () => {} };

function render(overrides: Partial<LeadActionsViewProps> = {}): string {
  return renderToStaticMarkup(
    <LeadActionsView
      leadId="lead-1"
      status="NEW"
      note={IDLE}
      call={IDLE}
      statusChange={IDLE}
      {...overrides}
    />,
  );
}

/** The opening tag of the element whose `attr` is `value`. */
function tagWith(html: string, attr: string, value: string): string {
  return (
    html.match(new RegExp(`<[a-z]+[^>]*\\s${attr}="${value}"[^>]*>`))?.[0] ?? ""
  );
}

describe("LeadActionsView", () => {
  it("F2-AC4 has three forms, each carrying the lead id", () => {
    const html = render();
    const leadIdInputs = html.match(/<input[^>]*name="leadId"[^>]*>/g) ?? [];

    expect(html.match(/<form/g)).toHaveLength(3);
    expect(leadIdInputs).toHaveLength(3);
    for (const input of leadIdInputs) {
      expect(input).toContain('type="hidden"');
      expect(input).toContain('value="lead-1"');
    }
  });

  it("F2-AC4 the note form has a required, labeled note of up to 2,000 characters", () => {
    const html = render();
    const note = tagWith(html, "id", "note-body");

    expect(html).toMatch(/<label[^>]*for="note-body"[^>]*>Note<\/label>/);
    expect(note).toMatch(/^<textarea/);
    expect(note).toContain('name="body"');
    expect(note).toContain('required=""');
    expect(note).toMatch(/maxlength="2000"/i);
    expect(html).toMatch(/<button[^>]*type="submit"[^>]*>Add note<\/button>/);
  });

  it("F2-AC4 the call form has an optional, labeled call note", () => {
    const html = render();
    const callNote = tagWith(html, "id", "call-body");

    expect(html).toMatch(
      /<label[^>]*for="call-body"[^>]*>Call notes \(optional\)<\/label>/,
    );
    expect(callNote).toMatch(/^<textarea/);
    expect(callNote).toContain('name="body"');
    expect(callNote).not.toContain("required");
    expect(html).toMatch(/<button[^>]*type="submit"[^>]*>Log call<\/button>/);
  });

  it("F2-AC4 the status form offers every status with the current one selected", () => {
    const html = render({ status: "CONTACTED" });

    expect(html).toMatch(/<label[^>]*for="lead-status"[^>]*>Status<\/label>/);
    expect(tagWith(html, "id", "lead-status")).toMatch(
      /^<select[^>]*name="status"/,
    );
    for (const label of [
      "New",
      "Contacted",
      "Showing",
      "Under Contract",
      "Closed",
      "Lost",
    ]) {
      expect(html).toMatch(new RegExp(`<option[^>]*>${label}</option>`));
    }
    expect(html).toContain(
      '<option value="CONTACTED" selected="">Contacted</option>',
    );
    expect(html).toMatch(
      /<button[^>]*type="submit"[^>]*>Change status<\/button>/,
    );
  });

  it("F2-AC4 shows an error inline, linked to its field", () => {
    const html = render({
      note: { ...IDLE, state: { ok: false, error: "Write a note first." } },
    });
    const note = tagWith(html, "id", "note-body");

    expect(html).toMatch(
      /<p[^>]*id="note-error"[^>]*role="alert"[^>]*>Write a note first\.<\/p>/,
    );
    expect(note).toContain('aria-invalid="true"');
    expect(note).toContain('aria-describedby="note-error"');
  });

  it("F2-AC4 disables a form's button while it saves", () => {
    const html = render({ call: { ...IDLE, pending: true } });

    expect(html).toMatch(/<button[^>]*disabled=""[^>]*>Saving…<\/button>/);
    expect(html).toMatch(/<button[^>]*type="submit"[^>]*>Add note<\/button>/);
  });

  it("F2-AC4 confirms a saved change", () => {
    const html = render({
      statusChange: {
        ...IDLE,
        state: { ok: true, data: { activityId: "activity-1" } },
      },
    });

    expect(html).toMatch(/role="status"[^>]*>Saved\.</);
  });
});
