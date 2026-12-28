import React from 'react';

/** What a fit report contains. Bars, not values: a real score depends on the job. */
const REPORT = [
    { label: 'Match', width: '78%', tone: 'bg-accent' },
    { label: 'Skills', width: '62%', tone: 'bg-accent' },
    { label: 'Gaps', width: '30%', tone: 'bg-accent2' },
];

const rise = (delay) => ({ animation: `msg-appear 0.4s ease-out ${delay}s both` });

/** The assistant on this page: a job description goes in, a fit report comes out.
 *  Sized from its container, so it fills a small card and the tall showcase alike. */
const PortfolioAIVisual = () => (
    <div className="absolute inset-0 flex items-center justify-center bg-surface-2" style={{ containerType: 'size' }}>
        <div
            className="rounded-lg border border-rule bg-surface-1 overflow-hidden"
            style={{ width: 'min(84cqw, 150cqh)', fontSize: 'clamp(7px, min(2.9cqw, 4.1cqh), 15px)' }}
        >
            <div className="flex items-center gap-[0.6em] px-[1.2em] py-[0.8em] border-b border-rule">
                <span className="status-dot" />
                <span className="font-mono text-ink-muted">Talk to my Portfolio</span>
            </div>
            <div className="p-[1.2em] space-y-[1em]">
                <div className="flex justify-end" style={rise(0.2)}>
                    <p className="max-w-[80%] rounded-lg bg-accent/15 border border-accent/40 text-ink px-[1em] py-[0.7em]">
                        How well does Ashwin fit this job description?
                    </p>
                </div>
                <div className="w-[88%] rounded-lg border border-rule bg-surface-2 px-[1em] py-[0.9em]" style={rise(0.8)}>
                    <p className="font-mono font-semibold text-accent mb-[0.8em]">Candidate Fit Report</p>
                    {REPORT.map(({ label, width, tone }) => (
                        <div key={label} className="flex items-center gap-[1em] mt-[0.5em]">
                            <span className="w-[4em] font-mono text-ink-muted">{label}</span>
                            <span className="flex-1 h-[0.4em] rounded-full bg-rule overflow-hidden">
                                <span className={`block h-full rounded-full ${tone}`} style={{ width }} />
                            </span>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    </div>
);

export default PortfolioAIVisual;
