import React, { useEffect, useRef, useState } from 'react';
import { ArrowUp, Bell, Check, ChevronDown, GraduationCap, Send, ShieldCheck, Sliders, Sparkles, Trash2, Users } from 'lucide-react';
import { LimitTrack, RiskEquation, RiskScale } from '../components/ledger';
import type { RiskDriver } from '../types';
import { cn } from '../utils/cn';

/** Below the sign-in form: what SPMS is and how it works, for anyone who scrolls on instead of signing in. */

// A made-up student, the same shapes the app shows; no real person's data
const SAMPLE_DRIVERS: RiskDriver[] = [
  { metric: 'ABSENCE', level: 'MEDIUM', points: 22, value: 20, course: 'Law', courseValue: 20, warn: 15, crit: 25 },
  { metric: 'CURRENT_GRADE', level: 'LOW', points: 7, value: 81, course: 'Physics', courseValue: 72, warn: 70, crit: 50 },
  { metric: 'GPA', level: 'LOW', points: 6, value: 3.13, course: null, courseValue: null, warn: 2.5, crit: 2 },
];
const SAMPLE_COURSES = [
  { name: 'Law', absences: 20 },
  { name: 'Databases', absences: 9 },
  { name: 'Physics', absences: 3 },
];
const SDU_DATA = ['Profile and program', 'Weekly schedule', 'Grades and absences', 'Transcript and GPA', 'Study plan'];

/** True once the element has been on screen; it stays true, so what came in does not leave again. */
function useSeen<T extends HTMLElement>(margin = '0px 0px -12% 0px') {
  const ref = useRef<T>(null);
  const [isSeen, setIsSeen] = useState(false);
  useEffect(() => {
    const element = ref.current;
    if (!element || typeof IntersectionObserver === 'undefined') {
      setIsSeen(true);
      return;
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setIsSeen(true);
        observer.disconnect();
      }
    }, { rootMargin: margin });
    observer.observe(element);
    return () => observer.disconnect();
  }, [margin]);
  return [ref, isSeen] as const;
}

/** Rises into place the first time it scrolls into view. */
function Reveal({ children, className, delay = 0 }: { children: React.ReactNode; className?: string; delay?: number }) {
  const [ref, isSeen] = useSeen<HTMLDivElement>();
  return (
    <div ref={ref} className={cn('reveal', isSeen && 'is-seen', className)} style={{ transitionDelay: `${delay}ms` }}>
      {children}
    </div>
  );
}

/** Renders its live demo only once it is on screen, so the numbers count up where the reader is looking. */
function WhenSeen({ children, minHeight, isExample = false }: { children: React.ReactNode; minHeight: number; isExample?: boolean }) {
  const [ref, isSeen] = useSeen<HTMLDivElement>();
  return (
    <div ref={ref} style={{ minHeight }}>
      {isExample && <p className="m-0 mb-4 font-mono text-xs text-fg-3">An example student</p>}
      {isSeen && children}
    </div>
  );
}

function SectionHeading({ kicker, title, id }: { kicker: string; title: string; id: string }) {
  return (
    <Reveal>
      <p className="m-0 font-mono text-xs text-fg-3">{kicker}</p>
      <h2 id={id} className="m-0 mt-2 pb-3 font-display font-semibold text-[28px] sm:text-[36px] leading-[1.05] tracking-[-0.03em] border-b-2 border-rule">
        {title}
      </h2>
    </Reveal>
  );
}

function Step({ number, title, children, visual }: { number: string; title: string; children: React.ReactNode; visual: React.ReactNode }) {
  return (
    <div className="grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] gap-8 lg:gap-16 py-12 border-b border-line">
      <Reveal>
        <span className="font-mono text-xs text-fg-3">{number}</span>
        <h3 className="m-0 mt-2 font-display font-semibold text-2xl tracking-[-0.02em]">{title}</h3>
        <div className="mt-3 text-fg-2 leading-relaxed max-w-[460px] space-y-3">{children}</div>
      </Reveal>
      <Reveal delay={120}>{visual}</Reveal>
    </div>
  );
}

function SduAccess() {
  return (
    <div className="border-t-2 border-rule">
      <div className="flex items-center justify-between py-3 border-b border-line text-[13px] text-fg-3">
        <span className="inline-flex items-center gap-2"><GraduationCap size={15} aria-hidden /> SDU Platform asks you</span>
        <span className="font-mono">read only</span>
      </div>
      <ul className="m-0 p-0 list-none">
        {SDU_DATA.map((item, i) => (
          <li key={item} className="landing-tick flex items-center gap-3 py-2.5 border-b border-line" style={{ animationDelay: `${200 + i * 110}ms` }}>
            <Check size={15} className="text-risk-low shrink-0" aria-hidden />{item}
          </li>
        ))}
      </ul>
      <p className="m-0 mt-3 text-[13px] text-fg-3">Your SDU password is typed on SDU's page only and never reaches SPMS.</p>
    </div>
  );
}

function AbsenceDemo() {
  return (
    <div className="border-t-2 border-rule">
      {SAMPLE_COURSES.map(course => (
        <div key={course.name} className="grid grid-cols-[110px_1fr] items-center gap-4 py-3.5 border-b border-line">
          <span className="font-medium">{course.name}</span>
          <LimitTrack value={course.absences} warn={15} crit={25} />
        </div>
      ))}
      <div className="flex items-start gap-3 mt-5 px-4 py-3 bg-soft border-l-2 border-risk-medium rounded-r-[4px]">
        <Bell size={16} className="text-risk-medium mt-0.5 shrink-0" aria-hidden />
        <div className="text-sm">
          <div className="font-medium text-fg">Absences in Law passed the warning limit</div>
          <div className="text-fg-2">You have missed 20% of Law classes this term; the limit is 25%.</div>
        </div>
      </div>
    </div>
  );
}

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

/** Back to the form from anywhere below it: scrolls up and puts the focus on the SDU button. */
function scrollToSignIn() {
  const isReduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  window.scrollTo({ top: 0, behavior: isReduced ? 'auto' : 'smooth' });
  document.getElementById('sign-in-sdu')?.focus({ preventScroll: true });
}

/** Shown once the form is out of sight, until the closing call to sign in comes into view. */
function BackToSignIn() {
  const [isShown, setIsShown] = useState(false);
  useEffect(() => {
    const update = () => {
      const bottom = window.scrollY + window.innerHeight;
      setIsShown(window.scrollY > window.innerHeight * 0.6 && bottom < document.documentElement.scrollHeight - 360);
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
        'fixed z-40 left-1/2 -translate-x-1/2 bottom-5 inline-flex items-center gap-2 h-10 px-4 rounded-full border-[1.5px] border-fg',
        'bg-fg text-bg text-sm font-medium cursor-pointer shadow-[0_8px_24px_-10px_rgb(0_0_0/0.45)] transition-[opacity,transform] duration-300',
        isShown ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-3 pointer-events-none'
      )}
    >
      <ArrowUp size={15} aria-hidden /> Back to sign in
    </button>
  );
}

export function Landing() {
  return (
    <div className="text-fg">
      <div className="px-5 sm:px-10 lg:px-14 max-w-[1320px] mx-auto pb-24">
        <section aria-labelledby="how-it-works" className="pt-16">
          <SectionHeading kicker="How it works" title="From SDU to one number, and what to do about it" id="how-it-works" />
          <Step
            number="01"
            title="Sign in with SDU"
            visual={<WhenSeen minHeight={300}><SduAccess /></WhenSeen>}
          >
            <p className="m-0">You sign in on SDU Platform and let SPMS read your data. A moment later your courses, grades, absences and schedule are here.</p>
            <p className="m-0">From then on SPMS keeps them current on its own.</p>
          </Step>
          <Step
            number="02"
            title="One score, added up"
            visual={(
              <WhenSeen minHeight={290} isExample>
                <RiskEquation drivers={SAMPLE_DRIVERS} score={35} level="medium" />
                <RiskScale score={35} className="mt-8" />
              </WhenSeen>
            )}
          >
            <p className="m-0">Absences, current grades and GPA each add points to a score from 0 to 100. You see every part and the course behind it, so the number is never a mystery.</p>
            <p className="m-0">From 30 the risk is Medium, from 60 High.</p>
          </Step>
          <Step
            number="03"
            title="Act before the limit"
            visual={<WhenSeen minHeight={310} isExample><AbsenceDemo /></WhenSeen>}
          >
            <p className="m-0">Each course shows how close its absences are to the limit. When one passes the warning line, you are told, here and in Telegram if you like.</p>
            <p className="m-0">Your advisor sees the same picture and can step in early.</p>
          </Step>
        </section>

        <section aria-labelledby="for-whom" className="pt-20">
          <SectionHeading kicker="Who it is for" title="One picture for everyone involved" id="for-whom" />
          <div className="grid md:grid-cols-3">
            {ROLES.map((role, i) => (
              <Reveal key={role.name} delay={i * 100} className={cn('py-8 md:pr-8 border-b border-line md:border-b-0', i > 0 && 'md:pl-8 md:border-l')}>
                <role.icon size={22} className="text-accent" aria-hidden />
                <h3 className="m-0 mt-3 text-lg font-semibold">{role.name}</h3>
                <ul className="m-0 mt-3 p-0 list-none space-y-2 text-fg-2">
                  {role.points.map(point => <li key={point}>{point}</li>)}
                </ul>
              </Reveal>
            ))}
          </div>
        </section>

        <section aria-labelledby="your-data" className="pt-20">
          <SectionHeading kicker="Your data" title="Careful with what is yours" id="your-data" />
          <div className="grid sm:grid-cols-2">
            {PROMISES.map((promise, i) => (
              <Reveal key={promise.title} delay={(i % 2) * 100} className="flex gap-4 py-7 border-b border-line sm:odd:pr-8 sm:even:pl-8 sm:even:border-l">
                <promise.icon size={20} className="text-fg-2 shrink-0 mt-0.5" aria-hidden />
                <div>
                  <h3 className="m-0 font-semibold">{promise.title}</h3>
                  <p className="m-0 mt-1 text-fg-2">{promise.text}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </section>

        <section aria-labelledby="questions" className="pt-20">
          <SectionHeading kicker="FAQ" title="Questions" id="questions" />
          <div className="max-w-[860px]">
            {QUESTIONS.map(item => (
              <details key={item.question} className="faq group border-b border-line">
                <summary className="flex items-center [&::-webkit-details-marker]:hidden justify-between gap-4 py-5 cursor-pointer list-none font-medium text-[17px] hover:text-accent rounded-[2px]">
                  {item.question}
                  <ChevronDown size={18} className="shrink-0 text-fg-3 transition-transform duration-200 group-open:rotate-180" aria-hidden />
                </summary>
                <p className="m-0 pb-5 text-fg-2 leading-relaxed max-w-[720px]">{item.answer}</p>
              </details>
            ))}
          </div>
        </section>

        <Reveal className="pt-24 text-center">
          <p className="m-0 font-display font-semibold text-[32px] sm:text-[48px] leading-[1.05] tracking-[-0.035em] text-balance">
            Know which course needs you, <span className="text-accent">before</span> the limit does.
          </p>
          <button
            type="button"
            onClick={scrollToSignIn}
            className="mt-8 inline-flex items-center gap-2 h-11 px-5 rounded-[4px] border-[1.5px] border-fg bg-fg text-bg font-medium cursor-pointer hover:opacity-85 transition-opacity"
          >
            <ArrowUp size={16} aria-hidden /> Back to sign in
          </button>
        </Reveal>
      </div>

      <footer className="px-5 sm:px-10 lg:px-14 py-6 border-t border-line text-[13px] text-fg-3">
        <div className="max-w-[1320px] mx-auto flex flex-wrap justify-between gap-2">
          <span>SPMS · Student Performance Monitoring System</span>
          <span>Data from SDU Platform, with your permission</span>
        </div>
      </footer>

      <BackToSignIn />
    </div>
  );
}

export default Landing;
