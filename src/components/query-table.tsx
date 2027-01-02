import type { ReactNode } from "react";
import { Empty, ErrorBox, Loading, Table } from "./ui";

/** A table of the items that a request answered with, or that it is loading, failed or found nothing. */
export function QueryTable<T>({
  query,
  items,
  head,
  empty,
  children,
}: {
  query: { isPending: boolean; error: unknown };
  items: T[] | undefined;
  head: ReactNode[];
  /** Shown when there are no items. */
  empty: string;
  /** The row of an item. */
  children: (item: T, index: number) => ReactNode;
}) {
  return (
    <>
      {query.isPending && <Loading />}
      <ErrorBox error={query.error} />
      {items?.length === 0 && <Empty>{empty}</Empty>}
      {!!items?.length && <Table head={head}>{items.map(children)}</Table>}
    </>
  );
}
