import React, { useEffect, useRef, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { UserProfile } from '../../types';

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (config: {
            client_id: string;
            callback: (response: { credential?: string }) => void;
          }) => void;
          renderButton: (
            parent: HTMLElement,
            options: {
              theme?: 'outline' | 'filled_blue' | 'filled_black';
              size?: 'large' | 'medium' | 'small';
              width?: number;
              text?: 'signin_with' | 'signup_with' | 'continue_with';
            }
          ) => void;
        };
      };
    };
  }
}

interface GoogleSignInButtonProps {
  mode?: 'signin' | 'signup';
  onSuccess: (profile: UserProfile) => void;
  onError: (message: string) => void;
}

export const GoogleSignInButton: React.FC<GoogleSignInButtonProps> = ({
  mode = 'signin',
  onSuccess,
  onError,
}) => {
  const { loginWithGoogle } = useAuth();
  const buttonContainerRef = useRef<HTMLDivElement | null>(null);
  const [loading, setLoading] = useState(false);
  const [gsiReady, setGsiReady] = useState(false);

  const googleClientId = (import.meta.env.VITE_GOOGLE_CLIENT_ID || '').trim();

  useEffect(() => {
    if (!googleClientId) return;

    let cancelled = false;

    const initGoogleButton = () => {
      if (cancelled || !window.google?.accounts?.id || !buttonContainerRef.current) return;
      window.google.accounts.id.initialize({
        client_id: googleClientId,
        callback: async (response) => {
          if (!response.credential) {
            onError('Google sign-in was cancelled or did not return an ID token.');
            return;
          }
          setLoading(true);
          try {
            const profile = await loginWithGoogle(response.credential);
            onSuccess(profile);
          } catch (err: any) {
            onError(err?.message || 'Google authentication failed.');
          } finally {
            setLoading(false);
          }
        },
      });
      buttonContainerRef.current.innerHTML = '';
      window.google.accounts.id.renderButton(buttonContainerRef.current, {
        theme: 'outline',
        size: 'large',
        text: mode === 'signup' ? 'signup_with' : 'continue_with',
        width: 360,
      });
      setGsiReady(true);
    };

    if (window.google?.accounts?.id) {
      initGoogleButton();
      return () => {
        cancelled = true;
      };
    }

    const existingScript = document.querySelector<HTMLScriptElement>(
      'script[src="https://accounts.google.com/gsi/client"]'
    );
    if (existingScript) {
      existingScript.addEventListener('load', initGoogleButton);
      return () => {
        cancelled = true;
        existingScript.removeEventListener('load', initGoogleButton);
      };
    }

    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = initGoogleButton;
    script.onerror = () => {
      if (!cancelled) {
        onError('Unable to load Google Sign-In script. Please check your network connection.');
      }
    };
    document.head.appendChild(script);

    return () => {
      cancelled = true;
    };
  }, [googleClientId, loginWithGoogle, mode, onError, onSuccess]);

  if (!googleClientId) {
    return (
      <button
        type="button"
        disabled
        title="Set VITE_GOOGLE_CLIENT_ID in environment variables to enable Google Sign-In"
        style={{
          width: '100%',
          padding: '0.65rem 1rem',
          borderRadius: '0.5rem',
          border: '1px solid #cfd6c4',
          background: '#f8f4ee',
          color: '#657166',
          fontWeight: 600,
          fontSize: '0.85rem',
          cursor: 'not-allowed',
        }}
      >
        {mode === 'signup' ? 'Sign up with Google' : 'Continue with Google'} (Client ID not configured)
      </button>
    );
  }

  return (
    <div>
      {loading && (
        <div style={{ fontSize: '0.8rem', color: '#657166', textAlign: 'center', marginBottom: '0.4rem' }}>
          Verifying Google account...
        </div>
      )}
      <div
        ref={buttonContainerRef}
        style={{ display: 'flex', justifyContent: 'center', minHeight: gsiReady ? undefined : '40px' }}
      />
    </div>
  );
};
