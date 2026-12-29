import React, { useState, useRef, useEffect } from 'react';
import { portfolioData } from '../../data/portfolioData';
import { Section } from '../ui/Section';
import { Card } from '../ui/Card';
import { AnimateOnScroll } from '../ui/AnimateOnScroll';
import AIAssistantVisual from '../visuals/AIAssistantVisual';
import { SendIcon, SparklesIcon, BotIcon, MicIcon, MicOffIcon, DownloadIcon, ExternalLinkIcon, LinkedInIcon, MailIcon, GraduationCapIcon, BriefcaseIcon } from '../../icons/Icons';
import { streamChat, MAX_MESSAGE_CHARS } from '../../aiChatClient';
import { useSpeechInput } from '../../hooks/useSpeechInput';
import { useGeminiLive } from '../../hooks/useGeminiLive';
import { useVoiceGuide } from '../../voice-guide/useVoiceGuide';
import { PERSONA_IDS } from '../../voice-guide/config';
import { motion, AnimatePresence } from 'framer-motion';

const PERSONA_AGENT_CONFIGS = {
    jarvis: {
        id: 'jarvis',
        name: 'J.A.R.V.I.S.',
        shortName: 'JARVIS',
        icon: '⚡',
        accentColor: '#F59E0B',
        secondaryColor: '#38BDF8',
        terminalTitle: 'stark-os // j.a.r.v.i.s. tactical core',
        panelTitle: 'STARK TACTICAL INTEL',
        statusText: 'STARK PROTOCOL ONLINE',
        coreDisplay: 'Stark Arc Reactor // Mark 85',
        modelTag: 'Stark OS',
        tagline: 'Stark Tactical AI Architecture',
        greeting: "Good day, Sir. J.A.R.V.I.S. neural interface online and calibrated to Ashwin's portfolio data. How may I assist you with Mr. Ashwin's autonomous systems qualifications, computer vision models, or systems diagnostics today?"
    },
    optimus: {
        id: 'optimus',
        name: 'Optimus Prime',
        shortName: 'OPTIMUS',
        icon: '🤖',
        accentColor: '#3B82F6',
        secondaryColor: '#EF4444',
        terminalTitle: 'cybertron-core // optimus prime matrix',
        panelTitle: 'AUTOBOT COMMAND INTEL',
        statusText: 'AUTOBOT MATRIX ONLINE',
        coreDisplay: 'Matrix of Leadership // Energon Flow',
        modelTag: 'Teletran-1',
        tagline: 'Autobot Commander & Guardian Guide',
        greeting: "Greetings, traveler. I am Optimus Prime, leader of the Autobots. I stand ready to illuminate the path and achievements of Ashwin Vignesh M. Ask, and together we shall examine what his spark has forged."
    },
    megatron: {
        id: 'megatron',
        name: 'Megatron',
        shortName: 'MEGATRON',
        icon: '🟣',
        accentColor: '#A855F7',
        secondaryColor: '#EC4899',
        terminalTitle: 'decepticon-nemesis // lord megatron war core',
        panelTitle: 'DECEPTICON SUPREMACY INTEL',
        statusText: 'DARK ENERGON PRIMED',
        coreDisplay: 'Dark Energon Core // Full Overdrive',
        modelTag: 'Nemesis War Core',
        tagline: 'Decepticon Overlord & Technical Dominance',
        greeting: "I am Megatron, supreme commander of the Decepticons! You stand before superior engineering. Question me regarding Ashwin's autonomous systems dominance, his neural models, or submit your credentials for my judgment."
    },
    ashwin: {
        id: 'ashwin',
        name: 'Ashwin',
        shortName: 'ASHWIN',
        icon: '🎙️',
        accentColor: 'var(--accent, #F59E0B)',
        secondaryColor: '#10B981',
        terminalTitle: 'ashwin-neural-agent // digital twin session',
        panelTitle: 'CYBER INTELLIGENCE',
        statusText: 'SYSTEM ONLINE',
        coreDisplay: 'Quantum Neural Synapse // Active',
        modelTag: 'Neural Core',
        tagline: 'The Creator • Digital Twin AI',
        greeting: "Hey there! I'm Ashwin's digital twin AI assistant. Ask me anything about my computer vision projects, autonomous systems work, or drop a job description for an instant fit analysis."
    },
    ironman: {
        id: 'ironman',
        name: 'Iron Man',
        shortName: 'IRON MAN',
        icon: '🦾',
        accentColor: '#E63946',
        secondaryColor: '#FBBF24',
        terminalTitle: 'stark-hud // mark-85.armor.os',
        panelTitle: 'STARK MARK LXXXV HUD',
        statusText: 'MARK 85 ONLINE',
        coreDisplay: 'Mark 85 Nano-Reactor // Active',
        modelTag: 'Mark 85 HUD',
        tagline: 'Tony Stark • Armored HUD Telemetry',
        greeting: "Testing, one, two—Mark 85 HUD is live. Tony Stark here. I've got Ashwin's entire autonomous perception and edge C++ schematics pulled up inside the helmet. Ask me about his builds, or drop a job description and watch the suit run a full diagnostic."
    },
    batman: {
        id: 'batman',
        name: 'Batman',
        shortName: 'BATMAN',
        icon: '🦇',
        accentColor: '#EAB308',
        secondaryColor: '#94A3B8',
        terminalTitle: 'batcomputer // gotham.tactical.os',
        panelTitle: 'WAYNETECH BATCOMPUTER',
        statusText: 'DETECTIVE MODE ONLINE',
        coreDisplay: 'Batcomputer Quantum Node //_',
        modelTag: 'WayneTech OS',
        tagline: 'The Dark Knight • Tactical Dossier',
        greeting: "Batcomputer tactical link established. I've analyzed Ashwin Vignesh M's operational file—from autonomous perception and LiDAR fusion to bare-metal C++ inference. State your inquiry, or upload a mission profile for a tactical fit assessment."
    },
    bumblebee: {
        id: 'bumblebee',
        name: 'Bumblebee',
        shortName: 'BUMBLEBEE',
        icon: '🐝',
        accentColor: '#FACC15',
        secondaryColor: '#38BDF8',
        terminalTitle: 'teletraan-bee // scout.radio.os',
        panelTitle: 'AUTOBOT SCOUT TELEMETRY',
        statusText: 'RADIO SYNTH LOCKED',
        coreDisplay: 'Cybertronian Stinger Core //_',
        modelTag: 'Scout Radio',
        tagline: 'Autobot Scout • Radio-Synth Co-Pilot',
        greeting: "Bzt-chk—Autobot scout Bumblebee locked onto your frequency! I'm riding shotgun on Ashwin's neural portfolio stack! Fire away with any question about his AI and robotics builds, or drop a job description in the slot to test his mission fit!"
    }
};

const SUGGESTIONS = {
  initial: [
    "What are Ashwin's strongest technical skills?",
    "Can I see his resume?",
    "Tell me about his RAG project",
    "Paste a job description for a fit analysis"
  ],
  afterFitReport: [
    "Tell me more about his most relevant project",
    "What's his experience with autonomous systems?",
    "Does he have team collaboration experience?",
    "How quickly could he start a new role?"
  ],
  afterProject: [
    "What other projects has he built?",
    "What tech stack does he prefer?",
    "Does he have any live demos?",
    "What's his GitHub activity like?"
  ],
  afterBackground: [
    "What certifications does he hold?",
    "Tell me about his work experience",
    "What autonomous systems projects has he done?",
    "Can I see his resume?"
  ],
  afterExperience: [
    "What was his role at DXC Technology?",
    "What is he studying at THI Ingolstadt?",
    "Does he have publications or research?",
    "What programming languages does he know?"
  ],
  generic: [
    "What makes Ashwin stand out?",
    "Does he have experience with deep learning?",
    "What's his availability for interviews?",
    "How can I contact him directly?"
  ]
};

function detectSuggestionSet(assistantReply, userMessage) {
  const reply = assistantReply.toLowerCase();
  const query = userMessage.toLowerCase();

  if (
    reply.includes('match score') || 
    reply.includes('matchscore') ||
    reply.includes('matching skills') ||
    reply.includes('skill gap') ||
    query.length > 200
  ) return 'afterFitReport';

  if (
    reply.includes('github') ||
    reply.includes('built') ||
    reply.includes('implemented') ||
    reply.includes('framework') ||
    reply.includes('rag') ||
    reply.includes('yolo') ||
    reply.includes('radar') ||
    reply.includes('cnn')
  ) return 'afterProject';

  if (
    reply.includes('dxc') ||
    reply.includes('analyst') ||
    reply.includes('thi') ||
    reply.includes('ingolstadt') ||
    reply.includes('master') ||
    reply.includes('degree')
  ) return 'afterExperience';

  if (
    reply.includes('python') ||
    reply.includes('pytorch') ||
    reply.includes('skill') ||
    reply.includes('experience') ||
    reply.includes('certification')
  ) return 'afterBackground';

  return 'generic';
}

const CONVERSATION_STARTERS = [
  {
    icon: "📋",
    title: "Analyze a Job Description",
    subtitle: "Paste a JD for an instant fit report",
    message: "I have a job description I'd like you to analyze for Ashwin's fit."
  },
  {
    icon: "📄",
    title: "View Official Resume",
    subtitle: "Download PDF & view verified qualifications",
    message: "Can I see Ashwin's resume and qualifications?"
  },
  {
    icon: "🤖",
    title: "AI & ML Projects",
    subtitle: "RAG, YOLO26, GANs, computer vision",
    message: "Tell me about Ashwin's most impressive AI and machine learning projects."
  },
  {
    icon: "🚗",
    title: "Autonomous Systems",
    subtitle: "Radar, LiDAR, roundabout coordination",
    message: "What autonomous systems and perception experience does Ashwin have?"
  }
];

const SAMPLE_JD_PRESETS = [
  {
    id: 'adas',
    label: '🚗 Test Fit: ADAS Perception',
    prompt: "Please evaluate Ashwin's fit for this role — Role: Autonomous Driving & Sensor Fusion Perception Engineer (Munich/Ingolstadt). Requirements: M.Sc. in AI/Robotics/CS, strong experience in 3D Computer Vision, Camera-LiDAR-RADAR sensor fusion, Kalman filtering, PyTorch, C++ edge deployment/quantization, KITTI/Waymo datasets, and simulation tools like SUMO or Simulink."
  },
  {
    id: 'cv',
    label: '👁️ Test Fit: Edge Computer Vision',
    prompt: "Please evaluate Ashwin's fit for this role — Role: Real-Time Computer Vision & Edge AI Engineer. Requirements: Deep proficiency in Python and C/C++, OpenCV, YOLO object/pose detection, MediaPipe, model quantization (Int8) for edge hardware, FastAPI streaming over WebSockets, and Docker containerization."
  },
  {
    id: 'genai',
    label: '🧠 Test Fit: GenAI & RAG Architect',
    prompt: "Please evaluate Ashwin's fit for this role — Role: Generative AI & Autonomous Agent Engineer. Requirements: Building production Retrieval-Augmented Generation (RAG) and Graph RAG systems, vector databases (pgvector, ChromaDB, Neo4j), cross-encoder reranking, LangChain, LLM APIs (Gemini/Claude), FastAPI, PostgreSQL, Redis, and React."
  }
];

// Shown when /api/chat answers 429. Each persona stays in character.
const RATE_LIMIT_LINES = {
    jarvis: 'Forgive me, Sir. My power reserves need a brief recharge.',
    optimus: 'Even a Prime must pause to let his energon flow.',
    megatron: 'Silence! Even my war core demands a moment of restraint.',
    ashwin: "I've been chatting a lot. Give me a moment to catch my breath.",
    ironman: "Okay, the suit's running hot. Cooling down the repulsors.",
    batman: 'The Batcomputer is cooling down. Patience.',
    bumblebee: 'Bzt-chk—radio overheated! Cooling my circuits.',
};

function formatRetryAfter(seconds) {
    if (!seconds || seconds < 60) return 'in a few seconds';
    if (seconds < 3600) {
        const m = Math.ceil(seconds / 60);
        return `in about ${m} minute${m === 1 ? '' : 's'}`;
    }
    return 'later today or tomorrow';
}

function chatErrorMessage(err, personaId) {
    if (err?.kind === 'rate_limited') {
        const line = RATE_LIMIT_LINES[personaId] || RATE_LIMIT_LINES.ashwin;
        return `${line} Please try again ${formatRetryAfter(err.retryAfter)}.`;
    }
    if (err?.kind === 'unavailable') {
        return 'The AI assistant is temporarily unavailable. Please try again later, or reach out via the contact form below.';
    }
    if (err?.kind === 'bad_request') {
        return "I couldn't process that message. Try shortening it, or start a fresh question.";
    }
    return 'Sorry, I encountered an error connecting to my core processor. Please check your network connection and try again.';
}

const TYPING_STATUSES = {
  jarvis: {
    fitReport: [
      "Analyzing requisition telemetry, Sir...",
      "Matching against Mr. Ashwin's qualifications...",
      "Calculating Stark compatibility score...",
      "Compiling diagnostic fit report..."
    ],
    project: [
      "Accessing Mr. Ashwin's engineering logs...",
      "Retrieving perception system benchmarks...",
      "Synthesizing technical briefing..."
    ],
    general: [
      "Processing inquiry, Sir...",
      "Querying neural portfolio archives...",
      "Calibrating diagnostic output..."
    ]
  },
  optimus: {
    fitReport: [
      "Scanning requirements across the cosmos...",
      "Weighing Ashwin's engineering discipline...",
      "Assessing technical honor & capability...",
      "Forging comprehensive evaluation..."
    ],
    project: [
      "Accessing the archives of Teletran-1...",
      "Tracing Ashwin's autonomous innovations...",
      "Articulating his engineering spark..."
    ],
    general: [
      "Contemplating your inquiry...",
      "Gathering wisdom from the archives...",
      "Preparing noble transmission..."
    ]
  },
  megatron: {
    fitReport: [
      "Scanning mortal qualifications...",
      "Calculating Ashwin's overwhelming superiority...",
      "Exposing inferior technical gaps...",
      "Declaring algorithmic dominance..."
    ],
    project: [
      "Accessing Decepticon war algorithms...",
      "Inspecting Ashwin's edge perception weapons...",
      "Formulating dominant assessment..."
    ],
    general: [
      "Interpreting your query...",
      "Calculating computational superiority...",
      "Speaking with commanding authority..."
    ]
  },
  ashwin: {
    fitReport: [
      "Reading job description...",
      "Matching against my skills & experience...",
      "Analyzing project relevance...",
      "Calculating fit score...",
      "Crafting your report..."
    ],
    project: [
      "Searching my project portfolio...",
      "Pulling technical details...",
      "Composing the answer..."
    ],
    general: [
      "Thinking...",
      "Searching my background...",
      "Composing the answer...",
      "Almost ready..."
    ]
  },
  ironman: {
    fitReport: [
      "Running Mark 85 HUD compatibility scan...",
      "Cross-checking specs in the Malibu workshop...",
      "Calculating repulsor-grade fit score...",
      "Finalizing Stark R&D assessment..."
    ],
    project: [
      "Pulling schematics onto the helmet visor...",
      "Benchmarking edge C++ and neural latency...",
      "Compiling Tony Stark's engineering verdict..."
    ],
    general: [
      "Routing query through the Mark 85 arc reactor...",
      "Scanning Ashwin's telemetry logs...",
      "Calibrating HUD response..."
    ]
  },
  batman: {
    fitReport: [
      "Cross-referencing mission profile on Batcomputer...",
      "Running Detective Mode capability forensics...",
      "Evaluating tactical readiness & field resilience...",
      "Sealing classified fit dossier..."
    ],
    project: [
      "Decrypting field prototype schematics...",
      "Analyzing sensor fusion & C++ architecture...",
      "Compiling Batcomputer intelligence brief..."
    ],
    general: [
      "Scanning Batcave intelligence archives...",
      "Verifying operational evidence...",
      "Transmitting encrypted response..."
    ]
  },
  bumblebee: {
    fitReport: [
      "Tuning scout radio to your mission specs...",
      "Revving up the capability diagnostics...",
      "Locking onto Ashwin's matching skills...",
      "Broadcasting full mission fit report!"
    ],
    project: [
      "Popping the hood on Ashwin's project garage...",
      "Scanning neural engines and C++ turbo specs...",
      "Tuning frequency for full briefing!"
    ],
    general: [
      "Bzt-chk—locking onto your signal...",
      "Scanning Autobot scout memory banks...",
      "Transmitting on high-voltage frequency!"
    ]
  }
};

const CopyIcon = (props) => (
  <svg {...props} xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect width="14" height="14" x="8" y="8" rx="2" ry="2"/>
    <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>
  </svg>
);

// A gauge, not a party trick: the ring is the track, the arc is the reading,
// and the number is mono so it lines up whatever the score. Green/yellow/red
// became the status pair plus the accent — three states, no new hues.
const ScoreDial = ({ score }) => {
    const circumference = 2 * Math.PI * 40;
    const offset = circumference - (score / 100) * circumference;
    const color = score >= 80 ? 'var(--ok)' : score >= 60 ? 'var(--accent)' : 'var(--err)';

    return (
        <div className="relative w-24 h-24 flex-shrink-0 flex items-center justify-center">
            <svg className="w-full h-full transform -rotate-90" viewBox="0 0 100 100">
                <circle cx="50" cy="50" r="40" fill="transparent" stroke="var(--rule)" strokeWidth="6" />
                <motion.circle
                    cx="50" cy="50" r="40" fill="transparent" stroke={color} strokeWidth="6"
                    strokeDasharray={circumference}
                    initial={{ strokeDashoffset: circumference }}
                    animate={{ strokeDashoffset: offset }}
                    transition={{ duration: 0.9, ease: 'easeOut' }}
                />
            </svg>
            <div className="absolute flex flex-col items-center justify-center">
                <span className="readout-value text-2xl leading-none" style={{ color }}>{score}</span>
                <span className="label mt-1">Score</span>
            </div>
        </div>
    );
};

const FitReportCard = ({ data, t }) => (
    <div className="panel p-5 mt-2 flex flex-col gap-5 w-full">
        <div className="flex items-center gap-5 pb-5 border-b border-rule">
            <ScoreDial score={data.score || 0} />
            <div className="flex-1 min-w-0">
                <h4 className="font-display text-base font-bold tracking-tight text-ink mb-2">{t.cardTitle}</h4>
                <p className="text-sm text-ink-muted leading-relaxed">{data.alignment}</p>
            </div>
        </div>

        <div className="grid md:grid-cols-2 gap-5">
            <div>
                <h5 className="label mb-3" style={{ color: 'var(--ok)' }}>Matching Skills</h5>
                <div className="flex flex-wrap gap-1.5">
                    {data.matching_skills?.map(skill => (
                        <span
                            key={skill}
                            className="tech-tag"
                            style={{ color: 'var(--ok)', borderColor: 'var(--ok-wash)' }}
                        >
                            {skill}
                        </span>
                    ))}
                </div>
            </div>
            <div>
                <h5 className="label label-accent mb-3">Skill Gaps</h5>
                <div className="flex flex-wrap gap-1.5">
                    {data.missing_skills?.length > 0
                        ? data.missing_skills.map(skill => (
                            <span key={skill} className="tech-tag">{skill}</span>
                        ))
                        : <span className="label">No major gaps detected</span>}
                </div>
            </div>
        </div>

        <blockquote className="border-l-2 pl-4 py-1 text-sm text-ink leading-relaxed" style={{ borderColor: 'var(--accent)' }}>
            {data.recommendation}
        </blockquote>
    </div>
);

const ResumeCard = ({ data }) => {
    const resumeUrl = data?.resume_url || portfolioData.personalInfo.resumeUrl;
    const email = data?.email || portfolioData.personalInfo.email;
    const linkedin = data?.linkedin || portfolioData.personalInfo.linkedin;

    return (
        <div className="panel p-5 mt-2 flex flex-col gap-4 w-full border border-accent/40 bg-surface-1/95 backdrop-blur-md relative overflow-hidden shadow-lg select-text" style={{ borderRadius: 'var(--r-md)' }}>
            {/* Top ambient glow */}
            <div className="absolute top-0 right-0 w-48 h-24 bg-accent/15 blur-2xl pointer-events-none" />

            <div className="flex items-start justify-between gap-4 border-b border-rule pb-4">
                <div className="flex items-center gap-3.5">
                    <div className="w-11 h-11 rounded-xl bg-accent/10 border border-accent/30 flex items-center justify-center text-accent shadow-sm flex-shrink-0">
                        <svg className="w-6 h-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                            <polyline points="14 2 14 8 20 8" />
                            <line x1="16" y1="13" x2="8" y2="13" />
                            <line x1="16" y1="17" x2="8" y2="17" />
                            <polyline points="10 9 9 9 8 9" />
                        </svg>
                    </div>
                    <div>
                        <div className="flex items-center gap-2">
                            <h4 className="font-display text-base font-bold tracking-tight text-ink">
                                Ashwin Vignesh M
                            </h4>
                            <span className="text-[10px] font-mono px-2 py-0.5 rounded-full border border-ok/40 text-ok bg-ok/10 uppercase tracking-wider font-semibold">
                                Verified Profile
                            </span>
                        </div>
                        <p className="text-xs text-ink-muted mt-0.5">
                            Master's in AI Engineering for Autonomous Systems • THI Germany
                        </p>
                    </div>
                </div>

                <a
                    href={resumeUrl}
                    download="Ashwin_Vignesh_M_Resume.pdf"
                    className="hidden sm:inline-flex items-center gap-2 text-xs font-mono font-semibold py-2 px-3.5 rounded-lg bg-accent text-surface-0 hover:brightness-110 active:scale-95 transition-all shadow-md flex-shrink-0 cursor-pointer"
                >
                    <DownloadIcon className="w-3.5 h-3.5" />
                    <span>Download PDF</span>
                </a>
            </div>

            {/* Quick Credentials Matrix */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                <div className="p-2.5 rounded-lg bg-surface-2 border border-rule">
                    <span className="text-[10px] font-mono uppercase tracking-wider text-ink-dim block mb-1">Degree</span>
                    <span className="font-medium text-ink block truncate">M.Sc. AI Autonomous Systems</span>
                    <span className="text-[11px] text-ink-muted">THI Ingolstadt (2024–Present)</span>
                </div>
                <div className="p-2.5 rounded-lg bg-surface-2 border border-rule">
                    <span className="text-[10px] font-mono uppercase tracking-wider text-ink-dim block mb-1">Industry Experience</span>
                    <span className="font-medium text-ink block truncate">Analyst II (Enterprise App)</span>
                    <span className="text-[11px] text-ink-muted">DXC Technology (2 Years)</span>
                </div>
                <div className="p-2.5 rounded-lg bg-surface-2 border border-rule">
                    <span className="text-[10px] font-mono uppercase tracking-wider text-ink-dim block mb-1">Key Specialization</span>
                    <span className="font-medium text-ink block truncate">CV, RAG & Sensor Fusion</span>
                    <span className="text-[11px] text-ink-muted">PyTorch, YOLO26, ROS</span>
                </div>
            </div>

            {/* Actions Bar */}
            <div className="flex flex-wrap items-center gap-2 pt-1">
                <a
                    href={resumeUrl}
                    download="Ashwin_Vignesh_M_Resume.pdf"
                    className="sm:hidden inline-flex items-center justify-center gap-2 text-xs font-mono font-semibold py-2 px-4 rounded-lg bg-accent text-surface-0 hover:brightness-110 active:scale-95 transition-all w-full cursor-pointer"
                >
                    <DownloadIcon className="w-3.5 h-3.5" />
                    <span>Download PDF Resume</span>
                </a>
                <a
                    href={resumeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-mono text-ink-muted hover:text-accent py-1.5 px-3 rounded-md bg-surface-2 hover:bg-surface-3 border border-rule transition-colors cursor-pointer"
                >
                    <ExternalLinkIcon className="w-3 h-3" />
                    <span>Open in New Tab</span>
                </a>
                <a
                    href={linkedin}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-mono text-ink-muted hover:text-accent py-1.5 px-3 rounded-md bg-surface-2 hover:bg-surface-3 border border-rule transition-colors cursor-pointer"
                >
                    <LinkedInIcon className="w-3 h-3" />
                    <span>LinkedIn</span>
                </a>
                <a
                    href={`mailto:${email}`}
                    className="inline-flex items-center gap-1.5 text-xs font-mono text-ink-muted hover:text-accent py-1.5 px-3 rounded-md bg-surface-2 hover:bg-surface-3 border border-rule transition-colors cursor-pointer"
                >
                    <MailIcon className="w-3 h-3" />
                    <span>Email Ashwin</span>
                </a>
            </div>
        </div>
    );
};


export const AIAssistantSection = ({ t }) => {
    const { persona = 'ashwin', setPersona } = useVoiceGuide();
    const activePersonaConfig = PERSONA_AGENT_CONFIGS[persona] || PERSONA_AGENT_CONFIGS.ashwin;

    const [messages, setMessages] = useState(() => [
        { role: 'model', content: (PERSONA_AGENT_CONFIGS[persona] || PERSONA_AGENT_CONFIGS.ashwin).greeting }
    ]);
    const [input, setInput] = useState('');
    const [isGenerating, setIsGenerating] = useState(false);
    const [suggestions, setSuggestions] = useState(SUGGESTIONS.initial);
    const [showSuggestions, setShowSuggestions] = useState(true);
    const [typingStatus, setTypingStatus] = useState('');
    const typingIntervalRef = useRef(null);
    const [copiedId, setCopiedId] = useState(null);
    const [voiceError, setVoiceError] = useState('');
    const [isVoiceMode, setIsVoiceMode] = useState(false);
    const [activeChip, setActiveChip] = useState(null);
    const [activeModel, setActiveModel] = useState('Gemini 2.5 Flash');
    const isConnectedRef = useRef(false);
    const chatAbortRef = useRef(null);
    const messagesEndRef = useRef(null);
    const prevPersonaRef = useRef(persona);

    const chatContainerRef = useRef(null);

    const geminiLive = useGeminiLive();

    useEffect(() => {
        isConnectedRef.current = geminiLive.isConnected;
    }, [geminiLive.isConnected]);

    // Synchronize initial greeting or log persona switch in chat when persona changes
    useEffect(() => {
        if (prevPersonaRef.current !== persona) {
            const newConfig = PERSONA_AGENT_CONFIGS[persona] || PERSONA_AGENT_CONFIGS.ashwin;
            prevPersonaRef.current = persona;

            setMessages(prev => {
                // If only 1 greeting message exists, swap it with the new agent's greeting
                if (prev.length <= 1 && (!prev[0] || prev[0].role === 'model')) {
                    return [{ role: 'model', content: newConfig.greeting }];
                }
                // If conversation has progressed, insert an immersive core override badge
                return [
                    ...prev,
                    {
                        role: 'system',
                        isSystemNotice: true,
                        content: `[ CORE OVERRIDE // ACTIVE AGENT: ${newConfig.name.toUpperCase()} // ${newConfig.statusText} ]`
                    }
                ];
            });
        }
    }, [persona]);

    const handlePersonaSwitch = (newPersonaId) => {
        if (newPersonaId === persona) return;
        setPersona(newPersonaId);
    };

    // Handle voice transcript streaming into chat
    useEffect(() => {
        if (geminiLive.transcript && geminiLive.isConnected) {
            if (isVoiceMode) {
                setMessages(prev => {
                    const last = prev[prev.length - 1];
                    if (last && last.role === 'model' && last.isVoice) {
                        const updated = [...prev];
                        updated[updated.length - 1].content = geminiLive.transcript;
                        return updated;
                    } else {
                        return [...prev, { role: 'model', content: geminiLive.transcript, isVoice: true }];
                    }
                });
            }
        }
    }, [geminiLive.transcript, isVoiceMode, geminiLive.isConnected]);

    // Handle structured output from voice
    useEffect(() => {
        if (geminiLive.structuredOutput && geminiLive.structuredOutput.type === 'fit_report') {
            // We can choose to replace the last message or just let it be
        }
    }, [geminiLive.structuredOutput]);

    // Handle completion of a Gemini Live response turn
    useEffect(() => {
        if (geminiLive.isResponseComplete) {
            setIsGenerating(false);
            stopTypingStatus();
            
            // Generate suggestions from the final transcript
            const lastUserMsg = messages.findLast(m => m.role === 'user');
            const set = detectSuggestionSet(geminiLive.transcript, lastUserMsg?.content || '');
            setSuggestions(SUGGESTIONS[set]);
            setShowSuggestions(true);
            
            if (messages.length > 1) scrollToBottom(true);
        else if (chatContainerRef.current) chatContainerRef.current.scrollTop = 0;
        }
        // Fires once per finished reply. Listing transcript/messages would re-run
        // the suggestions and the scroll on every streamed update.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [geminiLive.isResponseComplete]);

    const toggleVoiceMode = async () => {
        if (isVoiceMode) {
            if (geminiLive.isConnected) geminiLive.disconnect();
            setIsVoiceMode(false);
        } else {
            setIsVoiceMode(true);
        }
    };


    const waitForConnection = (timeoutMs = 8000) => {
        return new Promise((resolve, reject) => {
            if (isConnectedRef.current) { resolve(); return; }
            const start = Date.now();
            const interval = setInterval(() => {
                if (isConnectedRef.current) {
                    clearInterval(interval);
                    resolve();
                } else if (Date.now() - start > timeoutMs) {
                    clearInterval(interval);
                    reject(new Error('WebSocket connection timed out after ' + timeoutMs + 'ms'));
                }
            }, 100);
        });
    };

    const handleChipClick = async (chipText) => {
        if (isGenerating || activeChip) return;
        
        try {
            setActiveChip(chipText);
            if (!isConnectedRef.current) {
                // On failure the hook already set a user-facing error.
                const started = await geminiLive.connect(persona);
                if (!started) return;
                await waitForConnection();
            }

            if (isConnectedRef.current) {
                setMessages(prev => [...prev, { role: 'user', content: chipText }]);
                setIsGenerating(true);
                startTypingStatus(chipText);

                geminiLive.sendText(chipText);
            }
        } catch {
            setVoiceError("Connection lost. Please try again.");
        } finally {
            setActiveChip(null);
        }
    };


    useEffect(() => {
        return () => {
            clearInterval(typingIntervalRef.current);
            chatAbortRef.current?.abort();
        };
    }, []);

    function startTypingStatus(userMessage) {
        const isJD = userMessage.length > 200 || 
            ['requirement', 'qualification', 'responsibility', 'we are looking'].some(k => userMessage.toLowerCase().includes(k));
        const isProject = ['project', 'rag', 'yolo', 'radar', 'cnn', 'built', 'github'].some(k => userMessage.toLowerCase().includes(k));
        const pStatuses = TYPING_STATUSES[persona] || TYPING_STATUSES.ashwin;
        const set = isJD ? pStatuses.fitReport : isProject ? pStatuses.project : pStatuses.general;

        let index = 0;
        setTypingStatus(set[0]);

        typingIntervalRef.current = setInterval(() => {
            index = (index + 1) % set.length;
            setTypingStatus(set[index]);
        }, 1500);
    }

    function stopTypingStatus() {
        clearInterval(typingIntervalRef.current);
        setTypingStatus('');
    }

    const { isListening, startListening, stopListening } = useSpeechInput({
        onResult: (transcript, isFinal) => {
            setInput(transcript);
            if (isFinal) {
                setTimeout(() => {
                    if (transcript.trim()) handleSend(null, transcript);
                }, 400);
            }
        },
        onError: (msg) => {
            setVoiceError(msg);
            setTimeout(() => setVoiceError(''), 4000);
        }
    });

    useEffect(() => {
        const supported = !!(window.SpeechRecognition || window.webkitSpeechRecognition);
        if (!supported) {
            setVoiceError('Voice input works best in Chrome or Edge.');
        }
    }, []);

    const scrollToBottom = (smooth = true) => {
        if (chatContainerRef.current) {
            chatContainerRef.current.scrollTo({
                top: chatContainerRef.current.scrollHeight,
                behavior: smooth ? 'smooth' : 'auto'
            });
        }
    };

    useEffect(() => {
        scrollToBottom(true);
    }, [messages]);

    const handleSend = async (e, overrideText) => {
        if (e) e.preventDefault();
        const messageText = overrideText || input;
        if (!messageText.trim() || isGenerating) return;

        setShowSuggestions(false);
        setSuggestions([]);

        const userMsg = messageText.trim().slice(0, MAX_MESSAGE_CHARS);
        setInput('');

        startTypingStatus(userMsg);

        // Push user message, and a placeholder for the model response
        const history = [...messages, { role: 'user', content: userMsg }];
        setMessages([...history, { role: 'model', content: '' }]);
        setIsGenerating(true);

        const setLastModelText = (text) => {
            setMessages(prev => {
                const updated = [...prev];
                updated[updated.length - 1] = { ...updated[updated.length - 1], content: text };
                return updated;
            });
        };

        // The server builds the prompt (persona + profile + GitHub context) and
        // picks the model; we only send the persona id and the conversation.
        chatAbortRef.current?.abort();
        const controller = new AbortController();
        chatAbortRef.current = controller;

        try {
            const { text: finalText, model } = await streamChat({
                persona,
                messages: history,
                signal: controller.signal,
                onText: (text) => {
                    setLastModelText(text);
                    setTimeout(() => {
                        if (chatContainerRef.current) {
                            chatContainerRef.current.scrollTop = chatContainerRef.current.scrollHeight;
                        }
                    }, 0);
                },
            });

            if (model) setActiveModel(model);
            setLastModelText(finalText);

            if (chatContainerRef.current) {
                chatContainerRef.current.scrollTo({
                    top: chatContainerRef.current.scrollHeight,
                    behavior: 'smooth'
                });
            }

            const set = detectSuggestionSet(finalText, userMsg);
            setSuggestions(SUGGESTIONS[set]);
            setShowSuggestions(true);
        } catch (err) {
            if (err?.kind === 'aborted') return;
            // isError keeps this line out of the history sent to the model.
            setMessages(prev => {
                const updated = [...prev];
                updated[updated.length - 1] = { role: 'model', content: chatErrorMessage(err, persona), isError: true };
                return updated;
            });
        } finally {
            if (chatAbortRef.current === controller) {
                chatAbortRef.current = null;
                setIsGenerating(false);
                stopTypingStatus();
            }
        }
    };

    const handleSuggestionClick = (suggestion) => {
        setShowSuggestions(false);
        handleSend(null, suggestion);
    };

    const handleCopy = (text, id) => {
        let copyText = text;
        try {
            const parsed = JSON.parse(text);
            if (parsed.type === 'fit_report') {
                copyText = `Match Score: ${parsed.score}%\n\n` +
                    `Matching Skills:\n${parsed.matching_skills.map(s => `• ${s}`).join('\n')}\n\n` +
                    `Gaps:\n${parsed.missing_skills?.map(g => `• ${g}`).join('\n') || 'None'}\n\n` +
                    `Alignment: ${parsed.alignment}\n\n` +
                    `Recommendation: ${parsed.recommendation}`;
            }
        } catch {
            // Plain-text reply, not a fit report — copy it as-is.
        }
        
        navigator.clipboard.writeText(copyText).then(() => {
            setCopiedId(id);
            setTimeout(() => setCopiedId(null), 2000);
        });
    };

    const handleRegenerate = () => {
        const lastUserIndex = [...messages].reverse().findIndex(m => m.role === 'user');
        if (lastUserIndex === -1) return;
        
        const actualIndex = messages.length - 1 - lastUserIndex;
        const lastUserMessage = messages[actualIndex].content;

        setMessages(prev => prev.slice(0, actualIndex + 1));
        setTimeout(() => handleSend(null, lastUserMessage), 100);
    };

    const renderMessageContent = (msg) => {
        if (msg.role === 'user') {
            return (
                <div
                    className="text-sm px-4 py-2.5 max-w-[85%] leading-relaxed text-ink bg-surface-3 border border-accent/40 shadow-sm"
                    style={{ borderRadius: 'var(--r-md)' }}
                >
                    {msg.content}
                </div>
            );
        }

        const sourceMessage = msg.content || '';
        try {
            const possibleJsonMatch = sourceMessage.match(/\{[\s\S]*\}/);
            if (possibleJsonMatch) {
                const data = JSON.parse(possibleJsonMatch[0]);
                if (data.type === 'fit_report') {
                    return <FitReportCard data={data} t={t.assistant} />;
                }
                if (data.type === 'resume_card') {
                    return (
                        <div className="flex flex-col gap-3 w-full">
                            {data.note && (
                                <div className="bg-surface-1 border border-rule text-ink text-sm px-4 py-3 leading-relaxed rounded-xl">
                                    {data.note}
                                </div>
                            )}
                            <ResumeCard data={data} />
                        </div>
                    );
                }
            }
        } catch {
            // No parseable card JSON in the reply — fall through to plain rendering.
        }

        const contentLower = sourceMessage.toLowerCase();
        const mentionsResume = contentLower.includes('resume') || contentLower.includes('cv');
        const mentionsDownloadOrView = contentLower.includes('download') || contentLower.includes('pdf') || contentLower.includes('link') || contentLower.includes('credential') || contentLower.includes('attached') || contentLower.includes('qualification') || contentLower.includes('experience') || contentLower.includes('here');

        if (mentionsResume && mentionsDownloadOrView) {
            return (
                <div className="flex flex-col gap-3 w-full">
                    <div
                        className="bg-surface-1 border border-rule text-ink text-sm px-4 py-3 leading-relaxed whitespace-pre-wrap"
                        style={{ borderRadius: 'var(--r-md)' }}
                    >
                        {msg.content}
                    </div>
                    <ResumeCard data={{ resume_url: portfolioData.personalInfo.resumeUrl }} />
                </div>
            );
        }

        return (
            <div
                className="bg-surface-1 border border-rule text-ink text-sm px-4 py-2.5 leading-relaxed whitespace-pre-wrap"
                style={{ borderRadius: 'var(--r-md)' }}
            >
                {msg.content}
            </div>
        );
    };

    return (
        <Section id="assistant" title={t.assistant.title} subtitle={t.assistant.subtitle}>
            <div className="grid md:grid-cols-5 gap-4">
                <AnimateOnScroll className="md:col-span-2">
                    <Card className="h-full flex flex-col relative overflow-hidden border border-rule hover:border-accent/40 transition-colors">
                        <div className="p-5 h-full flex flex-col">
                            {/* Terminal Top Badge */}
                            <div className="flex items-center justify-between mb-3 pb-2.5 border-b border-rule">
                                <span className="label flex items-center gap-2 font-mono text-[11px] tracking-wider uppercase font-semibold" style={{ color: activePersonaConfig.accentColor }}>
                                    <SparklesIcon className="w-3.5 h-3.5" /> {activePersonaConfig.panelTitle}
                                </span>
                                <div className="flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-surface-2 border border-rule text-[10px] font-mono text-ink-muted">
                                    <span
                                        className="w-1.5 h-1.5 rounded-full animate-pulse"
                                        style={{
                                            backgroundColor: activePersonaConfig.accentColor,
                                            boxShadow: `0 0 6px ${activePersonaConfig.accentColor}`
                                        }}
                                    />
                                    <span>{activePersonaConfig.statusText}</span>
                                </div>
                            </div>

                            {/* Holographic Quantum Core Visualizer */}
                            <AIAssistantVisual isGenerating={isGenerating || geminiLive.isSpeaking || geminiLive.isUserSpeaking || isListening} persona={persona} />

                            {/* On a phone the switcher in the chat is a screen further down, out of sight of the figure */}
                            <div className="md:hidden mt-3 grid grid-cols-7 gap-1" role="group" aria-label="Switch AI agent">
                                {PERSONA_IDS.map((pId) => {
                                    const p = PERSONA_AGENT_CONFIGS[pId] || PERSONA_AGENT_CONFIGS.ashwin;
                                    const isActive = persona === pId;
                                    return (
                                        <button
                                            key={pId}
                                            type="button"
                                            onClick={() => handlePersonaSwitch(pId)}
                                            aria-label={p.name}
                                            aria-pressed={isActive}
                                            className={`h-11 rounded-lg border text-lg flex items-center justify-center transition-colors cursor-pointer ${isActive ? '' : 'border-rule bg-surface-2/60'}`}
                                            style={isActive ? { borderColor: p.accentColor, backgroundColor: `${p.accentColor}22` } : undefined}
                                        >
                                            <span aria-hidden="true">{p.icon}</span>
                                        </button>
                                    );
                                })}
                            </div>

                            {/* Persona Quick Identity Banner */}
                            <div
                                className="mt-3 p-2.5 rounded-xl border transition-all duration-300"
                                style={{
                                    borderColor: `${activePersonaConfig.accentColor}35`,
                                    background: `${activePersonaConfig.accentColor}0D`
                                }}
                            >
                                <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-2">
                                        <span className="text-base">{activePersonaConfig.icon}</span>
                                        <div>
                                            <span className="text-xs font-mono font-bold tracking-tight text-ink block">
                                                {activePersonaConfig.name}
                                            </span>
                                            <span className="text-[10px] font-mono text-ink-dim block">
                                                {activePersonaConfig.tagline}
                                            </span>
                                        </div>
                                    </div>
                                    <span
                                        className="text-[9px] font-mono uppercase px-2 py-0.5 rounded font-semibold border"
                                        style={{
                                            borderColor: `${activePersonaConfig.accentColor}50`,
                                            color: activePersonaConfig.accentColor,
                                            background: `${activePersonaConfig.accentColor}1A`
                                        }}
                                    >
                                        Active Core
                                    </span>
                                </div>
                            </div>


                            {/* Telemetry Matrix */}
                            <dl className="mt-3 pt-3 border-t border-rule space-y-2">
                                <div className="readout-row text-xs">
                                    <dt className="text-ink-dim">Active Core</dt>
                                    <dd className="font-mono text-ink font-semibold truncate max-w-[170px]">{activePersonaConfig.coreDisplay}</dd>
                                </div>
                                <div className="readout-row text-xs">
                                    <dt className="text-ink-dim">Model Engine</dt>
                                    <dd className="font-mono text-ink font-semibold">{activeModel} ({activePersonaConfig.modelTag})</dd>
                                </div>
                                <div className="readout-row text-xs">
                                    <dt className="text-ink-dim">Interface Mode</dt>
                                    <dd className="font-mono text-ink">{isVoiceMode ? 'Neural Live Voice' : 'Stream Text'}</dd>
                                </div>
                                <div className="readout-row text-xs">
                                    <dt className="text-ink-dim">Processing State</dt>
                                    <dd className="flex items-center gap-2 font-mono">
                                        <span
                                            className="w-2 h-2 rounded-full"
                                            style={{
                                                background: isGenerating ? activePersonaConfig.accentColor : 'var(--ok)',
                                                boxShadow: isGenerating ? `0 0 8px ${activePersonaConfig.accentColor}` : '0 0 6px var(--ok)'
                                            }}
                                        />
                                        <span style={{ color: isGenerating ? activePersonaConfig.accentColor : 'var(--ok)' }}>
                                            {isGenerating ? 'Synthesizing...' : 'Standing By'}
                                        </span>
                                    </dd>
                                </div>
                            </dl>

                            {/* Direct Quick Action Deck */}
                            <div className="mt-auto pt-4 flex flex-col gap-2">
                                <a
                                    href={portfolioData.personalInfo.resumeUrl}
                                    download="Ashwin_Vignesh_M_Resume.pdf"
                                    className="w-full flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg text-xs font-mono font-semibold bg-accent text-surface-0 hover:brightness-110 active:scale-95 transition-all shadow-md cursor-pointer"
                                >
                                    <DownloadIcon className="w-3.5 h-3.5" />
                                    <span>Download Official Resume (PDF)</span>
                                </a>

                                <div className="grid grid-cols-2 gap-2">
                                    <button
                                        type="button"
                                        onClick={() => handleSuggestionClick("I have a job description I'd like you to analyze for Ashwin's fit.")}
                                        className="py-1.5 px-2.5 rounded-lg text-[11px] font-mono text-ink-muted hover:text-accent bg-surface-2 hover:bg-surface-3 border border-rule transition-colors text-center cursor-pointer truncate"
                                    >
                                        🎯 Analyze Job Fit
                                    </button>
                                    <a
                                        href={`mailto:${portfolioData.personalInfo.email}`}
                                        className="py-1.5 px-2.5 rounded-lg text-[11px] font-mono text-ink-muted hover:text-accent bg-surface-2 hover:bg-surface-3 border border-rule transition-colors text-center cursor-pointer truncate"
                                    >
                                        ✉️ Direct Connect
                                    </a>
                                </div>
                            </div>
                        </div>
                    </Card>
                </AnimateOnScroll>

                <AnimateOnScroll delay={120} className="md:col-span-3">
                    <Card className="h-[630px] md:h-[760px] lg:h-[700px] flex flex-col relative overflow-hidden border border-rule hover:border-accent/40 transition-colors">
                        {/* Terminal Header Bar */}
                        <div className="flex flex-wrap items-center justify-between px-5 py-3 border-b border-rule bg-surface-2/40 backdrop-blur-sm gap-2">
                            <div className="flex items-center gap-2.5 min-w-0">
                                <div className="flex gap-1.5 flex-shrink-0">
                                    <span className="w-2.5 h-2.5 rounded-full bg-red-500/70 inline-block" />
                                    <span className="w-2.5 h-2.5 rounded-full bg-yellow-500/70 inline-block" />
                                    <span className="w-2.5 h-2.5 rounded-full bg-green-500/70 inline-block" />
                                </div>
                                <span className="font-mono text-xs text-ink-dim hidden lg:inline truncate">{activePersonaConfig.terminalTitle}</span>
                            </div>

                            {/* Persona Switcher Quick Pills */}
                            <div className="flex flex-wrap items-center gap-1 bg-surface-1/90 p-1 rounded-lg border border-rule shadow-inner">
                                {PERSONA_IDS.map(pId => {
                                    const p = PERSONA_AGENT_CONFIGS[pId] || PERSONA_AGENT_CONFIGS.ashwin;
                                    const isActive = persona === pId;
                                    return (
                                        <button
                                            key={pId}
                                            type="button"
                                            onClick={() => handlePersonaSwitch(pId)}
                                            className={`px-2 py-1 rounded text-[10px] font-mono font-semibold flex items-center gap-1 transition-all cursor-pointer ${
                                                isActive
                                                    ? 'shadow-sm'
                                                    : 'text-ink-dim hover:text-ink hover:bg-surface-2'
                                            }`}
                                            style={isActive ? {
                                                borderColor: p.accentColor,
                                                color: p.accentColor,
                                                backgroundColor: `${p.accentColor}22`,
                                                boxShadow: `0 0 8px ${p.accentColor}33`,
                                                borderWidth: '1px'
                                            } : { border: '1px solid transparent' }}
                                            title={`Switch AI Core to ${p.name}`}
                                        >
                                            <span>{p.icon}</span>
                                            <span className="hidden sm:inline">{p.shortName}</span>
                                        </button>
                                    );
                                })}
                            </div>


                        </div>

                        <div 
                                ref={chatContainerRef}
                                onWheel={(e) => e.stopPropagation()}
                                className="flex-1 overflow-y-auto p-6 space-y-6 custom-scrollbar scroll-smooth min-h-0"
                            >
                                <AnimatePresence>
                                    {messages.length === 1 && (
                                        <motion.div
                                            initial={{ opacity: 0, y: 20 }}
                                            animate={{ opacity: 1, y: 0 }}
                                            exit={{ opacity: 0, y: -10, scale: 0.97 }}
                                            transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
                                            className="grid grid-cols-1 sm:grid-cols-2 gap-3 px-4 py-4"
                                        >
                                            {/* The four emoji tiles are now numbered entries —
                                                same four routes in, one less visual language. */}
                                            {CONVERSATION_STARTERS.map((starter, i) => (
                                                <motion.button
                                                    key={starter.title}
                                                    initial={{ opacity: 0, y: 10 }}
                                                    animate={{ opacity: 1, y: 0 }}
                                                    transition={{ delay: i * 0.06, duration: 0.3 }}
                                                    onClick={() => handleSuggestionClick(starter.message)}
                                                    disabled={isGenerating}
                                                    className="
                                                        group text-left p-4
                                                        bg-surface-1 border border-rule
                                                        hover:border-accent
                                                        transition-colors duration-200 cursor-pointer
                                                        disabled:opacity-30 disabled:cursor-not-allowed
                                                    "
                                                    style={{ borderRadius: 'var(--r-md)' }}
                                                >
                                                    <div className="label label-accent mb-2">
                                                        {String(i + 1).padStart(2, '0')}
                                                    </div>
                                                    <div className="font-display text-sm font-bold tracking-tight text-ink mb-1 leading-snug group-hover:text-accent transition-colors">
                                                        {starter.title}
                                                    </div>
                                                    <div className="text-xs text-ink-dim leading-snug">
                                                        {starter.subtitle}
                                                    </div>
                                                </motion.button>
                                            ))}
                                        </motion.div>
                                    )}
                                </AnimatePresence>

                                {messages.map((msg, i) => {
                                    if (msg.isSystemNotice) {
                                        return (
                                            <div key={i} className="flex justify-center w-full my-2">
                                                <span
                                                    className="text-[10px] font-mono px-3 py-1 rounded-full border shadow-sm backdrop-blur-sm tracking-wider font-semibold"
                                                    style={{
                                                        borderColor: `${activePersonaConfig.accentColor}50`,
                                                        background: `${activePersonaConfig.accentColor}12`,
                                                        color: activePersonaConfig.accentColor
                                                    }}
                                                >
                                                    {msg.content}
                                                </span>
                                            </div>
                                        );
                                    }

                                    if (msg.role === 'model' && !msg.content) return null;

                                    return (
                                        <motion.div 
                                            key={i} 
                                            initial={{ opacity: 0, y: 10 }}
                                            animate={{ opacity: 1, y: 0 }}
                                            className={`flex w-full ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                                        >
                                            {msg.role === 'model' && (
                                                <div
                                                    className="w-8 h-8 rounded-lg border flex items-center justify-center mr-3 mt-1 flex-shrink-0 shadow-sm relative transition-all duration-300"
                                                    style={{
                                                        borderColor: `${activePersonaConfig.accentColor}60`,
                                                        background: `${activePersonaConfig.accentColor}18`,
                                                        color: activePersonaConfig.accentColor
                                                    }}
                                                >
                                                    {persona === 'ashwin' ? (
                                                        <BotIcon className="w-4 h-4" />
                                                    ) : (
                                                        <span className="text-sm">{activePersonaConfig.icon}</span>
                                                    )}
                                                    <span
                                                        className="w-1.5 h-1.5 rounded-full absolute -bottom-0.5 -right-0.5 ring-2 ring-surface-1"
                                                        style={{ backgroundColor: activePersonaConfig.accentColor }}
                                                    />
                                                </div>
                                            )}
                                            {msg.role === 'model' ? (
                                                <div className="group relative max-w-[85%]">
                                                    <div className="flex items-center gap-1.5 mb-1 pl-0.5">
                                                        <span className="text-[10px] font-mono font-semibold uppercase tracking-wider" style={{ color: activePersonaConfig.accentColor }}>
                                                            {activePersonaConfig.name}
                                                        </span>
                                                        <span className="text-[9px] font-mono text-ink-dim">
                                                            • {activePersonaConfig.modelTag}
                                                        </span>
                                                    </div>
                                                    {renderMessageContent(msg)}
                                                    <button
                                                        onClick={() => handleCopy(msg.content, i)}
                                                        className="
                                                            absolute top-7 right-2
                                                            opacity-0 group-hover:opacity-100
                                                            transition-opacity duration-200
                                                            w-7 h-7
                                                            bg-surface-2 border border-rule
                                                            hover:border-accent
                                                            flex items-center justify-center
                                                            text-ink-dim hover:text-accent
                                                        "
                                                        style={{ borderRadius: 'var(--r-sm)' }}
                                                        title="Copy message"
                                                    >
                                                        {copiedId === i ? (
                                                            <span className="text-[10px] font-medium" style={{ color: 'var(--ok)' }}>
                                                                ✓
                                                            </span>
                                                        ) : (
                                                            <CopyIcon className="w-3 h-3" />
                                                        )}
                                                    </button>
                                                </div>
                                            ) : (
                                                renderMessageContent(msg)
                                            )}
                                        </motion.div>
                                    );
                                })}
                                
                                <AnimatePresence>
                                    {showSuggestions && messages.length > 1 && suggestions.length > 0 && (
                                        <motion.div
                                            key="suggestions"
                                            initial={{ opacity: 0, y: 10 }}
                                            animate={{ opacity: 1, y: 0 }}
                                            exit={{ opacity: 0, y: 10 }}
                                            transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
                                            className="flex flex-col gap-1 pb-4"
                                        >
                                            <p className="label px-4 pt-2 pb-1">
                                                Suggested Questions
                                            </p>
                                            <div className="px-4 flex flex-wrap gap-2">
                                                {suggestions.map((suggestion, i) => (
                                                    <motion.button
                                                        type="button"
                                                        key={suggestion}
                                                        initial={{ opacity: 0, scale: 0.9 }}
                                                        animate={{ opacity: 1, scale: 1 }}
                                                        transition={{ delay: i * 0.06, duration: 0.25 }}
                                                        onClick={() => isVoiceMode ? handleChipClick(suggestion) : handleSuggestionClick(suggestion)}
                                                        disabled={isGenerating || (activeChip && activeChip !== suggestion)}
                                                        className={`
                                                            suggestion-chip chip
                                                            ${activeChip === suggestion ? 'chip-active' : ''}
                                                            disabled:opacity-30 disabled:cursor-not-allowed
                                                        `}
                                                    >
                                                        {activeChip === suggestion && (
                                                            <motion.div
                                                                animate={{ rotate: 360 }}
                                                                transition={{ duration: 1, repeat: Infinity, ease: 'linear' }}
                                                                className="w-3 h-3 rounded-full flex-shrink-0"
                                                                style={{
                                                                    border: '2px solid var(--rule-strong)',
                                                                    borderTopColor: 'var(--accent)',
                                                                }}
                                                            />
                                                        )}
                                                        {suggestion}
                                                    </motion.button>
                                                ))}
                                            </div>
                                        </motion.div>
                                    )}
                                </AnimatePresence>

                                {!isGenerating && 
                                 !showSuggestions && 
                                 messages.length > 1 && 
                                 messages[messages.length - 1].role === 'model' && (
                                    <motion.div
                                        initial={{ opacity: 0 }}
                                        animate={{ opacity: 1 }}
                                        transition={{ delay: 0.5 }}
                                        className="flex justify-start px-4 pb-2"
                                    >
                                        <button
                                            onClick={handleRegenerate}
                                            className="label hover:text-accent transition-colors duration-200 group flex items-center gap-2"
                                        >
                                            <svg 
                                                className="w-3 h-3 group-hover:rotate-180 transition-transform duration-500" 
                                                viewBox="0 0 24 24" fill="none" 
                                                stroke="currentColor" strokeWidth="2"
                                            >
                                                <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/>
                                                <path d="M3 3v5h5"/>
                                            </svg>
                                            Regenerate response
                                        </button>
                                    </motion.div>
                                )}

                                {isGenerating && (
                                    <motion.div
                                        initial={{ opacity: 0, y: 8 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        exit={{ opacity: 0 }}
                                        className="flex items-center gap-3 px-4 py-2"
                                    >
                                        <div
                                            className="w-8 h-8 border flex items-center justify-center flex-shrink-0 transition-colors"
                                            style={{
                                                borderRadius: 'var(--r-sm)',
                                                borderColor: `${activePersonaConfig.accentColor}60`,
                                                background: `${activePersonaConfig.accentColor}18`,
                                                color: activePersonaConfig.accentColor
                                            }}
                                        >
                                            {persona === 'ashwin' ? (
                                                <BotIcon className="w-4 h-4" />
                                            ) : (
                                                <span className="text-sm">{activePersonaConfig.icon}</span>
                                            )}
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <div className="flex gap-1">
                                                {[0, 1, 2].map(i => (
                                                    <div
                                                        key={i}
                                                        className="w-1.5 h-1.5"
                                                        style={{
                                                            background: activePersonaConfig.accentColor,
                                                            animation: `typing-dot 1.2s ease-in-out infinite`,
                                                            animationDelay: `${i * 0.2}s`,
                                                        }}
                                                    />
                                                ))}
                                            </div>
                                            <AnimatePresence mode="wait">
                                                <motion.span
                                                    key={typingStatus}
                                                    initial={{ opacity: 0, x: 6 }}
                                                    animate={{ opacity: 1, x: 0 }}
                                                    exit={{ opacity: 0, x: -6 }}
                                                    transition={{ duration: 0.25 }}
                                                    className="label font-mono text-[11px]"
                                                    style={{ color: activePersonaConfig.accentColor }}
                                                >
                                                    {typingStatus}
                                                </motion.span>
                                            </AnimatePresence>
                                        </div>
                                    </motion.div>
                                )}

                                <div ref={messagesEndRef} />
                            </div>

                        <div className="flex-shrink-0 p-4 bg-surface-2 border-t border-rule">
                            {/* 1-Click Sample Job Description Fit Presets */}
                            <div className="flex flex-wrap items-center gap-1.5 mb-3 pb-2.5 border-b border-rule">
                                <span className="label text-[10px] mr-1">
                                    {t.assistant?.presetLabel || 'Instant JD Fit Presets:'}
                                </span>
                                {SAMPLE_JD_PRESETS.map(preset => (
                                    <button
                                        key={preset.id}
                                        type="button"
                                        disabled={isGenerating}
                                        onClick={() => handleSuggestionClick(preset.prompt)}
                                        className="px-2.5 py-1 rounded text-[11px] font-mono bg-surface-1 border border-rule text-ink-muted hover:text-accent hover:border-accent transition-colors disabled:opacity-40 cursor-pointer"
                                    >
                                        {preset.label}
                                    </button>
                                ))}
                            </div>
                            {/* Field and send button sit side by side (no overlay), so a long
                                label such as the German one can never cover the input. The form
                                wraps: when the row is too narrow, field + button drop below the
                                mic/mode controls instead of squeezing the field. */}
                            <form onSubmit={(e) => handleSend(e)} className="flex flex-wrap items-center gap-2">
                                <div className="flex shrink-0 items-center gap-2">
                                    <button
                                        type="button"
                                        onClick={() => {
                                            if (isVoiceMode) {
                                                if (geminiLive.isConnected) {
                                                    geminiLive.disconnect();
                                                } else {
                                                    geminiLive.connect(persona);
                                                }
                                            } else {
                                                isListening ? stopListening() : startListening();
                                            }
                                        }}
                                        disabled={isGenerating || (isVoiceMode && geminiLive.isConnecting)}
                                        className={`
                                            flex-shrink-0 w-10 h-10 border transition-colors duration-200
                                            flex items-center justify-center relative
                                            ${(isListening || geminiLive.isConnected)
                                            ? 'border-accent text-accent recruiter-mic-pulse'
                                            : 'bg-surface-1 border-rule text-ink-dim hover:text-accent hover:border-accent'
                                            }
                                            ${(isGenerating || (isVoiceMode && geminiLive.isConnecting)) ? 'opacity-30 cursor-not-allowed' : 'cursor-pointer'}
                                        `}
                                        style={{ borderRadius: 'var(--r-md)' }}
                                    >
                                        {geminiLive.isConnected && (
                                            <div className="recruiter-waveform">
                                                {Array.from({ length: 8 }).map((_, i) => (
                                                    <motion.div
                                                        key={i}
                                                        animate={{ height: 2 + geminiLive.audioLevel * 15 * (0.5 + Math.random() * 0.5) }}
                                                        className="recruiter-waveform-bar"
                                                    />
                                                ))}
                                            </div>
                                        )}
                                        {isVoiceMode
                                            ? (geminiLive.isConnected ? <MicOffIcon className="w-4 h-4" /> : <MicIcon className="w-4 h-4" />)
                                            : (isListening ? <MicOffIcon className="w-4 h-4" /> : <MicIcon className="w-4 h-4" />)
                                        }
                                    </button>
                                    
                                    <button
                                        type="button"
                                        onClick={toggleVoiceMode}
                                        className={`label px-2 py-1.5 border transition-colors ${isVoiceMode ? 'border-accent label-accent' : 'border-rule hover:border-rule-strong'}`}
                                        style={{ borderRadius: 'var(--r-sm)' }}
                                    >
                                        {isVoiceMode ? 'LIVE VOICE' : 'TEXT MODE'}
                                    </button>
                                </div>

                                <div className="flex flex-1 items-center gap-2 min-w-[min(100%,26rem)]">
                                    <textarea
                                        value={input}
                                        maxLength={MAX_MESSAGE_CHARS}
                                        onChange={(e) => {
                                            setInput(e.target.value);
                                            setShowSuggestions(false);
                                        }}
                                        onBlur={() => {
                                            if (!input.trim()) setShowSuggestions(true);
                                        }}
                                        disabled={isVoiceMode && geminiLive.isConnected}
                                        placeholder={isVoiceMode && geminiLive.isConnected ? "Listening for your voice..." : t.assistant.placeholder}
                                        title={isVoiceMode && geminiLive.isConnected ? undefined : t.assistant.placeholder}
                                        className="input-field chat-input flex-1 min-w-0 resize-none min-h-[50px] max-h-[150px]"
                                        rows="1"
                                        onKeyDown={(e) => {
                                            if (e.key === 'Enter' && !e.shiftKey) {
                                                e.preventDefault();
                                                handleSend(e);
                                            }
                                        }}
                                    />

                                    <button
                                        type="submit"
                                        disabled={!input.trim() || isGenerating}
                                        aria-label={t.assistant.button}
                                        title={t.assistant.button}
                                        className="btn btn-primary shrink-0 whitespace-nowrap h-[50px] w-[50px] px-0 py-0 min-[480px]:w-auto min-[480px]:px-4 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                                        style={{
                                            backgroundColor: activePersonaConfig.accentColor,
                                            borderColor: activePersonaConfig.accentColor,
                                            color: '#000000'
                                        }}
                                    >
                                        {isGenerating ? (
                                            <div
                                                className="w-3.5 h-3.5 rounded-full animate-spin"
                                                style={{ border: '2px solid rgba(0,0,0,0.25)', borderTopColor: 'currentColor' }}
                                            />
                                        ) : (
                                            <>
                                                <SparklesIcon className="w-4 h-4 min-[480px]:w-3.5 min-[480px]:h-3.5" />
                                                <span className="hidden min-[480px]:inline" aria-hidden="true">{t.assistant.button}</span>
                                            </>
                                        )}
                                    </button>
                                </div>
                            </form>
                            {(voiceError || (isVoiceMode && geminiLive.error)) && (
                                <p className="label mt-2 text-center" style={{ color: 'var(--err)' }}>
                                    {voiceError || geminiLive.error}
                                </p>
                            )}
                            {isVoiceMode && geminiLive.notice && !geminiLive.error && (
                                <p className="label mt-2 text-center">
                                    {geminiLive.notice}
                                </p>
                            )}
                            <p className="mt-3 text-[11px] leading-relaxed text-ink-muted text-center max-w-xl mx-auto">
                                {t.assistant.privacyNote}{' '}
                                <a href="#privacy" className="underline underline-offset-2 hover:text-accent transition-colors">
                                    {t.assistant.privacyLink}
                                </a>
                            </p>
                            <div className="label text-center mt-2">
                                Enter to send &middot; Shift+Enter for new line
                            </div>
                        </div>
                    </Card>
                </AnimateOnScroll>
            </div>
        </Section>
    );
};
