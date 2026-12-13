// The lab's one layout: the page's language and title, and the lab's own styles.
import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import './lab.css';

export const metadata: Metadata = {
  title: 'Connector Lab',
  description: 'Run one suite of checks on your own AI account through AI Connect: streaming, tool calls and more.',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
