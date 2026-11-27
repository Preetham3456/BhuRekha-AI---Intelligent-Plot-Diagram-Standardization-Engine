import Link from "next/link";

export default function PrivacyPage() {
  return (
    <main className="min-h-screen bg-gray-50 p-5 text-gray-900 sm:p-8">
      <article className="mx-auto max-w-2xl rounded-2xl border border-gray-200 bg-white p-6 shadow-sm sm:p-9">
        <Link href="/create" className="text-sm font-semibold text-gray-600 underline">Back to plot creation</Link>
        <h1 className="mt-5 text-3xl font-bold">Uploaded document privacy</h1>
        <div className="mt-5 space-y-4 text-sm leading-6 text-gray-700">
          <p>When you ask SellMyPlot to read a sketch, the image is sent to the configured Gemini service for extraction.</p>
          <p>SellMyPlot does not save the original image. If you approve the plot, the extracted and corrected plot details, the AI response, and any corrections are saved in the connected Supabase database.</p>
          <p>Use fictional or anonymized documents while testing. Before using a real deed or survey, make sure the document owner agrees and review the current data terms for the configured AI service.</p>
        </div>
        <p className="mt-7 border-t border-gray-100 pt-4 text-xs leading-5 text-gray-500">
          SellMyPlot is a student MVP. It does not provide user accounts or per-user access controls.
        </p>
      </article>
    </main>
  );
}
