'use client';
// The lab runs where the wallet is, in the visitor's browser, so its page is rendered there alone: a server render
// would build an AI Connect client that can never connect.
import dynamic from 'next/dynamic';

const Lab = dynamic(() => import('./Lab.tsx'), { ssr: false });

export default function Page() {
  return <Lab />;
}
