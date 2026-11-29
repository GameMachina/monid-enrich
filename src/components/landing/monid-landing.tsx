'use client';

import { useEffect, useRef } from 'react';
import Link from 'next/link';
import { ArrowDown, ArrowRight, Check, CircleHelp, Search, Sparkles } from 'lucide-react';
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
	const demoRef = useRef<HTMLDivElement>(null);

	useEffect(() => {
		const node = demoRef.current;
		if (!node) return;
		const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
		let frame = 0;
		const update = () => {
			frame = 0;
			const rect = node.getBoundingClientRect();
			const progress = Math.max(0, Math.min(1, (window.innerHeight - rect.top) / (window.innerHeight + rect.height * 0.5)));
			node.style.setProperty('--sheet-tilt', motion.matches ? '0deg' : `${(1 - progress) * 2.2}deg`);
			node.style.setProperty('--sheet-rise', motion.matches ? '0px' : `${(1 - progress) * 14}px`);
		};
		const schedule = () => { if (!frame) frame = window.requestAnimationFrame(update); };
		update();
		window.addEventListener('scroll', schedule, { passive: true });
		window.addEventListener('resize', schedule);
		motion.addEventListener('change', schedule);
		return () => {
			window.cancelAnimationFrame(frame);
			window.removeEventListener('scroll', schedule);
			window.removeEventListener('resize', schedule);
			motion.removeEventListener('change', schedule);
		};
	}, []);

	return (
		<div className="monid-landing">
			<main>
			<div className="landing-sky">
				<OrbitArt />
				<header className="landing-nav">
					<Link href="/" className="landing-brand" aria-label="Monid Enrich home"><Logo size={28} /><span>Monid Enrich</span></Link>
					<nav aria-label="Main navigation" className="landing-nav-links">
						<a href="#how-it-works">How it works</a>
						<a href="#pricing">Pricing</a>
						<a href="#faq">FAQ</a>
						<Link href="/sign-in">Sign in</Link>
						<Link href="/app" className="landing-nav-cta">Start free <ArrowRight size={15} aria-hidden /></Link>
					</nav>
				</header>

				<section className="landing-hero" id="top">
					<div className="landing-hero-copy">
						<p className="landing-kicker"><span className="landing-kicker-dot" /> First organization: one sheet, five rows free</p>
						<h1>A spreadsheet that <span>researches itself.</span></h1>
						<p className="landing-lede">Describe the companies or people you need. Monid finds the rows, helps research each one, and keeps the answers in a spreadsheet you can review.</p>
						<div className="landing-actions">
							<Link href="/app" data-track="landing_cta" data-cta="start_trial" className="landing-button landing-button-light">Start your free trial <ArrowRight size={18} aria-hidden /></Link>
							<a href="#product-preview" className="landing-button landing-button-ghost">See how it works <ArrowDown size={17} aria-hidden /></a>
						</div>
						<p className="landing-microcopy">No card to try the first organization. Each additional organization unlocks for $37 once.</p>
					</div>
					<div className="landing-hero-mark" aria-hidden="true"><div><Sparkles size={24} /></div><span>Prompt</span><i /><span>Rows</span><i /><span>Research</span></div>
				</section>

				<section className="landing-demo-wrap" id="product-preview" aria-labelledby="preview-title">
					<div className="landing-demo-intro"><span className="landing-demo-line" /><p id="preview-title">A familiar sheet. A faster start.</p></div>
					<div className="landing-sheet" ref={demoRef}>
						<div className="landing-sheet-toolbar">
							<div className="landing-sheet-file"><Logo size={20} /><span>Texas solar companies</span><span className="landing-sample-tag">Illustrative sample</span></div>
							<div className="landing-sheet-actions"><button type="button" disabled aria-label="Search preview"><Search size={15} /> Search</button><span>4 rows · sample data</span></div>
						</div>
						<div className="landing-prompt"><div className="landing-prompt-tabs"><span className="is-selected">Companies</span><span>People</span><span>Websites</span></div><p>Residential solar installers in Texas</p><div className="landing-prompt-foot"><span><Sparkles size={15} /> Natural-language search</span><span className="landing-wallet-preview"><span>Monid balance</span><strong>$5,000</strong><small>sample</small></span></div></div>
						<div className="landing-sheet-table-wrap" role="region" aria-label="Illustrative sample spreadsheet" tabIndex={0}>
							<table className="landing-sheet-table"><thead><tr><th></th><th>Company</th><th>Website</th><th>Location</th><th>Research status</th></tr></thead>
								<tbody>{SAMPLE_ROWS.map((row, i) => <tr key={row[0]}><td className="landing-row-number">{i + 1}</td><td><span className="landing-company-mark">{row[0].slice(0, 1)}</span>{row[0]}</td><td className="landing-domain">{row[1]}</td><td>{row[2]}</td><td><span className="landing-source-state"><Check size={13} /> {row[3]}</span></td></tr>)}</tbody>
							</table>
						</div>
						<div className="landing-sheet-note">The records shown are fictional examples to demonstrate the interface.</div>
					</div>
					<p className="landing-demo-caption">Describe a list, then keep search results and row-by-row research together.</p>
				</section>
				<div className="landing-sky-bottom" aria-hidden="true" />
			</div>

				<section id="how-it-works" className="landing-process section-light">
					<div className="landing-container landing-process-grid">
						<div className="landing-section-heading"><p className="landing-eyebrow">From prompt to useful list</p><h2>Research starts with the rows you need.</h2><p>Monid Enrich brings list building and row-level research into one clear workflow.</p></div>
						<ol className="landing-steps">{STEPS.map((step, index) => <li key={step.title}><span className="landing-step-n">0{index + 1}</span><div><h3>{step.title}</h3><p>{step.body}</p></div><ArrowRight className="landing-step-arrow" size={18} aria-hidden /></li>)}</ol>
					</div>
				</section>

				<section className="landing-capabilities section-dark" aria-labelledby="capabilities-title">
					<div className="landing-container">
						<div className="landing-section-heading landing-section-heading-wide"><p className="landing-eyebrow">Built around the sheet</p><h2 id="capabilities-title">Find the list. Add context. Decide what to do.</h2></div>
						<div className="landing-capability-list">{CAPABILITIES.map((item, index) => <article key={item.title}><span>0{index + 1}</span><h3>{item.title}</h3><p>{item.body}</p></article>)}</div>
					</div>
				</section>

				<section className="landing-custom section-light" aria-labelledby="custom-features-title">
					<div className="landing-container landing-custom-content">
						<div><p className="landing-eyebrow">Built with early users</p><h2 id="custom-features-title">Have a workflow in mind?</h2><p>Monid Enrich is a work in progress. We’re happy to build custom features around what your team needs.</p></div>
						<a className="landing-custom-link" href="mailto:jalendnelson@gmail.com">Share a feature request <ArrowRight size={17} aria-hidden /></a>
					</div>
				</section>

				<section id="pricing" className="landing-pricing section-light">
					<div className="landing-container landing-pricing-grid">
						<div className="landing-section-heading"><p className="landing-eyebrow">Straightforward workspace access</p><h2>Try one organization. Unlock the next when you need it.</h2><p>Your first organization includes a small trial. Full access is a one-time purchase for each organization.</p></div>
						<div className="landing-price-panel">
							<div className="landing-trial-row"><div><span>First organization</span><strong>Try it free</strong></div><p>1 sheet<br />Up to 5 populated rows</p></div>
							<div className="landing-price-row"><div><span>Full access per organization</span><strong>$37 <small>USD · once</small></strong></div><p>Lifetime access for this organization. No recurring Monid Enrich subscription.</p></div>
							<p className="landing-provider-note">Monid data usage is billed separately by Monid through the organization wallet. Optional OpenAI usage is billed by OpenAI.</p>
							<Link href="/app" data-track="landing_cta" data-cta="pricing_start" className="landing-button landing-button-blue">Start with your first organization <ArrowRight size={18} aria-hidden /></Link>
						</div>
					</div>
				</section>

				<section id="faq" className="landing-faq section-light">
					<div className="landing-container landing-faq-grid"><div className="landing-section-heading"><p className="landing-eyebrow">Good to know</p><h2>Before you start.</h2></div><dl>{FAQ.map(({ q, a }) => <div key={q}><dt><CircleHelp size={17} aria-hidden />{q}</dt><dd>{a}</dd></div>)}</dl></div>
				</section>

				<section className="landing-close section-dark"><div className="landing-container landing-close-content"><Logo size={30} /><h2>Bring your next research list into one sheet.</h2><p>Start with one organization and up to five rows. Continue when you’re ready.</p><Link href="/app" data-track="landing_cta" data-cta="footer_start" className="landing-button landing-button-light">Start free <ArrowRight size={18} aria-hidden /></Link></div></section>
			</main>

			<footer className="landing-footer"><div className="landing-container"><Link href="/" className="landing-brand"><Logo size={22} /><span>Monid Enrich</span></Link><div><Link href="/privacy">Privacy</Link><Link href="/terms">Terms</Link><Link href="/sign-in">Sign in</Link></div><span>Monid and optional OpenAI usage are billed by their providers.</span></div></footer>
		</div>
	);
}

function OrbitArt() {
	return <svg className="landing-orbit-art" viewBox="0 0 1440 980" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><g fill="none" stroke="currentColor"><ellipse cx="780" cy="420" rx="680" ry="255" transform="rotate(-13 780 420)" opacity=".14" /><ellipse cx="780" cy="420" rx="560" ry="190" transform="rotate(-13 780 420)" opacity=".12" /><ellipse cx="780" cy="420" rx="440" ry="130" transform="rotate(-13 780 420)" opacity=".1" /><path d="M0 690C240 580 370 550 560 570s310 95 490 48 250-120 390-170" opacity=".14" /></g><circle cx="366" cy="535" r="5" fill="currentColor" opacity=".7" /><circle cx="1235" cy="448" r="4" fill="currentColor" opacity=".7" /></svg>;
}
