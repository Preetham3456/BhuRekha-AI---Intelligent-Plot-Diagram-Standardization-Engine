import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Privacy & Data Use",
  description: "Learn how BhuRekha AI processes uploaded images, saved plot details, and survey readings.",
};

export default function PrivacyPage() {
  return (
    <main className="page-surface">
      <article className="page-container-narrow surface-card surface-card-raised p-6 sm:p-10">
        <p className="eyebrow">Privacy</p>
        <h1 className="page-heading mt-3">How your data is handled</h1>
        <p className="mt-3 max-w-3xl text-base leading-7 text-[var(--muted)]">
          Here is what happens to uploaded images, saved plot information, and readings from the survey tools.
        </p>

        <div className="prose mt-8 space-y-7">
          <section className="space-y-2">
            <h2 className="font-display text-xl font-semibold text-[var(--ink)]">Uploaded images</h2>
            <p>
              When you request an AI reading, the image is prepared on our server and sent to the configured Google Gemini API for analysis. You can upload JPG, PNG, or WebP images up to 8 MB. The uploaded image is not added to your saved plot library. To avoid repeating the same AI request, its extraction result may be cached in server memory; it is not added to your library unless you save the plot.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-display text-xl font-semibold text-[var(--ink)]">Saved plot information</h2>
            <p>
              If you save a plot, its measurements and geometry, the related AI extraction result, and your corrections are stored in Supabase and associated with your account. Your saved library is protected by account-based access controls.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-display text-xl font-semibold text-[var(--ink)]">Survey and simulator readings</h2>
            <p>
              The GPS Boundary Survey uses your browser’s location and compass permissions while you operate it. Coordinates are sent to our server to calculate distances but are not saved to the database. If you choose to open the survey in Plot Studio, its measurements and captured north direction are prefilled. Site photos remain on your device until you approve and save the plot; they are then stored privately with that plot in your account. The hardware simulators store telemetry in Supabase under a browser or device session. Each feed keeps up to 80 recent readings; its Clear button removes readings for that session, and records older than 30 days are removed when new readings arrive.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-display text-xl font-semibold text-[var(--ink)]">Contact messages</h2>
            <p>
              If you use Contact Us, your name, email address, mobile number, topic, and message are sent to the BhuRekha AI support inbox through our email delivery provider so we can respond. Contact messages are not added to your plot library or stored in the app database.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="font-display text-xl font-semibold text-[var(--ink)]">Review before relying on a diagram</h2>
            <p>
              AI readings can be wrong or incomplete. Check each measurement against its source before saving or sharing a diagram. BhuRekha AI diagrams are for listing presentation and do not replace a legal survey or construction document.
            </p>
          </section>
        </div>

        <p className="mt-8 border-t border-[var(--line)] pt-5 text-sm leading-6 text-[var(--ink-soft)]">
          Only upload documents you are authorized to share. For testing, use fictional or anonymized images.
        </p>
        <Link href="/create" className="button-secondary mt-6">Back to plot creation</Link>
      </article>
    </main>
  );
}
