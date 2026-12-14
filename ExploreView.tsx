import React, { useMemo, useState } from 'react';
import { ArrowRight, Compass, Menu, PanelLeftOpen } from 'lucide-react';
import { motion } from 'motion/react';
import { EXPLORE_ASSISTANTS } from '../data/exploreAssistants';
import { ExploreAssistant } from '../types/chat';

interface ExploreViewProps {
  isSidebarCollapsedDesktop: boolean;
  onOpenMobileSidebar: () => void;
  onExpandDesktopSidebar: () => void;
  onLaunchAssistant: (assistant: ExploreAssistant, starterPrompt?: string) => void;
}

const CATEGORIES = ['All', 'Engineering', 'Research', 'Writing', 'Strategy', 'Design'] as const;

export const ExploreView: React.FC<ExploreViewProps> = ({
  isSidebarCollapsedDesktop,
  onOpenMobileSidebar,
  onExpandDesktopSidebar,
  onLaunchAssistant,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<(typeof CATEGORIES)[number]>('All');

  const filtered = useMemo(() => {
    if (selectedCategory === 'All') return EXPLORE_ASSISTANTS;
    return EXPLORE_ASSISTANTS.filter((item) => item.category === selectedCategory);
  }, [selectedCategory]);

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
            <Compass className="h-4.5 w-4.5 text-cyan-400" />
            <h1 className="font-display text-sm font-semibold text-white">
              Explore Assistants
            </h1>
          </div>
        </div>
      </header>

      <div className="flex-1 overflow-y-auto px-4 py-8 sm:px-8">
        <div className="mx-auto max-w-5xl">
          <div className="max-w-2xl">
            <h2 className="font-display text-2xl font-bold tracking-tight text-white sm:text-3xl text-balance">
              Specialized NEXORAO Assistants
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-400 sm:text-[15px]">
              Launch a dedicated conversation tuned for engineering architecture, technical research, executive writing, or product strategy.
            </p>
          </div>

          {/* Interactive Category Filter */}
          <div className="mt-6 flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-800/80 bg-[#080F22] p-1.5 w-fit">
            {CATEGORIES.map((category) => (
              <button
                key={category}
                type="button"
                onClick={() => setSelectedCategory(category)}
                className={`rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400 ${
                  selectedCategory === category
                    ? 'bg-blue-600/25 text-cyan-300 border border-cyan-500/30'
                    : 'text-slate-400 hover:text-slate-100 border border-transparent'
                }`}
              >
                {category}
              </button>
            ))}
          </div>

          {/* Assistants Grid */}
          <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {filtered.map((assistant, idx) => (
              <motion.div
                key={assistant.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.22, delay: idx * 0.03 }}
                className="flex flex-col justify-between rounded-2xl border border-slate-800/90 bg-[#081024] p-5 transition-colors hover:border-cyan-500/35"
              >
                <div>
                  <div className="text-xs font-medium text-cyan-400">
                    {assistant.category}
                  </div>
                  <h3 className="mt-1.5 font-display text-lg font-semibold text-white">
                    {assistant.name}
                  </h3>
                  <p className="mt-2 text-xs leading-relaxed text-slate-400">
                    {assistant.summary}
                  </p>

                  <div className="mt-4 space-y-1.5 border-t border-slate-800/70 pt-3">
                    {assistant.starterPrompts.slice(0, 2).map((prompt) => (
                      <button
                        key={prompt}
                        type="button"
                        onClick={() => onLaunchAssistant(assistant, prompt)}
                        className="block w-full truncate rounded-lg bg-[#050914] px-2.5 py-2 text-left text-[11px] text-slate-300 transition-colors hover:bg-slate-800/70 hover:text-cyan-200"
                        title={prompt}
                      >
                        {prompt}
                      </button>
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onLaunchAssistant(assistant)}
                  className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-cyan-500/30 bg-blue-600/15 px-4 py-2 text-xs font-semibold text-cyan-300 transition-colors hover:bg-blue-600/25 hover:text-white whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
                >
                  <span>Start Conversation</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </motion.div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
