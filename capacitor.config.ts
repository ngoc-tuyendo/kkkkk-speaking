import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.kkkkk.studio',
  appName: 'Speaking',
  webDir: 'dist',
  ios: {
    contentInset: 'never',
    scrollEnabled: true,
  },
  plugins: {
    SplashScreen: {
      launchShowDuration: 1200,
      launchAutoHide: true,
      launchFadeOutDuration: 300,
      backgroundColor: '#0F172A',
      showSpinner: false,
    },
    CapacitorSQLite: {
      iosDatabaseLocation: 'Library/CapacitorDatabase',
      iosExcludeFromBackup: false,
      iosIsEncryption: false,
      iosKeychainPrefix: 'speaking-studio',
      iosBiometric: {
        biometricAuth: false,
      },
    },
  },
};

export default config;
