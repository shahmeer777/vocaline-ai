import "@fontsource-variable/manrope";
import "@fontsource-variable/jetbrains-mono";
import "./globals.css";
import "./motion.css";
import Script from "next/script";
export const metadata = {
  title: "VocaLine AI | Your AI receptionist",
  description:
    "Try a live AI receptionist for your business. Answer calls, book appointments and capture leads around the clock.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-US" data-motion="live">
      <body>
        {children}
        <Script crossOrigin="anonymous" src="/motion.js" type="module" />
      </body>
    </html>
  );
}
