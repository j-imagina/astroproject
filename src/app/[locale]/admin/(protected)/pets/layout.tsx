import { ModuleGate } from "../module-gate";

export default function Layout({ children }: { children: React.ReactNode }) {
  return <ModuleGate module="petsEnabled">{children}</ModuleGate>;
}
