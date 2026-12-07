import type { Metadata } from "next";
import "./globals.css";
import MobileSidebarControl from "@/components/MobileSidebarControl";

export const metadata: Metadata = {
  title: "vetmanagementsystem",
  icons: { icon: "/vite.svg" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <MobileSidebarControl />
        {children}
      </body>
    </html>
  );
}
