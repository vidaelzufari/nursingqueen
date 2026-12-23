import React, { useEffect, useRef } from "react";
import { useLocalSearchParams, useRouter } from "expo-router";
import { LaunchScreen } from "@/components/LaunchScreen";
/** Widget links open a chooser; opening a link never starts a timer. */
export default function QuickLog() {
  const { action } = useLocalSearchParams<{ action?: string }>(); const router = useRouter(); const done = useRef(false);
  useEffect(() => {
    if (done.current) return; done.current = true;
    router.replace(action === "nurse" ? "/nursing" : "/");
  }, [action, router]);
  return <LaunchScreen />;
}
