import Link from "next/link";
import AuthForm from "../ui/AuthForm";

export default async function LoginPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const query = await searchParams;
  return <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center p-5">
    <Link href="/" className="text-sm underline">SellMyPlot</Link>
    <h1 className="mt-6 text-3xl font-bold">Sign in</h1>
    <p className="mt-2 text-sm text-gray-600">Your saved plots are private to your account.</p>
    {query.error && <p className="mt-3 text-sm text-red-700">The sign-in link could not be verified. Please try again.</p>}
    <AuthForm mode="login" next={typeof query.next === "string" ? query.next : "/create"} />
    <p className="mt-4 text-sm">New here? <Link className="underline" href="/signup">Create an account</Link></p>
  </main>;
}
