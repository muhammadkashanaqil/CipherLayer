import Card from "./Card";

interface Props {
  title: string;
  phase: string;
  description: string;
}

export default function ComingSoon({ title, phase, description }: Props) {
  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="mb-4 text-3xl font-bold tracking-tight">{title}</h1>
      <Card>
        <p className="mb-3 inline-block rounded-full bg-indigo-100 px-3 py-1 text-xs font-semibold text-indigo-800 dark:bg-indigo-950 dark:text-indigo-200">
          Coming in {phase}
        </p>
        <p className="text-slate-600 dark:text-slate-300">{description}</p>
      </Card>
    </div>
  );
}
