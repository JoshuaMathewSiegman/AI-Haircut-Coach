import Link from "next/link";

export const metadata = { title: "Privacy · AI Haircut Coach" };

const SECTIONS: [string, string][] = [
  ["Your scan photos are private", "Photos and videos you take or upload for a check are stored in a private storage area that only your account can open. The app shows them to you through links that expire after an hour."],
  ["What goes public, and only if you choose", "Nothing is public by default. If you turn on a public barber page and tick “Show on my public page” for a saved cut, the app copies one cover photo (which you can pick) and the score to your page. Client names are never shown. For a client's cut, you must confirm the client agreed to photos first. Untick it any time and the photo is removed from your page."],
  ["How the AI sees your photos", "To grade a cut, the photos are sent to OpenAI's vision model. If you include a video, the clip and its photos are sent to Google's Gemini so it can watch the video; the copy on Google's side is deleted right after the check. The AI returns a report; your photos are not used to build a public gallery."],
  ["How long things are kept", "Photos, videos and reports stay in your account until you delete them. Discarding a haircut deletes its photos and video. Unsaved checks show under Unsaved on your home screen so you can delete them."],
  ["Payments", "Payments are handled by Stripe. The app never sees or stores your card number."],
  ["Signing in", "Sign-in is with Google. The app stores your email and account id, plus the profile details you choose to add (name, city, bio, username)."],
  ["Questions or deletion", "To delete your account and everything in it, contact Josh Siegman (Siggy Fades) and it will be removed."],
];

export default function Privacy() {
  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold">Privacy, in plain language</h1>
      {SECTIONS.map(([t, d]) => (
        <section key={t} className="rounded-2xl border border-neutral-800 p-4">
          <h2 className="font-semibold">{t}</h2>
          <p className="mt-1 text-sm text-neutral-300">{d}</p>
        </section>
      ))}
      <p className="text-xs text-neutral-300">AI feedback is guidance, not a guarantee. <Link href="/" className="underline">Back to the homepage</Link></p>
    </div>
  );
}
