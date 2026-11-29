import Link from 'next/link';
import { ArrowRight, Check, CircleHelp, Search, Sparkles } from 'lucide-react';
import { Logo } from '@/components/ui/logo';

const SAMPLE_ROWS = [
	['Northline Solar', 'northline.example', 'Austin, TX', 'Sample record'],
	['Blue Mesa Energy', 'bluemesa.example', 'San Antonio, TX', 'Sample record'],
	['Cedar Gridworks', 'cedargrid.example', 'Houston, TX', 'Sample record'],
	['Westward Sun Co.', 'westwardsun.example', 'Dallas, TX', 'Sample record'],
];

const STEPS = [
	{ title: 'Describe the list', body: 'Ask for the companies or people you need in plain language. Add a country or a few optional refinements when they help.' },
	{ title: 'Research each row', body: 'Add a question as a column. Monid gathers supported data, and source details stay available for review.' },
	{ title: 'Review and export', body: 'Check results in the sheet, edit or rerun cells, then export the rows you want to use.' },
];

const CAPABILITIES = [
	{ title: 'Start with a prompt', body: 'Find companies, people, websites, products, reviews, and other supported records with a natural-language request.' },
	{ title: 'Build on the result', body: 'Use research columns, classifications, scores, formulas, imports, and exports in the same familiar sheet.' },
	{ title: 'Keep evidence close', body: 'Open the source information behind a result where the provider supplies it, then decide what belongs in your list.' },
	{ title: 'Bring your OpenAI key', body: 'The included AI trial helps you get started. Connect your own OpenAI API key for continued reasoning, classification, scoring, and natural-language row generation.' },
];

const FAQ = [
	{ q: 'What can I try before paying?', a: 'The first organization gets one sheet with up to five populated rows. Creating another organization does not start another free trial.' },
	{ q: 'How much does full access cost?', a: 'A one-time $37 USD payment unlocks one organization. Each additional organization needs its own $37 purchase. There is no recurring Monid Enrich subscription.' },
	{ q: 'Are research costs included?', a: 'No. Monid data usage is billed separately by Monid through the organization wallet. The $37 payment covers Monid Enrich workspace access.' },
	{ q: 'Do I need an OpenAI key?', a: 'Yes, for continued AI features. Monid Enrich includes limited OpenAI trial usage; after it runs out, connect your own key for reasoning, classification, scoring, and natural-language row generation. Monid powers data searches and is billed separately.' },
];

export default function MonidLanding() {
	return (
		<div className="monid-landing">
			<div className="landing-announcement">
				<p><strong>Try your first organization free.</strong> One sheet, up to 5 rows. Full access is $37 once per organization.</p>
				<a href="#pricing">See pricing <ArrowRight size={13} aria-hidden /></a>
			</div>

			<main>
				<section className="landing-hero" id="top">
					<p className="landing-kicker"><span className="landing-kicker-dot" /> Research lists, row by row</p>
					<h1>Build a list.<br />Enrich <span>every row.</span></h1>
					<p className="landing-lede">Describe the companies or people you need. Monid finds the records and adds source-backed research to a spreadsheet you can review.</p>
					<div className="landing-types" aria-label="Examples of records you can search"><span>Companies</span><i /> <span>People</span><i /> <span>Websites</span><i /> <span>More supported types</span></div>
					<div className="landing-actions">
						<Link href="/app" data-track="landing_cta" data-cta="start_trial" className="landing-button landing-button-lime">Start your free trial <ArrowRight size={17} aria-hidden /></Link>
						<a href="#product-preview" className="landing-button landing-button-outline">See how it works</a>
					</div>
					<p className="landing-microcopy">No card for your first organization. Each additional organization is $37 once.</p>
					<p className="landing-openai-note"><span className="landing-openai-mark">✳</span> Continued AI features use your OpenAI API key. Monid usage is billed separately.</p>
				</section>

				<section className="landing-demo-wrap landing-container" id="product-preview" aria-labelledby="preview-title">
					<div className="landing-sheet">
						<div className="landing-window-bar"><span /><span /><span /><strong id="preview-title">Your research sheet</strong><small>Illustrative sample</small></div>
						<div className="landing-sheet-toolbar">
							<div className="landing-sheet-file"><Logo size={19} /><span>Texas solar companies</span></div>
							<div className="landing-sheet-actions"><button type="button" disabled aria-label="Search preview"><Search size={14} /> Search</button><span>4 rows · sample data</span></div>
						</div>
						<div className="landing-prompt"><div className="landing-prompt-tabs"><span className="is-selected">Companies</span><span>People</span><span>Websites</span></div><p>Residential solar installers in Texas</p><div className="landing-prompt-foot"><span><Sparkles size={14} /> Natural-language search</span><span className="landing-wallet-preview"><span>Monid balance</span><strong>$5,000</strong><small>sample</small></span></div></div>
						<div className="landing-sheet-table-wrap" role="region" aria-label="Illustrative sample spreadsheet" tabIndex={0}>
							<table className="landing-sheet-table"><thead><tr><th></th><th>Company</th><th>Website</th><th>Location</th><th>Research status</th></tr></thead>
								<tbody>{SAMPLE_ROWS.map((row, i) => <tr key={row[0]}><td className="landing-row-number">{i + 1}</td><td><span className="landing-company-mark">{row[0].slice(0, 1)}</span>{row[0]}</td><td className="landing-domain">{row[1]}</td><td>{row[2]}</td><td><span className="landing-source-state"><Check size={13} /> {row[3]}</span></td></tr>)}</tbody>
							</table>
						</div>
						<div className="landing-sheet-note">The records and balance shown are fictional examples to demonstrate the interface.</div>
					</div>
					<p className="landing-demo-caption">One prompt to find records. A sheet to review every result.</p>
				</section>

				<section id="how-it-works" className="landing-process landing-section">
					<div className="landing-container">
						<div className="landing-centered-heading"><p className="landing-eyebrow">A clear workflow</p><h2>Research starts with<br />the rows you need.</h2><p>Build a useful list, add the context you need, and keep the results together.</p></div>
						<ol className="landing-steps">{STEPS.map((step, index) => <li key={step.title}><span className="landing-step-n">0{index + 1}</span><div><h3>{step.title}</h3><p>{step.body}</p></div><ArrowRight className="landing-step-arrow" size={18} aria-hidden /></li>)}</ol>
					</div>
				</section>

				<section id="features" className="landing-capabilities landing-section">
					<div className="landing-container">
						<div className="landing-centered-heading"><p className="landing-eyebrow">Made for research in a sheet</p><h2>Find the list.<br /><span>Add the useful details.</span></h2></div>
						<div className="landing-capability-list">{CAPABILITIES.map((item, index) => <article key={item.title}><span className="landing-feature-icon">{index === 0 ? <Search size={18} /> : index === 1 ? <Sparkles size={18} /> : <Check size={18} />}</span><h3>{item.title}</h3><p>{item.body}</p></article>)}</div>
					</div>
				</section>

				<section className="landing-custom landing-section" aria-labelledby="custom-features-title">
					<div className="landing-container landing-custom-content"><div><p className="landing-eyebrow">Built with early users</p><h2 id="custom-features-title">Need a feature for your workflow?</h2><p>Monid Enrich is a work in progress. We’re happy to build custom features around what your team needs.</p></div><a className="landing-custom-link" href="mailto:jalendnelson@gmail.com">Share a feature request <ArrowRight size={17} aria-hidden /></a></div>
				</section>

				<section id="pricing" className="landing-pricing landing-section">
					<div className="landing-container">
						<div className="landing-centered-heading"><p className="landing-eyebrow">Simple organization pricing</p><h2>Start free.<br /><span>Unlock your workspace.</span></h2><p>Your first organization includes a small trial. Full access is a one-time purchase for each organization.</p></div>
						<div className="landing-price-panel">
							<div className="landing-trial-row"><div><span>First organization</span><strong>Try it free</strong></div><p>1 sheet<br />Up to 5 populated rows</p></div>
							<div className="landing-price-row"><div><span>Full access per organization</span><strong>$37 <small>USD · once</small></strong></div><p>Lifetime access for this organization. No recurring Monid Enrich subscription.</p></div>
							<p className="landing-provider-note">Monid data usage is billed separately by Monid through the organization wallet. Optional OpenAI usage is billed by OpenAI. Continued AI features require your OpenAI API key.</p>
							<Link href="/app" data-track="landing_cta" data-cta="pricing_start" className="landing-button landing-button-lime landing-price-cta">Start with your first organization <ArrowRight size={17} aria-hidden /></Link>
						</div>
					</div>
				</section>

				<section id="faq" className="landing-faq landing-section">
					<div className="landing-container landing-faq-grid"><div className="landing-centered-heading"><p className="landing-eyebrow">Good to know</p><h2>Before you start.</h2></div><dl>{FAQ.map(({ q, a }) => <div key={q}><dt><CircleHelp size={17} aria-hidden />{q}</dt><dd>{a}</dd></div>)}</dl></div>
				</section>

				<section className="landing-close"><div className="landing-container landing-close-content"><Logo size={30} /><h2>Bring your next research list into one sheet.</h2><p>Start with one organization and up to five rows. Continue when you’re ready.</p><Link href="/app" data-track="landing_cta" data-cta="footer_start" className="landing-button landing-button-lime">Start free <ArrowRight size={17} aria-hidden /></Link></div></section>
			</main>

			<footer className="landing-footer"><div className="landing-container"><Link href="/" className="landing-brand"><Logo size={22} /><span>Monid Enrich</span></Link><div><Link href="/privacy">Privacy</Link><Link href="/terms">Terms</Link><Link href="/sign-in">Sign in</Link></div><span>Monid and optional OpenAI usage are billed by their providers.</span></div></footer>

			<nav className="landing-bottom-nav" aria-label="Page navigation"><Link href="/" className="landing-brand"><Logo size={22} /><span>Monid Enrich</span></Link><div><a href="#features">Features</a><a href="#how-it-works">How it works</a><a href="#pricing">Pricing</a><a href="#faq">FAQ</a></div><Link href="/app" data-track="landing_cta" data-cta="sticky_trial" className="landing-bottom-cta">Start free <ArrowRight size={14} aria-hidden /></Link></nav>
		</div>
	);
}
