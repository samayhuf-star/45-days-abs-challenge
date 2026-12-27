/**
 * Single source of truth for AdMob app IDs and ad unit IDs.
 * Publisher: pub-1744216572388334
 *
 * All IDs are real production IDs. Android ones match the android/free-with-ads branch.
 * An empty unit ID means that format is not shown. There is no Android native unit.
 */
const ADMOB = {
  publisherId: 'pub-1744216572388334',

  iosAppId: 'ca-app-pub-1744216572388334~4782024432',
  androidAppId: 'ca-app-pub-1744216572388334~4627564461',

  iosBannerUnitId: 'ca-app-pub-1744216572388334/5711962728',
  iosInterstitialUnitId: 'ca-app-pub-1744216572388334/6254530383',
  iosRewardedUnitId: 'ca-app-pub-1744216572388334/6641901010',
  iosNativeUnitId: 'ca-app-pub-1744216572388334/2315285373',
  iosAppOpenUnitId: 'ca-app-pub-1744216572388334/4698263958',

  androidBannerUnitId: 'ca-app-pub-1744216572388334/3382252208',
  androidInterstitialUnitId: 'ca-app-pub-1744216572388334/2069170534',
  androidRewardedUnitId: 'ca-app-pub-1744216572388334/6140277484',
  androidNativeUnitId: '',
  androidAppOpenUnitId: 'ca-app-pub-1744216572388334/8443007197',
};

const GOOGLE_TEST_PUBLISHER = '3940256099942544';

/** False while a platform still has Google's sample app ID or none. Release builds then never start the ads SDK. */
function hasRealAppId(platform) {
  const id = platform === 'android' ? ADMOB.androidAppId : ADMOB.iosAppId;
  return Boolean(id) && !id.includes(GOOGLE_TEST_PUBLISHER);
}

module.exports = { ...ADMOB, hasRealAppId };
