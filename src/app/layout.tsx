export const metadata = { title: "Fineprint", description: "Does your AI read the fine print?" };
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (<html lang="en"><body>{children}</body></html>);
}
