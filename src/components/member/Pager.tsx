import { ADMIN_PAGE_SIZE } from "@/lib/admin.queries";

/** Previous / next buttons under an admin list. */
export function Pager({ page, total, onPage }: { page: number; total: number; onPage: (page: number) => void }) {
  const pages = Math.max(1, Math.ceil(total / ADMIN_PAGE_SIZE));
  if (pages <= 1) return null;
  const button = "inline-flex h-9 items-center justify-center rounded-full border border-input px-4 text-sm font-medium disabled:opacity-50";
  return (
    <div className="mt-5 flex items-center justify-between gap-3 text-sm">
      <p className="text-muted-foreground">
        Page {page} of {pages}
      </p>
      <div className="flex gap-2">
        <button type="button" disabled={page <= 1} onClick={() => onPage(page - 1)} className={button}>
          Previous
        </button>
        <button type="button" disabled={page >= pages} onClick={() => onPage(page + 1)} className={button}>
          Next
        </button>
      </div>
    </div>
  );
}
