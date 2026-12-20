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
      className={`inline-flex h-11 max-w-full items-center rounded-md border border-[#cfd3d9] bg-white font-mono text-[14px] ${className}`}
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
        className="flex h-full shrink-0 cursor-pointer items-center border-l border-[#cfd3d9] px-3 text-mute transition-colors hover:bg-wash hover:text-ink"
      >
        {copied ? <CheckIcon /> : <CopyIcon />}
      </button>
    </div>
  );
}

export default CopyCommand;
