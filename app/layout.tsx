import type { Metadata } from 'next';
import './globals.css';
export const metadata:Metadata={title:'D-Store | Campus essentials, at your door',description:'Quick campus delivery to your classroom door.'};
export default function RootLayout({children}:{children:React.ReactNode}) { return <html lang="en"><body>{children}</body></html>; }
