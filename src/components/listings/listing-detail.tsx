import Image from "next/image";

import { RequestInfoForm } from "@/components/listings/request-info-form";
import {
  formatDate,
  formatNumber,
  formatPrice,
  formatPropertyType,
  pluralize,
} from "@/lib/utils/format";
import type { ListingDetail } from "@/server/listings";

/** F1-AC6: everything about one listing, its agent, and the buyer actions. */
export function ListingDetailView({ listing }: { listing: ListingDetail }) {
  return (
    <article className="grid gap-10 lg:grid-cols-[2fr_1fr]">
      <div className="flex flex-col gap-6">
        <PhotoGallery address={listing.address} photos={listing.photos} />
        <header className="flex flex-col gap-1">
          <p className="text-sm font-medium text-zinc-600">
            {formatPropertyType(listing.status)} ·{" "}
            {formatPropertyType(listing.propertyType)}
          </p>
          <h1 className="text-3xl font-semibold tracking-tight">
            {listing.address}
          </h1>
          <p className="text-zinc-700">
            {listing.city}, {listing.zip}
          </p>
          <p className="mt-2 text-2xl font-semibold">
            {formatPrice(listing.price)}
          </p>
        </header>
        <ul className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-zinc-700">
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
          <p className="mt-2 leading-7 text-zinc-700">{listing.description}</p>
        </section>
      </div>
      <aside className="flex flex-col gap-6">
        <section
          aria-labelledby="agent-heading"
          className="rounded-lg border border-zinc-200 p-4"
        >
          <h2 id="agent-heading" className="text-sm font-medium text-zinc-600">
            Listing agent
          </h2>
          <p className="mt-1 text-lg font-semibold">{listing.agent.name}</p>
          <a
            href={`tel:${listing.agent.phone}`}
            className="text-sm underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900"
          >
            {listing.agent.phone}
          </a>
        </section>
        {/* F5 books showings; until then the button is shown but disabled. */}
        <button
          type="button"
          disabled
          aria-describedby="showing-coming-soon"
          className="rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white disabled:cursor-not-allowed disabled:opacity-60"
        >
          Request a showing
        </button>
        <p id="showing-coming-soon" className="-mt-4 text-xs text-zinc-600">
          Online showing requests are coming soon.
        </p>
        <RequestInfoForm />
      </aside>
    </article>
  );
}

type PhotoGalleryProps = { address: string; photos: readonly string[] };

function PhotoGallery({ address, photos }: PhotoGalleryProps) {
  if (photos.length === 0) {
    return (
      <div className="flex aspect-[3/2] items-center justify-center rounded-lg bg-zinc-100 text-sm text-zinc-600">
        No photos yet
      </div>
    );
  }
  return (
    <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
      {photos.map((photo, index) => (
        <li
          key={photo}
          className={`relative aspect-[3/2] overflow-hidden rounded-lg bg-zinc-100 ${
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
