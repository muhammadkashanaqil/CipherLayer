import { useState } from "react";
import { Link } from "react-router-dom";
import { Activity, ArrowRight, ArrowUpRight, BookOpen, FileKey2, FileText, FlaskConical, Layers3, LockKeyhole, Play, ShieldCheck, UnlockKeyhole } from "lucide-react";
import LayerDiagram from "../components/LayerDiagram";
import BackendCheck from "../components/BackendCheck";

const tools = [
  { path: "/visualizer", name: "Visualizer", Icon: Play, text: "Follow a message through each cipher, one step at a time.", tone: "bg-indigo-100 text-indigo-700" },
  { path: "/lab", name: "Cipher Lab", Icon: FlaskConical, text: "Predict what comes back after a round trip with a known key.", tone: "bg-teal-100 text-teal-800" },
  { path: "/learn", name: "Learn", Icon: BookOpen, text: "Study six ciphers and check your understanding with a quiz.", tone: "bg-amber-100 text-amber-800" },
  { path: "/activity", name: "Activity", Icon: Activity, text: "Review recent operations, processing times and success rates.", tone: "bg-blue-100 text-blue-800" },
];

function Pipeline() {
  const [reverse, setReverse] = useState(false);
  const stages = [
    { Icon: FileText, title: "Original file", detail: reverse ? "Decode the Base64 symbols to restore the exact bytes." : "Encode the bytes as Base64 symbols." },
    { Icon: Layers3, title: "Layer 1 · Classical ciphers", detail: reverse ? "Undo each step in reverse order and remove padding." : "Apply your chosen sequence of classical ciphers." },
    { Icon: ShieldCheck, title: "Layer 2 · AES-256-GCM", detail: reverse ? "Verify the tag and decrypt the protected contents." : "Encrypt the result and authenticate the file header." },
    { Icon: FileKey2, title: "Encrypted file", detail: reverse ? "Read the .clyr header and derive keys from your password." : "Download the .clyr file. Keep your password safe." },
  ];
  if (reverse) stages.reverse();
  return (
    <section aria-labelledby="how">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h2 id="how" className="heading">How it works</h2>
        <div className="segmented" role="group" aria-label="File processing direction">
          <button type="button" aria-pressed={!reverse} onClick={() => setReverse(false)}>Encryption</button>
          <button type="button" aria-pressed={reverse} onClick={() => setReverse(true)}>Decryption</button>
        </div>
      </div>
      <ol className="panel grid gap-6 p-5 sm:p-7 lg:grid-cols-4 lg:gap-9" aria-live="polite" aria-label="File processing stages">
        {stages.map(({ Icon, title, detail }, i) => (
          <li key={title} className="relative flex items-start gap-4 lg:block">
            <span className="icon-tile relative z-10 size-10 lg:mb-3"><Icon size={20}/></span>
            {i !== 3 && <>
              <span className="absolute top-9 -bottom-7 left-5 border-l border-dashed border-indigo-300 lg:hidden"/>
              <span className="absolute top-5 -right-6 left-14 hidden border-t border-dashed border-indigo-300 lg:block">
                <ArrowRight className="absolute -top-[9px] right-0 bg-white text-indigo-400 dark:bg-slate-900" size={17}/>
              </span>
            </>}
            <div><h3 className="subheading">{title}</h3><p className="muted mt-1 text-sm leading-relaxed">{detail}</p></div>
          </li>
        ))}
      </ol>
    </section>
  );
}

export default function Home() {
  return (
    <div className="space-y-10">
      <section className="grid items-center gap-2 overflow-hidden rounded-3xl border border-indigo-100 bg-linear-to-br from-white via-[#f3f4ff] to-[#e2e8ff] p-6 sm:p-9 md:grid-cols-[1.04fr_1fr] lg:p-12 dark:border-indigo-900/60 dark:from-slate-900 dark:via-[#141a38] dark:to-[#222b59]">
        <div>
          <p className="micro accent mb-4 flex items-center gap-2"><Layers3 size={17}/>Two-layer file encryption</p>
          <h1 className="text-[clamp(2.15rem,4.3vw,3.65rem)] leading-[1.08] font-extrabold tracking-[-.055em]">
            Encrypt files.<br/><span className="text-indigo-600 dark:text-indigo-300">See how it works.</span>
          </h1>
          <p className="muted my-5 max-w-[430px] leading-relaxed">Choose a chain of classical ciphers and protect your file with AES-256-GCM. Explore each step with interactive examples.</p>
          <div className="flex flex-wrap gap-3">
            <Link to="/encrypt" className="primary grow sm:grow-0 sm:px-5 sm:py-3"><LockKeyhole size={17}/>Encrypt a file</Link>
            <Link to="/encrypt?mode=decrypt" className="secondary grow sm:grow-0 sm:px-5 sm:py-3"><UnlockKeyhole size={17}/>Decrypt a file</Link>
          </div>
        </div>
        <div className="mt-4 md:mt-0"><LayerDiagram/></div>
      </section>

      <section aria-labelledby="tools">
        <h2 className="heading mb-4" id="tools">Explore the tools</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {tools.map(({ name, Icon, path, text, tone }) => (
            <Link to={path} key={path} className="panel group p-5 transition-colors hover:border-indigo-400 dark:hover:border-indigo-400">
              <div className="mb-3 flex items-center justify-between">
                <span className={"inline-flex size-10 items-center justify-center rounded-xl " + tone}><Icon size={20}/></span>
                <ArrowUpRight size={18} className="text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-indigo-500"/>
              </div>
              <h3 className="text-lg font-extrabold tracking-tight">{name}</h3>
              <p className="muted mt-1 text-sm leading-relaxed">{text}</p>
            </Link>
          ))}
        </div>
      </section>
      <Pipeline/>
      <BackendCheck/>
    </div>
  );
}
