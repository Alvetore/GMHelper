import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.alvetore.gmhelper',
  appName: 'Скрижаль Мастера',
  webDir: 'dist',
  android: {
    backgroundColor: '#0b0d12',
    allowMixedContent: true,
  },
};

export default config;
