import React, { createContext, useContext, useState, useEffect } from "react";
import { useListBusinesses } from "@workspace/api-client-react";

interface BusinessContextType {
  activeBusinessId: number | null;
  setActiveBusinessId: (id: number | null) => void;
  isLoading: boolean;
  hasBusinesses: boolean;
}

const BusinessContext = createContext<BusinessContextType | undefined>(undefined);

export function BusinessProvider({ children }: { children: React.ReactNode }) {
  const [activeBusinessId, setActiveBusinessIdState] = useState<number | null>(null);
  
  const { data: businesses, isLoading } = useListBusinesses({
    query: {
      queryKey: ["listBusinesses"],
    }
  });

  useEffect(() => {
    const saved = localStorage.getItem("taptapos_active_business");
    if (saved) {
      setActiveBusinessIdState(parseInt(saved, 10));
    }
  }, []);

  useEffect(() => {
    if (businesses && businesses.length > 0) {
      if (!activeBusinessId || !businesses.find(b => b.id === activeBusinessId)) {
        setActiveBusinessId(businesses[0].id);
      }
    } else if (businesses && businesses.length === 0) {
      setActiveBusinessId(null);
    }
  }, [businesses, activeBusinessId]);

  const setActiveBusinessId = (id: number | null) => {
    setActiveBusinessIdState(id);
    if (id !== null) {
      localStorage.setItem("taptapos_active_business", id.toString());
    } else {
      localStorage.removeItem("taptapos_active_business");
    }
  };

  return (
    <BusinessContext.Provider value={{
      activeBusinessId,
      setActiveBusinessId,
      isLoading,
      hasBusinesses: businesses && businesses.length > 0 ? true : false,
    }}>
      {children}
    </BusinessContext.Provider>
  );
}

export function useBusiness() {
  const context = useContext(BusinessContext);
  if (context === undefined) {
    throw new Error("useBusiness must be used within a BusinessProvider");
  }
  return context;
}
