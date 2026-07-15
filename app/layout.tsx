import type { ReactNode } from "react";

export const metadata = {
  title: "CS Price Tracker",
  description: "Precio actual de skins de CS2 que me interesan",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="es">
      <body>{children}</body>
    </html>
  );
}
