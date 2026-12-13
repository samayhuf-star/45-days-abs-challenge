/**
 * Single source of truth for AdMob app IDs and ad unit IDs.
 *
 * Publisher: pub-1744216572388334
 * NO real iOS units exist for this app yet, so every ID below is a Google TEST ID.
 * Replace each `// TEST` value with the real unit from the AdMob console before release
 * (units can also be overridden at runtime from Firebase Remote Config, see lib/ads/remoteConfig.ts).
 * Google test IDs: https://developers.google.com/admob/ios/test-ads
 */
const ADMOB = {
  publisherId: 'pub-1744216572388334',

  iosAppId: 'ca-app-pub-3940256099942544~1458002511', // TEST (Google sample iOS app id)
  androidAppId: 'ca-app-pub-3940256099942544~3347511713', // TEST (Google sample Android app id)

  iosBannerUnitId: 'ca-app-pub-3940256099942544/2934735716', // TEST
  iosInterstitialUnitId: 'ca-app-pub-3940256099942544/4411468910', // TEST
  iosRewardedUnitId: 'ca-app-pub-3940256099942544/1712485313', // TEST
  iosNativeUnitId: 'ca-app-pub-3940256099942544/3986624511', // TEST
  iosAppOpenUnitId: 'ca-app-pub-3940256099942544/5575463023', // TEST

  androidBannerUnitId: 'ca-app-pub-3940256099942544/6300978111', // TEST
  androidInterstitialUnitId: 'ca-app-pub-3940256099942544/1033173712', // TEST
  androidRewardedUnitId: 'ca-app-pub-3940256099942544/5224354917', // TEST
  androidNativeUnitId: 'ca-app-pub-3940256099942544/2247696110', // TEST
  androidAppOpenUnitId: 'ca-app-pub-3940256099942544/9257395921', // TEST
};

module.exports = ADMOB;
