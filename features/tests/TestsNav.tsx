import { RouteLink } from "@/context/Router";
import { cn } from "@/lib/utils";

const PAGES = [
  { to: "tests", label: "Tests" },
  { to: "tests-history", label: "Medical history questions" },
];

/** Links, not buttons, so the unsaved-changes question covers them too. */
export function TestsNav({ current }: { current: "tests" | "tests-history" }) {
  return (
    <nav aria-label="Tests pages" className="flex gap-5 overflow-x-auto">
      {PAGES.map((p) => {
        const active = p.to === current;
        return (
          <RouteLink
            key={p.to}
            to={p.to}
            aria-current={active ? "page" : undefined}
            className={cn(
              "inline-flex h-10 shrink-0 items-center border-b-2 text-[13px] font-medium transition",
              active
                ? "border-primary text-primary"
                : "border-transparent text-subtle hover:text-ink",
            )}
          >
            {p.label}
          </RouteLink>
        );
      })}
    </nav>
  );
}
