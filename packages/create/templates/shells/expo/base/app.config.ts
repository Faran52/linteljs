import { type ExpoConfig } from 'expo/config';

const name = 'linteljs-project-name';

// The starter's `assets/images/`, on the backgrounds of its `src/styles/starter.styles.ts`.
const LIGHT_BACKGROUND = '#faf9f7';

const DARK_BACKGROUND = '#1f2128';

const ICON = './assets/images/icon.png';

const config: ExpoConfig = {
  name,
  slug: name,
  // A scheme is a URL host, so it carries neither separators nor case.
  scheme: name
    .replaceAll(/[^a-z0-9]/giu, '')
    .toLowerCase(),
  version: '1.0.0',
  orientation: 'portrait',
  userInterfaceStyle: 'automatic',
  newArchEnabled: true,
  icon: ICON,
  ios: {
    supportsTablet: true,
    icon: {
      light: ICON,
      dark: './assets/images/icon-dark.png',
    },
  },
  android: {
    predictiveBackGestureEnabled: false,
    adaptiveIcon: {
      foregroundImage: './assets/images/adaptive-foreground.png',
      backgroundColor: LIGHT_BACKGROUND,
    },
  },
  web: {
    bundler: 'metro',
    output: 'static',
  },
  plugins: [
    'expo-router',
    // A starter file, so Gradle's daemon JDK survives every `expo prebuild`.
    './src/config-plugins/with-gradle-daemon-jvm/withGradleDaemonJvm.ts',
    [
      'expo-splash-screen',
      {
        image: './assets/images/splash.png',
        imageWidth: 200,
        backgroundColor: LIGHT_BACKGROUND,
        dark: {
          image: './assets/images/splash-dark.png',
          backgroundColor: DARK_BACKGROUND,
        },
      },
    ],
  ],
  // `typedRoutes` is what makes `Href` a union of this project's own routes rather than a string.
  experiments: {
    typedRoutes: true,
    reactCompiler: true,
  },
};

export default config;
