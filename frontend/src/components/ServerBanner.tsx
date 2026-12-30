import { useServerStatus } from "../hooks/useServerStatus";

/** Shows a message only while the backend is waking up or unreachable. */
export default function ServerBanner() {
  const { status, error, retry } = useServerStatus();

  if (status === "waking") {
    return (
      <div role="status" className="border-b border-amber-300 bg-amber-50 px-4 py-2 text-center text-sm text-amber-900 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-200">
        Waking up the server… the free hosting sleeps when idle, so the first request can take up to a minute.
      </div>
    );
  }

  if (status === "error") {
    return (
      <div role="alert" className="border-b border-red-300 bg-red-50 px-4 py-2 text-center text-sm text-red-900 dark:border-red-800 dark:bg-red-950 dark:text-red-200">
        {error ?? "The server is not reachable."}{" "}
        <button type="button" onClick={retry} className="font-semibold underline underline-offset-2">
          Try again
        </button>
      </div>
    );
  }

  return null;
}
