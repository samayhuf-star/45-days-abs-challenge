/**
 * Single source of truth for AdMob app IDs and ad unit IDs.
 * Publisher: pub-1744216572388334
 *
 * Android: real production IDs (same as the android/free-with-ads branch).
 * iOS: 45 Days Abs Challenge has no iOS app in AdMob yet, so the iOS unit IDs are empty and no iOS ad is requested.
 * iosAppId keeps Google's sample value only because the native SDK crashes at launch without one;
 * hasRealAppId('ios') is false until it is replaced, and release builds then never start the SDK.
 * To turn iOS ads on: create the iOS app and units in AdMob and paste the IDs below.
 * An empty unit ID means that format is not shown. There is no Android native unit.
 */
const ADMOB = {
  publisherId: 'pub-1744216572388334',

  iosAppId: 'ca-app-pub-3940256099942544~1458002511', // placeholder, not a real app
  androidAppId: 'ca-app-pub-1744216572388334~4627564461',

  iosBannerUnitId: '',
  iosInterstitialUnitId: '',
  iosRewardedUnitId: '',
  iosNativeUnitId: '',
  iosAppOpenUnitId: '',

  androidBannerUnitId: 'ca-app-pub-1744216572388334/3382252208',
  androidInterstitialUnitId: 'ca-app-pub-1744216572388334/2069170534',
  androidRewardedUnitId: 'ca-app-pub-1744216572388334/6140277484',
  androidNativeUnitId: '',
  androidAppOpenUnitId: 'ca-app-pub-1744216572388334/8443007197',
};

const GOOGLE_TEST_PUBLISHER = '3940256099942544';

/** False while a platform still has Google's sample app ID. Release builds then never start the ads SDK. */
function hasRealAppId(platform) {
  const id = platform === 'android' ? ADMOB.androidAppId : ADMOB.iosAppId;
  return Boolean(id) && !id.includes(GOOGLE_TEST_PUBLISHER);
}

module.exports = { ...ADMOB, hasRealAppId };
