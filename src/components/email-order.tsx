"use client";

import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";

import { forgetRecipient, noteRecipientUsed, saveRecipient } from "@/actions/settings";
import { mailtoHref, type OrderEmail } from "@/lib/order-email";
import type { Recipient } from "@/lib/settings";
import type { ActionState } from "@/actions/customers";

function Save() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className="btn-secondary" disabled={pending}>
      {pending ? "Saving…" : "Save to the list"}
    </button>
  );
}

/**
 * Hand the order to whatever mail app this device uses, already written.
 *
 * A draft rather than something the app sends itself: it arrives from your own
 * address, so a reply comes back to you, and there is no mail service to sign
 * up for, pay for or keep a domain verified with.
 */
export function EmailOrder({
  email,
  recipients,
}: {
  email: OrderEmail;
  recipients: Recipient[];
}) {
  const [to, setTo] = useState(recipients[0]?.address ?? "");
  const [showing, setShowing] = useState(false);
  const [state, formAction] = useActionState<ActionState, FormData>(saveRecipient, {});

  const address = to.trim().toLowerCase();
  const ready = address.includes("@");
  const known = recipients.some((r) => r.address.toLowerCase() === address);

  return (
    <section className="card space-y-3 p-4">
      <div>
        <h2 className="font-bold text-fg">
          <span aria-hidden="true">✉️</span> Send this order on
        </h2>
        <p className="mt-0.5 text-sm text-fg-muted">
          Opens a ready-written email in your mail app — who it&apos;s for, the jars, the weight
          to make and what to collect. It goes from your address, so a reply comes back to you.
        </p>
      </div>

      {recipients.length > 0 ? (
        <div>
          <p className="label">Saved addresses</p>
          <ul className="flex flex-wrap gap-2">
            {recipients.map((person) => {
              const chosen = person.address.toLowerCase() === address;
              return (
                <li
                  key={person.id}
                  className={`flex items-center gap-1 rounded-full py-1 pl-3 pr-1 text-sm ring-1 ring-inset transition ${
                    chosen
                      ? "bg-fg text-bg ring-fg"
                      : "bg-surface text-fg-muted ring-line hover:bg-surface-2"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setTo(person.address)}
                    className="font-semibold"
                    title={person.address}
                  >
                    {person.name ?? person.address}
                  </button>
                  <form action={forgetRecipient}>
                    <input type="hidden" name="id" value={person.id} />
                    <button
                      type="submit"
                      aria-label={`Forget ${person.name ?? person.address}`}
                      className={`rounded-full px-1.5 leading-none ${
                        chosen ? "hover:bg-bg/20" : "hover:bg-danger-soft hover:text-danger"
                      }`}
                    >
                      ×
                    </button>
                  </form>
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}

      <div className="flex flex-wrap items-end gap-2">
        <label className="min-w-0 flex-1">
          <span className="label">Send to</span>
          <input
            type="email"
            inputMode="email"
            autoComplete="email"
            className="field"
            value={to}
            onChange={(e) => setTo(e.target.value)}
            placeholder="her@example.com"
          />
        </label>
        {/* A real button while there is nowhere to send it: an anchor with no
            href is not a link, and a screen reader would skip past it. */}
        {ready ? (
          <form action={noteRecipientUsed}>
            <input type="hidden" name="address" value={address} />
            <a
              href={mailtoHref(to, email)}
              className="btn-primary"
              // Opening the draft is what counts as using an address, so the
              // one you reach for most ends up offered first.
              onClick={(e) => (e.currentTarget.closest("form") as HTMLFormElement)?.requestSubmit()}
            >
              Write the email
            </a>
          </form>
        ) : (
          <button type="button" className="btn-primary opacity-50" disabled>
            Write the email
          </button>
        )}
      </div>

      {ready && !known ? (
        <form action={formAction} className="flex flex-wrap items-end gap-2">
          <input type="hidden" name="address" value={address} />
          <label className="min-w-0 flex-1">
            <span className="label">Call them (optional)</span>
            <input name="name" className="field" placeholder="Jane" />
          </label>
          <Save />
        </form>
      ) : null}

      {state.error ? (
        <p role="alert" className="rounded-xl bg-danger-soft px-3 py-2 text-sm text-danger">
          {state.error}
        </p>
      ) : null}
      {state.ok && state.message ? (
        <p className="text-sm font-medium text-success">{state.message}</p>
      ) : null}

      <div>
        <button
          type="button"
          onClick={() => setShowing((s) => !s)}
          className="text-sm font-semibold text-brand hover:underline"
        >
          {showing ? "Hide what it says" : "See what it says"}
        </button>
        {showing ? (
          <pre className="mt-2 rounded-xl bg-surface-2 p-3 text-xs leading-relaxed break-words whitespace-pre-wrap text-fg-muted">
            {`Subject: ${email.subject}\n\n${email.body}`}
          </pre>
        ) : null}
      </div>
    </section>
  );
}
