// An admin's "direct login" opens a member's account in a new tab. Sign-in is normally shared by
// every tab of the browser, which would sign the admin out of their own tab. A tab that starts at
// /direct-login therefore keeps its sign-in to itself (session storage, no cross-tab messages).
// Must load before the first use of the Supabase client, so the router imports it.
const FLAG = "mw-direct-login";
const isAuthKey = (key: string) => /^sb-.+-auth-token/.test(key);

function isolateTab() {
  const proto = Storage.prototype;
  const { getItem, setItem, removeItem } = proto;
  const pick = (self: Storage, key: string) => (self === localStorage && isAuthKey(key) ? sessionStorage : self);
  proto.getItem = function (key: string) {
    return getItem.call(pick(this, key), key);
  };
  proto.setItem = function (key: string, value: string) {
    setItem.call(pick(this, key), key, value);
  };
  proto.removeItem = function (key: string) {
    removeItem.call(pick(this, key), key);
  };
  // Without this the member's sign-in would be announced to the admin's tabs.
  Reflect.set(window, "BroadcastChannel", undefined);
}

export function isDirectLoginTab() {
  try {
    return typeof window !== "undefined" && sessionStorage.getItem(FLAG) === "1";
  } catch {
    return false;
  }
}

if (typeof window !== "undefined") {
  try {
    if (location.pathname === "/direct-login") sessionStorage.setItem(FLAG, "1");
    if (isDirectLoginTab()) isolateTab();
  } catch {
    // Storage is blocked: the tab simply shares the browser's sign-in.
  }
}
