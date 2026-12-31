import { useEffect, useState } from "react";
import { getCurrentWebviewWindow } from "@tauri-apps/api/webviewWindow";
import { emitTo } from "@tauri-apps/api/event";
import { requestParade } from "./usePetParade";

export function useHouseParade() {
  const [away, setAway] = useState(false);
  const [calling, setCalling] = useState(false);

  useEffect(() => {
    const sub = getCurrentWebviewWindow().listen<boolean>("house-parade", event => {
      setAway(event.payload);
      setCalling(false);
    });
    void sub.then(() => emitTo("pet", "house-status-request")).catch(() => {});
    return () => { void sub.then(remove => remove()); };
  }, []);

  useEffect(() => {
    if (!calling) return;
    const send = window.setTimeout(() => void requestParade().catch(() => setCalling(false)), 1800);
    const reset = window.setTimeout(() => setCalling(false), 6500);
    return () => {
      clearTimeout(send);
      clearTimeout(reset);
    };
  }, [calling]);

  return { away, calling, gather: () => setCalling(true) };
}
