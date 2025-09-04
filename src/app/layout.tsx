import type { Metadata } from 'next'
import { Montserrat } from 'next/font/google'
import './globals.css'
import MainLayout from '@/components/main-layout'

const montserrat = Montserrat({ 
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-montserrat',
})

export const metadata: Metadata = {
  title: 'Concentrix Website Assistant - Global Website Knowledge Base',
  description: 'Concentrix Global Website Assistant with AI-powered search for SOPs, procedures, and website operations guidance',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en">
      <body className={`${montserrat.variable} font-sans`}>
        <MainLayout>{children}</MainLayout>
      </body>
    </html>
  )
}