"use client";

import { useActionState } from "react";
import { suggestFixAction, type FixState } from "./actions";

export default function SuggestFixButton({ callId }: { callId: string }) {
  const initialState: FixState = { error: null };
  const [state, action, pending] = useActionState(
    suggestFixAction.bind(null, callId),
    initialState,
  );

  return (
    <div>
      <form action={action}>
        <button type="submit" disabled={pending} className="btn-primary">
          {pending ? "Asking the model…" : "Suggest a fix"}
        </button>
      </form>
      {state.error && (
        <p role="alert" className="mt-2 text-sm text-red-700">
          {state.error}
        </p>
      )}
    </div>
  );
}
