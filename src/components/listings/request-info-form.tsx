const FIELD = "flex flex-col gap-1 text-sm";
const CONTROL =
  "rounded-md border border-zinc-300 px-3 py-2 disabled:bg-zinc-50 disabled:text-zinc-500";

/**
 * F1-AC6: the "Request info" form, shown but not wired up. F1-AC8 adds the
 * Server Action. Until then the fieldset is disabled, so it cannot submit.
 */
export function RequestInfoForm() {
  return (
    <section
      aria-labelledby="request-info-heading"
      className="rounded-lg border border-zinc-200 p-4"
    >
      <h2 id="request-info-heading" className="text-lg font-semibold">
        Request info
      </h2>
      <p id="request-info-coming-soon" className="mt-1 text-xs text-zinc-600">
        Sending questions online is coming soon. Call the listing agent in the
        meantime.
      </p>
      <form className="mt-4" aria-describedby="request-info-coming-soon">
        <fieldset disabled className="flex flex-col gap-3">
          <div className={FIELD}>
            <label htmlFor="request-info-name">Name</label>
            <input
              id="request-info-name"
              name="name"
              type="text"
              autoComplete="name"
              required
              className={CONTROL}
            />
          </div>
          <div className={FIELD}>
            <label htmlFor="request-info-email">Email</label>
            <input
              id="request-info-email"
              name="email"
              type="email"
              autoComplete="email"
              required
              className={CONTROL}
            />
          </div>
          <div className={FIELD}>
            <label htmlFor="request-info-phone">Phone (optional)</label>
            <input
              id="request-info-phone"
              name="phone"
              type="tel"
              autoComplete="tel"
              className={CONTROL}
            />
          </div>
          <div className={FIELD}>
            <label htmlFor="request-info-message">Message</label>
            <textarea
              id="request-info-message"
              name="message"
              rows={4}
              required
              className={CONTROL}
            />
          </div>
          <button
            type="submit"
            className="rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white disabled:cursor-not-allowed disabled:opacity-60"
          >
            Send
          </button>
        </fieldset>
      </form>
    </section>
  );
}
