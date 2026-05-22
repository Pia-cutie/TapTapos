import { useEffect } from "react";
import { useAuth } from "@clerk/react";

export function TokenSync() {
  const { getToken } = useAuth();

  useEffect(() => {
    const syncToken = async () => {
      const token = await getToken();
      if (token) {
        // The api client already reads window.__clerk_token if set
        (window as any).__clerk_token = token;
      } else {
        delete (window as any).__clerk_token;
      }
    };
    
    syncToken();
    const interval = setInterval(syncToken, 60000); // refresh every minute
    return () => clearInterval(interval);
  }, [getToken]);

  return null;
}
