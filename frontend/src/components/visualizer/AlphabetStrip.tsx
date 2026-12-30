const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");

interface Props {
  inputValue: number;
  outputValue: number;
  caption: string;
}

/** The alphabet with the current input letter and result highlighted, so the "shift" is visible. */
export default function AlphabetStrip({ inputValue, outputValue, caption }: Props) {
  return (
    <figure aria-hidden="true">
      <div className="flex flex-wrap gap-1">
        {ALPHABET.map((ch, i) => {
          const isIn = i === inputValue;
          const isOut = i === outputValue;
          return (
            <span
              key={ch}
              className={[
                "flex h-8 w-8 flex-col items-center justify-center rounded-md border font-mono text-sm leading-none",
                isIn && isOut
                  ? "border-emerald-600 bg-emerald-200 font-bold dark:bg-emerald-800"
                  : isIn
                    ? "border-indigo-600 bg-indigo-200 font-bold dark:bg-indigo-800"
                    : isOut
                      ? "border-emerald-600 bg-emerald-200 font-bold dark:bg-emerald-800"
                      : "border-slate-200 dark:border-slate-700",
              ].join(" ")}
            >
              {ch}
              <span className="text-[9px] text-slate-500 dark:text-slate-400">{i}</span>
            </span>
          );
        })}
      </div>
      <figcaption className="mt-2 text-sm text-slate-600 dark:text-slate-300">
        <span className="mr-3"><span className="mr-1 inline-block h-3 w-3 rounded bg-indigo-300 align-middle dark:bg-indigo-700" />input</span>
        <span className="mr-3"><span className="mr-1 inline-block h-3 w-3 rounded bg-emerald-300 align-middle dark:bg-emerald-700" />result</span>
        {caption}
      </figcaption>
    </figure>
  );
}
