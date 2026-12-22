import React, { useState } from 'react';
import {
  Plus,
  Trash2,
  Check,
  Download,
  ShieldCheck,
  EyeOff,
} from 'lucide-react';
import { useFocusFlow } from '../context/FocusFlowContext';
import type { DistractionItem } from '../types';
import { FOCUS_CHECKLIST_ITEMS } from '../data/initialData';
import { exportFile } from '../utils/storage';
import { ExtensionOnboardingCard } from '../components/distractions/ExtensionOnboardingCard';

const CATEGORIES: DistractionItem['category'][] = [
  'Social Media',
  'Video & Streaming',
  'Gaming',
  'Messaging',
  'News & Forums',
];

const QUICK_SITES: Array<{
  name: string;
  domain: string;
  category: DistractionItem['category'];
}> = [
  { name: 'Instagram', domain: 'instagram.com', category: 'Social Media' },
  { name: 'YouTube', domain: 'youtube.com', category: 'Video & Streaming' },
  { name: 'Facebook', domain: 'facebook.com', category: 'Social Media' },
  { name: 'Reddit', domain: 'reddit.com', category: 'News & Forums' },
];

function sanitizeDomainOrUrl(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/^www\./, '')
    .replace(/[?#].*$/, '')
    .replace(/\/+$/, '');
}

export function DistractionControl() {
  const {
    state,
    addDistraction,
    toggleDistraction,
    deleteDistraction,
    toggleRule,
    toggleChecklistItem,
    clearDistractionEvents,
    showToast,
  } = useFocusFlow();

  const [name, setName] = useState('');
  const [domain, setDomain] = useState('');
  const [category, setCategory] = useState<DistractionItem['category']>('Social Media');
  const [formError, setFormError] = useState('');

  const enabledCount = state.distractions.filter((d) => d.enabled).length;
  const completedChecklist = state.checklistDoneIds.length;

  const missingQuickSites = QUICK_SITES.filter(
    (quick) =>
      !state.distractions.some(
        (existing) => sanitizeDomainOrUrl(existing.domain) === quick.domain
      )
  );

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedDomain = sanitizeDomainOrUrl(domain);
    const cleanedName =
      name.trim() ||
      (cleanedDomain ? cleanedDomain.split('/')[0].replace(/\.[a-z]{2,}$/i, '') : '');

    if (!cleanedDomain) {
      setFormError('Enter a domain or URL (e.g. youtube.com/shorts).');
      return;
    }

    if (!cleanedName) {
      setFormError('Enter a label for this website.');
      return;
    }

    const alreadyExists = state.distractions.some(
      (d) => sanitizeDomainOrUrl(d.domain) === cleanedDomain
    );
    if (alreadyExists) {
      setFormError('That domain or URL is already in your blocklist.');
      return;
    }

    addDistraction({
      name: cleanedName,
      domain: cleanedDomain,
      category,
      enabled: true,
    });
    setName('');
    setDomain('');
    setFormError('');
  };

  const handleQuickAdd = (site: (typeof QUICK_SITES)[number]) => {
    addDistraction({
      name: site.name,
      domain: site.domain,
      category: site.category,
      enabled: true,
    });
  };

  const handleExportBlocklist = () => {
    const activeDomains = state.distractions
      .filter((d) => d.enabled)
      .map((d) => d.domain)
      .join('\n');

    if (!activeDomains) {
      showToast('Enable at least one site to export.', 'warning');
      return;
    }

    exportFile(activeDomains, 'focusflow-blocklist.txt', 'text/plain;charset=utf-8');
    showToast('Blocklist exported as focusflow-blocklist.txt.', 'success');
  };

  const formatTimestamp = (iso: string) => {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return iso;
    return date.toLocaleString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
  };

  return (
    <div className="space-y-6 animate-page-in">
      {/* Simple, friendly Chrome Extension onboarding & live Strict Blocking control */}
      <ExtensionOnboardingCard />

      {/* Calm Overview Stats */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="rounded-[24px] ff-card p-5">
          <p className="text-xs text-[#645E7A] dark:text-[#9D95B5]">Active blocklist</p>
          <p className="mt-1.5 font-mono text-3xl font-semibold tabular-nums text-[#282136] dark:text-[#F5F3FB]">
            {enabledCount}
          </p>
          <p className="mt-1 text-xs text-[#645E7A] dark:text-[#9D95B5]">
            of {state.distractions.length} sites synced to your account
          </p>
        </div>

        <div className="rounded-[24px] ff-card p-5">
          <p className="text-xs text-[#645E7A] dark:text-[#9D95B5]">Tab switches logged</p>
          <p className="mt-1.5 font-mono text-3xl font-semibold tabular-nums text-[#282136] dark:text-[#F5F3FB]">
            {state.distractionEvents.length}
          </p>
          <p className="mt-1 text-xs text-[#645E7A] dark:text-[#9D95B5]">
            Tracked live while timer runs
          </p>
        </div>

        <div className="rounded-[24px] ff-card p-5">
          <p className="text-xs text-[#645E7A] dark:text-[#9D95B5]">Readiness checklist</p>
          <p className="mt-1.5 font-mono text-3xl font-semibold tabular-nums text-[#282136] dark:text-[#F5F3FB]">
            {completedChecklist}/{FOCUS_CHECKLIST_ITEMS.length}
          </p>
          <p className="mt-1 text-xs text-[#645E7A] dark:text-[#9D95B5]">
            Environment steps completed
          </p>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Distraction Blocklist Manager */}
        <section className="lg:col-span-7 rounded-[28px] ff-card overflow-hidden">
          <div className="px-6 py-5 flex flex-wrap items-center justify-between gap-3 border-b border-[#F1ECFA] dark:border-[#28223C]">
            <div>
              <h2 className="font-journal text-[24px] leading-tight font-semibold text-[#282136] dark:text-[#F5F3FB]">
                Blocked Websites &amp; URLs
              </h2>
              <p className="text-xs text-[#645E7A] dark:text-[#9D95B5] mt-0.5">
                Supports full domains (instagram.com) and custom paths (youtube.com/shorts).
              </p>
            </div>
            <button
              type="button"
              onClick={handleExportBlocklist}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-medium text-[#5935EB] dark:text-[#C4B5FD] bg-[#F3EFFB] dark:bg-[#27213B] hover:bg-[#EAE2F8] dark:hover:bg-[#322A4C] transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              Export .txt
            </button>
          </div>

          {/* Add new site form */}
          <form
            onSubmit={handleAdd}
            className="px-6 py-4 bg-[#FAF8FD] dark:bg-[#161321] border-b border-[#F1ECFA] dark:border-[#28223C] space-y-3"
          >
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
              <input
                type="text"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (formError) setFormError('');
                }}
                placeholder="Label (e.g. YouTube Shorts)"
                aria-label="Site name"
                className="sm:col-span-4 px-3 py-2 rounded-xl text-sm bg-white dark:bg-[#1D192B] border border-[#E2DAEF] dark:border-[#322B4A] text-[#1E1B2E] dark:text-[#F5F3FB] placeholder:text-[#968FAD] focus:border-[#6D4AFF] outline-none"
              />
              <input
                type="text"
                value={domain}
                onChange={(e) => {
                  setDomain(e.target.value);
                  if (formError) setFormError('');
                }}
                placeholder="youtube.com/shorts"
                aria-label="Domain or URL"
                className="sm:col-span-4 px-3 py-2 rounded-xl text-sm bg-white dark:bg-[#1D192B] border border-[#E2DAEF] dark:border-[#322B4A] text-[#1E1B2E] dark:text-[#F5F3FB] placeholder:text-[#968FAD] focus:border-[#6D4AFF] outline-none"
              />
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as DistractionItem['category'])}
                aria-label="Category"
                className="sm:col-span-3 px-2.5 py-2 rounded-xl text-sm bg-white dark:bg-[#1D192B] border border-[#E2DAEF] dark:border-[#322B4A] text-[#1E1B2E] dark:text-[#F5F3FB] focus:border-[#6D4AFF] outline-none"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                aria-label="Add site to blocklist"
                className="sm:col-span-1 h-9 rounded-xl bg-[#6D4AFF] hover:bg-[#5935EB] text-white flex items-center justify-center transition-colors shrink-0"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>

            {missingQuickSites.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                <span className="text-[11px] text-[#7D7296] dark:text-[#9D95B5] mr-1">
                  Quick add:
                </span>
                {missingQuickSites.map((site) => (
                  <button
                    key={site.domain}
                    type="button"
                    onClick={() => handleQuickAdd(site)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-medium bg-white dark:bg-[#221C34] border border-[#E3DAF4] dark:border-[#362D54] text-[#5538B8] dark:text-[#C8B7FF] hover:bg-[#F3ECFC] dark:hover:bg-[#2C2446] transition-colors"
                  >
                    <Plus className="w-3 h-3" />
                    {site.name}
                  </button>
                ))}
              </div>
            )}

            {formError && <p className="text-xs text-[#DC2626]">{formError}</p>}
          </form>

          {/* Blocklist items */}
          {state.distractions.length === 0 ? (
            <div className="px-6 py-10 text-center text-sm text-[#645E7A] dark:text-[#9D95B5]">
              Your blocklist is empty. Add distracting websites above.
            </div>
          ) : (
            <ul className="divide-y divide-[#F3EFFA] dark:divide-[#262039]">
              {state.distractions.map((item) => (
                <li
                  key={item.id}
                  className="px-6 py-3.5 flex items-center justify-between gap-4 hover:bg-[#FAF8FD] dark:hover:bg-[#1F1A2E] transition-colors"
                >
                  <div className="min-w-0 flex-1">
                    <p
                      className={`text-sm font-medium truncate ${
                        item.enabled
                          ? 'text-[#1E1B2E] dark:text-[#F5F3FB]'
                          : 'text-[#8E87A5] dark:text-[#6E6786]'
                      }`}
                    >
                      {item.name}
                    </p>
                    <p className="text-xs text-[#645E7A] dark:text-[#9D95B5] truncate">
                      <span className="font-mono text-[11px]">{item.domain}</span>
                      <span className="mx-1.5" aria-hidden="true">·</span>
                      {item.category}
                    </p>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <button
                      type="button"
                      role="switch"
                      aria-checked={item.enabled}
                      aria-label={`Toggle ${item.name}`}
                      onClick={() => toggleDistraction(item.id)}
                      className={`relative w-10 h-6 rounded-full transition-colors duration-150 ${
                        item.enabled ? 'bg-[#6D4AFF]' : 'bg-[#DED7EE] dark:bg-[#31294A]'
                      }`}
                    >
                      <span
                        className={`block w-4 h-4 rounded-full bg-white shadow-sm transition-transform duration-150 ${
                          item.enabled ? 'translate-x-5' : 'translate-x-1'
                        }`}
                      />
                    </button>

                    <button
                      type="button"
                      onClick={() => deleteDistraction(item.id)}
                      aria-label={`Remove ${item.name}`}
                      className="p-1.5 rounded-lg text-[#8E87A5] hover:text-[#DC2626] hover:bg-[#FEE2E2]/60 dark:hover:bg-[#3A1E26] transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Right: Active Rules + Checklist + Tab-switch log */}
        <div className="lg:col-span-5 space-y-5">
          {/* In-Browser Protection Rules */}
          <section className="rounded-[28px] ff-card p-6">
            <div className="flex items-center gap-2 mb-4">
              <ShieldCheck className="w-4 h-4 text-[#6D4AFF] dark:text-[#A78BFA]" />
              <h2 className="font-journal text-[22px] leading-tight font-semibold text-[#282136] dark:text-[#F5F3FB]">
                Session Guard Rules
              </h2>
            </div>

            <ul className="space-y-4">
              {state.rules.map((rule) => (
                <li key={rule.id} className="flex items-start justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-[#1E1B2E] dark:text-[#F5F3FB]">
                      {rule.title}
                    </p>
                    <p className="text-xs text-[#645E7A] dark:text-[#9D95B5] mt-0.5 leading-relaxed">
                      {rule.description}
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={rule.enabled}
                    aria-label={rule.title}
                    onClick={() => toggleRule(rule.id)}
                    className={`relative mt-0.5 w-10 h-6 rounded-full shrink-0 transition-colors duration-150 ${
                      rule.enabled ? 'bg-[#6D4AFF]' : 'bg-[#DED7EE] dark:bg-[#31294A]'
                    }`}
                  >
                    <span
                      className={`block w-4 h-4 rounded-full bg-white shadow-sm transition-transform duration-150 ${
                        rule.enabled ? 'translate-x-5' : 'translate-x-1'
                      }`}
                    />
                  </button>
                </li>
              ))}
            </ul>
          </section>

          {/* Pre-Session Environment Checklist */}
          <section className="rounded-[28px] ff-card p-6">
            <h2 className="font-journal text-[22px] leading-tight font-semibold text-[#282136] dark:text-[#F5F3FB] mb-3">
              Pre-Session Checklist
            </h2>
            <ul className="space-y-2.5">
              {FOCUS_CHECKLIST_ITEMS.map((item) => {
                const done = state.checklistDoneIds.includes(item.id);
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => toggleChecklistItem(item.id)}
                      className="w-full flex items-center gap-3 text-left py-1 group"
                    >
                      <span
                        className={`w-5 h-5 rounded-md border flex items-center justify-center shrink-0 transition-colors ${
                          done
                            ? 'bg-[#6D4AFF] border-[#6D4AFF] text-white'
                            : 'border-[#CFC5E6] dark:border-[#443B61] group-hover:border-[#6D4AFF]'
                        }`}
                      >
                        {done && <Check className="w-3.5 h-3.5" strokeWidth={2.5} />}
                      </span>
                      <span
                        className={`text-sm ${
                          done
                            ? 'line-through text-[#8E87A5] dark:text-[#6E6786]'
                            : 'text-[#312B47] dark:text-[#E5E0F5]'
                        }`}
                      >
                        {item.label}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>

          {/* Real Tab-Switch Log */}
          <section className="rounded-[28px] ff-card p-6">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <EyeOff className="w-4 h-4 text-[#645E7A] dark:text-[#9D95B5]" />
                <h2 className="font-journal text-[22px] leading-tight font-semibold text-[#282136] dark:text-[#F5F3FB]">
                  Tab-Switch Log
                </h2>
              </div>
              {state.distractionEvents.length > 0 && (
                <button
                  type="button"
                  onClick={clearDistractionEvents}
                  className="text-xs font-medium text-[#645E7A] hover:text-[#DC2626] transition-colors"
                >
                  Clear log
                </button>
              )}
            </div>

            {state.distractionEvents.length === 0 ? (
              <p className="text-xs text-[#645E7A] dark:text-[#9D95B5]">
                No tab switches recorded during active focus blocks.
              </p>
            ) : (
              <ul className="divide-y divide-[#F3EFFA] dark:divide-[#262039]">
                {state.distractionEvents.slice(0, 6).map((evt) => (
                  <li key={evt.id} className="py-2.5 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-[#1E1B2E] dark:text-[#F5F3FB] truncate">
                        {evt.sessionTask}
                      </p>
                      <p className="text-[11px] text-[#645E7A] dark:text-[#9D95B5]">
                        {formatTimestamp(evt.timestamp)}
                      </p>
                    </div>
                    <span className="font-mono text-xs tabular-nums text-[#645E7A] dark:text-[#A49DBB] shrink-0">
                      {evt.durationSeconds}s away
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
