import {
  DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors, type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext, arrayMove, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { createItem, move, presetItems, removeAt, type ChainItem } from "../lib/chain";
import type { Cipher } from "../lib/types";

interface Props {
  ciphers: Cipher[];
  value: ChainItem[];
  onChange: (items: ChainItem[]) => void;
  max: number;
  disabled?: boolean;
}

interface RowProps {
  item: ChainItem;
  index: number;
  total: number;
  cipher: Cipher | undefined;
  disabled?: boolean;
  onUp: () => void;
  onDown: () => void;
  onRemove: () => void;
}

function Row({ item, index, total, cipher, disabled, onUp, onDown, onRemove }: RowProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: item.id, disabled });
  const name = cipher?.display_name ?? item.name;
  const btn = "rounded-md px-2 py-1 text-sm hover:bg-slate-200 disabled:opacity-30 dark:hover:bg-slate-800";
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={`flex items-center gap-2 rounded-xl border bg-white px-3 py-2 dark:bg-slate-900 ${isDragging ? "z-10 border-indigo-500 shadow-lg" : "border-slate-300 dark:border-slate-700"}`}
    >
      <button
        type="button"
        {...attributes}
        {...listeners}
        disabled={disabled}
        aria-label={`Drag to reorder step ${index + 1}: ${name}`}
        className="cursor-grab touch-none rounded-md px-1 text-slate-400 hover:text-slate-700 active:cursor-grabbing dark:hover:text-slate-200"
      >
        <span aria-hidden="true">⋮⋮</span>
      </button>
      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-indigo-100 text-xs font-bold text-indigo-800 dark:bg-indigo-950 dark:text-indigo-200">
        {index + 1}
      </span>
      <span className="min-w-0 flex-1 truncate font-medium">{name}</span>
      <button type="button" className={btn} onClick={onUp} disabled={disabled || index === 0} aria-label={`Move ${name} up`}>↑</button>
      <button type="button" className={btn} onClick={onDown} disabled={disabled || index === total - 1} aria-label={`Move ${name} down`}>↓</button>
      <button type="button" className={`${btn} text-red-700 dark:text-red-300`} onClick={onRemove} disabled={disabled} aria-label={`Remove ${name}`}>✕</button>
    </li>
  );
}

export default function CipherChainBuilder({ ciphers, value, onChange, max, disabled }: Props) {
  const fileCiphers = ciphers.filter((c) => c.file_mode);
  const byName = new Map(ciphers.map((c) => [c.name, c]));
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  function onDragEnd(e: DragEndEvent) {
    const { active, over } = e;
    if (!over || active.id === over.id) return;
    const from = value.findIndex((i) => i.id === active.id);
    const to = value.findIndex((i) => i.id === over.id);
    if (from >= 0 && to >= 0) onChange(arrayMove(value, from, to));
  }

  const full = value.length >= max;
  return (
    <fieldset disabled={disabled} className="min-w-0">
      <legend className="mb-1 text-sm font-medium">Cipher chain</legend>
      <p className="mb-3 text-sm text-slate-500 dark:text-slate-400">
        Your file passes through these classical ciphers from top to bottom, then through AES-256-GCM. Drag to reorder (or use the arrows).
      </p>

      {value.length === 0 ? (
        <p className="rounded-xl border border-dashed border-slate-300 px-4 py-6 text-center text-sm text-slate-500 dark:border-slate-700 dark:text-slate-400">
          No ciphers yet. Add at least one below.
        </p>
      ) : (
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
          <SortableContext items={value.map((i) => i.id)} strategy={verticalListSortingStrategy}>
            <ol className="space-y-2" aria-label="Cipher chain steps">
              {value.map((item, index) => (
                <Row
                  key={item.id}
                  item={item}
                  index={index}
                  total={value.length}
                  cipher={byName.get(item.name)}
                  disabled={disabled}
                  onUp={() => onChange(move(value, index, index - 1))}
                  onDown={() => onChange(move(value, index, index + 1))}
                  onRemove={() => onChange(removeAt(value, index))}
                />
              ))}
            </ol>
          </SortableContext>
        </DndContext>
      )}

      <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Add a cipher">
        {fileCiphers.map((c) => (
          <button
            key={c.name}
            type="button"
            title={c.description}
            disabled={full}
            onClick={() => onChange([...value, createItem(c.name)])}
            className="rounded-full border border-slate-300 px-3 py-1 text-sm hover:border-indigo-400 hover:bg-indigo-50 disabled:opacity-40 dark:border-slate-700 dark:hover:bg-indigo-950"
          >
            + {c.display_name}
          </button>
        ))}
      </div>
      {full && <p className="mt-2 text-sm text-amber-700 dark:text-amber-300">Maximum of {max} ciphers reached.</p>}

      <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
        <span className="text-slate-500 dark:text-slate-400">Presets:</span>
        <button type="button" className="font-medium text-indigo-700 underline dark:text-indigo-300" onClick={() => onChange(presetItems("recommended", ciphers, max))}>
          Recommended mix
        </button>
        <button type="button" className="font-medium text-indigo-700 underline dark:text-indigo-300" onClick={() => onChange(presetItems("all", ciphers, max))}>
          All five
        </button>
        <button type="button" className="font-medium text-slate-600 underline dark:text-slate-300" onClick={() => onChange([])}>
          Clear
        </button>
      </div>
    </fieldset>
  );
}
