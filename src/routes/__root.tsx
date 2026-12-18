import { useEffect, type ReactNode } from "react";
import { QueryClientProvider, type QueryClient } from "@tanstack/react-query";
import { createRootRouteWithContext, HeadContent, Outlet, Scripts, useRouter, type ErrorComponentProps } from "@tanstack/react-router";
import { ThemeProvider } from "@/components/theme/theme-provider";
import { AuthProvider } from "@/hooks/useAuth";
import { AppearanceProvider } from "@/context/AppearanceContext";
import { ProfileProvider } from "@/context/ProfileContext";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import NotFound from "@/pages/NotFound";
import { reportLovableError } from "@/lib/lovable-error-reporting";
import appCss from "../styles.css?url";

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1.0" },
      { title: "SouFit - Seu Parceiro de Treino Inteligente" },
      { name: "description", content: "SouFit - Aplicativo de fitness com treinos personalizados, dietas inteligentes, rastreamento de corridas e desafios diários." },
      { name: "author", content: "SouFit" },
      { name: "keywords", content: "fitness, treino, dieta, corrida, academia, saúde, exercícios" },
      { property: "og:title", content: "SouFit - Seu Parceiro de Treino Inteligente" },
      { property: "og:description", content: "Treinos personalizados, dietas inteligentes e desafios diários para transformar seu corpo." },
      { property: "og:type", content: "website" },
      { property: "og:image", content: "https://lovable.dev/opengraph-image-p98pqg.png" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: "SouFit - Seu Parceiro de Treino Inteligente" },
      { name: "twitter:description", content: "Treinos personalizados, dietas inteligentes e desafios diários." },
      { name: "twitter:image", content: "https://lovable.dev/opengraph-image-p98pqg.png" },
      { name: "theme-color", content: "#a3e635" },
      { name: "apple-mobile-web-app-capable", content: "yes" },
      { name: "mobile-web-app-capable", content: "yes" },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "icon", type: "image/png", href: "/favicon.png" },
      { rel: "stylesheet", href: "https://fonts.googleapis.com/css2?family=Pacifico&family=Sora:wght@300;400;500;600;700;800&display=swap" },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFound,
  errorComponent: RootError,
});

function RootShell({ children }: { children: ReactNode }) {
  return <html lang="pt-BR" suppressHydrationWarning><head><HeadContent /></head><body>{children}<Scripts /></body></html>;
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider attribute="class" defaultTheme="dark" enableSystem={false} disableTransitionOnChange>
        <AuthProvider>
          <AppearanceProvider>
            <ProfileProvider>
              <TooltipProvider>
                <Toaster /><Sonner /><Outlet />
              </TooltipProvider>
            </ProfileProvider>
          </AppearanceProvider>
        </AuthProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}

function RootError({ error, reset }: ErrorComponentProps) {
  const router = useRouter();
  useEffect(() => {
    console.error(error);
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);
  return <main className="min-h-screen bg-background text-foreground flex items-center justify-center p-6"><div className="glass-card p-8 text-center space-y-4"><h1 className="text-2xl font-bold">Esta página não carregou</h1><p>Tente novamente ou volte ao início do SouFIT.</p><div className="flex justify-center gap-4"><button className="rounded-xl bg-primary text-primary-foreground px-4 py-2" onClick={() => { void router.invalidate(); reset(); }}>Tentar novamente</button><a className="rounded-xl border border-border px-4 py-2" href="/">Ir para o início</a></div></div></main>;
}
