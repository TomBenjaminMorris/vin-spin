// Build-time entry used by scripts/prerender.js to write the landing page into index.html.
import { renderToString } from 'react-dom/server';
import App from './App';

export { FAQ, SITE_URL } from './content';

export function render() {
  return renderToString(<App />);
}
