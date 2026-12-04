import { createFileRoute } from "@tanstack/react-router";
import { Shell } from "@/components/machine/shell";
import { isVue, type Vue } from "@/lib/machine/types";

export const Route = createFileRoute("/")({
  validateSearch: (search: Record<string, unknown>): { vue: Vue } => ({
    vue: isVue(search.vue) ? search.vue : "apercu",
  }),
  component: Home,
});

function Home() {
  const { vue } = Route.useSearch();
  const navigate = Route.useNavigate();
  return <Shell vue={vue} onVue={(next) => void navigate({ search: { vue: next } })} />;
}
