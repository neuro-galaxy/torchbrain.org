import { useState } from "react";
import { CheckIcon, CopyIcon } from "./Icons";

/** A shell command in a hairline box, with a copy button. */
function CopyCommand({
  command,
  className = "",
}: {
  command: string;
  className?: string;
}) {
  const [copied, setCopied] = useState(false);

  const copy = () => {
    navigator.clipboard?.writeText(command).then(
      () => {
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      },
      () => {},
    );
  };

  return (
    <div
      className={`inline-flex h-11 max-w-full items-center rounded-[10px] border-2 border-ink bg-[#f8f8f8] font-mono text-[14px] ${className}`}
    >
      <code className="truncate pr-3 pl-4">
        <span className="text-faint select-none">$ </span>
        {command}
      </code>
      <button
        type="button"
        onClick={copy}
        aria-label={copied ? "Copied" : "Copy command"}
        title="Copy"
        className="flex h-full shrink-0 cursor-pointer items-center rounded-r-[8px] border-l-2 border-ink px-3 text-mute transition-colors hover:bg-white hover:text-ink"
      >
        {copied ? <CheckIcon /> : <CopyIcon />}
      </button>
    </div>
  );
}

export default CopyCommand;
