import { HONEYPOT_FIELD } from "@/lib/formGuard";

/** The hidden trap field for the public forms. Off-screen, out of the tab order. */
export function Honeypot({ id }: { id: string }) {
  return (
    <div
      aria-hidden="true"
      style={{ position: "absolute", left: "-10000px", width: 1, height: 1, overflow: "hidden" }}
    >
      <label htmlFor={id}>Leave this empty</label>
      <input id={id} name={HONEYPOT_FIELD} type="text" tabIndex={-1} autoComplete="off" />
    </div>
  );
}
