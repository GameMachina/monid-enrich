import type { Metadata, Viewport } from 'next';
import { Rethink_Sans } from 'next/font/google';
import { ClerkProvider } from '@clerk/nextjs';
import { Analytics } from '@/components/analytics';
import { PRODUCT_NAME, SITE_DESCRIPTION, SITE_TITLE } from '@/lib/constants';
import { indexingEnabled, managedAuthEnabled, siteUrl } from '@/lib/server/deployment';
import './globals.css';
import '../components/landing/monid-landing.css';

const rethinkSans = Rethink_Sans({ subsets: ['latin'], variable: '--font-rethink-sans', display: 'swap', weight: 'variable' });

export const metadata: Metadata = {
	title: { default: SITE_TITLE, template: `%s · ${PRODUCT_NAME}` },
	description: SITE_DESCRIPTION,
	applicationName: PRODUCT_NAME,
	metadataBase: siteUrl(),
	openGraph: { type: 'website', siteName: PRODUCT_NAME, locale: 'en_US' },
	twitter: { card: 'summary_large_image' },
	robots: indexingEnabled() ? { googleBot: { 'max-image-preview': 'large' } } : { index: false, follow: false },
	icons: { icon: [{ url: '/icon.svg', type: 'image/svg+xml' }], apple: '/apple-touch-icon.png' },
};

export const viewport: Viewport = { themeColor: '#ffffff', width: 'device-width', initialScale: 1, viewportFit: 'cover', interactiveWidget: 'resizes-content' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
	const app = <>{children}<Analytics /></>;
	return (
		<html lang="en" className={rethinkSans.variable} suppressHydrationWarning>
			<body>
				{managedAuthEnabled() ? <ClerkProvider proxyUrl={process.env.NEXT_PUBLIC_CLERK_PROXY_URL} signInUrl="/sign-in" signUpUrl="/sign-up">{app}</ClerkProvider> : app}
			</body>
		</html>
	);
}
