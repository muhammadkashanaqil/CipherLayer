import type { Trace } from "../../lib/trace";
import HillView from "./HillView";
import PlayfairView from "./PlayfairView";
import ShiftView from "./ShiftView";
import TranspositionView from "./TranspositionView";

/** Picks the right visualisation for the cipher in the trace. */
export default function TraceView({ trace, index }: { trace: Trace; index: number }) {
  switch (trace.cipher) {
    case "caesar":
    case "vigenere":
    case "autokey":
      return <ShiftView trace={trace} index={index} />;
    case "playfair":
      return <PlayfairView trace={trace} index={index} />;
    case "hill":
      return <HillView trace={trace} index={index} />;
    case "transposition":
      return <TranspositionView trace={trace} index={index} />;
  }
}
