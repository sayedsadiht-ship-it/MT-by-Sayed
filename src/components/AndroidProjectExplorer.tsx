import { useMemo, useState } from 'react';
import { Check, Copy, Download, FileCode2, Folder } from 'lucide-react';
import { ANDROID_PROJECT_FILES, type AndroidProjectFile } from '../data/androidProjectFiles';
import { downloadSingleProjectFile } from '../utils/zipBuilder';

interface AndroidProjectExplorerProps {
  onDownloadZip: () => void;
  zipLoading: boolean;
}

export function AndroidProjectExplorer({
  onDownloadZip,
  zipLoading,
}: AndroidProjectExplorerProps) {
  const [selectedPath, setSelectedPath] = useState<string>(
    'app/src/main/java/com/mymoneytracker/app/MainActivity.kt'
  );
  const [copied, setCopied] = useState(false);

  const groupedFolders = useMemo(() => {
    const groups = new Map<string, AndroidProjectFile[]>();
    for (const file of ANDROID_PROJECT_FILES) {
      const existing = groups.get(file.folder) || [];
      existing.push(file);
      groups.set(file.folder, existing);
    }
    return Array.from(groups.entries());
  }, []);

  const activeFile = useMemo(
    () => ANDROID_PROJECT_FILES.find((f) => f.path === selectedPath) || ANDROID_PROJECT_FILES[0],
    [selectedPath]
  );

  const lines = useMemo(() => activeFile.content.split('\n'), [activeFile]);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(activeFile.content);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  return (
    <section className="mx-auto max-w-[1200px] px-4 py-10 md:px-6">
      <div className="mb-8 flex flex-col justify-between gap-4 border-b border-[#dce5df] pb-6 md:flex-row md:items-end">
        <div>
          <h1 className="text-[28px] font-bold tracking-tight text-[#17221d] md:text-[34px] text-balance">
            Complete Android Studio Project
          </h1>
          <p className="mt-2 max-w-2xl text-[15px] leading-relaxed text-[#4f6057]">
            {ANDROID_PROJECT_FILES.length} source, resource, Gradle, and CI files ready to open in Android Studio or build via command line and GitHub Actions.
          </p>
        </div>
        <button
          type="button"
          onClick={onDownloadZip}
          disabled={zipLoading}
          className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-[10px] bg-[#173f35] px-5 text-[14px] font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-60 whitespace-nowrap"
        >
          <Download className="h-4 w-4" />
          <span>{zipLoading ? 'Packaging ZIP...' : 'Download Full ZIP'}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[310px_minmax(0,1fr)] lg:items-start">
        <aside className="rounded-[16px] border border-[#dce5df] bg-white p-4">
          <div className="mb-3 flex items-center justify-between text-[13px] font-semibold text-[#17221d]">
            <span>MyMoneyTracker-Android</span>
            <span className="font-normal text-[#63746b] tabular-nums">
              {ANDROID_PROJECT_FILES.length} files
            </span>
          </div>

          <div className="max-h-[620px] space-y-4 overflow-y-auto pr-1">
            {groupedFolders.map(([folder, files]) => (
              <div key={folder}>
                <div className="mb-1.5 flex items-center gap-1.5 px-2 text-[12px] font-medium text-[#607168]">
                  <Folder className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{folder}</span>
                </div>
                <div className="space-y-0.5">
                  {files.map((file) => {
                    const isSelected = file.path === activeFile.path;
                    return (
                      <button
                        key={file.path}
                        type="button"
                        onClick={() => {
                          setSelectedPath(file.path);
                          setCopied(false);
                        }}
                        className={`flex w-full items-center gap-2 rounded-[8px] px-2.5 py-2 text-left text-[13px] transition-colors ${
                          isSelected
                            ? 'bg-[#173f35] font-semibold text-white'
                            : 'text-[#2b3b34] hover:bg-[#eef3ef]'
                        }`}
                      >
                        <FileCode2
                          className={`h-3.5 w-3.5 shrink-0 ${
                            isSelected ? 'text-[#c7e1d5]' : 'text-[#6a7b72]'
                          }`}
                        />
                        <span className="truncate">{file.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </aside>

        <div className="overflow-hidden rounded-[16px] border border-[#dce5df] bg-white">
          <div className="flex flex-col justify-between gap-3 border-b border-[#dce5df] bg-[#f8faf8] px-5 py-4 sm:flex-row sm:items-center">
            <div className="min-w-0">
              <div className="truncate font-mono text-[13px] font-semibold text-[#17221d]">
                {activeFile.path}
              </div>
              <p className="mt-1 text-[13px] text-[#56675e]">
                {activeFile.description}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex h-9 items-center gap-1.5 rounded-[8px] border border-[#cbd8d0] bg-white px-3.5 text-[13px] font-semibold text-[#173f35] transition-colors hover:bg-[#eef3ef] whitespace-nowrap"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-[#16834b]" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copied ? 'Copied' : 'Copy'}</span>
              </button>
              <button
                type="button"
                onClick={() => downloadSingleProjectFile(activeFile)}
                className="inline-flex h-9 items-center gap-1.5 rounded-[8px] border border-[#cbd8d0] bg-white px-3.5 text-[13px] font-semibold text-[#173f35] transition-colors hover:bg-[#eef3ef] whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Save</span>
              </button>
            </div>
          </div>

          <div className="max-h-[620px] overflow-auto bg-[#13221d] p-4 font-mono text-[12.5px] leading-[1.65] text-[#e6f0ec]">
            <table className="w-full border-collapse">
              <tbody>
                {lines.map((line, index) => (
                  <tr key={index}>
                    <td className="select-none pr-4 text-right align-top text-[#6d8c80] tabular-nums">
                      {index + 1}
                    </td>
                    <td className="whitespace-pre align-top">{line || ' '}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </section>
  );
}
