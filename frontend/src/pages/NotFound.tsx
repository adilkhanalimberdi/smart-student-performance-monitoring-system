import { Link } from 'react-router-dom';
import { TopLine } from '../components';
import { paths } from '../routes';
import { buttonClass } from '../utils/buttonClass';

/** Any address the app does not know, inside the signed-in shell so the navigation stays at hand. */
export function NotFound() {
  return (
    <div>
      <TopLine>Not found</TopLine>
      <h1 className="m-0 font-display font-semibold text-[30px] sm:text-[44px] leading-[1.05] tracking-[-0.03em] max-w-[760px] text-balance">
        There is no page at this address.
      </h1>
      <p className="m-0 mt-3 text-[17px] text-fg-2 max-w-[640px]">
        The link may be old or mistyped. Everything you can open is in the navigation, or start again from your home page.
      </p>
      <Link to={paths.home} className={buttonClass('primary', 'md', 'mt-8')}>Go to your home page</Link>
    </div>
  );
}

export default NotFound;
