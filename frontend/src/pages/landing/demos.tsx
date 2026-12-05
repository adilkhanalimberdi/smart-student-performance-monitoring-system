import React, { useEffect, useState } from 'react';
import { Bell, CalendarDays, Check, GraduationCap, LineChart, Send, Sparkles } from 'lucide-react';
import { LimitTrack, RiskEquation, RiskScale } from '../../components/ledger';
import { TrendChart } from '../../components/TrendChart';
import type { RiskDriver, RiskPoint } from '../../types';
import { cn } from '../../utils/cn';
import { useOnScreen, useParallax, useSeen } from './useLandingMotion';

/*
 * Small working pictures of the app for the landing, built from its own components so they follow the theme. Every
 * figure belongs to one made-up student; no real person's data.
 */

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
const SAMPLE_HISTORY: RiskPoint[] = [18, 21, 26, 31, 29, 37, 33, 35].map((score, i) => ({
  computedAt: new Date(Date.UTC(2026, 10, 6 + i * 4, 9)).toISOString(),
  score,
  level: score >= 60 ? 'HIGH' : score >= 30 ? 'MEDIUM' : 'LOW',
}));
const SDU_DATA = ['Profile and program', 'Weekly schedule', 'Grades and absences', 'Transcript and GPA', 'Study plan'];

/** An app window around a demo: a title bar and a soft frame, floating a little above the page as it scrolls. */
export function Frame({ title, note, icon: Icon, label, children, className, isFloating = true }: {
  title: string; note?: string; icon: React.ElementType; label: string; children: React.ReactNode; className?: string; isFloating?: boolean;
}) {
  const ref = useParallax<HTMLDivElement>(isFloating ? 0.05 : 0);
  return (
    <div ref={ref} className={cn('h-full will-change-transform', className)}>
      <figure aria-label={label} className="landing-frame m-0 h-full flex flex-col rounded-2xl border border-line bg-[var(--landing-surface)] overflow-hidden">
        <div className="flex items-center justify-between gap-3 px-4 h-10 border-b border-line bg-soft text-[12px] text-fg-3 shrink-0">
          <span className="inline-flex items-center gap-2 font-medium"><Icon size={14} aria-hidden />{title}</span>
          {note && <span className="font-mono">{note}</span>}
        </div>
        <div className="flex-1 p-5 sm:p-6">{children}</div>
      </figure>
    </div>
  );
}

/** Renders its demo once on screen, so counters and lines run where the reader is looking. */
function WhenSeen({ children, minHeight }: { children: React.ReactNode; minHeight: number }) {
  const [ref, isSeen] = useSeen<HTMLDivElement>();
  return <div ref={ref} style={{ minHeight }}>{isSeen && children}</div>;
}

export function SduAccessDemo() {
  return (
    <Frame title="SDU Platform" note="read only" icon={GraduationCap} label="What SDU Platform shares with SPMS">
      <WhenSeen minHeight={250}>
        <p className="m-0 text-sm text-fg-2">SPMS asks to read:</p>
        <ul className="m-0 mt-3 p-0 list-none">
          {SDU_DATA.map((item, i) => (
            <li key={item} className="landing-pop flex items-center gap-3 py-2.5 border-b border-line last:border-b-0" style={{ animationDelay: `${250 + i * 140}ms` }}>
              <span className="grid place-items-center w-5 h-5 rounded-full bg-accent-soft text-accent shrink-0">
                <Check size={12} strokeWidth={3} aria-hidden />
              </span>
              {item}
            </li>
          ))}
        </ul>
        <p className="landing-pop m-0 mt-4 text-[13px] text-fg-3" style={{ animationDelay: '1100ms' }}>
          Your SDU password is typed on SDU's page only and never reaches SPMS.
        </p>
      </WhenSeen>
    </Frame>
  );
}

export function EquationDemo() {
  return (
    <Frame title="Home" note="an example student" icon={LineChart} label="An example risk score: 22 + 7 + 6 = 35, Medium risk">
      <WhenSeen minHeight={250}>
        <RiskEquation drivers={SAMPLE_DRIVERS} score={35} level="medium" />
        <RiskScale score={35} className="mt-8" />
      </WhenSeen>
    </Frame>
  );
}

export function AbsenceDemo() {
  return (
    <Frame title="Courses" note="an example student" icon={CalendarDays} label="An example: absences per course against the limit, and an alert for Law">
      <WhenSeen minHeight={250}>
        {SAMPLE_COURSES.map(course => (
          <div key={course.name} className="grid grid-cols-[96px_minmax(0,1fr)] items-center gap-4 py-3 border-b border-line">
            <span className="font-medium">{course.name}</span>
            <LimitTrack value={course.absences} warn={15} crit={25} />
          </div>
        ))}
        <div className="landing-pop flex items-start gap-3 mt-5 px-4 py-3 bg-soft border-l-2 border-risk-medium rounded-r-lg" style={{ animationDelay: '900ms' }}>
          <Bell size={16} className="landing-ring text-risk-medium mt-0.5 shrink-0" aria-hidden />
          <div className="text-sm">
            <div className="font-medium text-fg">Absences in Law passed the warning limit</div>
            <div className="text-fg-2">You have missed 20% of Law classes this term; the limit is 25%.</div>
          </div>
        </div>
      </WhenSeen>
    </Frame>
  );
}

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'];
const TIMES = ['09:00', '11:00', '14:00'];
const CLASSES = [
  { day: 0, time: 0, course: 'Law', kind: 'Lecture' },
  { day: 0, time: 2, course: 'Physics', kind: 'Lab' },
  { day: 1, time: 1, course: 'Databases', kind: 'Lecture' },
  { day: 2, time: 0, course: 'Law', kind: 'Practice' },
  { day: 2, time: 1, course: 'Calculus', kind: 'Lecture' },
  { day: 3, time: 1, course: 'Databases', kind: 'Lab' },
  { day: 3, time: 2, course: 'Physics', kind: 'Lecture' },
  { day: 4, time: 0, course: 'Calculus', kind: 'Practice' },
];
// A phone fits five days only with short names
const SHORT_NAMES: Record<string, string> = { Law: 'Law', Databases: 'DB', Physics: 'Phys', Calculus: 'Calc', Lecture: 'Lec', Practice: 'Prac', Lab: 'Lab' };
const SCHEDULE_COURSES = ['Law', 'Databases', 'Physics', 'Calculus'];
const LIGHT_EVERY_MS = 1800;

/** The week with each course lighting up in turn, as pointing at a class does in the app. */
export function ScheduleDemo() {
  const [ref, isOnScreen] = useOnScreen<HTMLDivElement>();
  const [litIndex, setLitIndex] = useState(0);
  const [pointedCourse, setPointedCourse] = useState<string | null>(null);
  useEffect(() => {
    if (!isOnScreen || pointedCourse) return;
    const timer = window.setInterval(() => setLitIndex(index => (index + 1) % SCHEDULE_COURSES.length), LIGHT_EVERY_MS);
    return () => window.clearInterval(timer);
  }, [isOnScreen, pointedCourse]);
  const litCourse = pointedCourse ?? SCHEDULE_COURSES[litIndex];

  return (
    <Frame title="Schedule" note="this week" icon={CalendarDays} label="An example week: classes of the same course light up together" isFloating={false}>
      {/* Five days fit from 320 px; anything narrower, or larger text, scrolls sideways instead of being cut off */}
      <div className="-mx-5 px-5 sm:mx-0 sm:px-0 overflow-x-auto">
        <div ref={ref} className="min-w-[290px] grid grid-cols-[30px_repeat(5,minmax(0,1fr))] sm:grid-cols-[38px_repeat(5,minmax(0,1fr))] gap-1 sm:gap-2 text-[11px] sm:text-xs">
          <span />
          {DAYS.map(day => <span key={day} className="pb-1 text-center font-medium text-fg-3">{day}</span>)}
          {TIMES.map((time, timeIndex) => (
            <React.Fragment key={time}>
              <span className="pt-2 font-mono text-[9px] sm:text-[10px] text-fg-3">{time}</span>
              {DAYS.map((day, dayIndex) => {
                const lesson = CLASSES.find(item => item.day === dayIndex && item.time === timeIndex);
                if (!lesson) return <span key={day} className="h-[52px] rounded-lg border border-dashed border-line" />;
                return (
                  <span
                    key={day}
                    onPointerEnter={() => setPointedCourse(lesson.course)}
                    onPointerLeave={() => setPointedCourse(null)}
                    className={cn(
                      'h-[52px] min-w-0 flex flex-col justify-center px-1.5 sm:px-2 rounded-lg border border-line bg-bg cursor-default transition-[background-color,box-shadow,transform] duration-300',
                      lesson.course === litCourse && 'landing-lit'
                    )}
                  >
                    <span className="font-medium text-fg truncate">
                      <span className="sm:hidden">{SHORT_NAMES[lesson.course]}</span><span className="hidden sm:inline">{lesson.course}</span>
                    </span>
                    <span className="text-fg-3 truncate">
                      <span className="sm:hidden">{SHORT_NAMES[lesson.kind]}</span><span className="hidden sm:inline">{lesson.kind}</span>
                    </span>
                  </span>
                );
              })}
            </React.Fragment>
          ))}
        </div>
      </div>
    </Frame>
  );
}

/** A Telegram chat where the bot types and then delivers an alert. */
export function TelegramDemo() {
  const [ref, isSeen] = useSeen<HTMLDivElement>();
  const [stage, setStage] = useState(0);
  useEffect(() => {
    if (!isSeen) return;
    const timers = [600, 1500, 3000].map((delay, i) => window.setTimeout(() => setStage(i + 1), delay));
    return () => {
      timers.forEach(window.clearTimeout);
      // Out of view again: the chat starts over the next time it comes in
      setStage(0);
    };
  }, [isSeen]);

  return (
    <Frame title="Telegram" note="SSPMS bot" icon={Send} label="An example Telegram message from the SSPMS bot about absences in Law" isFloating={false}>
      <div ref={ref} aria-hidden className="flex flex-col gap-2.5 min-h-[220px] text-[13px]">
        {stage >= 1 && (
          <div className="landing-bubble self-end max-w-[80%] px-3 py-2 rounded-2xl rounded-br-md bg-accent text-accent-fg">/start</div>
        )}
        {stage >= 2 && (
          <div className="landing-bubble self-start max-w-[88%] px-3 py-2 rounded-2xl rounded-bl-md bg-soft text-fg">
            Connected. New SPMS notifications will arrive here.
          </div>
        )}
        {stage === 2 && (
          <div className="landing-bubble self-start inline-flex gap-1 px-3 py-3 rounded-2xl rounded-bl-md bg-soft">
            {[0, 1, 2].map(dot => <span key={dot} className="landing-typing w-1.5 h-1.5 rounded-full bg-fg-3" style={{ animationDelay: `${dot * 160}ms` }} />)}
          </div>
        )}
        {stage >= 3 && (
          <div className="landing-bubble self-start max-w-[92%] px-3 py-2.5 rounded-2xl rounded-bl-md bg-soft text-fg">
            <div className="font-semibold">Absences in Law passed the warning limit</div>
            <div className="mt-0.5 text-fg-2">You have missed 20% of Law classes this term; the limit is 25%.</div>
            <div className="mt-2 text-accent font-medium">Open in SPMS →</div>
          </div>
        )}
      </div>
    </Frame>
  );
}

const QUESTION = 'Why is my risk Medium?';
const ANSWER = 'Mostly absences: you have missed 20% of Law, and the limit is 25%. Grades and GPA add only 13 points. '
  + 'This week, attend every Law class and you stay clear of the limit.';
const TYPE_EVERY_MS = 22;

/** The assistant answering a question, typed out once the window is on screen. */
export function AssistantDemo() {
  const [ref, isSeen] = useSeen<HTMLDivElement>();
  const [typed, setTyped] = useState(0);
  useEffect(() => {
    if (!isSeen) return;
    let timer = 0;
    const start = window.setTimeout(() => {
      timer = window.setInterval(() => setTyped(count => {
        if (count >= ANSWER.length) window.clearInterval(timer);
        return Math.min(ANSWER.length, count + 1);
      }), TYPE_EVERY_MS);
    }, 900);
    return () => {
      window.clearTimeout(start);
      window.clearInterval(timer);
      setTyped(0);
    };
  }, [isSeen]);

  return (
    <Frame title="Assistant" note="explains, never scores" icon={Sparkles} label={`An example: the assistant answers "${QUESTION}"`} isFloating={false}>
      <div ref={ref} aria-hidden className="flex flex-col gap-3 min-h-[220px] text-sm">
        {isSeen && <div className="landing-bubble self-end px-3 py-2 rounded-2xl rounded-br-md bg-accent text-accent-fg">{QUESTION}</div>}
        {typed > 0 && (
          <div className="self-start max-w-[95%] text-fg leading-relaxed">
            {ANSWER.slice(0, typed)}
            {typed < ANSWER.length && <span className="landing-caret inline-block w-[2px] h-[1.05em] align-[-0.15em] ml-0.5 bg-accent" />}
          </div>
        )}
      </div>
    </Frame>
  );
}

export function TrendDemo() {
  return (
    <Frame title="Risk over time" note="point at the line" icon={LineChart} label="An example risk history over a month, rising from 18 to 35" isFloating={false}>
      <WhenSeen minHeight={200}>
        <TrendChart points={SAMPLE_HISTORY} />
      </WhenSeen>
    </Frame>
  );
}
