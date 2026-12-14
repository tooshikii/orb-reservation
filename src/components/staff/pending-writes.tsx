"use client";

import { useRouter } from "next/navigation";
import {
  createContext,
  type ReactNode,
  startTransition,
  use,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { Toast } from "@/components/ui/toast";
import {
  type ActionFailed,
  type ActionResult,
  failureMessage,
} from "@/lib/action-result";
import { createWriteQueue } from "@/lib/write-queue";

export type FormValues = Record<string, string | boolean>;

/** A form whose save failed after we left it: reopen it with this. */
export type FailedForm = {
  href: string;
  values: FormValues;
  fields?: Record<string, string>;
};

export type Write<T> = {
  /** One item (e.g. `service:<id>`). Writes to one item queue; the last value wins. */
  key: string;
  /** Optimistic value shown for `key` while the write is pending. */
  value?: unknown;
  send: () => Promise<ActionResult<T>>;
  /** Toast copy when it fails: "Couldn't {verb} {item}. It's back as it was." */
  rollback: string;
  onSuccess?: (data: T) => void;
  /** Form to reopen with the typed values if the save fails. */
  form?: { href: string; values: FormValues };
  /**
   * Send only once this settles. For "save, then go back" (S3, see `useLeft`): a pending
   * action is an async transition, and React would hold the navigation until it ends.
   */
  after?: Promise<void>;
};

type Ctx = {
  write: <T>(w: Write<T>) => void;
  /** Optimistic values by key, while their writes are pending. */
  pending: Record<string, unknown>;
  failed: FailedForm | null;
  clearFailed: () => void;
};

const PendingCtx = createContext<Ctx | null>(null);

const BUG: ActionFailed = {
  ok: false,
  code: "db_unavailable",
  messageKey: "generic",
};

/**
 * Optimistic writes for staff screens (handoff section 3). Lives in the `/me` and `/admin`
 * layouts, so pending values, the rollback toast and failed forms survive navigation.
 */
export function PendingWrites({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [queue] = useState(createWriteQueue);
  const seq = useRef(0);
  // Plain state, not useOptimistic: an open async transition would hold back
  // navigations (React batches transitions), and S3 → S2 must not wait for the save.
  const [writes, setWrites] = useState<
    Record<string, { value: unknown; id: number }>
  >({});
  const [toast, setToast] = useState<{
    message: string;
    retry: () => void;
  } | null>(null);
  const [failed, setFailed] = useState<FailedForm | null>(null);

  const write = useCallback(
    function write<T>(w: Write<T>) {
      setToast(null);
      const id = ++seq.current;
      setWrites((p) => ({ ...p, [w.key]: { value: w.value ?? true, id } }));
      const { after } = w;
      const send = after ? () => after.then(w.send) : w.send;
      queue
        .enqueue(w.key, send)
        .catch((): ActionResult<T> => BUG)
        .then((r) =>
          // A short transition, so the clear commits with the server's refreshed data (no flash).
          startTransition(() => {
            setWrites((p) => {
              if (p[w.key]?.id !== id) return p; // a newer write to this item is pending
              const { [w.key]: _, ...rest } = p;
              return rest;
            });
            if (r.ok) {
              w.onSuccess?.(r.data);
              return;
            }
            if (w.form) {
              setFailed({ ...w.form, fields: r.fields });
              router.push(w.form.href, { transitionTypes: ["nav-back"] });
              // Field messages show in the form instead of a toast.
              if (r.code === "validation") return;
            }
            setToast({
              message:
                r.code === "db_unavailable" || r.code === "validation"
                  ? w.rollback
                  : failureMessage(r),
              retry: () => write(w),
            });
          }),
        );
    },
    [queue, router],
  );

  const pending: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(writes)) pending[k] = v.value;

  const saving = Object.keys(pending).length > 0;
  useEffect(() => {
    if (!saving) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [saving]);

  return (
    <PendingCtx
      value={{ write, pending, failed, clearFailed: () => setFailed(null) }}
    >
      {children}
      {toast && (
        <Toast
          message={toast.message}
          onRetry={() => {
            const retry = toast.retry;
            setToast(null);
            retry();
          }}
          onClose={() => setToast(null)}
        />
      )}
    </PendingCtx>
  );
}

export function usePendingWrites(): Ctx {
  const ctx = use(PendingCtx);
  if (!ctx) throw new Error("usePendingWrites needs <PendingWrites>");
  return ctx;
}

/** Typed values of a form that failed at `href`, or undefined. */
export function useFailedForm(href: string): FailedForm | undefined {
  const { failed } = usePendingWrites();
  return failed?.href === href ? failed : undefined;
}

/** A promise that settles when this component unmounts (its route is left), or after 2 s. */
export function useLeft(): () => Promise<void> {
  const waiters = useRef<(() => void)[]>([]);
  useEffect(
    () => () => {
      for (const resolve of waiters.current) resolve();
      waiters.current = [];
    },
    [],
  );
  return useCallback(
    () =>
      new Promise<void>((resolve) => {
        waiters.current.push(resolve);
        setTimeout(resolve, 2000);
      }),
    [],
  );
}
