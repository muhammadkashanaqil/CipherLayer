import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ArrowRight, ArrowDown, BookOpen, ShieldCheck, Check, ChevronRight, FlaskConical, Play, RotateCcw } from "lucide-react";
import PageTitle from "../components/PageTitle";
import { getLesson, lessons } from "../lib/lessons";

const questions = [
  { text: "Which layer verifies that a protected file is intact?", answers: ["Base64", "AES-256-GCM", "The cipher chain"],
    correct: 1, why: "AES-GCM verifies an authentication tag before the app returns the original file." },
  { text: "Which cipher is available only in classroom mode?", answers: ["Caesar", "Playfair", "Hill"],
    correct: 0, why: "The file builder supports the other five ciphers. Caesar is a teaching example." },
  { text: "Why can a restored Playfair message include an extra X?", answers: ["The password expired", "The file grew", "It completed a pair"],
    correct: 2, why: "Playfair works in pairs. A filler can complete an odd-length message or separate repeated letters in a pair." },
  { text: "What can CipherLayer show before you enter a file password?", answers: ["The original contents", "The cipher sequence", "The protected metadata"],
    correct: 1, why: "The public header lists the sequence. The server checks authenticity when you decrypt." },
  { text: "Which step converts file bytes into symbols for the first layer?", answers: ["Base64 encoding", "Password derivation", "Tag verification"],
    correct: 0, why: "Base64 lets the first layer process binary data. The app reverses the encoding when restoring the file." },
];

function Quiz() {
  const [answers, setAnswers] = useState<number[]>([]);
  const [index, setIndex] = useState(0);
  const q = questions[index];
  const answer = answers[index];
  const score = answers.filter((a,i) => a === questions[i].correct).length;
  return (
    <section className="panel p-5 sm:p-7" aria-labelledby="quiz">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 id="quiz" className="heading">Check your understanding</h2>
        <span className="micro accent">{q ? "Question " + (index + 1) + " of " + questions.length : "Quiz complete"}</span>
      </div>
      {q ? (
        <div>
          <p className="mb-4 font-bold" aria-live="polite">{q.text}</p>
          <div className="grid gap-3 md:grid-cols-3">
            {q.answers.map((option,i) => (
              <button key={option} type="button" className="choice" disabled={answer !== undefined} aria-pressed={answer === i}
                onClick={() => setAnswers([...answers, i])}>
                <span className="inset-box flex size-7 shrink-0 items-center justify-center text-xs">
                  {answer !== undefined && i === q.correct ? <Check size={15}/> : "ABC"[i]}
                </span>{option}
              </button>
            ))}
          </div>
          {answer !== undefined && <div className="mt-4 flex flex-wrap items-center gap-4">
            <p role="status" className="muted min-w-[min(100%,260px)] flex-1 text-sm leading-relaxed">
              <strong>{answer === q.correct ? "Correct. " : "Answer — " + q.answers[q.correct] + ". "}</strong>{q.why}
            </p>
            <button type="button" className="primary" onClick={() => setIndex(index + 1)}>{index === questions.length - 1 ? "See score" : "Next question"}<ArrowRight size={16}/></button>
          </div>}
        </div>
      ) : <div className="flex flex-wrap items-center justify-between gap-4">
        <p role="status" className="accent text-xl font-extrabold">{score} out of {questions.length} correct</p>
        <button type="button" className="secondary" onClick={() => { setAnswers([]); setIndex(0); }}><RotateCcw size={16}/>Try again</button>
      </div>}
    </section>
  );
}

const fileNotes = [
  ["From bytes to symbols", "The server represents file bytes with Base64 symbols. Five classical ciphers can process these 64 symbols in the order you choose. File metadata records the lengths needed to remove padding."],
  ["From password to keys", "A fresh random salt and scrypt turn the password into a master secret. HKDF derives separate keys for AES and the classical steps. Keep a copy of your password in a trusted password manager."],
  ["Confidentiality and integrity", "The classroom ciphers demonstrate transformations. They provide no authentication tag. AES-256-GCM encrypts the content and metadata and authenticates the public header. A wrong password or modified data stops decryption."],
  ["What the server sees", "Your file and password reach the server. Use a trusted HTTPS deployment and practice with non-sensitive files. Large uploads can use temporary storage. The Activity database records operation metadata such as duration, file size and status."],
];

export default function Learn() {
  const [params, setParams] = useSearchParams();
  const lesson = getLesson(params.get("cipher"));
  return (
    <>
      <PageTitle title="Learn" icon={BookOpen}>Explore six classical ciphers, follow a worked example and see how the file protection layer fits in.</PageTitle>
      <div className="space-y-7">
        <div className="grid items-start gap-5 lg:grid-cols-[275px_minmax(0,1fr)]">
          <div className="panel grid grid-cols-2 gap-1 p-2 sm:grid-cols-3 lg:grid-cols-1" role="group" aria-label="Cipher lessons">
            {lessons.map(({ id, name }, i) => (
              <button type="button" key={id} className="choice border-transparent px-2 sm:px-3" aria-pressed={id === lesson.id}
                onClick={() => setParams({ cipher: id }, { replace: true })}>
                <span className="hidden font-mono text-xs opacity-70 sm:block">0{i+1}</span>{name}
                {id === lesson.id && <ChevronRight size={16} className="ml-auto hidden lg:block"/>}
              </button>
            ))}
          </div>
          <article className="panel p-5 sm:p-7" aria-labelledby="lesson">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="heading" id="lesson">{lesson.name}</h2>
              <span className="micro accent">{lesson.id === "caesar" ? "Classroom only" : "Classroom + file mode"}</span>
            </div>
            <p className="muted mt-3 text-[15px] leading-relaxed">{lesson.how}</p>
            <div className="inset-box my-5 grid items-center gap-4 p-4 sm:grid-cols-[1fr_auto_1fr] sm:p-5">
              <div><p className="micro muted mb-1">Message</p><p className="font-mono font-bold">{lesson.text}</p></div>
              <div className="accent flex items-center gap-2 text-xs font-bold sm:flex-col">
                <span className="inset-box px-2 py-1">Key · {lesson.key}</span>
                <ArrowRight className="hidden sm:block" size={18}/><ArrowDown className="sm:hidden" size={18}/>
              </div>
              <div><p className="micro muted mb-1">Ciphertext</p><p className="accent font-mono font-bold break-all">{lesson.output}</p></div>
            </div>
            <p className="muted text-sm leading-relaxed">{lesson.example}</p>
            <p className="muted mt-3 text-sm leading-relaxed">{lesson.preparation}</p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link className="primary" to={"/visualizer?cipher=" + lesson.id}><Play size={16}/>Open in Visualizer</Link>
              <Link className="secondary" to={"/lab?cipher=" + lesson.id}><FlaskConical size={16}/>Try in Cipher Lab</Link>
            </div>
          </article>
        </div>
        <section className="panel p-5 sm:p-7">
          <div className="mb-4 flex items-center gap-3">
            <ShieldCheck size={24} className="accent"/><h2 className="heading">How a .clyr file stays protected</h2>
          </div>
          <div className="grid gap-x-9 gap-y-5 md:grid-cols-2">
            {fileNotes.map(([title, note]) => <div key={title}><h3 className="subheading">{title}</h3><p className="muted mt-1 text-sm leading-relaxed">{note}</p></div>)}
          </div>
          <Link className="text-link mt-5" to="/visualizer?cipher=aes-gcm"><Play size={15}/>Explore AES-256-GCM step by step</Link>
        </section>
        <Quiz/>
      </div>
    </>
  );
}
