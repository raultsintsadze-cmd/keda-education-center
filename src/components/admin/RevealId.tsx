"use client";

import { useState, useTransition } from "react";

export function RevealId({ masked, reveal }: { masked: string; reveal: () => Promise<string | null> }) {
  const [value, setValue] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <span className="font-mono tabular-nums" data-testid="personal-id">{value ?? masked}</span>
      {!value && (
        <button
          type="button"
          className="btn btn-ghost min-h-9 px-2 text-sm"
          disabled={pending}
          onClick={() => {
            if (!window.confirm("პირადი ნომრის ჩვენება ჩაიწერება აუდიტის ჟურნალში. გავაგრძელოთ?")) return;
            start(async () => setValue(await reveal()));
          }}
        >
          ჩვენება
        </button>
      )}
    </span>
  );
}
