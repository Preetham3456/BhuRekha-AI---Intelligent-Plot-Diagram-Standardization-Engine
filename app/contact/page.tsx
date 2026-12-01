import type { Metadata } from "next";
import ContactForm from "./ContactForm";

export const metadata: Metadata = {
  title: "Contact Us",
  description: "Contact the BhuRekha AI team for help with plot diagrams, accounts, or survey tools.",
};

export default function ContactPage() {
  return (
    <main className="page-surface contact-page">
      <div className="page-container-narrow pt-1 pb-2 sm:pt-3 sm:pb-4">
        <header className="mb-7">
          <p className="eyebrow mb-2">BhuRekha AI · Support</p>
          <h1 className="page-heading">Contact us</h1>
          <p className="page-intro">
            Tell us what you need help with. Include the details of the issue and we’ll get back to you within two days.
          </p>
        </header>
        <section className="workspace-card p-5 sm:p-8" aria-labelledby="contact-form-title">
          <div className="mb-6 border-b border-[var(--line)] pb-4">
            <h2 id="contact-form-title" className="font-display text-2xl font-bold text-[var(--ink)]">Send a message</h2>
            <p className="mt-1 text-sm text-[var(--muted)]">All fields are required. Use a Gmail address and a valid 10-digit Indian mobile number.</p>
          </div>
          <ContactForm />
        </section>
      </div>
    </main>
  );
}
