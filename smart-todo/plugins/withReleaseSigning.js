// Signs release builds with the upload key when the ANDROID_KEYSTORE_* env vars
// are set (in GitHub Actions they come from repository secrets). Without them,
// release builds fall back to the debug key so a test APK can still be installed.
const { withAppBuildGradle } = require('expo/config-plugins');

const MARKER = '// @release-signing';

module.exports = function withReleaseSigning(config) {
  return withAppBuildGradle(config, (cfg) => {
    let g = cfg.modResults.contents;
    if (g.includes(MARKER)) return cfg;

    const releaseConfig = `
        release { ${MARKER}
            if (System.getenv("ANDROID_KEYSTORE_PATH")) {
                storeFile file(System.getenv("ANDROID_KEYSTORE_PATH"))
                storePassword System.getenv("ANDROID_KEYSTORE_PASSWORD")
                keyAlias System.getenv("ANDROID_KEY_ALIAS")
                keyPassword System.getenv("ANDROID_KEY_PASSWORD")
            } else {
                storeFile file('debug.keystore')
                storePassword 'android'
                keyAlias 'androiddebugkey'
                keyPassword 'android'
            }
        }`;

    // Add a "release" entry inside signingConfigs { ... }
    g = g.replace(/signingConfigs\s*\{/, (m) => `${m}${releaseConfig}`);

    // Point the release buildType at it (Expo's template uses signingConfigs.debug).
    g = g.replace(
      /(buildTypes\s*\{[\s\S]*?release\s*\{[\s\S]*?)signingConfig\s+signingConfigs\.debug/,
      '$1signingConfig signingConfigs.release',
    );
    cfg.modResults.contents = g;
    return cfg;
  });
};
