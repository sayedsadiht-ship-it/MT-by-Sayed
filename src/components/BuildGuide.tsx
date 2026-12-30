import { useState } from 'react';
import { Check, Copy, Download } from 'lucide-react';

interface BuildGuideProps {
  onDownloadZip: () => void;
  zipLoading: boolean;
}

function CommandBlock({ command }: { command: string }) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(command);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="mt-3 flex items-start justify-between gap-3 rounded-[10px] bg-[#13221d] px-4 py-3 font-mono text-[13px] text-[#e6f0ec]">
      <pre className="overflow-x-auto whitespace-pre-wrap break-all leading-relaxed">
        {command}
      </pre>
      <button
        type="button"
        onClick={handleCopy}
        aria-label="Copy command"
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[7px] border border-[#3a5c50] text-[#c7e1d5] transition-colors hover:bg-[#233d34] hover:text-white"
      >
        {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
      </button>
    </div>
  );
}

const SPECS = [
  { label: 'Application ID', value: 'com.mymoneytracker.app' },
  { label: 'Minimum Android', value: 'Android 7.0 (API 24)' },
  { label: 'Target Android', value: 'Android 15 (API 35)' },
  { label: 'Gradle & Kotlin', value: 'Gradle 8.9 · AGP 8.7.3 · Kotlin 2.0.21' },
  { label: 'Offline Storage', value: 'filesDir/money_tracker_data.json (atomic write)' },
  { label: 'Backup Export / Restore', value: 'Android Storage Access Framework (JSON)' },
  { label: 'Permissions Requested', value: 'None (zero internet permission)' },
  { label: 'Language & Currency', value: 'English UI · Bangladeshi Taka (৳) · Asia/Dhaka' },
];

export function BuildGuide({ onDownloadZip, zipLoading }: BuildGuideProps) {
  return (
    <section className="mx-auto max-w-[1000px] px-4 py-10 md:px-6">
      <div className="mb-10 flex flex-col justify-between gap-4 border-b border-[#dce5df] pb-6 md:flex-row md:items-end">
        <div>
          <h1 className="text-[28px] font-bold tracking-tight text-[#17221d] md:text-[34px] text-balance">
            APK Build Instructions
          </h1>
          <p className="mt-2 max-w-2xl text-[15px] leading-relaxed text-[#4f6057]">
            Download the project archive, then build an installable Android APK using Android Studio, the command line, or GitHub Actions.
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

      <div className="space-y-8">
        <div className="rounded-[16px] border border-[#dce5df] bg-white p-6">
          <h2 className="text-[20px] font-bold text-[#17221d]">
            1. Build with Android Studio (Recommended)
          </h2>
          <ol className="mt-4 list-decimal space-y-2.5 pl-5 text-[15px] leading-relaxed text-[#384941]">
            <li>Extract <span className="font-mono text-[13.5px]">MyMoneyTracker-Android.zip</span> to a folder on your computer.</li>
            <li>Open Android Studio (Ladybug or newer) and make sure Android SDK 35 is installed.</li>
            <li>Select <strong>File → Open</strong> and choose the extracted <span className="font-mono text-[13.5px]">MyMoneyTracker-Android</span> folder.</li>
            <li>Wait for Gradle Sync to finish downloading dependencies.</li>
            <li>Select <strong>Build → Build Bundle(s) / APK(s) → Build APK(s)</strong>.</li>
            <li>When the build finishes, click <strong>locate</strong> to find your APK at:</li>
          </ol>
          <CommandBlock command="app/build/outputs/apk/debug/app-debug.apk" />
        </div>

        <div className="rounded-[16px] border border-[#dce5df] bg-white p-6">
          <h2 className="text-[20px] font-bold text-[#17221d]">
            2. Create a Signed Release APK
          </h2>
          <ol className="mt-4 list-decimal space-y-2.5 pl-5 text-[15px] leading-relaxed text-[#384941]">
            <li>In Android Studio, select <strong>Build → Generate Signed Bundle / APK...</strong></li>
            <li>Choose <strong>APK</strong> and click <strong>Next</strong>.</li>
            <li>Click <strong>Create new...</strong> to create a keystore file and store the passwords safely.</li>
            <li>Select the <strong>release</strong> build variant and click <strong>Create</strong>.</li>
            <li>ProGuard rules keep all <span className="font-mono text-[13.5px]">@JavascriptInterface</span> storage bridge methods intact automatically.</li>
          </ol>
          <CommandBlock command="app/release/app-release.apk" />
        </div>

        <div className="rounded-[16px] border border-[#dce5df] bg-white p-6">
          <h2 className="text-[20px] font-bold text-[#17221d]">
            3. Build from Command Line or GitHub Actions
          </h2>
          <p className="mt-3 text-[15px] leading-relaxed text-[#384941]">
            With JDK 17, Gradle 8.9, and <span className="font-mono text-[13.5px]">ANDROID_HOME</span> pointing to Android SDK 35, run:
          </p>
          <CommandBlock command="gradle assembleDebug" />
          <p className="mt-5 text-[15px] leading-relaxed text-[#384941]">
            If you do not have Android Studio installed, upload the extracted folder to a new GitHub repository. The included <span className="font-mono text-[13.5px]">.github/workflows/build-apk.yml</span> workflow builds the APK automatically and provides <span className="font-mono text-[13.5px]">MyMoneyTracker-debug-apk</span> under the <strong>Actions</strong> tab.
          </p>
        </div>

        <div className="rounded-[16px] border border-[#dce5df] bg-white p-6">
          <h2 className="text-[20px] font-bold text-[#17221d]">
            4. Install on an Android Phone
          </h2>
          <ol className="mt-4 list-decimal space-y-2.5 pl-5 text-[15px] leading-relaxed text-[#384941]">
            <li>Transfer <span className="font-mono text-[13.5px]">app-debug.apk</span> (or signed <span className="font-mono text-[13.5px]">app-release.apk</span>) to your Android phone via USB, email, or cloud drive.</li>
            <li>Open the APK file from your phone’s <strong>Files</strong> app.</li>
            <li>If prompted, enable <strong>Install unknown apps</strong> for your file manager.</li>
            <li>Tap <strong>Install</strong>, then open <strong>My Money Tracker</strong>.</li>
          </ol>
        </div>

        <div className="overflow-hidden rounded-[16px] border border-[#dce5df] bg-white">
          <div className="border-b border-[#dce5df] px-6 py-4">
            <h2 className="text-[18px] font-bold text-[#17221d]">Project Specifications</h2>
          </div>
          <div className="divide-y divide-[#e7ece8]">
            {SPECS.map((row) => (
              <div
                key={row.label}
                className="flex flex-col gap-1 px-6 py-3.5 sm:flex-row sm:items-center sm:justify-between"
              >
                <span className="text-[14px] font-medium text-[#52645a]">{row.label}</span>
                <span className="font-mono text-[13px] text-[#17221d]">{row.value}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
