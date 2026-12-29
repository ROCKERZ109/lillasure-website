"use client";

import { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, Pause, Play } from "lucide-react";
import { useLocale } from "next-intl";
import { Link } from "@/i18n/navigation";
import { subscribeAnnouncements } from "@/lib/announcements";
import { getActiveAnnouncements } from "@/lib/announcement-content";
import type { Announcement } from "@/types";

const themeStyles = {
  midnight: {
    section: "bg-black",
    panel: "border-amber-400/30 bg-neutral-950 text-amber-50",
    eyebrow: "text-amber-300",
    heading: "text-white",
    message: "text-amber-50/80",
    button: "border-amber-200/50 bg-amber-100 text-neutral-950 hover:bg-white focus-visible:outline-amber-200",
    imageFade:
      "bg-gradient-to-b from-neutral-950/45 via-neutral-950/70 to-neutral-950 lg:bg-gradient-to-r lg:from-transparent lg:via-neutral-950/10 lg:to-neutral-950",
  },
  flour: {
    section: "bg-[#e8dfce]",
    panel: "border-[#c9b99a] bg-[#eee6d5] text-[#26302c]",
    eyebrow: "text-[#68764e]",
    heading: "text-[#222823]",
    message: "text-[#39423a]/80",
    button: "border-[#34483c]/25 bg-[#34483c] text-white hover:bg-[#26392e] focus-visible:outline-[#68764e]",
    imageFade:
      "bg-gradient-to-b from-[#202a21]/55 via-[#202a21]/70 to-[#202a21]/80 lg:bg-gradient-to-r lg:from-transparent lg:via-[#eee6d5]/10 lg:to-[#eee6d5]",
  },
  olive: {
    section: "bg-[#252c26]",
    panel: "border-[#73806b] bg-[#344137] text-[#f4eedf]",
    eyebrow: "text-[#d7bd81]",
    heading: "text-[#fff9eb]",
    message: "text-[#f4eedf]/80",
    button: "border-[#d7bd81]/50 bg-[#d7bd81] text-[#29332c] hover:bg-[#e2cc98] focus-visible:outline-[#d7bd81]",
    imageFade:
      "bg-gradient-to-b from-[#172019]/50 via-[#172019]/68 to-[#172019]/80 lg:bg-gradient-to-r lg:from-transparent lg:via-[#344137]/10 lg:to-[#344137]",
  },
} as const;

export default function AnnouncementBanner() {
  const locale = useLocale();
  const [items, setItems] = useState<Announcement[]>([]);
  const [now, setNow] = useState(Date.now);
  const [selectedId, setSelectedId] = useState("");
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [playing, setPlaying] = useState(true);
  const [reducedMotion, setReducedMotion] = useState(true);
  const [pageHidden, setPageHidden] = useState(false);

  useEffect(() => subscribeAnnouncements(setItems, (error) => {
    console.error("Could not load homepage announcements:", error);
    setItems([]);
  }), []);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const updateMotion = () => setReducedMotion(motion.matches);
    const updateVisibility = () => setPageHidden(document.hidden);
    updateMotion();
    updateVisibility();
    motion.addEventListener("change", updateMotion);
    document.addEventListener("visibilitychange", updateVisibility);
    return () => {
      window.clearInterval(timer);
      motion.removeEventListener("change", updateMotion);
      document.removeEventListener("visibilitychange", updateVisibility);
    };
  }, []);

  const active = getActiveAnnouncements(items, now);
  const ids = active.map((item) => item.id).join(",");
  const selectedIndex = Math.max(0, active.findIndex((item) => item.id === selectedId));
  const rotating = active.length > 1 && playing && !hovered && !focused && !reducedMotion && !pageHidden;

  useEffect(() => {
    if (!rotating) return;
    const slideIds = ids.split(",");
    const timer = window.setInterval(() => setSelectedId((current) => {
      const index = Math.max(0, slideIds.indexOf(current));
      return slideIds[(index + 1) % slideIds.length];
    }), 7000);
    return () => window.clearInterval(timer);
  }, [ids, rotating]);

  if (!active.length) return null;

  const copy = locale === "sv"
    ? { region: "Aktuellt", previous: "Föregående nyhet", next: "Nästa nyhet", pause: "Pausa bildspel", play: "Starta bildspel", slide: "Visa nyhet", carousel: "bildspel" }
    : { region: "Latest news", previous: "Previous announcement", next: "Next announcement", pause: "Pause slideshow", play: "Play slideshow", slide: "Show announcement", carousel: "carousel" };

  const navigate = (index: number) => {
    setSelectedId(active[(index + active.length) % active.length].id);
    setPlaying(false);
  };

  return (
    <section
      aria-label={copy.region}
      aria-roledescription={active.length > 1 ? copy.carousel : undefined}
      className={`w-full px-6 py-10 transition-colors duration-500 ${themeStyles[active[selectedIndex]?.theme || "midnight"].section}`}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocusCapture={() => setFocused(true)}
      onBlurCapture={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setFocused(false);
      }}
    >
      <div className="relative mx-auto w-full overflow-hidden rounded-3xl border border-amber-400/30 bg-neutral-950">
        <div className="grid min-w-0" aria-live={rotating ? "off" : "polite"} aria-atomic="true">
          {active.map((item, index) => {
            const selected = index === selectedIndex;
            const theme = themeStyles[item.theme || "midnight"];
            const english = locale === "en" && !!item.title && !!item.message;
            const title = english ? item.title : item.titleSv;
            const message = english ? item.message : item.messageSv;
            const label = (english ? item.linkLabel : item.linkLabelSv) || item.linkLabelSv;
            const buttonClass = `group mt-7 inline-flex max-w-full items-center gap-3 rounded-sm border px-5 py-3 font-body text-sm font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 ${theme.button}`;
            const headingFontClass = item.headingFont === "body" ? "font-body" : "font-display";
            const bodyFontClass = item.bodyFont === "display" ? "font-display" : "font-body";
            return (
              <article
                key={item.id}
                aria-hidden={!selected}
                className={`relative min-w-0 [grid-area:1/1] grid min-h-[30rem] items-center ${item.image ? "lg:grid-cols-[minmax(0,54fr)_minmax(0,46fr)]" : ""} ${selected ? "visible opacity-100" : "invisible opacity-0 pointer-events-none"} transition-opacity duration-700 motion-reduce:transition-none`}
              >
                {item.image && (
                  <div className="absolute inset-0 overflow-hidden lg:inset-y-0 lg:left-0 lg:right-auto lg:h-full lg:w-[65%]">
                    <img
                      src={item.image}
                      alt={(english ? item.imageAlt : item.imageAltSv) || item.imageAltSv}
                      className="h-full w-full object-cover opacity-0 transition-opacity duration-700 motion-reduce:transition-none"
                      onLoad={(event) => { event.currentTarget.style.opacity = "1"; }}
                      onError={(event) => { event.currentTarget.style.opacity = "0"; }}
                    />
                    <div aria-hidden="true" className={`absolute inset-0 ${theme.imageFade}`} />
                  </div>
                )}
                <div className={`relative z-10 flex min-w-0 flex-col justify-center px-6 py-10 sm:px-10 lg:px-14 lg:py-14 ${item.image ? "lg:col-start-2" : ""}`}>
                  <p className={`mb-4 font-body text-sm font-semibold max-lg:text-amber-300 ${theme.eyebrow}`}>{copy.region}</p>
                  <h2 className={`break-words ${headingFontClass} text-3xl font-semibold leading-tight sm:text-4xl lg:text-5xl max-lg:text-white ${theme.heading}`}>{title}</h2>
                  <p className={`mt-5 whitespace-pre-line break-words ${bodyFontClass} text-base leading-relaxed sm:text-lg max-lg:text-white/90 ${theme.message}`}>{message}</p>
                  {item.linkUrl && (item.linkUrl.startsWith("/")
                    ? <Link href={item.linkUrl} tabIndex={selected ? 0 : -1} className={buttonClass}><span className="min-w-0 break-words">{label}</span><ArrowRight className="h-4 w-4 shrink-0 transition-transform group-hover:translate-x-1 motion-reduce:transform-none" /></Link>
                    : <a href={item.linkUrl} tabIndex={selected ? 0 : -1} className={buttonClass}><span className="min-w-0 break-words">{label}</span><ArrowRight className="h-4 w-4 shrink-0 transition-transform group-hover:translate-x-1 motion-reduce:transform-none" /></a>)}
                </div>
              </article>
            );
          })}
        </div>
        {active.length > 1 && (
          <div className="relative flex flex-wrap items-center justify-between gap-4 border-t border-amber-100/10 px-6 py-3 sm:px-10 lg:px-14">
            <div className="flex flex-wrap gap-1">
              {active.map((item, index) => <button key={item.id} type="button" aria-label={`${copy.slide} ${index + 1}`} aria-current={index === selectedIndex ? "true" : undefined} title={item.titleSv} onClick={() => navigate(index)} className="w-8 h-8 flex items-center justify-center"><span className={`block w-2 h-2 rounded-full ${index === selectedIndex ? "bg-amber-300" : "bg-white/30"}`} /></button>)}
            </div>
            <div className="flex items-center gap-2">
              <button type="button" title={playing ? copy.pause : copy.play} aria-label={playing ? copy.pause : copy.play} aria-pressed={!playing} onClick={() => setPlaying((current) => !current)} className="w-10 h-10 flex items-center justify-center hover:bg-white/10 rounded">{playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}</button>
              <button type="button" title={copy.previous} aria-label={copy.previous} onClick={() => navigate(selectedIndex - 1)} className="w-10 h-10 flex items-center justify-center hover:bg-white/10 rounded"><ArrowLeft className="h-5 w-5" /></button>
              <button type="button" title={copy.next} aria-label={copy.next} onClick={() => navigate(selectedIndex + 1)} className="w-10 h-10 flex items-center justify-center hover:bg-white/10 rounded"><ArrowRight className="h-5 w-5" /></button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
