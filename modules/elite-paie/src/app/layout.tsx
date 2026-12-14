import type { Metadata } from "next";
import "./globals.css";
import { UiProvider } from "@/components/ui";

export const metadata: Metadata = {
  title: { default: "Elite Paie · Ressources humaines · G7M ERP", template: "%s · Elite Paie · G7M ERP" },
  description: "G7M ERP (G7M ERP), module Ressources humaines : Elite Paie.",
  icons: { icon: "/favicon.svg" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr">
      <body>
        <UiProvider>{children}</UiProvider>
      </body>
    </html>
  );
}
