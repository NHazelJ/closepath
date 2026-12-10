import "server-only";

import type { Prisma } from "@/generated/prisma/client";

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

export const sendEmail: (
  message: OutgoingEmail,
  client?: EmailClient,
) => Promise<{ id: string }> = async () => {
  throw new Error("Not implemented.");
};
