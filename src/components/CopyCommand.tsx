import { useState } from "react";
import { CheckIcon, CopyIcon } from "./Icons";

/** A shell command with a copy button. */
function CopyCommand({
  command,
  className = "",
}: {
  command: string;
  className?: string;
}) {
  const [copied, setCopied] = useState(false);

  const copy = () => {
    navigator.clipboard?.writeText(command);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <button
      type="button"
      onClick={copy}
      aria-label={`Copy: ${command}`}
      className={`group inline-flex cursor-pointer items-center gap-4 text-left rounded-md max-w-full border border-hair bg-bg2 py-2.5 pr-3.5 pl-4 font-mono text-[12.5px] text-ink transition-colors hover:border-white/20 ${className}`}
    >
      <span className="min-w-0 break-words">
        <span className="text-ink3 select-none">$ </span>
        {command}
      </span>
      <span
        className={`transition-colors ${copied ? "text-arraydict" : "text-ink3 group-hover:text-ink2"}`}
      >
        {copied ? <CheckIcon /> : <CopyIcon />}
      </span>
    </button>
  );
}

export default CopyCommand;
