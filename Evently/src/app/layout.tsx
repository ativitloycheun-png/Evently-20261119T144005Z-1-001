import type { Metadata, Viewport } from "next";
import { ToastProvider } from "@/components/Toast";
import "./prototype.css";
import "./extra.css";
import "./evently-design.css";
import "./ui-polish.css";

export const metadata: Metadata = {
  title: {
    default: "Evently — Event & Survey",
    template: "%s · Evently",
  },
  description: "แพลตฟอร์มจัดการอีเวนต์ การลงทะเบียน และแบบสอบถามในที่เดียว",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="th">
      <body>
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
