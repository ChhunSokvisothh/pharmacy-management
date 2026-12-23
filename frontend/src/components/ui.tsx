import { useEffect, useRef } from "react";
import type { ReactNode } from "react";
import { AlertCircle, Check, X } from "lucide-react";

export function PageHeader({ title, note, children }: { title: string; note?: string; children?: ReactNode }) {
  return <div className="flex flex-wrap items-end justify-between gap-3">
    <div>
      <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
      {note && <p className="mt-1 text-sm text-muted">{note}</p>}
    </div>
    {children && <div className="flex flex-wrap items-end gap-2">{children}</div>}
  </div>;
}

export function Alert({ children, tone = "error" }: { children: ReactNode; tone?: "error" | "success" }) {
  const Icon = tone === "error" ? AlertCircle : Check;
  return <div role={tone === "error" ? "alert" : "status"}
    className={`flex items-start gap-2 rounded-lg border px-3 py-2.5 text-sm ${tone === "error" ? "border-red-200 bg-red-50 text-red-800" : "border-brand-100 bg-brand-50 text-brand-800"}`}>
    <Icon size={17} className="mt-0.5 shrink-0" /><span>{children}</span>
  </div>;
}

export function Field({ label, hint, className = "", children }: { label: string; hint?: string; className?: string; children: ReactNode }) {
  return <label className={`block ${className}`}>
    <span className="mb-1.5 block text-sm font-medium">{label}</span>
    {children}
    {hint && <span className="mt-1 block text-xs text-muted">{hint}</span>}
  </label>;
}

/** Native dialog: traps focus and handles Escape. Tapping outside keeps typed data. */
export function Modal({ title, note, wide, onClose, children }: { title: string; note?: string; wide?: boolean; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);
  return <dialog ref={ref} onCancel={event => { event.preventDefault(); onClose(); }}
    className={`max-h-[92dvh] w-[calc(100%-1.5rem)] overflow-y-auto rounded-xl p-0 text-ink shadow-xl backdrop:bg-ink/40 ${wide ? "max-w-4xl" : "max-w-xl"}`}>
    <div className="sticky top-0 z-10 flex items-start justify-between gap-3 border-b border-line bg-white px-5 py-3">
      <div className="py-1"><h2 className="font-semibold">{title}</h2>{note && <p className="mt-0.5 text-sm text-muted">{note}</p>}</div>
      <button type="button" onClick={onClose} className="btn-icon" aria-label="Close"><X size={20} /></button>
    </div>
    {children}
  </dialog>;
}

export function Pager({ page, pages, onPage }: { page: number; pages: number; onPage: (page: number) => void }) {
  if (pages <= 1) return null;
  return <div className="flex items-center gap-2 text-sm">
    <button className="btn" disabled={page <= 1} onClick={() => onPage(page - 1)}>Previous</button>
    <span className="tabular-nums text-muted">Page {page} of {pages}</span>
    <button className="btn" disabled={page >= pages} onClick={() => onPage(page + 1)}>Next</button>
  </div>;
}

export function EmptyRow({ columns, children }: { columns: number; children: ReactNode }) {
  return <tr><td colSpan={columns} className="px-4 py-12 text-center text-muted">{children}</td></tr>;
}
