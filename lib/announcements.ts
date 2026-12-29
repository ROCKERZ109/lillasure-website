import { collection, onSnapshot, query, where } from "firebase/firestore";
import { db } from "./firebase";
import { validateAnnouncement } from "./announcement-content";
import type { Announcement } from "@/types";

const ANNOUNCEMENTS_COLLECTION =
  process.env.NEXT_PUBLIC_TEST_MODE === "true"
    ? "test-announcements"
    : "announcements";

export function subscribeAnnouncements(onChange: (items: Announcement[]) => void, onError: (error: Error) => void) {
  return onSnapshot(query(collection(db, ANNOUNCEMENTS_COLLECTION), where("published", "==", true)), (snapshot) => {
    const items: Announcement[] = [];
    for (const document of snapshot.docs) {
      const item = { ...document.data(), id: document.id } as Announcement;
      try {
        validateAnnouncement(item);
        items.push(item);
      } catch {
        continue;
      }
    }
    onChange(items);
  }, onError);
}
