/**
 * Demo data (ADR-8): the committed listings, plus agents, a broker, homebuyers, leads,
 * routing rules and two follow-up plans from faker with a fixed seed. All fictional.
 *
 *   npm run db:seed           seed closepath_dev (expects empty tables)
 *   npx prisma migrate reset  wipe closepath_dev, re-run migrations, then seed
 *
 * Every seeded user (broker, agents, homebuyers) can sign in with email and
 * DEMO_PASSWORD (#11). It is a test-only password, listed in the README with the demo
 * sign-ins. Dates are relative to `now`, so the demo always looks recent.
 */
import { faker } from "@faker-js/faker";
import { PrismaPg } from "@prisma/adapter-pg";
import { hashPassword } from "better-auth/crypto";

import {
  type ActivityType,
  type LeadStatus,
  PrismaClient,
} from "@/generated/prisma/client";
import { statusChangeBody } from "@/lib/domain/lead-timeline";

import { loadSeedListings } from "./seed/listings";

export const FAKER_SEED = 6983;

/** The one password for every demo account (#11). Test-only: never use it for real data. */
export const DEMO_PASSWORD = "closepath-demo";

export const SEED_COUNTS = {
  agents: 5,
  homebuyers: 8,
  leads: 30,
  /** Homebuyers 1..N each also have a lead with their email (Lead.buyerId). */
  linkedBuyers: 5,
} as const;

const DEMO_EMAIL_DOMAIN = "example.com";
const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;

const LEAD_STATUS_WEIGHTS: { value: LeadStatus; weight: number }[] = [
  { value: "NEW", weight: 10 },
  { value: "CONTACTED", weight: 8 },
  { value: "SHOWING", weight: 4 },
  { value: "UNDER_CONTRACT", weight: 2 },
  { value: "CLOSED", weight: 1 },
  { value: "LOST", weight: 2 },
];

const INQUIRY_MESSAGES = [
  "Is this home still available? I'd love to see it this weekend.",
  "Could you send me the HOA fees and any recent disclosures?",
  "We're pre-approved and looking to move in the next two months.",
  "How old is the roof, and has the plumbing been updated?",
  "Is the seller open to offers below asking?",
  "Are pets allowed? We have one small dog.",
];

const FOLLOW_UP_PLANS = [
  {
    name: "New buyer",
    steps: [
      {
        dayOffset: 0,
        subject: "Thanks for asking about {{listingAddress}}",
        body: "Hi {{firstName}},\n\nThanks for reaching out about {{listingAddress}}. I'll follow up shortly with details and times to see it.\n\n{{agentName}}",
      },
      {
        dayOffset: 2,
        subject: "Want to see {{listingAddress}} in person?",
        body: "Hi {{firstName}},\n\nShowings are filling up for {{listingAddress}}. Reply or pick a time on the listing page and I'll confirm it.\n\n{{agentName}}",
      },
      {
        dayOffset: 7,
        subject: "A few more homes you might like",
        body: "Hi {{firstName}},\n\nIf {{listingAddress}} isn't quite right, I'm happy to send similar homes. What matters most to you?\n\n{{agentName}}",
      },
    ],
  },
  {
    name: "Long-term nurture",
    steps: [
      {
        dayOffset: 0,
        subject: "Still thinking about a move, {{firstName}}?",
        body: "Hi {{firstName}},\n\nNo rush at all. I'll check in now and then with homes that fit what you told me.\n\n{{agentName}}",
      },
      {
        dayOffset: 14,
        subject: "This month's market in a minute",
        body: "Hi {{firstName}},\n\nPrices and inventory shifted a bit this month. Want a quick summary for your area?\n\n{{agentName}}",
      },
      {
        dayOffset: 30,
        subject: "Checking in",
        body: "Hi {{firstName}},\n\nAre you still looking? Reply any time and I'll set up a search for you.\n\n{{agentName}}",
      },
    ],
  },
];

function demoPhone(): string {
  // 555-01xx numbers are reserved for fiction.
  return `(310) 555-01${faker.string.numeric(2)}`;
}

export async function seed(db: PrismaClient, now: Date = new Date()) {
  faker.seed(FAKER_SEED);
  const userIds: string[] = [];

  // Broker and agents use predictable emails so #11 can list them as demo sign-ins.
  const broker = await db.user.create({
    data: {
      name: faker.person.fullName(),
      email: `broker@${DEMO_EMAIL_DOMAIN}`,
      role: "BROKER",
      emailVerified: true,
    },
    select: { id: true },
  });
  userIds.push(broker.id);

  const agents = [];
  for (let i = 1; i <= SEED_COUNTS.agents; i++) {
    const user = await db.user.create({
      data: {
        name: faker.person.fullName(),
        email: `agent${i}@${DEMO_EMAIL_DOMAIN}`,
        role: "AGENT",
        emailVerified: true,
        agentProfile: {
          create: {
            phone: demoPhone(),
            // The last agent is inactive, for F4-AC5 demos.
            active: i < SEED_COUNTS.agents,
          },
        },
      },
      select: {
        id: true,
        agentProfile: { select: { id: true, active: true } },
      },
    });
    if (user.agentProfile === null) throw new Error("Agent profile missing.");
    userIds.push(user.id);
    agents.push(user.agentProfile);
  }
  const activeAgents = agents.filter((agent) => agent.active);

  const buyers = [];
  for (let i = 1; i <= SEED_COUNTS.homebuyers; i++) {
    buyers.push(
      await db.user.create({
        data: {
          name: faker.person.fullName(),
          email: `buyer${i}@${DEMO_EMAIL_DOMAIN}`,
          role: "HOMEBUYER",
          emailVerified: true,
        },
        select: { id: true, name: true, email: true },
      }),
    );
  }
  userIds.push(...buyers.map((buyer) => buyer.id));
  await createDemoPasswords(db, userIds);

  // Listings go round-robin to active agents only.
  const listings = [];
  for (const [index, listing] of loadSeedListings().entries()) {
    listings.push(
      await db.listing.create({
        data: {
          ...listing,
          listedAt: new Date(listing.listedAt),
          agentId: activeAgents[index % activeAgents.length].id,
        },
        select: { id: true, agentId: true, status: true },
      }),
    );
  }
  const activeListings = listings.filter((l) => l.status === "ACTIVE");

  const showingDays = businessDaysAfter(now, 2, SEED_COUNTS.linkedBuyers);
  for (let i = 0; i < SEED_COUNTS.leads; i++) {
    const buyer = i < SEED_COUNTS.linkedBuyers ? buyers[i] : undefined;
    const listing = faker.helpers.arrayElement(activeListings);
    const status = faker.helpers.weightedArrayElement(LEAD_STATUS_WEIGHTS);
    const createdAt = new Date(
      now.getTime() - faker.number.int({ min: 1, max: 45 * 24 }) * HOUR_MS,
    );
    const contacted = status !== "NEW";
    const lastContactedAt = contacted
      ? new Date(
          createdAt.getTime() +
            faker.number.float({ min: 0.1, max: 0.9 }) *
              (now.getTime() - createdAt.getTime()),
        )
      : null;
    const firstName = faker.person.firstName();
    const lastName = faker.person.lastName();

    const activities: {
      type: ActivityType;
      body: string;
      createdAt: Date;
    }[] = [
      {
        type: "INQUIRY",
        body: faker.helpers.arrayElement(INQUIRY_MESSAGES),
        createdAt,
      },
    ];
    if (lastContactedAt !== null) {
      activities.push(
        {
          type: "CALL",
          body: "Left a voicemail and sent a text.",
          createdAt: lastContactedAt,
        },
        {
          type: "STATUS_CHANGE",
          body: statusChangeBody("NEW", status),
          createdAt: lastContactedAt,
        },
      );
    }

    const lead = await db.lead.create({
      data: {
        name: buyer?.name ?? `${firstName} ${lastName}`,
        email:
          buyer?.email ??
          faker.internet
            .email({ firstName, lastName, provider: DEMO_EMAIL_DOMAIN })
            .toLowerCase(),
        phone: faker.datatype.boolean() ? demoPhone() : null,
        status,
        source: "WEBSITE",
        listingId: listing.id,
        agentId: listing.agentId,
        buyerId: buyer?.id ?? null,
        lastContactedAt,
        createdAt,
        activities: { create: activities },
      },
      select: { id: true },
    });

    if (buyer !== undefined) {
      await seedBuyerActivity(db, {
        buyerId: buyer.id,
        leadId: lead.id,
        listings: activeListings,
        showingDay: showingDays[i],
        now,
      });
    }
  }

  // Routing rules (F4-AC3, F4-AC5): the third names the inactive agent, so a match falls through.
  const inactiveAgent = agents.find((agent) => !agent.active);
  await db.routingRule.createMany({
    data: [
      {
        priority: 1,
        cities: ["Pasadena", "Glendale"],
        agentId: activeAgents[0].id,
      },
      {
        priority: 2,
        cities: ["Santa Monica"],
        minPrice: 1_500_000,
        agentId: activeAgents[1].id,
      },
      ...(inactiveAgent === undefined
        ? []
        : [{ priority: 3, cities: ["Irvine"], agentId: inactiveAgent.id }]),
    ],
  });

  for (const plan of FOLLOW_UP_PLANS) {
    await db.followUpPlan.create({
      data: { name: plan.name, steps: { create: plan.steps } },
    });
  }
}

/**
 * An email+password account for each user, in Better Auth's shape: provider
 * "credential", accountId = the user's id, and a Better Auth (scrypt) hash.
 * One hash is shared, because hashing is deliberately slow and the password is the same.
 */
async function createDemoPasswords(db: PrismaClient, userIds: string[]) {
  const password = await hashPassword(DEMO_PASSWORD);
  await db.account.createMany({
    data: userIds.map((userId) => ({
      userId,
      accountId: userId,
      providerId: "credential",
      password,
    })),
  });
}

/** A linked buyer saves two homes and requests one showing, so their lead scores higher. */
async function seedBuyerActivity(
  db: PrismaClient,
  input: {
    buyerId: string;
    leadId: string;
    listings: { id: string; agentId: string }[];
    showingDay: Date;
    now: Date;
  },
) {
  const { buyerId, leadId, listings, showingDay, now } = input;
  const [savedA, savedB] = faker.helpers.arrayElements(listings, 2);
  for (const listing of [savedA, savedB]) {
    const savedAt = new Date(
      now.getTime() - faker.number.int({ min: 1, max: 10 }) * DAY_MS,
    );
    await db.savedListing.create({
      data: { userId: buyerId, listingId: listing.id, savedAt },
    });
    await db.leadActivity.create({
      data: { leadId, type: "SAVED_HOME", createdAt: savedAt },
    });
  }

  // One 30-minute slot on this buyer's own business day, so seeded showings never overlap
  // (F5-AC7). 18:00 to 23:30 UTC is 10:00 to 15:30 Pacific in winter, 11:00 to 16:30 in summer.
  const startsAt = new Date(showingDay);
  startsAt.setUTCHours(
    18 + faker.number.int({ min: 0, max: 5 }),
    faker.helpers.arrayElement([0, 30]),
    0,
    0,
  );
  const endsAt = new Date(startsAt.getTime() + 30 * 60_000);
  const status = faker.helpers.arrayElement([
    "REQUESTED",
    "CONFIRMED",
  ] as const);
  await db.showing.create({
    data: {
      listingId: savedA.id,
      buyerId,
      agentId: savedA.agentId,
      startsAt,
      endsAt,
      status,
      createdAt: now,
    },
  });
  await db.leadActivity.create({
    data: { leadId, type: "SHOWING_REQUESTED", createdAt: now },
  });
}

/** `count` distinct days, starting `offsetDays` after `now`, skipping Sundays (F5-AC1). */
function businessDaysAfter(
  now: Date,
  offsetDays: number,
  count: number,
): Date[] {
  const days: Date[] = [];
  let day = new Date(now.getTime() + offsetDays * DAY_MS);
  while (days.length < count) {
    if (day.getUTCDay() !== 0) days.push(day);
    day = new Date(day.getTime() + DAY_MS);
  }
  return days;
}

async function main() {
  const connectionString = process.env.DATABASE_URL;
  if (connectionString === undefined || connectionString === "") {
    throw new Error(
      "DATABASE_URL is not set. Run this through `npm run db:seed`.",
    );
  }
  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
  try {
    await seed(db);
    console.log("Seeded the demo data.");
  } finally {
    await db.$disconnect();
  }
}

// Run only when executed directly (`prisma db seed`), not when a test imports seed().
if (process.argv[1]?.endsWith("seed.ts")) {
  main().catch((error: unknown) => {
    console.error(error);
    process.exit(1);
  });
}
