import { act, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useSeen } from './useLandingMotion';

type Callback = (entries: Partial<IntersectionObserverEntry>[]) => void;

function Probe() {
  const [ref, isSeen] = useSeen<HTMLDivElement>();
  return <div ref={ref}>{isSeen ? 'shown' : 'waiting'}</div>;
}

describe('useSeen', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('plays the entrance again after the block has gone below the screen, but not when scrolled past above', () => {
    let comeIntoView: Callback = () => {};
    vi.stubGlobal('IntersectionObserver', class {
      constructor(callback: Callback) {
        comeIntoView = callback;
      }
      observe() {}
      disconnect() {}
    });
    vi.stubGlobal('requestAnimationFrame', (step: FrameRequestCallback) => {
      step(0);
      return 0;
    });
    const { container } = render(<Probe />);
    const block = container.firstElementChild as HTMLElement;
    const scrollWithBlockAt = (top: number) => {
      block.getBoundingClientRect = () => ({ top } as DOMRect);
      act(() => {
        fireEvent.scroll(window);
      });
    };

    expect(container.textContent).toBe('waiting');
    act(() => comeIntoView([{ isIntersecting: true }]));
    expect(container.textContent).toBe('shown');
    // Scrolled on past it: it is above the screen and stays shown
    scrollWithBlockAt(-900);
    expect(container.textContent).toBe('shown');
    // Back to the top of the page in one jump: it is below the screen and waits to come in again
    scrollWithBlockAt(2400);
    expect(container.textContent).toBe('waiting');
    act(() => comeIntoView([{ isIntersecting: true }]));
    expect(container.textContent).toBe('shown');
  });
});
