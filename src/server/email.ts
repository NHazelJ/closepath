import "server-only";

import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/server/db";

/**
 * The email adapter (ADR-6). Every email goes through here: it always writes the in-app
 * outbox. Sending through Resend comes with F3.
 */

export type OutgoingEmail = {
  to: string;
  subject: string;
  body: string;
  leadId?: string | null;
};

/** The client to write with: `db`, or a transaction's client. */
export type EmailClient = Pick<Prisma.TransactionClient, "emailMessage">;

/** Writes the message to the outbox, and returns its id. */
export async function sendEmail(
  message: OutgoingEmail,
  client: EmailClient = db,
): Promise<{ id: string }> {
  return client.emailMessage.create({
    data: {
      to: message.to,
      subject: message.subject,
      body: message.body,
      leadId: message.leadId ?? null,
      provider: "OUTBOX",
      sentAt: new Date(),
    },
    select: { id: true },
  });
}
