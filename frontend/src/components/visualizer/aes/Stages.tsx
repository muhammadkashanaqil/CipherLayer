import { useState } from "react";
import { BadgeCheck, Check, ArrowRight } from "lucide-react";
import type { Sample } from "./example";
import { hex, hexByte, type Bytes } from "./rounds";
import RoundView from "./RoundView";

export type Stage = "Inputs" | "Counter" | "AES rounds" | "XOR" | "Tag" | "Result";
type Props = { sample: Sample; recovered: string | null };

function Value({ name, bytes, accent = false }: { name: string; bytes: Bytes; accent?: boolean }) {
  return (
    <div className={"rounded-xl border px-3 py-2.5 " + (accent
      ? "border-indigo-200 bg-indigo-50 text-indigo-950 dark:border-indigo-900 dark:bg-indigo-950 dark:text-indigo-50"
      : "border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-950/50")}>
      <p className="mb-1 flex flex-wrap items-baseline justify-between gap-x-3 text-xs font-bold">
        <span>{name}</span><span className="font-medium opacity-80">{bytes.length} {bytes.length === 1 ? "byte" : "bytes"}</span>
      </p>
      <p className="font-mono text-[13px] leading-relaxed sm:text-sm" dir="ltr">{bytes.length ? hex(bytes) : "Empty"}</p>
    </div>
  );
}

function Block({ sample, index, set, extra = false }: {
  sample: Sample; index: number; set: (i: number) => void; extra?: boolean;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Select AES input">
      {sample.blocks.map((_, i) => "Block " + (i + 1)).concat(extra ? ["Hash key H", "Tag mask"] : []).map((label, i) => (
        <button type="button" key={label} onClick={() => set(i)} aria-pressed={index === i}
          className={"rounded-lg border px-3 py-2 text-xs font-bold " + (index === i
            ? "border-indigo-600 bg-indigo-600 text-white"
            : "muted border-slate-300 hover:border-indigo-400 dark:border-slate-700")}>{label}</button>
      ))}
    </div>
  );
}

function Counter({ sample, block, set }: {sample: Sample; block: number; set: (i: number) => void}) {
  return (
    <>
      <h3 className="heading">Build a counter for each block</h3>
      <p className="muted text-sm">GCM splits the message into blocks of up to 16 bytes. With a 12-byte nonce, it appends the four-byte value 1 to form J₀. AES uses J₀ for the tag mask. Message counters start at 2.</p>
      <Value name="Nonce" bytes={sample.nonce}/>
      <Value name="Initial counter J₀" bytes={sample.j0}/>
      <Block sample={sample} index={block} set={set}/>
      <div className="inset-box p-4 text-center">
        <div className="flex flex-wrap items-center justify-center gap-2 text-left">
          <div><p className="micro muted mb-1">Nonce</p><code className="text-sm">{hex(sample.nonce)}</code></div>
          <div className="accent"><p className="micro mb-1">Counter</p><code className="text-sm font-bold">{hex(sample.blocks[block].input.slice(12))}</code></div>
        </div>
        <p className="muted mt-3 text-xs">AES input for block {block + 1} · 16 bytes</p>
      </div>
    </>
  );
}

function Rounds({sample, block, set}: {sample: Sample; block: number; set: (i: number) => void}) {
  const [special, setSpecial] = useState<number | null>(null);
  const index = special ?? block;
  const trace = sample.blocks[index]?.aes ?? (index === sample.blocks.length ? sample.h : sample.mask);
  return (
    <>
      <h3 className="heading">Inside the 14 AES rounds</h3>
      <p className="muted text-sm">GCM runs AES forward in both directions. Encrypting a counter produces 16 bytes of keystream. The hash key uses a zero block and the tag mask uses J₀.</p>
      <Block sample={sample} index={index} extra set={i => {
        if (i < sample.blocks.length) { setSpecial(null); set(i); }
        else setSpecial(i);
      }}/>
      <RoundView key={index} sample={sample} frames={trace.frames}/>
      <Value name={special === null ? "Keystream after round 14" : index === sample.blocks.length ? "Hash key H" : "Tag mask"} bytes={trace.output} accent/>
    </>
  );
}

function Combine({sample, block, set, decrypt}: {sample: Sample; block: number; set: (i: number) => void; decrypt: boolean}) {
  const { plain, encrypted, aes } = sample.blocks[block];
  const input = decrypt ? encrypted : plain;
  const output = decrypt ? plain : encrypted;
  const [pick, setPick] = useState(0);
  const i = Math.min(pick, input.length - 1);
  return (
    <>
      <h3 className="heading">{decrypt ? "Recover the verified bytes" : "Combine the message and keystream"}</h3>
      <p className="muted text-sm">Exclusive OR (⊕) gives 1 when two bits differ. Applying the same keystream twice restores the original bytes. The last block uses only as many keystream bytes as it needs.</p>
      <Block sample={sample} index={block} set={k => { setPick(0); set(k); }}/>
      <Value name={decrypt ? "Ciphertext" : "Message"} bytes={input}/>
      <Value name="⊕ Keystream used" bytes={aes.output.slice(0, input.length)}/>
      <Value name={decrypt ? "Recovered bytes" : "Ciphertext"} bytes={output} accent/>
      <div className="inset-box flex flex-wrap items-center justify-evenly gap-4 p-4">
        <label className="text-sm font-bold">Inspect byte
          <select className="field ml-2 w-auto!" value={i} onChange={e => setPick(Number(e.target.value))}>
            {Array.from(input, (_, j) => <option key={j} value={j}>{j + 1}</option>)}
          </select>
        </label>
        <div className="font-mono text-sm">
          {[input[i], aes.output[i], output[i]].map((byte, j) => <div key={j}
            className={"flex gap-3 " + (j === 2 ? "accent border-t border-slate-400 pt-1 font-bold" : "pb-1")}>
            <span>{[" ","⊕","="][j]}</span><span>{hexByte(byte)}</span><span>{byte.toString(2).padStart(8, "0")}</span>
          </div>)}
        </div>
      </div>
    </>
  );
}

function Tag({sample, decrypt}: {sample: Sample; decrypt: boolean}) {
  const [index, set] = useState(0);
  const { rows, sum } = sample.hash;
  const row = rows[index];
  return (
    <>
      <h3 className="heading">{decrypt ? "Verify the authentication tag" : "Authenticate the header and ciphertext"}</h3>
      <p className="muted text-sm">GHASH processes the header, ciphertext and their two bit lengths in order. Each section fills its last block with zeros for this calculation only. H is the result of encrypting 16 zero bytes with AES.</p>
      <Value name="Hash key H" bytes={sample.h.output}/>
      <div className="inset-box space-y-3 p-3">
        <label htmlFor="hash-row" className="flex flex-wrap items-center gap-3 text-sm font-bold">
          GHASH step
          <select className="field w-auto!" id="hash-row" value={index} onChange={e => set(Number(e.target.value))}>
            {rows.map((r, i) => <option key={i} value={i}>{i + 1} / {rows.length} · {r.label}</option>)}
          </select>
        </label>
        <p className="muted text-xs">Start at zero. XOR the previous value with this block, then multiply by H in the GCM field.</p>
        <Value name="Previous value" bytes={row.before}/>
        <Value name={row.label} bytes={row.block}/>
        <Value name="Updated value" bytes={row.result} accent/>
      </div>
      <p className="muted text-sm">XOR the final GHASH value with the tag mask, AES(J₀), to get a 128-bit tag.</p>
      <Value name="Final GHASH" bytes={sum}/>
      <Value name="⊕ Tag mask" bytes={sample.mask.output}/>
      <Value name={decrypt ? "Verified tag" : "Authentication tag"} bytes={sample.tag} accent/>
      {decrypt && <p className="flex items-center gap-2 text-sm font-bold text-teal-800 dark:text-teal-300">
        <BadgeCheck size={18}/>Web Crypto accepted the tag. If verification fails, the browser withholds the message.
      </p>}
    </>
  );
}

export default function Stages({ sample: s, recovered, stage, block, setBlock, reverse, busy }: Props & {
  stage: Stage; block: number; setBlock: (i: number) => void; reverse: () => void; busy: boolean;
}) {
  const decrypt = recovered !== null;
  const shared = {sample: s, block, set: setBlock};
  switch (stage) {
    case "Inputs": return (
      <>
        <h3 className="heading">{decrypt ? "Read the protected sample" : "Prepare the practice bytes"}</h3>
        <p className="muted text-sm">{decrypt
          ? "Decryption uses the original key, nonce, public header, ciphertext and tag. The browser authenticates the sample before releasing any text."
          : "Text becomes UTF-8 bytes. The optional header stays readable and is authenticated as additional data (AAD). Each run generates a fresh classroom key and nonce."}</p>
        <Value name={decrypt ? "Ciphertext" : "Message · UTF-8"} bytes={decrypt ? s.cipher : s.message} accent/>
        <Value name="Public header · AAD" bytes={s.header}/>
        <Value name="Practice key · 256 bits" bytes={s.key}/>
        <Value name="Nonce · 96 bits" bytes={s.nonce}/>
        {decrypt && <Value name="Received tag" bytes={s.tag}/>}
        <p className="muted text-sm">In a .clyr file, AES protects the metadata and classical layer output. CipherLayer derives the key from your password and uses the public file header as AAD.</p>
      </>
    );
    case "Counter": return <Counter {...shared}/>;
    case "AES rounds": return <Rounds {...shared}/>;
    case "XOR": return <Combine {...shared} decrypt={decrypt}/>;
    case "Tag": return <Tag sample={s} decrypt={decrypt}/>;
    case "Result": return (
      <>
        <h3 className="heading">{decrypt ? "The original message is back" : "The protected sample"}</h3>
        <div className="flex items-center gap-2 text-sm font-bold text-teal-800 dark:text-teal-300">
          <Check size={18}/>{decrypt ? "Tag verified and all message bytes restored." : "The ciphertext and tag match Web Crypto byte for byte."}
        </div>
        {decrypt ? <>
          <Value name="Authenticated message bytes" bytes={s.message}/>
          <div className="hint"><p className="micro mb-1">Restored UTF-8 text</p>
            <p dir="auto" data-testid="aes-restored" className="whitespace-pre-wrap font-mono text-lg font-bold">{recovered}</p></div>
        </> : <>
          <Value name="Nonce" bytes={s.nonce}/>
          <Value name="Public header" bytes={s.header}/>
          <Value name="Ciphertext" bytes={s.cipher} accent/>
          <Value name="Authentication tag" bytes={s.tag}/>
        </>}
        <button type="button" disabled={busy} onClick={reverse} className="primary">
          {busy ? "Verifying…" : decrypt ? "Replay encryption" : "Decrypt this sample"}<ArrowRight size={16}/>
        </button>
      </>
    );
  }
}
