import type { Metadata } from 'next'
import { Analytics } from '@vercel/analytics/next'

export const metadata: Metadata = {
  title: 'R3F Refraction glass',
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en">
      <body
        className='w-screen h-screen overflow-hidden absolute inset-0'
        style={{
          backgroundColor: '#030303',

        }}>
        {children}
        <Analytics />
      </body>
    </html>
  )
}
