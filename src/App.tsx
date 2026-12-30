/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState } from 'react';
import { ArrowRight, Download } from 'lucide-react';
import { AndroidProjectExplorer } from './components/AndroidProjectExplorer';
import { BuildGuide } from './components/BuildGuide';
import { MoneyTrackerPreview } from './components/MoneyTrackerPreview';
import { ANDROID_PROJECT_FILES } from './data/androidProjectFiles';
import { downloadAndroidProjectZip } from './utils/zipBuilder';

type ViewMode = 'preview' | 'project' | 'guide';

const PRESERVED_FEATURES = [
  {
    title: 'Balance & Summaries',
    detail: 'Total Available Balance, Total Added, and Total Spent formatted in Bangladeshi Taka (৳) with decimal-safe arithmetic.',
  },
  {
    title: 'Income & Expense Logging',
    detail: 'Quick Add Money panel with optional notes, plus Expense Entry across Fuel, House Rent, Electricity Bill, Groceries, and Mini Spends with insufficient-balance checks.',
  },
  {
    title: 'Filterable History',
    detail: 'Transaction History with All, Added, and Expense tabs plus Asia/Dhaka timestamps on every recorded entry.',
  },
  {
    title: 'Offline Storage & Backup',
    detail: 'Atomic internal file storage on Android that survives cache clears, paired with native JSON backup export and restore.',
  },
];

export default function App() {
  const [view, setView] = useState<ViewMode>('preview');
  const [zipLoading, setZipLoading] = useState(false);
  const [zipMessage, setZipMessage] = useState<string | null>(null);

  async function handleDownloadZip() {
    setZipLoading(true);
    setZipMessage(null);
    try {
      await downloadAndroidProjectZip();
      setZipMessage('Downloaded MyMoneyTracker-Android.zip');
      window.setTimeout(() => setZipMessage(null), 3200);
    } catch {
      setZipMessage('Could not generate ZIP file. Try again.');
    } finally {
      setZipLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#f4f7f5] text-[#17221d]">
      <header className="sticky top-0 z-30 border-b border-[#dce5df] bg-[#f4f7f5]/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between gap-4 px-4 md:gap-8 md:px-6">
          <button
            type="button"
            onClick={() => setView('preview')}
            className="font-display text-[17px] font-bold tracking-tight text-[#173f35] whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#198754]"
          >
            My Money Tracker
          </button>

          <nav
            aria-label="Primary"
            className="hidden items-center gap-6 text-[14px] font-medium text-[#52645a] md:flex"
          >
            <button
              type="button"
              onClick={() => setView('preview')}
              className={`border-b-2 py-1 transition-colors whitespace-nowrap shrink-0 ${
                view === 'preview'
                  ? 'border-[#173f35] text-[#173f35] font-semibold'
                  : 'border-transparent hover:text-[#173f35]'
              }`}
            >
              Live App
            </button>
            <button
              type="button"
              onClick={() => setView('project')}
              className={`border-b-2 py-1 transition-colors whitespace-nowrap shrink-0 ${
                view === 'project'
                  ? 'border-[#173f35] text-[#173f35] font-semibold'
                  : 'border-transparent hover:text-[#173f35]'
              }`}
            >
              Android Project
            </button>
            <button
              type="button"
              onClick={() => setView('guide')}
              className={`border-b-2 py-1 transition-colors whitespace-nowrap shrink-0 ${
                view === 'guide'
                  ? 'border-[#173f35] text-[#173f35] font-semibold'
                  : 'border-transparent hover:text-[#173f35]'
              }`}
            >
              Build Guide
            </button>
          </nav>

          <button
            type="button"
            onClick={handleDownloadZip}
            disabled={zipLoading}
            className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-[9px] bg-[#173f35] px-4 text-[13px] font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-60 whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            <span>{zipLoading ? 'Packaging...' : 'Download ZIP'}</span>
          </button>
        </div>

        <nav
          aria-label="Mobile sections"
          className="flex items-center justify-center gap-6 border-t border-[#e3ebe6] px-4 py-2 text-[13px] font-medium text-[#52645a] md:hidden"
        >
          <button
            type="button"
            onClick={() => setView('preview')}
            className={`whitespace-nowrap shrink-0 ${
              view === 'preview' ? 'font-bold text-[#173f35]' : ''
            }`}
          >
            Live App
          </button>
          <button
            type="button"
            onClick={() => setView('project')}
            className={`whitespace-nowrap shrink-0 ${
              view === 'project' ? 'font-bold text-[#173f35]' : ''
            }`}
          >
            Android Project
          </button>
          <button
            type="button"
            onClick={() => setView('guide')}
            className={`whitespace-nowrap shrink-0 ${
              view === 'guide' ? 'font-bold text-[#173f35]' : ''
            }`}
          >
            Build Guide
          </button>
        </nav>
      </header>

      {zipMessage && (
        <div
          role="status"
          className="mx-auto mt-4 max-w-[1200px] px-4 md:px-6"
        >
          <div className="rounded-[10px] border border-[#b9d9c8] bg-[#e9f5ef] px-4 py-2.5 text-[13px] font-medium text-[#173f35]">
            {zipMessage}
          </div>
        </div>
      )}

      <main>
        {view === 'preview' && (
          <section className="mx-auto max-w-[1200px] px-4 py-10 md:px-6 md:py-14">
            <div className="grid grid-cols-1 items-start gap-12 lg:grid-cols-[minmax(0,1fr)_420px] lg:gap-16">
              <div className="lg:pt-6">
                <p className="text-[13px] font-medium text-[#4f6057]">
                  Offline Android APK Project · Kotlin &amp; Gradle · API 24–35
                </p>

                <h1 className="font-display mt-3 max-w-xl text-[36px] font-bold leading-[1.12] tracking-tight text-[#17221d] md:text-[48px] text-balance">
                  My Money Tracker, ready for Android phones
                </h1>

                <p className="mt-5 max-w-xl text-[16px] leading-[1.65] text-[#46574f]">
                  Every screen, category, menu, and backup rule from your HTML money tracker has been converted into a complete, offline-first Android Studio project with native file storage, edge-to-edge layout insets, and zero network permissions.
                </p>

                <div className="mt-7 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={handleDownloadZip}
                    disabled={zipLoading}
                    className="inline-flex h-12 items-center justify-center gap-2 rounded-[10px] bg-[#198754] px-6 text-[14px] font-semibold text-white transition-opacity hover:opacity-95 disabled:opacity-60 whitespace-nowrap"
                  >
                    <Download className="h-4 w-4" />
                    <span>{zipLoading ? 'Packaging ZIP...' : 'Download Android Project'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setView('project')}
                    className="inline-flex h-12 items-center justify-center gap-2 rounded-[10px] border border-[#cbd8d0] bg-white px-5 text-[14px] font-semibold text-[#173f35] transition-colors hover:bg-[#edf2ee] whitespace-nowrap"
                  >
                    <span>Browse {ANDROID_PROJECT_FILES.length} files</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>

                <div className="mt-10 grid grid-cols-1 gap-x-8 gap-y-6 border-t border-[#dce5df] pt-8 sm:grid-cols-2">
                  {PRESERVED_FEATURES.map((item) => (
                    <div key={item.title}>
                      <h2 className="text-[15px] font-bold text-[#17221d]">
                        {item.title}
                      </h2>
                      <p className="mt-1.5 text-[14px] leading-relaxed text-[#52645a]">
                        {item.detail}
                      </p>
                    </div>
                  ))}
                </div>

                <div className="mt-10 flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-[#dce5df] pt-6 text-[13px] text-[#52645a] tabular-nums">
                  <span>Package: com.mymoneytracker.app</span>
                  <span>·</span>
                  <span>Permissions: None</span>
                  <span>·</span>
                  <button
                    type="button"
                    onClick={() => setView('guide')}
                    className="font-semibold text-[#173f35] underline underline-offset-4 hover:text-[#198754]"
                  >
                    Read APK build instructions
                  </button>
                </div>
              </div>

              <div>
                <MoneyTrackerPreview />
                <p className="mt-3 text-center text-[12px] text-[#5c6d64]">
                  Interactive offline preview · uses the same JSON backup format as the Android APK
                </p>
              </div>
            </div>
          </section>
        )}

        {view === 'project' && (
          <AndroidProjectExplorer
            onDownloadZip={handleDownloadZip}
            zipLoading={zipLoading}
          />
        )}

        {view === 'guide' && (
          <BuildGuide
            onDownloadZip={handleDownloadZip}
            zipLoading={zipLoading}
          />
        )}
      </main>

      <footer className="mt-12 border-t border-[#dce5df] py-6">
        <div className="mx-auto flex max-w-[1200px] flex-col items-center justify-between gap-3 px-4 text-[13px] text-[#5c6d64] sm:flex-row md:px-6">
          <span>My Money Tracker · Offline Android APK Project</span>
          <div className="flex items-center gap-5">
            <button
              type="button"
              onClick={() => setView('preview')}
              className="hover:text-[#173f35]"
            >
              Live App
            </button>
            <button
              type="button"
              onClick={() => setView('project')}
              className="hover:text-[#173f35]"
            >
              Files
            </button>
            <button
              type="button"
              onClick={() => setView('guide')}
              className="hover:text-[#173f35]"
            >
              Build Guide
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
