import { Baloo_2, Kalam } from "next/font/google";

// Notebook-style type, loaded only on the notes pages.
const baloo = Baloo_2({ subsets: ["latin"], weight: ["600", "700", "800"], variable: "--font-notes-head", display: "swap" });
const kalam = Kalam({ subsets: ["latin"], weight: ["400", "700"], variable: "--font-hand", display: "swap" });

export default function NotesLayout({ children }: { children: React.ReactNode }) {
  return <div className={`${baloo.variable} ${kalam.variable}`}>{children}</div>;
}
