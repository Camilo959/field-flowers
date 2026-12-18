interface Props {
  muted: boolean;
  muteLabel: string;
  unmuteLabel: string;
  onToggle: () => void;
}

export function MuteButton({ muted, muteLabel, unmuteLabel, onToggle }: Props) {
  return (
    <button
      type="button"
      aria-pressed={muted}
      onClick={onToggle}
      className="absolute bottom-5 right-5 cursor-pointer portrait:bottom-auto portrait:top-5 font-body text-[0.75rem] uppercase tracking-[0.14em] text-(--c-ink) opacity-60 outline-none transition-opacity duration-300 [text-shadow:0_1px_10px_var(--c-shade)] hover:opacity-100 focus-visible:underline focus-visible:opacity-100"
    >
      {muted ? unmuteLabel : muteLabel}
    </button>
  );
}
