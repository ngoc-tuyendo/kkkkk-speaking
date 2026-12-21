const config = {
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
  },
};

export default config;
