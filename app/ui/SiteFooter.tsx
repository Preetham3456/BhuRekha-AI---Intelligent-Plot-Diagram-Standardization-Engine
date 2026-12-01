import Image from "next/image";
import Link from "next/link";

export default function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="site-footer-inner">
        <div className="site-footer-brand-col">
          <Link href="/" className="site-footer-logo-wrap" aria-label="BhuRekha AI home">
            <Image
              src="/logo-v2.png"
              alt="BhuRekha AI — From Sketch to Structure"
              width={752}
              height={457}
              className="site-footer-logo"
            />
          </Link>
          <p>
            From sketch to structure — AI-powered architectural plot diagrams reviewed by you, exported as SVG, PNG, and CAD DXF.
          </p>
        </div>
        <div>
          <h2>Workspace</h2>
          <ul>
            <li><Link href="/create">Plot Studio</Link></li>
            <li><Link href="/plots">Saved Library</Link></li>
            <li><Link href="/hardware">Survey &amp; Field Tools</Link></li>
          </ul>
        </div>
        <div>
          <h2>Account &amp; Trust</h2>
          <ul>
            <li><Link href="/about">About Us</Link></li>
            <li><Link href="/contact">Contact Us</Link></li>
            <li><Link href="/login">Sign in</Link></li>
            <li><Link href="/signup">Create an account</Link></li>
            <li><Link href="/privacy">Document privacy</Link></li>
          </ul>
        </div>
      </div>
      <div className="site-footer-base">
        <span>© {new Date().getFullYear()} BhuRekha AI. All rights reserved.</span>
        <span>A listing presentation aid. Not a legal survey or construction document.</span>
      </div>
    </footer>
  );
}
