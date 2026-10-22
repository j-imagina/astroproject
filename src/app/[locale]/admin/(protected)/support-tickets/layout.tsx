import { ModuleGate } from "../module-gate";

export default function Layout({ children }: { children: React.ReactNode }) {
  return <ModuleGate module="supportTicketsEnabled">{children}</ModuleGate>;
}
