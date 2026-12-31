import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "THE LAST SHIFT — Ca trực cuối cùng",
  description: "Game kinh dị sinh tồn tâm lý, chơi đơn hoặc tối đa 4 người.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="vi">
      <body>
        <div id="root">{children}</div>
      </body>
    </html>
  );
}
