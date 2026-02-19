import './globals.css'

export const metadata = {
  title: 'Camp Registration',
  description: 'Register for church camp',
}

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body className="camp-bg min-h-screen">
        {children}
      </body>
    </html>
  )
}
