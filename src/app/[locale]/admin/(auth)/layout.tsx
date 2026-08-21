import Image from "next/image";
import { PageTransition } from "./page-transition";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-1 items-stretch bg-surface-1">
      <div className="hidden flex-1 items-center justify-center bg-brand-50 p-12 lg:flex">
        <Image
          src="/images/auth-front.png"
          alt="Login Illustration"
          className="h-full w-full object-cover"
          width={1000}
          height={800}
        />
      </div>
      <div className="flex flex-1 items-center justify-center px-6 py-16">
        <PageTransition>{children}</PageTransition>
      </div>
    </div>
  );
}
