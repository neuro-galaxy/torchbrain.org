import { useState } from "react";

function InstallCommand({
  command,
  className = "",
}: {
  command: string;
  className?: string;
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(command);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <button
      onClick={handleCopy}
      title="Click to copy"
      className={`flex items-center gap-4 font-mono text-sm md:text-base px-6 sm:px-12 py-3 bg-white/5 border border-white/10 rounded-md cursor-pointer hover:bg-white/10 transition ${className}`}
    >
      {command}
      <i
        className={`${copied ? "fa-solid fa-check text-green-400" : "fa-regular fa-copy"} text-gray-400`}
      ></i>
    </button>
  );
}

export default InstallCommand;
