"use client";

import { useRef, useState } from "react";
import { utf16ToCp } from "@/lib/text-ops";
import { Modal } from "./modal";
import { Button, Input } from "./ui";

export type SpanValue = { start: number; end: number };

/**
 * Start/end inputs for a character span, with a "Pick from text" helper:
 * select the passage in the content and its code point positions are filled in.
 * With `single`, picks one position (the cursor) instead of a range.
 */
export function SpanFields({
  value,
  onChange,
  content,
  single,
}: {
  value: SpanValue;
  onChange: (value: SpanValue) => void;
  content: string | undefined;
  single?: boolean;
}) {
  const [picking, setPicking] = useState(false);
  const num = (v: string) => Math.max(0, Number.parseInt(v, 10) || 0);

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Input
        type="number"
        min={0}
        className="w-28"
        aria-label={single ? "Position" : "Start"}
        value={value.start}
        onChange={(e) => onChange({ start: num(e.target.value), end: single ? num(e.target.value) : value.end })}
      />
      {!single && (
        <>
          <span className="text-zinc-400">to</span>
          <Input
            type="number"
            min={0}
            className="w-28"
            aria-label="End"
            value={value.end}
            onChange={(e) => onChange({ ...value, end: num(e.target.value) })}
          />
        </>
      )}
      <Button size="sm" onClick={() => setPicking(true)} disabled={!content}>
        Pick from text
      </Button>
      {content !== undefined && !single && value.end > value.start && (
        <span className="max-w-md truncate text-sm text-zinc-600">
          “{Array.from(content).slice(value.start, value.end).join("")}”
        </span>
      )}
      <Modal open={picking} onClose={() => setPicking(false)} title={single ? "Pick a position" : "Pick a span"} wide>
        <Picker
          content={content ?? ""}
          single={single}
          onPick={(span) => {
            onChange(span);
            setPicking(false);
          }}
        />
      </Modal>
    </div>
  );
}

function Picker({
  content,
  single,
  onPick,
}: {
  content: string;
  single?: boolean;
  onPick: (span: SpanValue) => void;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const [selection, setSelection] = useState<SpanValue | null>(null);

  const read = () => {
    const el = ref.current;
    if (!el) return;
    const start = utf16ToCp(content, el.selectionStart);
    const end = utf16ToCp(content, el.selectionEnd);
    setSelection({ start, end: single ? start : end });
  };

  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-zinc-600">
        {single ? "Click where the marker goes." : "Select the passage with the mouse or keyboard."}
      </p>
      <textarea
        ref={ref}
        readOnly
        value={content}
        onSelect={read}
        onClick={read}
        onKeyUp={read}
        className="h-[50vh] w-full rounded-md border border-zinc-300 p-3 text-base leading-relaxed"
      />
      <div className="flex items-center justify-between gap-3">
        <span className="text-sm text-zinc-600">
          {selection
            ? single
              ? `Position ${selection.start}`
              : `Characters ${selection.start}–${selection.end} (${selection.end - selection.start})`
            : "Nothing selected"}
        </span>
        <Button
          variant="primary"
          disabled={!selection || (!single && selection.end <= selection.start)}
          onClick={() => selection && onPick(selection)}
        >
          Use {single ? "position" : "selection"}
        </Button>
      </div>
    </div>
  );
}
