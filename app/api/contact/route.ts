import { NextResponse } from "next/server";
import { z } from "zod";

const DESTINATION = "preetham3456.2006@gmail.com";

function isValidIndianMobile(value: string) {
  if (!/^\+?[0-9\s().-]+$/.test(value)) return false;
  const digits = value.replace(/\D/g, "");
  const nationalNumber = digits.length === 12 && digits.startsWith("91") ? digits.slice(2) : digits;
  return /^[6-9]\d{9}$/.test(nationalNumber);
}

const ContactMessage = z.object({
  name: z.string().trim().min(1).max(100),
  email: z.string().trim().email().max(254).refine((value) => value.toLowerCase().endsWith("@gmail.com")),
  phone: z.string().trim().min(1).max(30).refine(isValidIndianMobile),
  topic: z.enum([
    "Plot Studio or diagrams",
    "AI sketch reading",
    "Survey and field tools",
    "Account or saved plots",
    "Other",
  ]),
  message: z.string().trim().min(10).max(4000),
});

export async function POST(request: Request) {
  let input: unknown;
  try {
    input = await request.json();
  } catch {
    return NextResponse.json({ ok: false, message: "Please complete the form and try again." }, { status: 400 });
  }

  const parsed = ContactMessage.safeParse(input);
  if (!parsed.success) {
    const invalidEmail = parsed.error.issues.some((issue) => issue.path[0] === "email");
    const invalidPhone = parsed.error.issues.some((issue) => issue.path[0] === "phone");
    if (invalidEmail && invalidPhone) {
      return NextResponse.json({ ok: false, message: "Enter a valid Gmail address and a valid 10-digit Indian mobile number." }, { status: 400 });
    }
    if (invalidEmail) {
      return NextResponse.json({ ok: false, message: "Enter a valid Gmail address, such as name@gmail.com." }, { status: 400 });
    }
    if (invalidPhone) {
      return NextResponse.json({ ok: false, message: "Enter a valid 10-digit Indian mobile number, optionally with +91." }, { status: 400 });
    }
    return NextResponse.json({ ok: false, message: "Check your name, email, mobile number, topic, and message, then try again." }, { status: 400 });
  }

  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    return NextResponse.json({ ok: false, message: "The contact form is not available yet. Please try again later." }, { status: 503 });
  }

  const from = process.env.CONTACT_FROM_EMAIL ?? "BhuRekha AI <onboarding@resend.dev>";
  const { name, email, phone, topic, message } = parsed.data;
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from,
      to: [DESTINATION],
      reply_to: email,
      subject: `[BhuRekha AI Contact] ${topic}`,
      text: [
        "A new message was sent from the BhuRekha AI contact form.",
        "",
        `Name: ${name.replace(/[\r\n\t]+/g, " ")}`,
        `Email: ${email}`,
        `Mobile: ${phone}`,
        `Topic: ${topic}`,
        "",
        "Message:",
        message,
      ].join("\n"),
    }),
  }).catch((error: unknown) => {
    console.error("Contact email provider request failed", error instanceof Error ? error.message : "unknown error");
    return null;
  });

  if (!response?.ok) {
    console.error("Contact email provider rejected a message", response?.status ?? "no response");
    return NextResponse.json({ ok: false, message: "We couldn’t send your message right now. Please try again shortly." }, { status: 502 });
  }

  return NextResponse.json({ ok: true });
}
