import { type ReactNode, useEffect } from 'react';

import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { AppProviders } from '@lib/providers/AppProviders';
import { initI18n, restoreLanguage } from '@i18n/i18n';

import { DocumentHead } from '@features/document-head/DocumentHead';

// Metro has no CSS pipeline; NativeWind is what makes this import mean anything.
import '../global.css';

initI18n();

// The tabs draw their own header; the 404 sits outside them, so the bar counts only its tabs.
const STACK_OPTIONS = { headerShown: false };

const RootLayout = (): ReactNode => {
  useEffect(() => {
    void restoreLanguage();
  }, []);

  return (
    <AppProviders>
      <DocumentHead />
      {/* `auto` draws dark icons on a light scheme; Android otherwise keeps them light on the light header. */}
      <StatusBar style="auto" />
      <Stack screenOptions={STACK_OPTIONS} />
    </AppProviders>
  );
};

export default RootLayout;

// expo-router wraps the layout in a boundary rendering this, so a crash on any screen lands here.
export { CrashPage as ErrorBoundary } from '@features/crash-page/CrashPage';
