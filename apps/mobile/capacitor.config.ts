import type { CapacitorConfig } from '@capacitor/cli';

/**
 * The apps open xaritoo.com inside a native shell, so every website update reaches the apps
 * straight away. www/ holds only the page shown when the phone is offline.
 */
const config: CapacitorConfig = {
  appId: 'com.xaritoo.app',
  appName: 'Xaritoo',
  webDir: 'www',
  server: {
    url: 'https://xaritoo.com',
    androidScheme: 'https',
    errorPath: 'offline.html',
    allowNavigation: ['xaritoo.com', '*.xaritoo.com', 'api.core.xaritoo.com', 'esewa.com.np', '*.esewa.com.np', 'khalti.com', '*.khalti.com', 'accounts.google.com'],
  },
  android: { backgroundColor: '#10284A' },
  ios: { contentInset: 'automatic', backgroundColor: '#10284A' },
  plugins: {
    SplashScreen: { launchShowDuration: 1200, backgroundColor: '#10284A', showSpinner: false },
    StatusBar: { style: 'LIGHT', backgroundColor: '#10284A' },
  },
};

export default config;
