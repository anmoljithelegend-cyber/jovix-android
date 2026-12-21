import React, { useMemo, useState } from 'react';
import JSZip from 'jszip';
import {
  Download,
  Copy,
  Check,
  FileCode2,
  ArrowLeft,
  FolderOpen,
  Loader2,
} from 'lucide-react';
import { GRADLE_AND_RESOURCE_FILES, type ProjectFile } from '../androidExport/gradleAndResources';
import { KOTLIN_CORE_FILES } from '../androidExport/kotlinCore';
import { KOTLIN_SCREEN_FILES } from '../androidExport/kotlinScreens';
import { JovixIconMark } from './JovixPrimitives';

const ALL_FILES: ProjectFile[] = [
  ...GRADLE_AND_RESOURCE_FILES,
  ...KOTLIN_CORE_FILES,
  ...KOTLIN_SCREEN_FILES,
];

interface AndroidProjectHubProps {
  onBack: () => void;
  onToast: (msg: string, tone?: 'info' | 'error') => void;
}

export function AndroidProjectHub({ onBack, onToast }: AndroidProjectHubProps) {
  const [selectedPath, setSelectedPath] = useState(ALL_FILES[5].path); // app/build.gradle.kts
  const [copied, setCopied] = useState(false);
  const [zipping, setZipping] = useState(false);

  const selectedFile = useMemo(
    () => ALL_FILES.find((f) => f.path === selectedPath) || ALL_FILES[0],
    [selectedPath]
  );

  const grouped = useMemo(() => {
    const groups: { name: ProjectFile['group']; files: ProjectFile[] }[] = [
      { name: 'Gradle & Manifest', files: [] },
      { name: 'Launcher Icons', files: [] },
      { name: 'Core & MVVM', files: [] },
      { name: 'Compose Screens', files: [] },
    ];
    for (const file of ALL_FILES) {
      groups.find((g) => g.name === file.group)?.files.push(file);
    }
    return groups;
  }, []);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(selectedFile.content);
      setCopied(true);
      onToast('File copied to clipboard');
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      onToast('Could not copy file', 'error');
    }
  };

  const handleDownloadZip = async () => {
    setZipping(true);
    try {
      const zip = new JSZip();
      for (const file of ALL_FILES) {
        zip.file(file.path, file.content);
      }
      const blob = await zip.generateAsync({ type: 'blob' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'Jovix-Android-com.myzyra.jovix.zip';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      onToast('Downloaded Jovix Android Studio project (.zip)');
    } catch {
      onToast('Failed to build zip archive', 'error');
    } finally {
      setZipping(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#050507] text-[#F5F5F7] pb-24 lg:pb-10">
      <div className="max-w-6xl mx-auto px-4 py-6 space-y-6">
        {/* Top bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#1D1D26] pb-5">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBack}
              className="w-10 h-10 rounded-xl bg-[#14141B] border border-[#24242E] flex items-center justify-center text-[#C2C2CE] hover:text-white cursor-pointer shrink-0"
              aria-label="Back to app"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <JovixIconMark size={44} className="shrink-0" />
            <div>
              <h1 className="text-lg font-bold text-[#F5F5F7]">Jovix Android Project</h1>
              <p className="text-xs text-[#9494A3]">
                com.myzyra.jovix · v1.0.0 · minSdk 24 · targetSdk 34 · Kotlin &amp; Jetpack Compose
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleDownloadZip}
            disabled={zipping}
            className="h-11 px-5 rounded-xl jovix-gradient text-white text-sm font-semibold flex items-center justify-center gap-2 hover:opacity-95 active:scale-[0.98] disabled:opacity-60 cursor-pointer shrink-0"
          >
            {zipping ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
            <span>Download Android Project (.zip)</span>
          </button>
        </div>

        {/* Adaptive Launcher Icon Preview */}
        <div className="bg-[#0F0F13] border border-[#24242E] rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
          <div>
            <h2 className="text-sm font-semibold text-[#F5F5F7]">
              Custom adaptive vector launcher icons
            </h2>
            <p className="text-xs text-[#9494A3] mt-1 max-w-xl leading-relaxed">
              Included in <code className="font-mono text-[#EC4899]">res/drawable/</code> and{' '}
              <code className="font-mono text-[#EC4899]">res/mipmap-anydpi-v26/</code>: black rounded
              square, neon orange-pink-purple gradient border, and crisp white stylized &ldquo;J&rdquo; fused
              with a play triangle.
            </p>
          </div>
          <div className="flex items-center gap-4 shrink-0">
            <div className="flex flex-col items-center gap-1.5">
              <JovixIconMark size={64} />
              <span className="text-[11px] text-[#9494A3]">ic_launcher</span>
            </div>
            <div className="flex flex-col items-center gap-1.5">
              <div className="rounded-full overflow-hidden border border-[#2C2C38]">
                <JovixIconMark size={64} />
              </div>
              <span className="text-[11px] text-[#9494A3]">ic_launcher_round</span>
            </div>
          </div>
        </div>

        {/* Split Explorer & Code Viewer */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          <div className="lg:col-span-4 bg-[#0F0F13] border border-[#24242E] rounded-2xl p-3 space-y-4 max-h-[640px] overflow-y-auto">
            {grouped.map((group) => (
              <div key={group.name}>
                <div className="flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold text-[#9494A3]">
                  <FolderOpen className="w-3.5 h-3.5 text-[#EC4899]" />
                  <span>{group.name}</span>
                </div>
                <div className="space-y-0.5 mt-1">
                  {group.files.map((file) => {
                    const active = file.path === selectedFile.path;
                    const shortName = file.path.split('/').pop() || file.path;
                    return (
                      <button
                        key={file.path}
                        type="button"
                        onClick={() => setSelectedPath(file.path)}
                        className={`w-full flex items-center gap-2 px-3 py-2 rounded-lg text-left text-xs transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#1D1526] text-white font-semibold border border-[#EC4899]/40'
                            : 'text-[#B5B5C3] hover:bg-[#18181F] hover:text-white border border-transparent'
                        }`}
                      >
                        <FileCode2 className={`w-3.5 h-3.5 shrink-0 ${active ? 'text-[#EC4899]' : 'text-[#6E6E7F]'}`} />
                        <span className="truncate">{shortName}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          <div className="lg:col-span-8 bg-[#0F0F13] border border-[#24242E] rounded-2xl overflow-hidden flex flex-col max-h-[640px]">
            <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-[#24242E] bg-[#14141B]">
              <code className="text-xs font-mono text-[#E4E4EC] truncate">{selectedFile.path}</code>
              <button
                type="button"
                onClick={handleCopy}
                className="h-8 px-3 rounded-lg bg-[#1F1F29] hover:bg-[#2A2A36] text-xs font-medium text-[#F5F5F7] inline-flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
            <pre className="flex-1 overflow-auto p-4 text-xs leading-relaxed font-mono text-[#E4E4EC] bg-[#08080B]">
              <code>{selectedFile.content}</code>
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
}
