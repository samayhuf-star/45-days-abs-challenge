const fs = require('fs');
// Wraps app.json. Adds the AdMob native config, AD_ID permission, adaptive icon layers and Android versionCode for Android builds only; iOS config is unchanged.
const base = require('./app.json').expo;

const ADMOB_ANDROID_APP_ID = 'ca-app-pub-1744216572388334~4627564461';
const ANDROID_VERSION_CODE = 3;

module.exports = () => {
  const config = { ...base };
  if (process.env.EAS_BUILD_PLATFORM !== 'ios') {
    config.plugins = [
      ...(base.plugins || []),
      ['react-native-google-mobile-ads', { androidAppId: ADMOB_ANDROID_APP_ID, delayAppMeasurementInit: true }],
      ...(fs.existsSync(require('path').join(__dirname, 'google-services.json')) ? ['@react-native-firebase/app'] : []),
    ];
    config.android = {
      ...base.android,
      package: 'com.momentum.abs45',
      versionCode: ANDROID_VERSION_CODE,
      ...(fs.existsSync(require('path').join(__dirname, 'google-services.json')) ? { googleServicesFile: './google-services.json' } : {}),
      permissions: [...new Set([...(base.android?.permissions || []), 'com.google.android.gms.permission.AD_ID'])],
      adaptiveIcon: {
        ...(base.android?.adaptiveIcon || {}),
        backgroundColor: '#0A0E17',
        foregroundImage: './assets/android-icon-foreground.png',
        backgroundImage: './assets/android-icon-background.png',
        monochromeImage: './assets/android-icon-monochrome.png',
      },
    };
  }
  return config;
};
