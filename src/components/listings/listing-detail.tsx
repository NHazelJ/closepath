import Image from "next/image";
import type { ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  formatDate,
  formatNumber,
  formatPrice,
  formatCodeLabel,
  pluralize,
} from "@/lib/utils/format";
import type { ListingDetail } from "@/server/listings";

/**
 * F1-AC6: everything about one listing, its agent, and the buyer actions. The page passes
 * in the wired-up "Request info" form (F1-AC8) and Save button (F1-AC7), so this view
 * stays free of Server Actions and of anything per-user.
 */
export function ListingDetailView({
  listing,
  requestInfoForm,
  saveButton,
}: {
  listing: ListingDetail;
  requestInfoForm: ReactNode;
  saveButton?: ReactNode;
}) {
  return (
    <article className="grid gap-10 lg:grid-cols-[2fr_1fr]">
      <div className="flex flex-col gap-6">
        <PhotoGallery address={listing.address} photos={listing.photos} />
        <header className="flex flex-col gap-1">
          <p className="text-sm font-medium text-muted-foreground">
            {formatCodeLabel(listing.status)} ·{" "}
            {formatCodeLabel(listing.propertyType)}
          </p>
          <h1 className="text-3xl font-semibold tracking-tight">
            {listing.address}
          </h1>
          <p className="text-foreground/80">
            {listing.city}, {listing.zip}
          </p>
          <p className="mt-2 text-2xl font-semibold">
            {formatPrice(listing.price)}
          </p>
          {saveButton ? <div className="mt-2">{saveButton}</div> : null}
        </header>
        <ul className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-foreground/80">
          <li>{pluralize(listing.beds, "bed", "beds")}</li>
          <li>{pluralize(listing.baths, "bath", "baths")}</li>
          <li>{formatNumber(listing.sqft)} sq ft</li>
          <li>Built in {listing.yearBuilt}</li>
          <li>Listed {formatDate(listing.listedAt)}</li>
        </ul>
        <section aria-labelledby="description-heading">
          <h2 id="description-heading" className="text-lg font-semibold">
            About this home
          </h2>
          <p className="mt-2 leading-7 text-foreground/80">
            {listing.description}
          </p>
        </section>
      </div>
      <aside className="flex flex-col gap-6">
        <Card role="region" aria-labelledby="agent-heading">
          <CardContent>
            <h2
              id="agent-heading"
              className="text-sm font-medium text-muted-foreground"
            >
              Listing agent
            </h2>
            <p className="mt-1 text-lg font-semibold">{listing.agent.name}</p>
            <a
              href={`tel:${listing.agent.phone}`}
              className="rounded-sm underline outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              {listing.agent.phone}
            </a>
          </CardContent>
        </Card>
        {/* F5 books showings; until then the button is shown but disabled. */}
        <Button
          type="button"
          size="lg"
          disabled
          aria-describedby="showing-coming-soon"
        >
          Request a showing
        </Button>
        <p
          id="showing-coming-soon"
          className="-mt-4 text-xs text-muted-foreground"
        >
          Online showing requests are coming soon.
        </p>
        {requestInfoForm}
      </aside>
    </article>
  );
}

type PhotoGalleryProps = { address: string; photos: readonly string[] };

function PhotoGallery({ address, photos }: PhotoGalleryProps) {
  if (photos.length === 0) {
    return (
      <div className="flex aspect-[3/2] items-center justify-center rounded-xl bg-muted text-sm text-muted-foreground">
        No photos yet
      </div>
    );
  }
  return (
    <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
      {photos.map((photo, index) => (
        <li
          key={photo}
          className={`relative aspect-[3/2] overflow-hidden rounded-xl bg-muted ${
            index === 0 ? "col-span-2 sm:col-span-3" : ""
          }`}
        >
          <Image
            src={photo}
            alt={`Photo ${index + 1} of ${photos.length} of ${address}`}
            fill
            sizes={index === 0 ? "(min-width: 1024px) 66vw, 100vw" : "33vw"}
            preload={index === 0}
            className="object-cover"
          />
        </li>
      ))}
    </ul>
  );
}
