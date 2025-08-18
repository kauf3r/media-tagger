import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Media Tagger",
  description: "Organize and tag your media files",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-neutral-50 text-neutral-900">
        <header className="border-b bg-white">
          <nav className="mx-auto max-w-6xl flex gap-6 p-4 text-sm">
            <a href="/" className="font-semibold">
              Media Tagger
            </a>
            <a href="/ingest">Ingest</a>
            <a href="/library">Library</a>
            <a href="/settings">Settings</a>
          </nav>
        </header>
        <main className="mx-auto max-w-6xl p-6">{children}</main>
      </body>
    </html>
  );
}
