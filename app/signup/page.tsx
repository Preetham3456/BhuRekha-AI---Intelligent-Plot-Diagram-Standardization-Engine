import Link from "next/link";
import AuthForm from "../ui/AuthForm";

export default function SignupPage() {
  return <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center p-5">
    <Link href="/" className="text-sm underline">SellMyPlot</Link>
    <h1 className="mt-6 text-3xl font-bold">Create your account</h1>
    <p className="mt-2 text-sm text-gray-600">Each account has its own private plot library.</p>
    <AuthForm mode="signup" next="/create" />
    <p className="mt-4 text-sm">Already registered? <Link className="underline" href="/login">Sign in</Link></p>
  </main>;
}
