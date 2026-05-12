import type { Metadata, Viewport } from 'next';

export const metadata: Metadata = {
  title:       'The Pulse',
  description: 'Real-time global flight tracking built on AWS Lambda, DynamoDB, and AppSync WebSockets.',
  keywords:    ['AWS', 'AppSync', 'Lambda', 'DynamoDB', 'real-time', 'flight tracker', 'serverless'],
  openGraph: {
    title:       'The Pulse',
    description: 'Real-time global flight tracking built on a fully serverless AWS architecture.',
    type:        'website',
  },
};

export const viewport: Viewport = {
  width:        'device-width',
  initialScale: 1,
  themeColor:   '#050c14',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body style={{ margin: 0, padding: 0, background: '#050c14' }}>
        {children}
      </body>
    </html>
  );
}
