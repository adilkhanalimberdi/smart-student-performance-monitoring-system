import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { SafeText } from './SafeText';

describe('SafeText', () => {
  it('renders paragraphs, lists and bold', () => {
    const { container } = render(<SafeText text={'Your risk is **medium**.\n\n- Physics 1: 22.5%\n- Calculus: 48\n\n1. Talk to your advisor\n2. Attend every class'} />);

    expect(container.querySelector('strong')?.textContent).toBe('medium');
    expect(container.querySelectorAll('ul li')).toHaveLength(2);
    expect(container.querySelectorAll('ol li')).toHaveLength(2);
  });

  it('never turns model output into markup', () => {
    const { container } = render(<SafeText text={'<img src=x onerror="alert(1)"> <script>alert(1)</script> [link](javascript:alert(1))'} />);

    expect(container.querySelector('img')).toBeNull();
    expect(container.querySelector('script')).toBeNull();
    expect(container.querySelector('a')).toBeNull();
    expect(container.textContent).toContain('<script>alert(1)</script>');
  });
});
