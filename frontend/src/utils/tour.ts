import { paths } from '../routes';

/** Sent by "Show guide" in the menu; the tour listens for it. */
export const TOUR_REQUESTED = 'spms:tour-requested';

export function requestTour() {
  window.dispatchEvent(new Event(TOUR_REQUESTED));
}

export interface TourStep {
  id: string;
  /** The page the step is shown on; the tour opens it. */
  path: string;
  /** The name of that page in the menu. */
  page: string;
  title: string;
  text: string;
  /** `data-tour` names of what to light up, the best one first; none: the card stands in the middle. */
  targets: string[];
}

export const STUDENT_TOUR: TourStep[] = [
  {
    id: 'welcome', path: paths.home, page: 'Guide', targets: [],
    title: 'Welcome to SPMS',
    text: 'This short guide shows what each page is for. It takes about a minute. You can open it again at any time with Show guide in the menu.',
  },
  {
    id: 'risk', path: paths.home, page: 'Home', targets: ['risk-answer'],
    title: 'Your risk in one sentence',
    text: 'The score goes from 0 to 100, and a higher score means more risk. The sentence names what raises it most.',
  },
  {
    id: 'equation', path: paths.home, page: 'Home', targets: ['risk-equation', 'risk-answer'],
    title: 'How the score is made',
    text: 'Your absences, grades and GPA each add points, and together they give the score. The line shows where Medium and High begin.',
  },
  {
    id: 'courses', path: paths.courses, page: 'Courses', targets: ['courses'],
    title: 'Grades and absences by course',
    text: 'The marks on each absence line are the warning and the limit. Open a course to see its details.',
  },
  {
    id: 'schedule', path: paths.schedule, page: 'Schedule', targets: ['schedule'],
    title: 'Your next class comes first',
    text: 'You see when and where it is. The whole week is below.',
  },
  {
    id: 'record', path: paths.record, page: 'Record', targets: ['record'],
    title: 'Transcript and study plan',
    text: 'See your GPA, the courses you have finished and what is still left in your study plan.',
  },
  {
    id: 'assistant', path: paths.assistant, page: 'Assistant', targets: ['assistant'],
    title: 'Ask about your own data',
    text: 'For example, ask why your risk is high or what to do this week. Answers can be wrong, so check important things.',
  },
  {
    id: 'notifications', path: paths.home, page: 'Notifications', targets: ['notifications'],
    title: 'We tell you when something changes',
    text: 'You get a notification when your risk level goes up or your absences get close to the limit. You can turn on Telegram messages in Settings.',
  },
  {
    id: 'account', path: paths.home, page: 'Menu', targets: ['account'],
    title: 'Settings and this guide',
    text: 'Settings has your SDU connection and your data. Show guide opens this guide again.',
  },
];

const seenKey = (username: string) => `sspms_tour_seen:${username}`;

/** Whether this user has finished or closed the tour in this browser. */
export function hasSeenTour(username: string): boolean {
  try {
    return localStorage.getItem(seenKey(username)) === '1';
  } catch {
    // Storage blocked: better no tour than one after every sign-in
    return true;
  }
}

export function markTourSeen(username: string) {
  try {
    localStorage.setItem(seenKey(username), '1');
  } catch (error) {
    console.warn('Could not remember the guide', error);
  }
}

export interface Box { left: number; top: number; width: number; height: number }
export interface Size { width: number; height: number }

/** Between the lit area and what it lights. */
const HOLE_PADDING = 8;
/** Between the lit area and the card. */
const CARD_GAP = 14;
/** Between the card and the edge of the screen. */
const SCREEN_MARGIN = 16;

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(value, max));

/** The lit area around a target, kept on the screen. */
export function holeAround(target: Box, viewport: Size): Box {
  const left = clamp(target.left - HOLE_PADDING, 4, viewport.width - 4);
  const top = clamp(target.top - HOLE_PADDING, 4, viewport.height - 4);
  const right = clamp(target.left + target.width + HOLE_PADDING, left, viewport.width - 4);
  const bottom = clamp(target.top + target.height + HOLE_PADDING, top, viewport.height - 4);
  return { left, top, width: right - left, height: bottom - top };
}

/**
 * Where the card goes: beside a narrow target, else under it, over it, or on its left; when nothing fits, over the target in the
 * bottom corner. Without a target, the middle of the screen.
 */
export function placeCard(hole: Box | null, card: Size, viewport: Size): { left: number; top: number } {
  const maxLeft = Math.max(SCREEN_MARGIN, viewport.width - SCREEN_MARGIN - card.width);
  const maxTop = Math.max(SCREEN_MARGIN, viewport.height - SCREEN_MARGIN - card.height);
  if (!hole) {
    return { left: clamp((viewport.width - card.width) / 2, SCREEN_MARGIN, maxLeft), top: clamp((viewport.height - card.height) / 2, SCREEN_MARGIN, maxTop) };
  }
  const alignedLeft = clamp(hole.left, SCREEN_MARGIN, maxLeft);
  const alignedTop = clamp(hole.top, SCREEN_MARGIN, maxTop);
  const right = hole.left + hole.width + CARD_GAP;
  const below = hole.top + hole.height + CARD_GAP;
  const above = hole.top - CARD_GAP - card.height;
  const left = hole.left - CARD_GAP - card.width;
  if (right <= maxLeft) return { left: right, top: alignedTop };
  if (below <= maxTop) return { left: alignedLeft, top: below };
  if (above >= SCREEN_MARGIN) return { left: alignedLeft, top: above };
  if (left >= SCREEN_MARGIN) return { left, top: alignedTop };
  return { left: maxLeft, top: maxTop };
}

/** The lit area without the part a card in the bottom corner would cover, so the two never overlap. */
export function cutUnderCard(hole: Box, cardAt: { left: number; top: number }, card: Size): Box {
  const isCovered = cardAt.left < hole.left + hole.width && hole.left < cardAt.left + card.width
    && cardAt.top < hole.top + hole.height && hole.top < cardAt.top + card.height;
  return isCovered ? { ...hole, height: Math.max(0, cardAt.top - CARD_GAP - hole.top) } : hole;
}

/**
 * How far from the top of the window a target should stand: with the card under it in the middle of the free space, or, when
 * the two do not fit together, right under the page's fixed header.
 */
export function targetTop(targetHeight: number, cardHeight: number, viewportHeight: number, headerHeight: number): number {
  const free = viewportHeight - headerHeight;
  const group = targetHeight + HOLE_PADDING + CARD_GAP + cardHeight;
  return headerHeight + Math.max(SCREEN_MARGIN + HOLE_PADDING, (free - group) / 2);
}
