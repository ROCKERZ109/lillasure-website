import { DayOfWeek } from "@/types";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatPrice(price: number): string {
  return new Intl.NumberFormat("sv-SE", {
    style: "currency",
    currency: "SEK",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(price);
}

export function formatDate(dateString: string): string {
  const date = new Date(dateString);
  return date.toLocaleDateString("sv-SE", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
}

function stockholmDateParts(now: Date) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/Stockholm",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  const value = (type: Intl.DateTimeFormatPartTypes) => parts.find((part) => part.type === type)!.value;
  return { date: `${value("year")}-${value("month")}-${value("day")}`, hour: Number(value("hour")) };
}

export function canOrderForTomorrow(now: Date = new Date()): boolean {
  return stockholmDateParts(now).hour < 18;
}

export function getAvailablePickupDates(daysAhead: number = 90, now: Date = new Date()): string[] {
  const dates: string[] = [];
  const today = new Date(`${stockholmDateParts(now).date}T00:00:00Z`);
  for (let i = 1; i <= daysAhead; i++) {
    if (i === 1 && !canOrderForTomorrow(now)) continue;
    const date = new Date(today);
    date.setUTCDate(today.getUTCDate() + i);
    dates.push(date.toISOString().split("T")[0]);
  }
  return dates;
}

export function getAvailablePickupTimes(dateString: string): string[] {
  const dayOfWeek = new Date(`${dateString}T00:00:00Z`).getUTCDay();
  const closingHour = dayOfWeek === 0 || dayOfWeek === 6 ? 16 : 18;
  return Array.from({ length: closingHour - 7 }, (_, index) => `${String(index + 8).padStart(2, "0")}:00`);
}

export function getOrderCutoffInfo(): { cutoffTime: string; canOrderTomorrow: boolean } {
  return { cutoffTime: "18:00", canOrderTomorrow: canOrderForTomorrow() };
}

export function getDayOfWeek(dateString: string): DayOfWeek {
  const days: DayOfWeek[] = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
  return days[new Date(`${dateString}T00:00:00Z`).getUTCDay()];
}
