"use client";

/** Interrupteur accessible — `role="switch"`, pilotable au clavier. */
export function ConsentSwitch({
  checked,
  disabled = false,
  onChange,
  labelId,
  describedById,
}: {
  checked: boolean;
  disabled?: boolean;
  onChange: (next: boolean) => void;
  labelId: string;
  describedById?: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-labelledby={labelId}
      aria-describedby={describedById}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      /* 44px de haut de zone tactile, obtenu par un remplissage vertical : la
         piste elle-même reste fine (22px) sans que la cible ne le soit. */
      className="group relative flex h-[44px] w-[44px] flex-none cursor-pointer items-center justify-end disabled:cursor-not-allowed disabled:opacity-45"
    >
      <span
        aria-hidden
        className={
          "relative block h-[22px] w-[40px] rounded-pill transition-colors duration-200 motion-reduce:transition-none " +
          (checked ? "bg-accent" : "bg-white/20")
        }
      >
        <span
          className={
            "absolute top-[3px] block h-[16px] w-[16px] rounded-full transition-[translate,background-color] duration-200 motion-reduce:transition-none " +
            "left-[3px] " + (checked ? "translate-x-[18px] bg-accent-ink" : "bg-white")
          }
        />
      </span>
    </button>
  );
}

