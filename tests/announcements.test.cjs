const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");
const typescript = require("typescript");

function load(sourcePath, dependencies = {}, env = {}) {
  const source = fs.readFileSync(sourcePath, "utf8");
  const code = typescript.transpileModule(source, { compilerOptions: { module: typescript.ModuleKind.CommonJS } }).outputText;
  const exported = {};
  vm.runInNewContext(code, { exports: exported, process: { env }, require: (name) => dependencies[name] || require(name), Date, URL, crypto: require("node:crypto").webcrypto });
  return exported;
}

const site = load(path.join(__dirname, "../lib/announcement-content.ts"));
const fixture = {
  id: "news", titleSv: "Nyhet", title: "", messageSv: "Nyheter fran bageriet", message: "",
  image: "", imageAltSv: "", imageAlt: "", linkUrl: "", linkLabelSv: "", linkLabel: "",
  published: true, sortOrder: 0, startsAt: "", endsAt: "",
};

test("empty, single, multiple and draft announcements", () => {
  assert.equal(site.getActiveAnnouncements([]).length, 0);
  assert.equal(site.getActiveAnnouncements([fixture]).length, 1);
  const items = site.getActiveAnnouncements([{ ...fixture, id: "second", sortOrder: 2 }, fixture, { ...fixture, id: "draft", published: false }]);
  assert.equal(items.map((item) => item.id).join(","), "news,second");
});

test("schedule includes the start and excludes the end", () => {
  const item = { ...fixture, startsAt: "2026-12-08T10:00:00Z", endsAt: "2026-12-08T11:00:00Z" };
  assert.equal(site.getActiveAnnouncements([item], Date.parse("2026-12-08T09:59:59Z")).length, 0);
  assert.equal(site.getActiveAnnouncements([item], Date.parse(item.startsAt)).length, 1);
  assert.equal(site.getActiveAnnouncements([item], Date.parse(item.endsAt)).length, 0);
  assert.equal(site.getActiveAnnouncements([{ ...item, endsAt: item.startsAt }]).length, 0);
  assert.equal(site.getActiveAnnouncements([{ ...item, startsAt: "invalid" }]).length, 0);
});

test("unsafe links, images, incomplete translations and malformed data are rejected", () => {
  for (const url of ["javascript:alert(1)", "//example.com", "/\\example.com", "http://example.com", "https://user:password@example.com"]) {
    assert.equal(site.isSafeAnnouncementUrl(url), false);
    assert.throws(() => site.validateAnnouncement({ ...fixture, linkUrl: url, linkLabelSv: "Mer" }));
  }
  assert.equal(site.isSafeAnnouncementUrl("/bestall"), true);
  assert.equal(site.isSafeAnnouncementUrl("https://example.com/news"), true);
  assert.throws(() => site.validateAnnouncement({ ...fixture, image: "/images/bread.png" }));
  assert.throws(() => site.validateAnnouncement({ ...fixture, title: "News" }));
  assert.throws(() => site.validateAnnouncement({ ...fixture, messageSv: "a".repeat(801) }));
  assert.equal(site.getActiveAnnouncements([{}, { ...fixture, titleSv: null }]).length, 0);
});

test("style choices are optional for old items and validated when provided", () => {
  assert.doesNotThrow(() => site.validateAnnouncement(fixture));
  for (const theme of ["midnight", "flour", "olive"]) {
    assert.doesNotThrow(() => site.validateAnnouncement({ ...fixture, theme }));
  }
  for (const font of ["display", "body"]) {
    assert.doesNotThrow(() => site.validateAnnouncement({ ...fixture, headingFont: font, bodyFont: font }));
  }
  assert.throws(() => site.validateAnnouncement({ ...fixture, theme: "neon" }));
  assert.throws(() => site.validateAnnouncement({ ...fixture, headingFont: "comic" }));
  assert.throws(() => site.validateAnnouncement({ ...fixture, bodyFont: "comic" }));
});

const adminRoot = path.join(__dirname, "../../lillasur-admin");
if (fs.existsSync(path.join(adminRoot, "lib/announcement-content.ts"))) {
  const admin = load(path.join(adminRoot, "lib/announcement-content.ts"));
  test("admin and public site agree on validation and scheduling", () => {
    for (const item of [fixture, { ...fixture, published: false }, { ...fixture, titleSv: "" }, { ...fixture, startsAt: "invalid" }]) {
      assert.equal(admin.getActiveAnnouncements([item]).length, site.getActiveAnnouncements([item]).length);
    }
  });
  test("admin and website agree on announcement theme and font validation", () => {
    for (const item of [
      { ...fixture, theme: "flour", headingFont: "body", bodyFont: "display" },
      { ...fixture, theme: "neon" },
      { ...fixture, bodyFont: "comic" },
    ]) {
      assert.equal(admin.getActiveAnnouncements([item]).length, site.getActiveAnnouncements([item]).length);
    }
  });
  test("admin saves only the shared fields and validates before writing", async () => {
    const writes = [];
    const operations = load(path.join(adminRoot, "lib/announcements.ts"), {
      "./firebase": { db: {} }, "./announcement-content": admin,
      "firebase/firestore": {
        collection: () => ({}), doc: () => ({ id: "generated" }), serverTimestamp: () => "timestamp",
        setDoc: async (_reference, value) => writes.push(value),
      },
    });
    await operations.saveAnnouncement({ ...fixture, unexpectedField: "not saved" });
    assert.equal(writes.length, 1);
    assert.equal(writes[0].id, undefined);
    assert.equal(writes[0].unexpectedField, undefined);
    assert.equal(writes[0].updatedAt, "timestamp");
    assert.equal(writes[0].theme, "midnight");
    assert.equal(writes[0].headingFont, "display");
    assert.equal(writes[0].bodyFont, "body");
    await assert.rejects(operations.saveAnnouncement({ ...fixture, titleSv: "" }));
    assert.equal(writes.length, 1);
  });
  test("test mode isolates announcement documents and image uploads", async () => {
    const collections = [];
    const storagePaths = [];
    const dependencies = {
      "./firebase": { db: {}, storage: {} },
      "./announcement-content": admin,
      "firebase/firestore": {
        collection: (_db, name) => { collections.push(name); return { name }; },
        deleteDoc: async () => {},
        doc: (target, collectionName) => {
          if (collectionName) collections.push(collectionName);
          return { target, id: "generated" };
        },
        onSnapshot: () => () => {},
        query: (...args) => args,
        serverTimestamp: () => "timestamp",
        setDoc: async () => {},
        where: () => ({}),
      },
      "firebase/storage": {
        getDownloadURL: async () => "https://example.com/test.png",
        ref: (_storage, storagePath) => { storagePaths.push(storagePath); return storagePath; },
        uploadBytes: async () => {},
      },
    };
    const env = { NEXT_PUBLIC_TEST_MODE: "true" };
    const adminOps = load(path.join(adminRoot, "lib/announcements.ts"), dependencies, env);
    const siteOps = load(path.join(__dirname, "../lib/announcements.ts"), {
      "./firebase": { db: {} },
      "./announcement-content": site,
      "firebase/firestore": {
        collection: (_db, name) => { collections.push(name); return { name }; },
        onSnapshot: () => () => {},
        query: (...args) => args,
        where: () => ({}),
      },
    }, env);
    adminOps.subscribeAnnouncements(() => {}, () => {});
    siteOps.subscribeAnnouncements(() => {}, () => {});
    await adminOps.saveAnnouncement(fixture);
    await adminOps.uploadAnnouncementImage({ type: "image/png", size: 12 });
    await adminOps.deleteAnnouncement("old-test-item");
    assert.ok(collections.length >= 4);
    assert.ok(collections.every((name) => name === "test-announcements"));
    assert.match(storagePaths[0], /^test-announcements\/[\da-f-]+\.png$/);
  });
  test("image upload rejects invalid files, uploads to a unique path, and returns a public URL", async () => {
    const uploads = [];
    const paths = [];
    let fail = false;
    const operations = load(path.join(adminRoot, "lib/announcements.ts"), {
      "./firebase": { db: {}, storage: {} },
      "./announcement-content": admin,
      "firebase/storage": {
        ref: (_storage, value) => { paths.push(value); return value; },
        uploadBytes: async (reference, file, metadata) => {
          if (fail) throw new Error("Storage unavailable");
          uploads.push({ reference, file, metadata });
        },
        getDownloadURL: async () => "https://example.com/uploaded-image.png",
      },
    });
    for (const file of [{ type: "image/svg+xml", size: 20 }, { type: "image/png", size: 0 }, { type: "image/png", size: 5 * 1024 * 1024 + 1 }]) {
      await assert.rejects(operations.uploadAnnouncementImage(file));
    }
    assert.equal(paths.length, 0);
    const file = { type: "image/png", size: 1024 };
    assert.equal(await operations.uploadAnnouncementImage(file), "https://example.com/uploaded-image.png");
    await operations.uploadAnnouncementImage(file);
    assert.equal(uploads.length, 2);
    assert.match(paths[0], /^announcements\/[\da-f-]+\.png$/);
    assert.notEqual(paths[0], paths[1]);
    assert.equal(uploads[0].metadata.contentType, "image/png");
    fail = true;
    await assert.rejects(operations.uploadAnnouncementImage(file), /Could not upload image/);
  });
}
