import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Search } from "lucide-react";
import CaesarPanel from "../components/lab/CaesarPanel";
import FrequencyPanel from "../components/lab/FrequencyPanel";
import HillPanel from "../components/lab/HillPanel";
import TranspositionPanel from "../components/lab/TranspositionPanel";
import VigenerePanel from "../components/lab/VigenerePanel";
import Workbench from "../components/lab/Workbench";
import PageTitle from "../components/PageTitle";
import { useAsync } from "../hooks/useAsync";
import { useServerStatus } from "../hooks/useServerStatus";
import { api, errorMessage } from "../lib/api";
import { ATTACKS, isAttackId, lettersOnly, type AttackId } from "../lib/lab";
import type { Generated } from "../lib/lab-types";

async function loadLab() {
  const [samples, config] = await Promise.all([api.lab.samples(), api.ciphers()]);
  return { samples: samples.samples, ciphers: config.ciphers };
}

function LabTool({ samples, ciphers }: Awaited<ReturnType<typeof loadLab>>) {
  const [params, setParams] = useSearchParams();
  const attack: AttackId = isAttackId(params.get("attack")) ? (params.get("attack") as AttackId) : "frequency";

  const [ciphertext, setCiphertext] = useState("");
  const [generated, setGenerated] = useState<Generated | null>(null);

  // The generated example stays "current" only while the ciphertext box still holds exactly its ciphertext.
  const current = generated && lettersOnly(ciphertext) === generated.ciphertext ? generated : null;

  function openAttack(id: AttackId) {
    setParams(id === "frequency" ? {} : { attack: id }, { replace: true });
  }

  return (
    <div className="space-y-6">
      <Workbench
        samples={samples}
        ciphers={ciphers}
        ciphertext={ciphertext}
        onCiphertext={setCiphertext}
        generated={current}
        onGenerated={setGenerated}
        onOpenAttack={openAttack}
      />

      <section aria-labelledby="attack-heading">
        <h2 id="attack-heading" className="heading mb-3">2. Choose an attack</h2>
        <div className="segmented mb-4 flex-wrap" role="group" aria-label="Attacks">
          {ATTACKS.map((a) => (
            <button key={a.id} type="button" aria-pressed={attack === a.id} onClick={() => openAttack(a.id)}>
              {a.label}
            </button>
          ))}
        </div>

        <div role="region" aria-label={`${ATTACKS.find((a) => a.id === attack)?.label} attack`}>
          {attack === "frequency" && <FrequencyPanel ciphertext={ciphertext} />}
          {attack === "caesar" && <CaesarPanel ciphertext={ciphertext} />}
          {attack === "vigenere" && <VigenerePanel ciphertext={ciphertext} />}
          {attack === "hill" && <HillPanel ciphertext={ciphertext} generated={current} />}
          {attack === "transposition" && <TranspositionPanel ciphertext={ciphertext} />}
        </div>
      </section>
    </div>
  );
}

export default function Cryptanalysis() {
  const { status, retry } = useServerStatus();
  const { data, error, loading, reload } = useAsync(loadLab, [], status === "ready");

  return (
    <>
      <PageTitle icon={Search} title="Cryptanalysis Lab">
        Break the classical ciphers yourself. Generate some ciphertext, then attack it with frequency analysis, brute force, or known-plaintext algebra.
      </PageTitle>

      <p className="hint mb-6">
        <strong>Why this matters:</strong> every attack here works on the classical ciphers in their plain A–Z form. Your encrypted files are also
        protected by <strong>AES-256-GCM</strong>, which none of these attacks can touch. That is exactly why modern encryption is needed.
      </p>

      {status === "checking" || status === "waking" ? (
        <p className="muted">Connecting to the server…</p>
      ) : status === "error" ? (
        <p role="alert" className="error-box">
          The server is not reachable. <button type="button" className="font-bold underline" onClick={retry}>Try again</button>
        </p>
      ) : loading ? (
        <p className="muted">Loading…</p>
      ) : error ? (
        <p role="alert" className="error-box">
          {errorMessage(error)} <button type="button" className="font-bold underline" onClick={reload}>Retry</button>
        </p>
      ) : data ? (
        <LabTool {...data} />
      ) : null}
    </>
  );
}
