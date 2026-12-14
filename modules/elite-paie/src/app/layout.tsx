import type { Metadata } from "next";
import "./globals.css";
import { UiProvider } from "@/components/ui";

export const metadata: Metadata = {
  title: { default: "Elite Paie", template: "%s · Elite Paie" },
  description: "Logiciel de paie et RH pour les entreprises du Congo-Brazzaville.",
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
