import {
  BitcoinIcon,
  CoffeeIcon,
  EthereumIcon,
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
  {
    label: 'Donate Bitcoin',
    href: 'https://www.blockchain.com/explorer/addresses/btc/bc1q6gz57ucy3hmzrjv9k7reqmwuuretmlvfue6zuc',
    icon: BitcoinIcon,
  },
  {
    label: 'Donate Ethereum',
    href: 'https://www.blockchain.com/eth/address/0x713dA9330f19a7575035eEe0f7938a36cAEa9fe5',
    icon: EthereumIcon,
  },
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
