import { useMemo, useState } from 'react';
import {
  Download,
  MessageSquare,
  Moon,
  Plus,
  Search,
  Sun,
  Trash2,
  X,
} from 'lucide-react';
import type { Conversation } from '../types/chat';

interface SidebarProps {
  conversations: Conversation[];
  activeId: string | null;
  isOpenMobile: boolean;
  theme: 'light' | 'dark';
  onCloseMobile: () => void;
  onNewChat: () => void;
  onSelectConversation: (id: string) => void;
  onDeleteConversation: (id: string) => void;
  onClearAll: () => void;
  onToggleTheme: () => void;
}

function formatShortTime(timestamp: number): string {
  const date = new Date(timestamp);
  return date.toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

function formatFullDateTime(timestamp: number): string {
  return new Date(timestamp).toLocaleString('id-ID', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

function getDateGroupLabel(timestamp: number): string {
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfYesterday = startOfToday - 86_400_000;

  if (timestamp >= startOfToday) {
    return 'Dinten Ayeuna';
  }
  if (timestamp >= startOfYesterday) {
    return 'Kamari';
  }
  return 'Sateuacanna';
}

function buildExportText(items: Conversation[]): string {
  const header = [
    'BARAYA — RIWAYAT OBROLAN BASA SUNDA',
    `Diunduh: ${formatFullDateTime(Date.now())}`,
    `Jumlah Obrolan: ${items.length}`,
    '==================================================',
    '',
  ].join('\n');

  const body = items
    .map((conv, index) => {
      const lines = [
        `${index + 1}. ${conv.title}`,
        `   Waktu: ${formatFullDateTime(conv.createdAt)}`,
        '--------------------------------------------------',
      ];

      for (const msg of conv.messages) {
        const sender = msg.role === 'user' ? 'Anjeun' : 'Baraya';
        const time = formatShortTime(msg.timestamp);
        lines.push(`[${time}] ${sender}:`);
        lines.push(msg.text.trim() || '(Kosong)');
        lines.push('');
      }

      return lines.join('\n');
    })
    .join('\n==================================================\n\n');

  return `${header}\n${body}`;
}

function triggerTxtDownload(filename: string, content: string) {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function Sidebar({
  conversations,
  activeId,
  isOpenMobile,
  theme,
  onCloseMobile,
  onNewChat,
  onSelectConversation,
  onDeleteConversation,
  onClearAll,
  onToggleTheme,
}: SidebarProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [confirmClearAll, setConfirmClearAll] = useState(false);
  const [chooseExportScope, setChooseExportScope] = useState(false);

  const filteredConversations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) {
      return conversations;
    }
    return conversations.filter((conv) => {
      if (conv.title.toLowerCase().includes(q)) {
        return true;
      }
      return conv.messages.some((m) => m.text.toLowerCase().includes(q));
    });
  }, [conversations, searchQuery]);

  const grouped = useMemo(() => {
    const groups: Array<{ label: string; items: Conversation[] }> = [];
    const map = new Map<string, Conversation[]>();

    for (const conv of filteredConversations) {
      const label = getDateGroupLabel(conv.updatedAt);
      const bucket = map.get(label);
      if (bucket) {
        bucket.push(conv);
      } else {
        const list = [conv];
        map.set(label, list);
        groups.push({ label, items: list });
      }
    }
    return groups;
  }, [filteredConversations]);

  const activeConversation = useMemo(
    () => conversations.find((c) => c.id === activeId) ?? null,
    [conversations, activeId]
  );

  const handleExportClick = () => {
    if (conversations.length === 0) return;

    if (activeConversation && conversations.length > 1) {
      setChooseExportScope(true);
      return;
    }

    const itemsToExport = activeConversation ? [activeConversation] : conversations;
    const dateStamp = new Date().toISOString().slice(0, 10);
    const filename = activeConversation
      ? `baraya-obrolan-${dateStamp}.txt`
      : `baraya-riwayat-obrolan-${dateStamp}.txt`;
    triggerTxtDownload(filename, buildExportText(itemsToExport));
  };

  const handleExportScope = (scope: 'active' | 'all') => {
    const dateStamp = new Date().toISOString().slice(0, 10);
    if (scope === 'active' && activeConversation) {
      triggerTxtDownload(
        `baraya-obrolan-${dateStamp}.txt`,
        buildExportText([activeConversation])
      );
    } else {
      triggerTxtDownload(
        `baraya-sadaya-riwayat-${dateStamp}.txt`,
        buildExportText(conversations)
      );
    }
    setChooseExportScope(false);
  };

  const sidebarBody = (
    <div className="flex flex-col h-full bg-slate-50 dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 w-[272px] shrink-0">
      {/* Top Action Bar */}
      <div className="p-4 flex items-center gap-2 border-b border-slate-200/80 dark:border-slate-800">
        <button
          type="button"
          onClick={() => {
            onNewChat();
            onCloseMobile();
          }}
          className="flex-1 inline-flex items-center justify-center gap-2 h-10 px-4 rounded-lg bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500"
        >
          <Plus className="w-4 h-4 shrink-0" />
          <span>Obrolan Anyar</span>
        </button>

        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Tutup menu riwayat"
          className="md:hidden inline-flex items-center justify-center w-10 h-10 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Search History */}
      <div className="px-4 pt-3 pb-2">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Téangan obrolan..."
            aria-label="Téangan dina riwayat obrolan"
            className="w-full h-9 pl-9 pr-8 rounded-lg bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:border-teal-600 dark:focus:border-teal-500 transition-colors"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="Hapus téangan"
              className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* History List */}
      <div className="flex-1 overflow-y-auto px-3 py-2 space-y-5">
        {conversations.length === 0 ? (
          <div className="px-3 py-8 text-center">
            <MessageSquare className="w-6 h-6 text-slate-300 dark:text-slate-600 mx-auto mb-2.5" />
            <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
              Teu acan aya riwayat
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
              Mimitian ngobrol ku milih patarosan gancang atawa nulis pesen di handap.
            </p>
          </div>
        ) : grouped.length === 0 ? (
          <div className="px-3 py-8 text-center">
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Teu aya obrolan nu cocog sareng &ldquo;{searchQuery}&rdquo;.
            </p>
          </div>
        ) : (
          grouped.map((group) => (
            <div key={group.label}>
              <div className="px-2.5 mb-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
                {group.label}
              </div>
              <div className="space-y-0.5">
                {group.items.map((conv) => {
                  const isActive = conv.id === activeId;
                  return (
                    <div
                      key={conv.id}
                      className={`group flex items-center gap-1 rounded-lg transition-colors ${
                        isActive
                          ? 'bg-white dark:bg-slate-800 border border-slate-200/90 dark:border-slate-700'
                          : 'border border-transparent hover:bg-slate-200/50 dark:hover:bg-slate-800/60'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          onSelectConversation(conv.id);
                          onCloseMobile();
                        }}
                        className="flex-1 min-w-0 text-left px-2.5 py-2 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-500 rounded-lg"
                      >
                        <div
                          className={`text-sm truncate ${
                            isActive
                              ? 'font-medium text-slate-900 dark:text-white'
                              : 'text-slate-700 dark:text-slate-200'
                          }`}
                        >
                          {conv.title}
                        </div>
                        <div className="flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                          <span>{conv.messages.length} pesen</span>
                          <span aria-hidden="true">·</span>
                          <span>{formatShortTime(conv.updatedAt)}</span>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteConversation(conv.id);
                        }}
                        aria-label={`Hapus obrolan ${conv.title}`}
                        className="p-2 mr-1 rounded-md text-slate-400 hover:text-red-600 dark:hover:text-red-400 opacity-100 md:opacity-0 md:group-hover:opacity-100 focus-visible:opacity-100 transition-opacity cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          ))
        )}
      </div>

      {/* Footer Controls */}
      <div className="p-3 border-t border-slate-200 dark:border-slate-800 space-y-1.5">
        {conversations.length > 0 && (
          <div>
            {!chooseExportScope ? (
              <button
                type="button"
                onClick={handleExportClick}
                className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-slate-700 dark:text-slate-300 hover:text-teal-700 dark:hover:text-teal-300 hover:bg-slate-200/50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 shrink-0" />
                <span>Unduh Riwayat</span>
              </button>
            ) : (
              <div className="p-2 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs space-y-2">
                <div className="font-medium text-slate-700 dark:text-slate-200 px-1">
                  Pilih nu rék diunduh (.txt):
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleExportScope('active')}
                    className="flex-1 px-2 py-1.5 rounded bg-teal-700 hover:bg-teal-800 dark:bg-teal-600 dark:hover:bg-teal-500 text-white font-medium whitespace-nowrap cursor-pointer"
                  >
                    Obrolan Ieu
                  </button>
                  <button
                    type="button"
                    onClick={() => handleExportScope('all')}
                    className="flex-1 px-2 py-1.5 rounded bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 dark:hover:bg-slate-600 text-slate-800 dark:text-slate-100 font-medium whitespace-nowrap cursor-pointer"
                  >
                    Sadayana ({conversations.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setChooseExportScope(false)}
                    aria-label="Batal unduh"
                    className="p-1.5 rounded text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-700 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {conversations.length > 0 && (
          <div>
            {!confirmClearAll ? (
              <button
                type="button"
                onClick={() => setConfirmClearAll(true)}
                className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-slate-200/50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5 shrink-0" />
                <span>Hapus Sadaya Riwayat</span>
              </button>
            ) : (
              <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/60 text-xs">
                <span className="text-red-700 dark:text-red-300 font-medium">Hapus sadayana?</span>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      onClearAll();
                      setConfirmClearAll(false);
                    }}
                    className="px-2 py-1 rounded bg-red-600 hover:bg-red-700 text-white font-medium cursor-pointer"
                  >
                    Enya
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClearAll(false)}
                    className="px-2 py-1 rounded text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    Batal
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        <button
          type="button"
          onClick={onToggleTheme}
          className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800 transition-colors cursor-pointer"
        >
          <span className="flex items-center gap-2">
            {theme === 'dark' ? (
              <Sun className="w-4 h-4 text-amber-400" />
            ) : (
              <Moon className="w-4 h-4 text-slate-500" />
            )}
            <span>{theme === 'dark' ? 'Mode Caang' : 'Mode Poék'}</span>
          </span>
          <span className="text-[11px] text-slate-400 dark:text-slate-500">
            {theme === 'dark' ? 'Poék' : 'Caang'}
          </span>
        </button>

        <p className="px-3 pt-1 text-[11px] leading-relaxed text-slate-400 dark:text-slate-500">
          Riwayat obrolan disimpen otomatis dina browser ieu.
        </p>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop persistent sidebar */}
      <aside className="hidden md:flex h-full">{sidebarBody}</aside>

      {/* Mobile slide-over drawer */}
      {isOpenMobile && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div
            onClick={onCloseMobile}
            className="fixed inset-0 bg-slate-950/40 backdrop-blur-[1px]"
            aria-hidden="true"
          />
          <aside className="relative z-10 h-full shadow-xl">{sidebarBody}</aside>
        </div>
      )}
    </>
  );
}
