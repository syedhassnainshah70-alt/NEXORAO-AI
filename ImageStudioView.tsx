import React, { useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Image as ImageIcon,
  Loader2,
  Menu,
  PanelLeftOpen,
  Trash2,
  Wand2,
} from 'lucide-react';
import { motion } from 'motion/react';
import {
  GeneratedVisual,
  ImageAspectRatio,
  ImageStylePreset,
} from '../types/chat';

interface ImageStudioViewProps {
  visuals: GeneratedVisual[];
  isSidebarCollapsedDesktop: boolean;
  onOpenMobileSidebar: () => void;
  onExpandDesktopSidebar: () => void;
  onAddVisual: (visual: GeneratedVisual) => void;
  onDeleteVisual: (id: string) => void;
}

const STYLE_PRESETS: ImageStylePreset[] = [
  'Futuristic Concept',
  'Isometric Technical',
  'Minimalist Geometric',
  'Editorial Illustration',
  'Cybernetic Emblem',
];

const ASPECT_RATIOS: ImageAspectRatio[] = ['1:1', '16:9', '4:3', '3:4'];

const SAMPLE_PROMPTS = [
  'Orbital space station hovering above a deep-navy crescent planet with cyan atmospheric glow',
  'Isometric cross-section of a quantum photonic processor with glowing optical waveguides',
  'Minimalist geometric mountain horizon at midnight illuminated by electric blue aurora waves',
  'Futuristic cybernetic emblem featuring an interlocking crystalline phoenix wing motif',
];

export const ImageStudioView: React.FC<ImageStudioViewProps> = ({
  visuals,
  isSidebarCollapsedDesktop,
  onOpenMobileSidebar,
  onExpandDesktopSidebar,
  onAddVisual,
  onDeleteVisual,
}) => {
  const [prompt, setPrompt] = useState('');
  const [style, setStyle] = useState<ImageStylePreset>('Futuristic Concept');
  const [aspectRatio, setAspectRatio] = useState<ImageAspectRatio>('16:9');
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(visuals[0]?.id ?? null);
  const [copiedSvg, setCopiedSvg] = useState(false);

  const activeVisual =
    visuals.find((v) => v.id === selectedId) ?? visuals[0] ?? null;

  const handleGenerate = async (overridePrompt?: string) => {
    const finalPrompt = (overridePrompt ?? prompt).trim();
    if (!finalPrompt || isGenerating) return;

    if (overridePrompt) setPrompt(overridePrompt);
    setError(null);
    setIsGenerating(true);

    try {
      const response = await fetch('/api/image/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: finalPrompt,
          style,
          aspectRatio,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Failed to generate artwork.');
      }

      const newVisual: GeneratedVisual = {
        id: `vis-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        prompt: finalPrompt,
        title: data.title,
        description: data.description,
        style,
        aspectRatio,
        svgMarkup: data.svgMarkup,
        palette: data.palette,
        createdAt: Date.now(),
      };

      onAddVisual(newVisual);
      setSelectedId(newVisual.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate artwork.');
    } finally {
      setIsGenerating(false);
    }
  };

  const downloadSvg = (visual: GeneratedVisual) => {
    const blob = new Blob([visual.svgMarkup], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${visual.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.svg`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const downloadPng = (visual: GeneratedVisual) => {
    const svgBlob = new Blob([visual.svgMarkup], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);
    const img = new Image();
    img.onload = () => {
      const scale = 2;
      const canvas = document.createElement('canvas');
      canvas.width = (img.width || 960) * scale;
      canvas.height = (img.height || 540) * scale;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        canvas.toBlob((pngBlob) => {
          if (!pngBlob) return;
          const pngUrl = URL.createObjectURL(pngBlob);
          const link = document.createElement('a');
          link.href = pngUrl;
          link.download = `${visual.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.png`;
          link.click();
          URL.revokeObjectURL(pngUrl);
        }, 'image/png');
      }
      URL.revokeObjectURL(url);
    };
    img.src = url;
  };

  const copySvgMarkup = async (visual: GeneratedVisual) => {
    try {
      await navigator.clipboard.writeText(visual.svgMarkup);
      setCopiedSvg(true);
      setTimeout(() => setCopiedSvg(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <div className="flex h-full min-w-0 flex-1 flex-col bg-[#050914]">
      <header className="flex h-15 shrink-0 items-center justify-between gap-4 border-b border-slate-800/80 bg-[#060B18]/95 px-4 sm:px-6">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onOpenMobileSidebar}
            className="inline-flex lg:hidden h-10 w-10 items-center justify-center rounded-xl text-slate-300 hover:bg-slate-800/70 hover:text-white"
            aria-label="Open navigation menu"
          >
            <Menu className="h-5 w-5" />
          </button>

          {isSidebarCollapsedDesktop && (
            <button
              type="button"
              onClick={onExpandDesktopSidebar}
              className="hidden lg:inline-flex h-9 w-9 items-center justify-center rounded-xl text-slate-300 hover:bg-slate-800/70 hover:text-white"
              aria-label="Open sidebar"
            >
              <PanelLeftOpen className="h-4.5 w-4.5" />
            </button>
          )}

          <div className="flex items-center gap-2">
            <ImageIcon className="h-4.5 w-4.5 text-cyan-400" />
            <h1 className="font-display text-sm font-semibold text-white">
              Image Generation Studio
            </h1>
          </div>
        </div>
      </header>

      <div className="flex-1 overflow-y-auto px-4 py-6 sm:px-8">
        <div className="mx-auto grid max-w-6xl grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Controls Panel */}
          <div className="space-y-5 lg:col-span-5">
            <div className="rounded-2xl border border-slate-800/90 bg-[#081024] p-5">
              <h2 className="font-display text-lg font-semibold text-white">
                Synthesize Visual Artwork
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-slate-400">
                Describe a scene, diagram, emblem, or illustration. NEXORAO generates scalable vector compositions ready for PNG or SVG export.
              </p>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleGenerate();
                }}
                className="mt-4 space-y-4"
              >
                <div>
                  <label
                    htmlFor="visual-prompt"
                    className="block text-xs font-medium text-slate-300"
                  >
                    Visual Prompt
                  </label>
                  <textarea
                    id="visual-prompt"
                    rows={4}
                    value={prompt}
                    onChange={(e) => setPrompt(e.target.value)}
                    placeholder="Describe lighting, composition, geometry, and atmosphere..."
                    className="mt-1.5 w-full resize-none rounded-xl border border-slate-800 bg-[#050914] p-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-500/50 focus:outline-none focus:ring-1 focus:ring-cyan-500/30"
                  />
                </div>

                <div>
                  <span className="block text-xs font-medium text-slate-300">
                    Style Direction
                  </span>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {STYLE_PRESETS.map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setStyle(preset)}
                        className={`rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                          style === preset
                            ? 'bg-blue-600/25 text-cyan-300 border border-cyan-500/35'
                            : 'bg-[#050914] text-slate-400 border border-slate-800 hover:text-slate-200'
                        }`}
                      >
                        {preset}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <span className="block text-xs font-medium text-slate-300">
                    Aspect Ratio
                  </span>
                  <div className="mt-1.5 grid grid-cols-4 gap-1.5">
                    {ASPECT_RATIOS.map((ratio) => (
                      <button
                        key={ratio}
                        type="button"
                        onClick={() => setAspectRatio(ratio)}
                        className={`rounded-lg py-1.5 font-mono text-xs font-medium transition-colors ${
                          aspectRatio === ratio
                            ? 'bg-blue-600/25 text-cyan-300 border border-cyan-500/35'
                            : 'bg-[#050914] text-slate-400 border border-slate-800 hover:text-slate-200'
                        }`}
                      >
                        {ratio}
                      </button>
                    ))}
                  </div>
                </div>

                {error && (
                  <div className="rounded-xl border border-rose-500/35 bg-rose-950/25 px-3 py-2.5 text-xs text-rose-200">
                    {error}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={!prompt.trim() || isGenerating}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-blue-950/40 transition-all hover:from-blue-500 hover:to-cyan-400 disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap"
                >
                  {isGenerating ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Generating Artwork...</span>
                    </>
                  ) : (
                    <>
                      <Wand2 className="h-4 w-4" />
                      <span>Generate Visual</span>
                    </>
                  )}
                </button>
              </form>
            </div>

            {/* Quick Inspiration Prompts */}
            <div className="rounded-2xl border border-slate-800/80 bg-[#081024] p-4">
              <div className="text-xs font-semibold text-slate-300">
                Sample Prompts
              </div>
              <div className="mt-2.5 space-y-2">
                {SAMPLE_PROMPTS.map((sample) => (
                  <button
                    key={sample}
                    type="button"
                    disabled={isGenerating}
                    onClick={() => handleGenerate(sample)}
                    className="block w-full rounded-xl border border-slate-800/70 bg-[#050914] px-3 py-2 text-left text-xs leading-relaxed text-slate-300 transition-colors hover:border-cyan-500/35 hover:text-white disabled:opacity-40"
                  >
                    {sample}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Preview Stage & Gallery */}
          <div className="space-y-5 lg:col-span-7">
            <div className="rounded-2xl border border-slate-800/90 bg-[#081024] p-5">
              {isGenerating ? (
                <div className="flex min-h-[360px] flex-col items-center justify-center rounded-xl border border-dashed border-slate-700/70 bg-[#050914] p-8 text-center">
                  <Loader2 className="h-8 w-8 animate-spin text-cyan-400" />
                  <p className="mt-3 font-display text-sm font-semibold text-white">
                    Composing layered artwork...
                  </p>
                  <p className="mt-1 text-xs text-slate-400">
                    Synthesizing geometry, gradients, and lighting with Gemini.
                  </p>
                </div>
              ) : activeVisual ? (
                <motion.div
                  key={activeVisual.id}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ duration: 0.2 }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-4">
                    <div>
                      <h3 className="font-display text-base font-semibold text-white">
                        {activeVisual.title}
                      </h3>
                      <div className="mt-0.5 flex items-center gap-2 text-xs text-slate-400">
                        <span>{activeVisual.style}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono">{activeVisual.aspectRatio}</span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => copySvgMarkup(activeVisual)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700/80 bg-[#050914] px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-cyan-500/40 hover:text-white whitespace-nowrap"
                      >
                        {copiedSvg ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-cyan-400" />
                            <span>Copied SVG</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" />
                            <span>Copy SVG</span>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => downloadSvg(activeVisual)}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700/80 bg-[#050914] px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-cyan-500/40 hover:text-white whitespace-nowrap"
                      >
                        <Download className="h-3.5 w-3.5" />
                        <span>SVG</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => downloadPng(activeVisual)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600/25 border border-cyan-500/35 px-3 py-1.5 text-xs font-semibold text-cyan-200 hover:bg-blue-600/35 whitespace-nowrap"
                      >
                        <Download className="h-3.5 w-3.5" />
                        <span>Download PNG</span>
                      </button>
                    </div>
                  </div>

                  {/* Artwork Stage */}
                  <div className="flex items-center justify-center overflow-hidden rounded-xl border border-slate-800 bg-[#040711] p-4">
                    <div
                      className="w-full max-h-[460px] flex items-center justify-center [&>svg]:max-h-[430px] [&>svg]:w-auto [&>svg]:max-w-full [&>svg]:rounded-lg"
                      dangerouslySetInnerHTML={{ __html: activeVisual.svgMarkup }}
                    />
                  </div>

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                    <p className="text-xs leading-relaxed text-slate-400 max-w-xl">
                      {activeVisual.description}
                    </p>
                    <div className="flex items-center gap-1.5">
                      {activeVisual.palette.map((hex, i) => (
                        <span
                          key={`${hex}-${i}`}
                          title={hex}
                          className="h-5 w-5 rounded-md border border-slate-700"
                          style={{ backgroundColor: hex }}
                        />
                      ))}
                    </div>
                  </div>
                </motion.div>
              ) : (
                <div className="flex min-h-[360px] flex-col items-center justify-center rounded-xl border border-dashed border-slate-800 bg-[#050914] p-8 text-center">
                  <ImageIcon className="h-10 w-10 text-slate-600" />
                  <h3 className="mt-3 font-display text-sm font-semibold text-slate-200">
                    Your visual canvas is ready
                  </h3>
                  <p className="mt-1 max-w-sm text-xs leading-relaxed text-slate-500">
                    Enter a prompt on the left or click any sample prompt to create high-resolution vector artwork you can export as PNG or SVG.
                  </p>
                </div>
              )}
            </div>

            {/* Saved Creations Strip */}
            {visuals.length > 0 && (
              <div className="rounded-2xl border border-slate-800/80 bg-[#081024] p-4">
                <div className="flex items-center justify-between pb-3">
                  <span className="text-xs font-semibold text-slate-300">
                    Studio Gallery
                  </span>
                  <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                    {visuals.length} saved
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
                  {visuals.map((item) => {
                    const isSelected = activeVisual?.id === item.id;
                    return (
                      <div
                        key={item.id}
                        className={`group relative overflow-hidden rounded-xl border transition-colors ${
                          isSelected
                            ? 'border-cyan-400 bg-[#0C1734]'
                            : 'border-slate-800 bg-[#050914] hover:border-slate-700'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => setSelectedId(item.id)}
                          className="block w-full text-left"
                        >
                          <div
                            className="flex h-24 w-full items-center justify-center overflow-hidden bg-[#040711] p-1.5 [&>svg]:h-full [&>svg]:w-full"
                            dangerouslySetInnerHTML={{ __html: item.svgMarkup }}
                          />
                          <div className="truncate px-2 py-1.5 text-[11px] font-medium text-slate-200">
                            {item.title}
                          </div>
                        </button>

                        <button
                          type="button"
                          onClick={() => onDeleteVisual(item.id)}
                          aria-label={`Delete ${item.title}`}
                          className="absolute right-1.5 top-1.5 rounded-lg bg-black/75 p-1 text-slate-300 opacity-0 transition-opacity hover:bg-rose-600 hover:text-white group-hover:opacity-100"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
