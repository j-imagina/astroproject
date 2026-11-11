import { Forbidden } from "@/components/ui/forbidden";

/** Access denied (403) as its own address. Routes that need a different role show the same screen in place. */
export default function ForbiddenPage() {
  return <Forbidden backHref="/admin" />;
}
