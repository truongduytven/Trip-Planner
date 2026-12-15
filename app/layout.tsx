import '@fontsource/be-vietnam-pro/400.css'
import '@fontsource/be-vietnam-pro/500.css'
import '@fontsource/be-vietnam-pro/600.css'
import '@fontsource/be-vietnam-pro/700.css'
import '@fontsource-variable/lora'
import './globals.css'
import './motion.css'
export const metadata = {
  title: 'Trip Planner — Lên lịch du lịch',
  description: 'Lên lịch trình, chuẩn bị hành lý và quản lý chi phí cho mỗi chuyến đi.',
  manifest: '/manifest.webmanifest',
  icons: { icon: '/icon-192.png', apple: '/icon-192.png' },
}
export const viewport = { themeColor: '#184d40', width: 'device-width', initialScale: 1 }
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="vi">
      <body>{children}</body>
    </html>
  )
}
