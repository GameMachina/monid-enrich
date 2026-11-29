import type { Metadata } from 'next';
import { PRODUCT_NAME } from '@/lib/constants';
import { siteUrl } from '@/lib/server/deployment';
import MonidLanding from '@/components/landing/monid-landing';

const DESCRIPTION = 'Build company and people lists, research every row, and review the evidence in a spreadsheet powered by Monid.';
const FAQ = [
	{ q: 'What can I try before paying?', a: 'The first organization gets one sheet with up to five populated rows. Creating another organization does not start another free trial.' },
	{ q: 'How much does full access cost?', a: 'A one-time $37 USD payment unlocks one organization. Each additional organization needs its own $37 purchase. There is no recurring Monid Enrich subscription.' },
	{ q: 'Are research costs included?', a: 'No. Monid data usage is billed separately by Monid through the organization wallet. The $37 payment covers Monid Enrich workspace access.' },
	{ q: 'Do I need an OpenAI key?', a: 'Yes, for continued AI features. Monid Enrich includes limited OpenAI trial usage; after it runs out, connect your own key for reasoning, classification, scoring, and natural-language row generation. Monid powers data searches and is billed separately.' },
];

export const metadata: Metadata = {
	title: { absolute: `${PRODUCT_NAME} | Research in a spreadsheet` },
	description: DESCRIPTION,
	alternates: { canonical: '/' },
	openGraph: { type: 'website', siteName: PRODUCT_NAME, locale: 'en_US', title: `${PRODUCT_NAME} | Research in a spreadsheet`, description: DESCRIPTION, url: '/' },
	twitter: { card: 'summary_large_image', title: `${PRODUCT_NAME} | Research in a spreadsheet`, description: DESCRIPTION },
};

function structuredData() {
	const url = siteUrl().toString();
	return {
		'@context': 'https://schema.org',
		'@graph': [
			{ '@type': 'Organization', '@id': `${url}#organization`, name: PRODUCT_NAME, url },
			{ '@type': 'WebSite', '@id': `${url}#website`, url, name: PRODUCT_NAME, description: DESCRIPTION, inLanguage: 'en', publisher: { '@id': `${url}#organization` } },
			{
				'@type': 'SoftwareApplication', '@id': `${url}#app`, name: PRODUCT_NAME, url, description: DESCRIPTION,
				applicationCategory: 'BusinessApplication', applicationSubCategory: 'Data enrichment', operatingSystem: 'Web', browserRequirements: 'Requires JavaScript',
				isAccessibleForFree: true,
				offers: { '@type': 'Offer', price: '37', priceCurrency: 'USD', description: 'One-time full-access purchase per organization' },
				featureList: ['Natural-language company and people search', 'Spreadsheet research columns', 'Source review', 'CSV and Excel export'],
				publisher: { '@id': `${url}#organization` }, creator: { '@id': `${url}#organization` },
			},
			{ '@type': 'FAQPage', '@id': `${url}#faq`, mainEntity: FAQ.map(({ q, a }) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) },
		],
	};
}

export default function Landing() {
	return (
		<>
			<script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData()).replace(/</g, '\\u003c') }} />
			<MonidLanding />
		</>
	);
}
