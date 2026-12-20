import { useState } from "react";
import { CheckIcon, CopyIcon } from "./Icons";

function InstallCommand({
  command,
  className = "",
}: {
  command: string;
  className?: string;
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard?.writeText(command);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <button
      onClick={handleCopy}
      title="Copy to clipboard"
      className={`group flex cursor-pointer items-center gap-4 rounded-md border border-white/[0.12] bg-white/[0.04] py-2.5 pr-3.5 pl-4 font-mono text-[13px] text-gray-100 transition hover:border-white/20 hover:bg-white/[0.07] sm:text-sm ${className}`}
    >
      <span>
        <span className="text-gray-500 select-none">$ </span>
        {command}
      </span>
      <span className="text-gray-500 transition group-hover:text-gray-300">
        {copied ? (
          <CheckIcon className="size-4 text-arraydict" />
        ) : (
          <CopyIcon />
        )}
      </span>
    </button>
  );
}

export default InstallCommand;
