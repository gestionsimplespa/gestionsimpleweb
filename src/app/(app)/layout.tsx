import { AppProvider } from "@/components/providers/app-provider";
import { SidebarContent } from "@/components/layout/sidebar";
import { Header } from "@/components/layout/header";
import { ModeBanner } from "@/components/layout/mode-banner";
import { Watermark } from "@/components/brand/logo";
import { SourceAutoSync } from "@/components/firmas/auto-sync";
import { CierrePorInactividad } from "@/components/account/inactividad";

export default function PrivateLayout({ children }: { children: React.ReactNode }) {
  return (
    <AppProvider>
      <SourceAutoSync />
      <CierrePorInactividad />
      <div className="min-h-dvh">
        <aside className="fixed inset-y-0 left-0 z-40 hidden w-60 shadow-[4px_0_18px_-8px_rgb(40_25_15/0.35)] lg:block">
          <SidebarContent />
        </aside>
        <div className="relative flex min-h-dvh flex-col lg:pl-60">
          <Watermark />
          <Header />
          <main className="relative z-10 flex-1 px-4 py-5 sm:px-6 lg:px-9 lg:py-6">
            <ModeBanner />
            {children}
          </main>
        </div>
      </div>
    </AppProvider>
  );
}
