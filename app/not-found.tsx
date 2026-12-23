import type { Metadata } from "next";
import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { NotFoundView } from "@/components/shared/NotFoundView";

export const metadata: Metadata = { title: "Page not found | Diagone" };

export default function NotFound() {
  return (
    <main>
      <NotFoundView
        action={
          <Link href="/" className={buttonVariants({ size: "lg" })}>
            Go to Diagone
          </Link>
        }
      />
    </main>
  );
}
