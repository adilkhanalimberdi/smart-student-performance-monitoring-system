import { useEffect, useState } from 'react';
import { ArrowUp, ChevronDown, GraduationCap, Send, ShieldCheck, Sliders, Sparkles, Trash2, Users } from 'lucide-react';
import { CountUp } from '../components/ledger';
import { cn } from '../utils/cn';
import { scrollPageTo, useSmoothScroll } from '../utils/smoothScroll';
import { AbsenceDemo, AssistantDemo, EquationDemo, ScheduleDemo, SduAccessDemo, TelegramDemo, TrendDemo } from './landing/demos';
import { PageProgressBar, Reveal, RisingWords, SectionHeading } from './landing/motion';
import { GhostNumber, LedgerGlyphs } from './landing/LedgerGlyphs';
import { useScrollProgress, useSeen } from './landing/useLandingMotion';

/** Below the sign-in form (D36): what SPMS is and how it works, for anyone who scrolls on instead of signing in. */

const FIGURES = [
  { value: '5', text: 'kinds of SDU data, read only' },
  { value: '3', text: 'parts add up to one risk score' },
  { value: '100', text: 'points on the scale, Medium from 30' },
  { value: '0', text: 'SDU passwords SPMS ever sees' },
];

const STEPS = [
  {
    title: 'Sign in with SDU',
    text: ['You sign in on SDU Platform and let SPMS read your data. A moment later your courses, grades, absences and schedule are here.', 'From then on SPMS keeps them current on its own.'],
    demo: <SduAccessDemo />,
  },
  {
    title: 'One score, added up',
    text: ['Absences, current grades and GPA each add points to a score from 0 to 100. You see every part and the course behind it, so the number is never a mystery.', 'From 30 the risk is Medium, from 60 High.'],
    demo: <EquationDemo />,
  },
  {
    title: 'Act before the limit',
    text: ['Each course shows how close its absences are to the limit. When one passes the warning line you are told, here and in Telegram if you like.', 'Your advisor sees the same picture and can step in early.'],
    demo: <AbsenceDemo />,
  },
];

const ROLES = [
  {
    icon: GraduationCap, name: 'Students',
    points: ['One risk score with its reason', 'Courses with grades and the absence limit', 'Schedule, transcript and study plan', 'An assistant that explains your own numbers'],
  },
  {
    icon: Users, name: 'Advisors',
    points: ['Assigned students sorted by risk', 'Each student\'s full picture', 'An AI note on why, with one next step', 'Follow-ups from open to resolved'],
  },
  {
    icon: Sliders, name: 'Administrators',
    points: ['Who needs attention today', 'Students, advisors and staff accounts', 'The risk formula and its limits', 'SDU access and sync health'],
  },
];

const PROMISES = [
  { icon: ShieldCheck, title: 'Read only', text: 'SPMS reads from SDU and never changes anything there. Nothing is typed in by hand.' },
  { icon: Sparkles, title: 'AI only after you agree', text: 'The assistant explains numbers SPMS already has. It never computes or changes the score.' },
  { icon: Send, title: 'Notifications where you are', text: 'In the app, and in Telegram if you connect it in Settings. Send /stop to turn it off.' },
  { icon: Trash2, title: 'Yours to delete', text: 'Settings → Delete my data removes your account and everything synced into it.' },
];

const QUESTIONS = [
  {
    question: 'Does SPMS see my SDU password?',
    answer: 'No. You sign in on SDU Platform\'s own page and allow SPMS to read your data. SPMS receives that permission, never the password, and you can disconnect it in Settings.',
  },
  {
    question: 'How is the risk score calculated?',
    answer: 'Three parts, each 0 to 100: your highest absence share in a course this term, your current grades and your GPA. They are weighted (by default 40 %, 40 % and 20 %) and added up. 30 or more is Medium, 60 or more is High. Home shows how many points each part adds and which course is behind it.',
  },
  {
    question: 'How fresh is my data?',
    answer: 'SPMS updates it every night, when you open Home and it is older than half an hour, and whenever you press Refresh from SDU.',
  },
  {
    question: 'Who can see my data?',
    answer: 'You, the advisor assigned to you, and the administrators. Other students never do.',
  },
  {
    question: 'Is the AI deciding anything about me?',
    answer: 'No. The score is a fixed formula. The assistant only explains it and suggests what to do this week, and it runs only after you agree to its notice.',
  },
  {
    question: 'I am an advisor or administrator. How do I sign in?',
    answer: 'Open "Advisors and staff" under the SDU button and use the username and password your administrator gave you.',
  },
];

const PAGE_PADDING = 'px-5 sm:px-10 lg:px-14 max-w-[1320px] mx-auto';

/** Back to the form from anywhere below it: glides up and puts the focus on the SDU button. */
function scrollToSignIn() {
  scrollPageTo(0);
  document.getElementById('sign-in-sdu')?.focus({ preventScroll: true });
}

/** Shown once the form is out of sight, until the closing call to sign in comes into view. */
function BackToSignIn() {
  const [isShown, setIsShown] = useState(false);
  useEffect(() => {
    const update = () => {
      const bottom = window.scrollY + window.innerHeight;
      setIsShown(window.scrollY > window.innerHeight * 0.6 && bottom < document.documentElement.scrollHeight - 520);
    };
    update();
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => {
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, []);
  return (
    <button
      type="button"
      onClick={scrollToSignIn}
      tabIndex={isShown ? 0 : -1}
      aria-hidden={!isShown}
      className={cn(
        'fixed z-40 left-1/2 -translate-x-1/2 bottom-5 inline-flex items-center gap-2 h-11 px-5 rounded-full',
        'bg-fg text-bg text-sm font-medium cursor-pointer shadow-[0_10px_30px_-10px_rgb(0_0_0/0.5)] transition-[opacity,transform] duration-500',
        isShown ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4 pointer-events-none'
      )}
    >
      <ArrowUp size={15} aria-hidden /> Back to sign in
    </button>
  );
}

/** Soft accent light drifting behind a stretch of the page. */
function Glow({ className }: { className: string }) {
  return <div aria-hidden className={cn('landing-glow absolute -z-10 pointer-events-none rounded-full', className)} />;
}

function Figures() {
  const [ref, isSeen] = useSeen<HTMLDivElement>();
  return (
    <div ref={ref} className="grid grid-cols-2 lg:grid-cols-4 gap-px rounded-2xl overflow-hidden border border-line bg-line">
      {FIGURES.map((figure, i) => (
        <div key={figure.text} className={cn('reveal reveal-below bg-[var(--landing-surface)] px-5 sm:px-7 py-6 sm:py-8', isSeen && 'is-seen')} style={{ transitionDelay: `${i * 90}ms` }}>
          <div className="font-display font-semibold text-[44px] sm:text-[60px] leading-none tracking-[-0.04em] text-fg">
            {isSeen ? <CountUp text={figure.value} /> : '0'}
          </div>
          <div className="mt-3 text-sm text-fg-2 max-w-[200px]">{figure.text}</div>
        </div>
      ))}
    </div>
  );
}

/** The three steps along a line that fills with the accent as the reader moves down it. */
function Steps() {
  const lineRef = useScrollProgress<HTMLOListElement>();
  return (
    <ol ref={lineRef} className="relative m-0 mt-14 p-0 list-none">
      <span aria-hidden className="absolute left-[19px] top-2 bottom-2 w-px bg-line hidden md:block" />
      <span aria-hidden className="landing-steps-fill absolute left-[19px] top-2 bottom-2 w-px bg-accent origin-top hidden md:block" />
      {STEPS.map((step, i) => (
        <li key={step.title} className="relative grid grid-cols-1 md:grid-cols-[40px_minmax(0,1fr)] md:items-center gap-x-8 pb-20 last:pb-0">
          <Reveal from="scale" className="hidden md:block">
            <span className="relative z-10 grid place-items-center w-10 h-10 rounded-full border border-accent bg-bg font-mono text-xs text-accent">
              0{i + 1}
            </span>
          </Reveal>
          <div
            className={cn(
              'grid grid-cols-1 gap-8 lg:gap-12 items-center',
              // Every other step puts its demo on the left; the demo keeps the wider column either way
              i % 2 === 1 ? 'lg:grid-cols-[minmax(0,1.25fr)_minmax(0,0.75fr)] lg:[&>*:first-child]:order-2' : 'lg:grid-cols-[minmax(0,0.75fr)_minmax(0,1.25fr)]'
            )}
          >
            <Reveal from={i % 2 === 1 ? 'right' : 'left'} className="relative isolate">
              <GhostNumber number={`0${i + 1}`} />
              <span className="md:hidden font-mono text-xs text-accent">0{i + 1}</span>
              <h3 className="m-0 mt-1 md:mt-0 font-display font-semibold text-[26px] sm:text-[30px] tracking-[-0.025em]">{step.title}</h3>
              <div className="mt-4 text-[16px] text-fg-2 leading-relaxed max-w-[460px] space-y-3">
                {step.text.map(paragraph => <p key={paragraph} className="m-0">{paragraph}</p>)}
              </div>
            </Reveal>
            <Reveal from="blur" delay={150}>{step.demo}</Reveal>
          </div>
        </li>
      ))}
    </ol>
  );
}

function Roles() {
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-5 mt-12">
      {ROLES.map((role, i) => (
        <Reveal key={role.name} from="scale" delay={i * 110}>
          <div className="landing-card h-full p-6 sm:p-7 rounded-2xl border border-line bg-[var(--landing-surface)]">
            <span className="grid place-items-center w-11 h-11 rounded-xl bg-accent-soft text-accent">
              <role.icon size={20} aria-hidden />
            </span>
            <h3 className="m-0 mt-5 text-xl font-semibold">{role.name}</h3>
            <ul className="m-0 mt-4 p-0 list-none space-y-2.5 text-fg-2">
              {role.points.map(point => (
                <li key={point} className="flex gap-2.5"><span className="mt-[10px] w-1 h-1 rounded-full bg-accent shrink-0" aria-hidden />{point}</li>
              ))}
            </ul>
          </div>
        </Reveal>
      ))}
    </div>
  );
}

function Promises() {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 mt-12">
      {PROMISES.map((promise, i) => (
        <Reveal key={promise.title} from="below" delay={(i % 2) * 110}>
          <div className="landing-card h-full flex gap-4 p-6 rounded-2xl border border-line bg-[var(--landing-surface)]">
            <span className="grid place-items-center w-10 h-10 rounded-xl bg-soft text-fg-2 shrink-0">
              <promise.icon size={18} aria-hidden />
            </span>
            <div>
              <h3 className="m-0 font-semibold">{promise.title}</h3>
              <p className="m-0 mt-1 text-fg-2">{promise.text}</p>
            </div>
          </div>
        </Reveal>
      ))}
    </div>
  );
}

function Questions() {
  return (
    <Reveal from="below">
      <div className="rounded-2xl border border-line bg-[var(--landing-surface)] overflow-hidden">
        {QUESTIONS.map(item => (
          <details key={item.question} className="faq group border-b border-line last:border-b-0">
            <summary className="flex items-center justify-between gap-4 px-5 sm:px-7 py-5 cursor-pointer list-none [&::-webkit-details-marker]:hidden font-medium text-[17px] hover:bg-soft transition-colors">
              {item.question}
              <span className="grid place-items-center w-7 h-7 rounded-full border border-line shrink-0 transition-transform duration-300 group-open:rotate-180">
                <ChevronDown size={15} className="text-fg-3" aria-hidden />
              </span>
            </summary>
            <p className="m-0 px-5 sm:px-7 pb-6 text-fg-2 leading-relaxed max-w-[760px]">{item.answer}</p>
          </details>
        ))}
      </div>
    </Reveal>
  );
}

function ClosingCall() {
  const [ref, isSeen] = useSeen<HTMLDivElement>();
  return (
    <div ref={ref} className="landing-closing relative isolate overflow-hidden mt-32 rounded-3xl border border-line bg-[var(--landing-surface)] px-6 py-16 sm:py-24 text-center">
      <p className="m-0 font-display font-semibold text-[34px] sm:text-[56px] leading-[1.04] tracking-[-0.04em] max-w-[900px] mx-auto text-balance">
        <RisingWords text="Know which course needs you, before the limit does." accent="before" isSeen={isSeen} />
      </p>
      <p className={cn('reveal reveal-below m-0 mt-5 text-[17px] text-fg-2', isSeen && 'is-seen')} style={{ transitionDelay: '500ms' }}>
        Sign in with your SDU account and see your own score.
      </p>
      <div className={cn('reveal reveal-below', isSeen && 'is-seen')} style={{ transitionDelay: '650ms' }}>
        <button
          type="button"
          onClick={scrollToSignIn}
          className="group mt-9 inline-flex items-center gap-2.5 h-12 px-6 rounded-full bg-fg text-bg font-medium cursor-pointer transition-transform duration-300 hover:scale-[1.03]"
        >
          <ArrowUp size={17} className="transition-transform duration-300 group-hover:-translate-y-0.5" aria-hidden />
          Back to sign in
        </button>
      </div>
    </div>
  );
}

export function Landing() {
  useSmoothScroll();
  return (
    <div className="relative isolate text-fg">
      <PageProgressBar />
      <LedgerGlyphs />
      <Glow className="w-[620px] h-[620px] -left-[260px] top-[380px]" />
      <Glow className="w-[540px] h-[540px] -right-[220px] top-[1500px] [animation-delay:-6s]" />
      <Glow className="w-[600px] h-[600px] -left-[240px] top-[3000px] [animation-delay:-11s]" />

      <div className={cn(PAGE_PADDING, 'pt-10 pb-24')}>
        <Figures />

        <section aria-labelledby="how-it-works" className="pt-28">
          <SectionHeading kicker="How it works" title="From SDU to one number, and what to do about it" id="how-it-works" />
          <Steps />
        </section>

        <section aria-labelledby="inside" className="pt-32">
          <SectionHeading
            kicker="A look inside"
            title="Everything in one calm place"
            id="inside"
            text="The week, the trend, a message in Telegram and an assistant that explains your own numbers. Point at them: they work."
          />
          <div className="grid grid-cols-1 lg:grid-cols-6 gap-5 mt-12">
            <Reveal from="blur" className="lg:col-span-4"><ScheduleDemo /></Reveal>
            <Reveal from="blur" delay={120} className="lg:col-span-2"><TelegramDemo /></Reveal>
            <Reveal from="blur" className="lg:col-span-3"><TrendDemo /></Reveal>
            <Reveal from="blur" delay={120} className="lg:col-span-3"><AssistantDemo /></Reveal>
          </div>
        </section>

        <section aria-labelledby="for-whom" className="pt-32">
          <SectionHeading kicker="Who it is for" title="One picture for everyone involved" id="for-whom" />
          <Roles />
        </section>

        <section aria-labelledby="your-data" className="pt-32">
          <SectionHeading kicker="Your data" title="Careful with what is yours" id="your-data" />
          <Promises />
        </section>

        <section aria-labelledby="questions" className="pt-32 grid grid-cols-1 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.6fr)] gap-x-14 gap-y-12">
          <div className="lg:sticky lg:top-28 self-start">
            <SectionHeading
              kicker="FAQ"
              title="Questions"
              id="questions"
              text="What people ask before they sign in. Anything else about your own numbers, your advisor can answer."
            />
          </div>
          <Questions />
        </section>

        <ClosingCall />
      </div>

      <footer className="border-t border-line text-[13px] text-fg-3">
        <div className={cn(PAGE_PADDING, 'py-6 flex flex-wrap justify-between gap-2')}>
          <span>SPMS · Student Performance Monitoring System</span>
          <span>Data from SDU Platform, with your permission</span>
        </div>
      </footer>

      <BackToSignIn />
    </div>
  );
}

export default Landing;
