"use client";

import Link from "next/link";
import { usePendingWrites } from "@/components/staff/pending-writes";
import { SavingTag } from "@/components/staff/saving-tag";
import { Switch } from "@/components/ui/switch";
import { aboutTime, price } from "@/lib/format";
import { t } from "@/messages/en";
import { moveServiceAction, setServiceHiddenAction } from "../actions";

export type ServiceRow = {
  id: string;
  name: string;
  priceCents: number;
  priceFrom: boolean;
  durationMin: number;
  longService: boolean;
  openingMin: number | null;
  hidden: boolean;
};

export const serviceKey = (id: string) => `service:${id}`;
const ORDER_KEY = "service-order";

const arrow =
  "tap flex size-tap items-center justify-center rounded-pill line hover:bg-surface disabled:line-dashed disabled:text-muted";

/**
 * S2 list (O1). Switch and ↑/↓ change at once; S3 edits show here while they save.
 * "Saving…" only if the server takes over 1 s.
 */
export function ServiceList({ services }: { services: ServiceRow[] }) {
  const { write, pending } = usePendingWrites();
  const p = t.me.servicesPage;
  const r = t.optimistic.rollback;

  const byId = new Map(services.map((x) => [x.id, x]));
  const order = (pending[ORDER_KEY] as string[] | undefined) ?? [
    ...byId.keys(),
  ];
  const rows = order
    .map((id) => byId.get(id))
    .filter((x): x is ServiceRow => !!x)
    .map((x) => ({
      ...x,
      ...(pending[serviceKey(x.id)] as Partial<ServiceRow> | undefined),
    }));

  const setHidden = (x: ServiceRow, hidden: boolean) =>
    write({
      key: serviceKey(x.id),
      value: {
        ...(pending[serviceKey(x.id)] as object | undefined),
        hidden,
      },
      send: () => setServiceHiddenAction(x.id, hidden),
      rollback: r(hidden ? "hide" : "show", x.name),
    });

  const move = (x: ServiceRow, dir: "up" | "down") => {
    const ids = rows.map((y) => y.id);
    const i = ids.indexOf(x.id);
    const j = dir === "up" ? i - 1 : i + 1;
    [ids[i], ids[j]] = [ids[j], ids[i]];
    write({
      key: ORDER_KEY,
      value: ids,
      send: () => moveServiceAction(x.id, dir),
      rollback: r("move", x.name),
    });
  };

  if (rows.length === 0) return <p className="m-0">{p.none}</p>;
  return (
    <ul className="m-0 flex list-none flex-col p-0 line-t">
      {rows.map((x, i) => {
        const saving =
          serviceKey(x.id) in pending ||
          (ORDER_KEY in pending &&
            i !== services.findIndex((y) => y.id === x.id));
        return (
          <li key={x.id} className="flex items-center gap-2 line-b py-2">
            <Link
              href={`/me/services/${x.id}`}
              transitionTypes={["nav-forward"]}
              className="tap flex min-h-tap flex-1 flex-col no-underline hover:bg-surface"
            >
              <span className="flex items-baseline justify-between gap-2">
                <b>{x.name}</b>
                <b>{price(x.priceCents, x.priceFrom)}</b>
              </span>
              <span className="text-small text-muted">
                {[
                  aboutTime(x.durationMin),
                  x.longService && x.openingMin && p.long(x.openingMin),
                ]
                  .filter(Boolean)
                  .join(" · ")}
                {x.hidden && (
                  <span className="ml-2 rounded-pill line-dashed px-2 text-label uppercase">
                    {p.hidden}
                  </span>
                )}
              </span>
            </Link>
            {saving && <SavingTag />}
            <Switch
              on={!x.hidden}
              label={p.show(x.name)}
              onChange={(on) => setHidden(x, !on)}
            />
            <div className="flex gap-1">
              <button
                type="button"
                disabled={i === 0}
                aria-label={p.up(x.name)}
                className={arrow}
                onClick={() => move(x, "up")}
              >
                ↑
              </button>
              <button
                type="button"
                disabled={i === rows.length - 1}
                aria-label={p.down(x.name)}
                className={arrow}
                onClick={() => move(x, "down")}
              >
                ↓
              </button>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
