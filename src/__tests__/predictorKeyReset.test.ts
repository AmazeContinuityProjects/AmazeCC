import { beforeEach, describe, expect, it } from "vitest";
import { resetGradePredictorKeys } from "../lib/storageRepair";

/** jsdom hands vitest an opaque origin, so `localStorage` is absent here. */
function installLocalStorage(): Storage {
  const map = new Map<string, string>();
  const stub: Storage = {
    get length() {
      return map.size;
    },
    key: (i: number) => Array.from(map.keys())[i] ?? null,
    getItem: (k: string) => (map.has(k) ? map.get(k)! : null),
    setItem: (k: string, v: string) => void map.set(k, String(v)),
    removeItem: (k: string) => void map.delete(k),
    clear: () => map.clear(),
  };
  Object.defineProperty(globalThis, "localStorage", { value: stub, configurable: true, writable: true });
  return stub;
}

describe("grade predictor key reset", () => {
  let store: Storage;
  beforeEach(() => {
    store = installLocalStorage();
    store.clear();
  });

  it("clears predictor data, per-course state and custom courses exactly once", () => {
    store.setItem("amazecc_predictor_data_v1_marks_CH20262701", "{}");
    store.setItem("amazecc_predictor_data_v1_attendance_CH20262701", "{}");
    store.setItem("uni_cc_marks_predictor_state", "{}");
    store.setItem("uni_cc_marks_predictor_custom_courses", "[]");
    store.setItem("tasks", "keep-me");

    expect(resetGradePredictorKeys(store)).toBe(true);
    expect(store.getItem("amazecc_predictor_data_v1_marks_CH20262701")).toBeNull();
    expect(store.getItem("amazecc_predictor_data_v1_attendance_CH20262701")).toBeNull();
    expect(store.getItem("uni_cc_marks_predictor_state")).toBeNull();
    expect(store.getItem("uni_cc_marks_predictor_custom_courses")).toBeNull();
    // Unrelated data is untouched.
    expect(store.getItem("tasks")).toBe("keep-me");
  });

  it("is one-shot: a second boot does not clear again", () => {
    store.setItem("amazecc_predictor_data_v1_marks_CH20262701", "{}");
    expect(resetGradePredictorKeys(store)).toBe(true);
    // New data synced after the reset must survive the next boot.
    store.setItem("amazecc_predictor_data_v1_marks_CH20262701", '{"fresh":true}');
    expect(resetGradePredictorKeys(store)).toBe(false);
    expect(store.getItem("amazecc_predictor_data_v1_marks_CH20262701")).toBe('{"fresh":true}');
  });
});
