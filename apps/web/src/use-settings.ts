import { type Locale, Settings } from "@nutrigo/shared";
import { useEffect, useState } from "react";

/** The number and money format. Undefined until it is loaded: every number on screen follows it. */
export function useLocaleSetting() {
  const [locale, setLocale] = useState<Locale>();
  useEffect(() => {
    void fetch("/api/settings")
      .then(async (res) => {
        if (res.ok) setLocale(Settings.parse(await res.json()).locale);
      })
      .catch(() => {}); // the default stays
  }, []);
  return [locale, setLocale] as const;
}
