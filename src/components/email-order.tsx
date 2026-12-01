"use client";

import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";

import { rememberOrderEmail } from "@/actions/settings";
import { mailtoHref, type OrderEmail } from "@/lib/order-email";
import type { ActionState } from "@/actions/customers";

function Save() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className="btn-secondary" disabled={pending}>
      {pending ? "Saving…" : "Remember"}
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
  defaultTo,
}: {
  email: OrderEmail;
  defaultTo: string | null;
}) {
  const [to, setTo] = useState(defaultTo ?? "");
  const [showing, setShowing] = useState(false);
  const [state, formAction] = useActionState<ActionState, FormData>(rememberOrderEmail, {});

  const ready = to.trim().includes("@");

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
          <a href={mailtoHref(to, email)} className="btn-primary">
            Write the email
          </a>
        ) : (
          <button type="button" className="btn-primary opacity-50" disabled>
            Write the email
          </button>
        )}
      </div>

      {to.trim() && to.trim() !== (defaultTo ?? "") ? (
        <form action={formAction} className="flex flex-wrap items-center gap-2">
          <input type="hidden" name="email" value={to.trim()} />
          <p className="text-sm text-fg-muted">Use this address next time?</p>
          <Save />
        </form>
      ) : null}

      {defaultTo && !to.trim() ? (
        <form action={formAction} className="flex flex-wrap items-center gap-2">
          <input type="hidden" name="email" value="" />
          <p className="text-sm text-fg-muted">Stop remembering {defaultTo}?</p>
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
