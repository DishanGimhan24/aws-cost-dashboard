import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "AWS Billing Monitor",
  description: "Monthly AWS costs and payment status across client accounts.",
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-stone-50 text-stone-900 antialiased dark:bg-slate-950 dark:text-slate-100">
        {children}
      </body>
    </html>
  );
}
