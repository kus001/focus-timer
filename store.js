/* Shared by the other scripts: reading saved data safely, and keeping two open tabs in step. */
(() => {
  "use strict";
  const isObj = (v) => !!v && typeof v === "object" && !Array.isArray(v);
  const store = (window.store = { full: false, isObj });

  // Saved data on top of the defaults. A value of the wrong kind (damaged data, an edited backup) falls back to its default,
  // so one bad field can't stop the app from opening.
  store.like = (def, val) => like(structuredClone(def), val);
  function like(def, val) {
    if (val === undefined) return def;
    if (def === null || def === undefined) return val;
    if (isObj(def)) {
      if (!isObj(val)) return def;
      const out = { ...def };
      for (const k of Object.keys(val)) if (k !== "__proto__") out[k] = k in def ? like(def[k], val[k]) : val[k];
      return out;
    }
    if (Array.isArray(def)) return Array.isArray(val) ? val : def;
    if (typeof def === "number") return (typeof val === "number" || (typeof val === "string" && val.trim())) && Number.isFinite(+val) ? +val : def;
    if (typeof def === "string") return typeof val === "string" ? val : typeof val === "number" ? String(val) : def;
    return typeof val === typeof def ? val : def;
  }
  store.read = (key) => { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } };
  store.isDay = (s) => typeof s === "string" && /^\d{4}-\d\d-\d\d$/.test(s);

  // Runs when another tab saved this key. Without it, the older tab would write its old copy over the new one.
  store.onOtherTab = (key, fn) => addEventListener("storage", (e) => { if (e.storageArea === localStorage && e.key === key) fn(e.newValue); });

  // A full disk or browser quota must not stop the timer: say it once and carry on.
  const set = Storage.prototype.setItem;
  let told = false;
  Storage.prototype.setItem = function (k, v) {
    try { set.call(this, k, v); store.full = false; if (this === localStorage) store.onSave?.(k); } catch {
      store.full = true;
      if (!told) { told = true; setTimeout(() => window.toast?.("This browser is out of storage. New changes won't be saved."), 500); }
    }
  };
})();
