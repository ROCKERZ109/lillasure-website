const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");
const typescript = require("typescript");

const days = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"];
const source = fs.readFileSync(path.join(__dirname, "../components/ProductCard.tsx"), "utf8");
const code = typescript.transpileModule(source, {
  compilerOptions: { module: typescript.ModuleKind.CommonJS, jsx: typescript.JsxEmit.ReactJSX },
}).outputText;

function render(availableDays, locale = "en", showAvailableDays = true) {
  const messages = require(`../messages/${locale}.json`).product_card;
  const jsx = (type, props) => ({ type, props: props || {} });
  const exported = {};
  vm.runInNewContext(code, {
    exports: exported,
    require(name) {
      if (name === "react") return { useState: (value) => [value, () => {}] };
      if (name === "react/jsx-runtime") return { jsx, jsxs: jsx, Fragment: "fragment" };
      if (name === "lucide-react") return new Proxy({}, { get: (_, icon) => icon });
      if (name === "./CartContext") return { useCart: () => ({ addItem() {}, openCart() {} }) };
      if (name === "./VariantSelector") return { default: () => null };
      if (name === "@/lib/utils") return { formatPrice: String, cn: (...values) => values.filter(Boolean).join(" ") };
      if (name === "next-intl") return {
        useLocale: () => locale,
        useTranslations: () => (key) => key.split(".").reduce((value, part) => value[part], messages),
      };
      return require(name);
    },
  });
  return exported.default({ product: { nameSv: "Bread", price: 42, availableDays }, showAvailableDays });
}

function nodes(node) {
  if (Array.isArray(node)) return node.flatMap(nodes);
  if (!node || typeof node !== "object") return [];
  return [node, ...nodes(node.props?.children)];
}

test("daily products explicitly show the all-days label in both languages", () => {
  for (const availableDays of [undefined, [], days]) {
    for (const [locale, label] of [["en", "All days"], ["sv", "Alla dagar"]]) {
      assert.ok(nodes(render(availableDays, locale)).some((node) => node.props?.children === label));
    }
  }
});

test("restricted products show all weekdays including unavailable Monday", () => {
  const cardNodes = nodes(render(days.slice(1)));
  const monday = cardNodes.find((node) => node.props?.children === "Mon");
  assert.ok(monday);
  assert.match(monday.props.className, /line-through/);
  assert.ok(cardNodes.some((node) => node.props?.children === "Sun"));
  assert.ok(!cardNodes.some((node) => node.props?.children === "All days"));
});

test("availability remains hidden when not requested", () => {
  assert.ok(!nodes(render(days, "en", false)).some((node) => node.props?.children === "All days"));
});

test("website fails closed when test mode points at production collections", () => {
  const firebaseSource = fs.readFileSync(path.join(__dirname, "../lib/firebase.ts"), "utf8");
  const firebaseCode = typescript.transpileModule(firebaseSource, { compilerOptions: { module: typescript.ModuleKind.CommonJS } }).outputText;
  const dependencies = {
    "firebase/app": { initializeApp: () => ({}), getApps: () => [] },
    "firebase/firestore": { getFirestore: () => ({}) },
    "firebase/functions": {},
  };
  const load = (env) => vm.runInNewContext(firebaseCode, {
    exports: {}, process: { env }, require: (name) => dependencies[name] || require(name),
  });
  const env = { NEXT_PUBLIC_TEST_MODE: "true", NEXT_PUBLIC_PRODUCT_DATABASE: "test-products", NEXT_PUBLIC_ORDER_DATABASE: "test-orders" };
  assert.doesNotThrow(() => load(env));
  assert.throws(() => load({ ...env, NEXT_PUBLIC_PRODUCT_DATABASE: "products" }), /Test mode requires/);
  assert.throws(() => load({ ...env, NEXT_PUBLIC_ORDER_DATABASE: "orders" }), /Test mode requires/);
});
