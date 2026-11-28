import Link from "next/link";

export default function PrivacyPage() {
  return (
    <main className="page-surface">
      <article className="page-container-narrow surface-card surface-card-raised p-6 sm:p-10">
        <p className="eyebrow">Before you upload</p>
        <h1 className="page-heading mt-3">How documents are handled</h1>
        <div className="prose mt-6">
          <p>When you ask BhuRekha AI to read a sketch, the image is sent to the configured Gemini service for extraction.</p>
          <p>BhuRekha AI does not save the original image. If you approve the plot, the extracted and corrected details, the AI response, and any corrections are saved in Supabase under your account.</p>
          <p>Use fictional or anonymized documents while testing. Before using a real deed or survey, make sure the document owner agrees and review the current data terms for the configured AI service.</p>
        </div>
        <p className="mt-8 border-t border-[var(--line)] pt-4 text-sm leading-6 text-[var(--muted)]">
          Each signed-in account has its own saved plot library. This is an aid for listing presentation, not a legal survey or construction document.
        </p>
        <Link href="/create" className="button-secondary mt-6">Back to plot creation</Link>
      </article>
    </main>
  );
}
