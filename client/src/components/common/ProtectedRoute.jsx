import { useEffect, useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuthStore } from '@/stores/authStore';
import { ChronovaLogo } from './ChronovaLogo';
import { Button } from '@/components/ui/button';

export function ProtectedRoute({ children }) {
  const { isAuthenticated, isBootstrapping, clearSession } = useAuthStore();
  const location = useLocation();
  const [takingLong, setTakingLong] = useState(false);

  useEffect(() => {
    if (!isBootstrapping) return;
    const timer = setTimeout(() => setTakingLong(true), 3500);
    return () => clearTimeout(timer);
  }, [isBootstrapping]);

  if (isBootstrapping) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-background px-6 text-center">
        <ChronovaLogo />
        <div className="h-1 w-40 overflow-hidden rounded-full bg-secondary">
          <div className="h-full w-1/2 animate-pulse rounded-full bg-primary" />
        </div>
        {takingLong && (
          <div className="mt-2 space-y-2">
            <p className="text-xs text-muted-foreground">
              Waiting for the API server at localhost:5000...
            </p>
            <Button variant="outline" size="sm" onClick={clearSession}>
              Go to Sign In
            </Button>
          </div>
        )}
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return children;
}
