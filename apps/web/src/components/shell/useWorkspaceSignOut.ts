'use client';

import { useCallback, useState } from 'react';
import { useRouter } from 'next/navigation';
import { signOutSession } from '@/lib/api/auth';

export { resolveAuthenticatedHomeRoute } from '@/lib/auth-routes';

/**
 * Provides a shared sign-out handler that clears the session and redirects home.
 */
export function useWorkspaceSignOut(apiBaseUrl?: string): {
  signingOut: boolean;
  handleSignOut: () => Promise<void>;
} {
  const router = useRouter();
  const [signingOut, setSigningOut] = useState(false);

  const handleSignOut = useCallback(async () => {
    setSigningOut(true);
    try {
      await signOutSession({ baseUrl: apiBaseUrl });
      router.replace('/');
    } finally {
      setSigningOut(false);
    }
  }, [apiBaseUrl, router]);

  return { signingOut, handleSignOut };
}
