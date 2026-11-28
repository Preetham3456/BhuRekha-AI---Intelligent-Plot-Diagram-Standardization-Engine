import Link from "next/link";

export default function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="site-footer-inner">
        <div className="site-footer-brand-col">
          <div className="site-footer-brand">Bhurekha AI</div>
          <p>
            From sketch to structure — AI-powered architectural plot diagrams reviewed by you, exported as SVG, PNG, and CAD DXF.
          </p>
        </div>
        <div>
          <h2>Workspace</h2>
          <ul>
            <li><Link href="/create">Plot Studio</Link></li>
            <li><Link href="/plots">Saved Library</Link></li>
            <li><Link href="/ai-test">AI Extraction Lab</Link></li>
          </ul>
        </div>
        <div>
          <h2>Account &amp; Trust</h2>
          <ul>
            <li><Link href="/login">Sign in</Link></li>
            <li><Link href="/signup">Create an account</Link></li>
            <li><Link href="/privacy">Document privacy</Link></li>
          </ul>
        </div>
      </div>
      <div className="site-footer-base">
        <span>A listing presentation aid. Not a legal survey or construction document.</span>
        <span>Bhurekha AI · From Sketch to Structure</span>
      </div>
    </footer>
  );
}
