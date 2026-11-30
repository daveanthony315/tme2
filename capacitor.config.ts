import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.themindlessestimator.field',
  appName: 'The Mindless Estimator',
  webDir: 'dist',
  backgroundColor: '#0B1E36',
  server: {
    androidScheme: 'https',
    cleartext: false,
  },
  android: {
    backgroundColor: '#0B1E36',
    allowMixedContent: false,
  },
};

export default config;
