import {
  CoffeeIcon,
  InstagramIcon,
  KofiIcon,
  PayPalIcon,
  TwitterIcon,
  YouTubeIcon,
} from './icons';

const FOLLOW = [
  { label: 'YouTube', href: 'https://www.youtube.com/channel/UCw5E1_9950iTHdrAp0pHvFw', icon: YouTubeIcon },
  { label: 'Instagram', href: 'https://www.instagram.com/bambooleavesuk/', icon: InstagramIcon },
  { label: 'Twitter', href: 'https://mobile.twitter.com/bambooleavesuk', icon: TwitterIcon },
];

const DONATE = [
  { label: 'Buy me a coffee', href: 'https://buymeacoffee.com/tombenjaminmorris', icon: CoffeeIcon },
  { label: 'Support on Ko-fi', href: 'https://ko-fi.com/tombenjaminmorris', icon: KofiIcon },
  { label: 'Donate with PayPal', href: 'https://www.paypal.com/paypalme/bambooleaves', icon: PayPalIcon },
];

function LinkGroup({ title, links }) {
  return (
    <div className="footer-group">
      <span className="footer-title">{title}</span>
      {links.map(({ label, href, icon }) => (
        <a key={label} href={href} className="footer-item" aria-label={label} title={label}>
          {icon}
        </a>
      ))}
    </div>
  );
}

export default function Footer() {
  return (
    <footer className="footer">
      <LinkGroup title="Follow" links={FOLLOW} />
      <LinkGroup title="Support VinSpin" links={DONATE} />
    </footer>
  );
}
