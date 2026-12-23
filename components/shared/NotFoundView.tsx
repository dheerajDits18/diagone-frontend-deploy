import { Compass } from "lucide-react";
import { LogoMark } from "@/components/layout/Logo";

/** The 404 screen. It has no router or session inside, so the app-level page and the in-app screen can both use it. */
export function NotFoundView({ action, title = "We can't find that page", body = "The link may be old or mistyped, or the record may have been removed. Nothing was changed." }: { action: React.ReactNode; title?: string; body?: string }) {
  return (
    <div className="grid min-h-[70vh] place-items-center px-6 py-12">
      <div className="animate-rise-in mx-auto flex max-w-md flex-col items-center text-center">
        <div className="relative mb-6">
          <p className="select-none text-[96px] font-bold leading-none tracking-tight text-primary/15 sm:text-[120px]" aria-hidden>404</p>
          <div className="animate-float-soft absolute inset-0 grid place-items-center">
            <span className="grid size-14 place-items-center rounded-full bg-surface text-primary shadow-md ring-8 ring-primary-soft">
              <Compass className="size-7" aria-hidden />
            </span>
          </div>
        </div>
        <h1 className="text-xl font-semibold text-ink">{title}</h1>
        <p className="mt-2 text-sm leading-relaxed text-muted">{body}</p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">{action}</div>
        <div className="mt-10 flex items-center gap-1.5 text-subtle" aria-hidden>
          <LogoMark tone="brand" className="size-5" />
          <span className="text-[10px] font-bold tracking-[0.2em]">DIAGONE</span>
        </div>
      </div>
    </div>
  );
}
