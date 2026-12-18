export const profile = {
  name: 'Atlas Deha Coşan', firstName: 'Atlas', location: 'Istanbul, Türkiye',
  focus: 'Backend engineering & AI',
  email: 'cosanatlas@gmail.com',
  linkedin: 'https://www.linkedin.com/in/atlas-cosan-172010260/',
  github: 'https://github.com/atlascosan',
  cv: '/assets/atlas-deha-cosan-cv.pdf?v=2',
  availability: 'Seeking full-time AI and backend roles or long-term internships.',
  intro: 'I’m a Computer Science & Engineering student at Sabancı University, building backend systems and practical AI tools. I enjoy turning complicated workflows into software that people can actually use.',
};

/** Facts about the site itself. */
export const site = {
  url: 'https://atlascosan.com',
  repository: 'https://github.com/atlascosan/portfolio-website',
  /** Shown in the Command Prompt banner and in System Properties. */
  version: '2026.11',
};

export type Project = {
  id: string; title: string; shortTitle: string; category: string; summary: string;
  technologies: string[]; problem: string; contribution: string; workflow: string[];
  decisions: string[]; outcomes: string[]; links: {label: string; url: string}[];
  screenshot: string | null; screenshotCaption: string;
};

export const projects: Project[] = [
  {
    id: 'orbeatz', title: 'Orbeatz', shortTitle: 'Orbeatz', category: 'FULL-STACK SAAS',
    summary: 'A single workspace for the music release workflow, built for 50+ producers.',
    technologies: ['Full-stack SaaS', 'Async processing', 'Cloud storage', 'Third-party APIs'],
    problem: 'Music releases involved a collection of separate tools for preparing media, storing assets, and publishing. I built a platform to bring that workflow together.',
    contribution: 'Built a full-stack SaaS platform with asynchronous media rendering, cloud storage, and scheduled publishing through third-party APIs.',
    workflow: ['Release assets', 'Async media rendering', 'Cloud storage', 'Scheduled publishing'],
    decisions: ['Asynchronous rendering separates media processing from the interactive workflow.', 'Cloud storage gives the release workflow a shared place for media assets.', 'Third-party API integrations support scheduled publishing.'],
    outcomes: ['Built for 50+ producers.', 'Replaced a multi-tool release process with a single system.'],
    links: [{ label: 'Visit Orbeatz', url: 'https://orbeatz.com' }],
    screenshot: null, screenshotCaption: 'Release workspace and publishing workflow',
  },
  {
    id: 'ev-routing', title: 'EV Routing with Charging While Driving', shortTitle: 'EV Routing', category: 'GRADUATION PROJECT',
    summary: 'Exploring vehicle routes when the road itself can charge the battery.',
    technologies: ['Python', 'Gurobi', 'MILP', 'ALNS', 'Optimization'],
    problem: 'Electric vehicle routing needs to account for battery limits. Dynamic electric road systems introduce charging while driving, which changes both the routing model and its constraints.',
    contribution: 'Developed a MILP formulation for the EVRP with dynamic ERS-based charging and battery state-of-charge constraints. Cross-compared exact solving with an ALNS metaheuristic.',
    workflow: ['Routing instance', 'Battery & ERS constraints', 'Gurobi / ALNS', 'Route comparison'],
    decisions: ['Explicit state-of-charge constraints keep battery feasibility part of the formulation.', 'Python/Gurobi supports exact solving of the mathematical model.', 'An ALNS metaheuristic provides a complementary approach for algorithm comparisons.'],
    outcomes: ['Formulated dynamic charging within the EV routing problem.', 'Compared routing approaches without assuming that one method is universally better.'],
    links: [{label: 'View project materials', url: 'https://drive.google.com/drive/folders/1BUH53MfRaH1StlbO2zCKXgIPE3TVTvX_?usp=sharing'}],
    screenshot: null, screenshotCaption: 'Routing results and battery state-of-charge plots',
  },
  {
    id: 'youtube-analysis', title: 'YouTube Algorithm Performance Analysis', shortTitle: 'YouTube Analysis', category: 'DATA SCIENCE',
    summary: 'Connecting creative effort with video performance using data and hypothesis testing.',
    technologies: ['Python', 'YouTube Analytics API', 'Statistical analysis', 'Hypothesis testing'],
    problem: 'Creative work takes time, but its relationship with video engagement is difficult to evaluate without joining production data and platform analytics.',
    contribution: 'Integrated YouTube Analytics API data with time-tracking data to investigate the relationship between creative effort and engagement across videos.',
    workflow: ['YouTube Analytics', 'Time-tracking data', 'Joined dataset', 'Statistical analysis'],
    decisions: ['Join production effort with observed engagement rather than looking at either dataset alone.', 'Use hypothesis testing to evaluate patterns across videos.', 'Interpret correlations as associations, not proof that effort causes engagement.'],
    outcomes: ['Created a data-driven analysis of creative effort and performance.', 'Used statistical testing to investigate relationships across videos.'],
    links: [{label: 'Read on GitHub', url: 'https://github.com/atlascosan/youtube-channel-analysis/blob/main/README.md'}],
    screenshot: null, screenshotCaption: 'Effort-versus-engagement analysis and findings',
  },
  {
    id: 'ai-dba', title: 'TEB AI DBA Agent', shortTitle: 'AI DBA Agent', category: 'BACKEND / AI',
    summary: 'Explainable Oracle database remediation with validation and human approval.',
    technologies: ['Python', 'Oracle Exadata / RAC', 'SQL / PLSQL', 'LLM', 'V$ / GV$'],
    problem: 'Database remediation needs more than a suggested SQL statement. The recommendation should be explainable, validated against current conditions, and reviewed before execution.',
    contribution: 'Built a Python AI DBA Agent during my BNP Paribas–TEB internship. Combined rules and an LLM engine with Oracle monitoring, human-in-the-loop approvals, live revalidation, and audit logging.',
    workflow: ['V$ / GV$ monitoring', 'Rules + LLM', 'Human approval', 'Revalidation & audit'],
    decisions: ['Combine deterministic rules with LLM reasoning for explainable recommendations.', 'Validate SQL/PLSQL remediation and require human approval.', 'Revalidate live conditions before execution and retain an audit trail.'],
    outcomes: ['Developed explainable, validated remediation workflows.', 'Integrated human approval, live revalidation, and audit logging into the agent.'],
    links: [], screenshot: null, screenshotCaption: 'Agent workflow and reviewed remediation output',
  },
];

export const experiences = [
  { organization: 'Flyrank AI', role: 'Backend AI Engineering Intern', dates: 'July 2026 – Present', logo: 'flyrank', description: 'A self-paced, project-based AI internship focused on practical AI fluency and backend AI engineering.' },
  { organization: 'Atlas Cosan LLC', role: 'Founder & Operator', dates: 'February 2025 – Present', logo: null, description: 'Founded and operated a digital services LLC, generating $8,000 in revenue. Implemented data-driven marketing, SEO/SEM strategies, and automated sales pipelines.' },
  { organization: 'BNP Paribas – TEB', role: 'Data Management Intern', dates: 'July – August 2026', logo: 'teb', description: 'Worked with ODI and Informatica on enterprise ETL pipelines. Developed a Python AI DBA Agent for Oracle Exadata/RAC with explainable remediation, human approval, live revalidation, and audit logging.' },
  { organization: 'Tacirler Investment', role: 'Intern', dates: 'August 2024', logo: 'tacirler', description: 'Helped develop an SQL database using C# and .NET for a web-based application. Set up virtual and physical servers to support application deployment.' },
];

export const education = [
  { organization: 'Sabancı University', role: 'BSc, Computer Science & Engineering', dates: 'October 2022 – January 2027 (expected)', logo: 'sabanci', description: 'Istanbul, Türkiye · Coursework in data structures, database systems, and machine learning.' },
  { organization: 'City University of Hong Kong', role: 'Exchange Semester, Computer Science & Engineering', dates: 'September – December 2025', logo: 'cityu', description: 'Hong Kong SAR · Coursework in algorithms, operating systems, and computer networks.' },
];

export const training = [
  { organization: 'Commencis', role: 'Spring Boot Development Camp 2026', dates: 'September – November 2026 · Completed', logo: 'commencis', description: 'Completed nine weeks of hands-on training in Spring Boot and RESTful web services.' },
  { organization: 'DeepLearning.AI', role: 'Supervised Machine Learning: Regression and Classification', dates: 'Completed · 33 hours', logo: 'deeplearning-ai', description: 'Machine learning foundations with supervised regression and classification.' },
];

export const skills = [
  { group: 'Programming', items: ['Python', 'C++', 'JavaScript', 'Java', 'SQL'] },
  { group: 'Web & Backend', items: ['Node.js', 'React', 'REST APIs', 'MongoDB'] },
  { group: 'AI & Machine Learning', items: ['LangChain', 'Hugging Face', 'RAG', 'OpenAI API'] },
  { group: 'Tools', items: ['Git', 'Docker'] },
  { group: 'Languages', items: ['Turkish · Native', 'English · IELTS Academic 8.0/9.0'] },
];
